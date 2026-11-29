// ============================================================
// LOOTSYSTEM – würfelt aus, was in einer Kiste steckt
// - Seltenheit nach den Chancen der Kiste
// - Pity-System: Nach zu viel Pech gibt es garantiert ein episches Item
// - Item-Vorlage, Name und Werte (Werte wachsen mit dem Item-Level, siehe data/scaling.js)
// - Boss-Kisten: ein garantiertes Boss-Item (fester Name, Mindest-Seltenheit, feste Resistenz des Bosses)
// - "Beute folgt der Gruppe": Im Set-Dungeon ist das Set-Teil meist aus dem Set eines mitkämpfenden Helden
//   (am liebsten ein Teil, das ihm noch fehlt), im Level-Dungeon ist das Boss-Item oft eins, das im Sammelbuch
//   noch fehlt (Chancen in data/balancing.js)
// - Resistenzen: Zufalls-Items haben manchmal eine zufällige Resistenz (Chance und Höhe in rarities.js)
// - Raid-Kisten: Legendär nur hier, immer als Waffe oder Ring; eigenes Pity (garantiert nach X Kisten ohne
//   Legendär); dazu Raid-Zutaten (Aschenessenz)
// ============================================================

import { Item } from '../entities/Item.js';
import { buildItemName } from './ItemNames.js';
import { ITEM_TEMPLATES, ITEM_SUFFIXES, getItemTemplate } from '../data/items.js';
import { RESISTANCE_TYPES } from '../data/damageTypes.js';
import { getRarity, getRarityRank } from '../data/rarities.js';
import { BALANCING } from '../data/balancing.js';
import { getItemLevelFactor } from '../data/scaling.js';
import { getSet } from '../data/sets.js';

export class LootSystem {
  constructor(random) {
    this.random = random;
  }

  // Öffnet eine Kiste: erzeugt alle Items, legt sie ins Inventar der Gilde
  // und gibt sie sortiert zurück (das seltenste zuletzt, für die Spannung!).
  // itemLevel  = Item-Level aller Items in der Kiste
  // bonusItems = so viele Zufalls-Items kommen zusätzlich dazu (z.B. durch einen Glückspilz)
  // groupClassIds = Klassen der Helden, die die Kiste erkämpft haben (z.B. ['warrior', 'mage']), leer = unbekannt
  rollBoxContents(boxType, guild, itemLevel = 1, bonusItems = 0, groupClassIds = []) {
    const items = [];
    let normalCount = boxType.itemCount + bonusItems;

    // Boss-Kiste: ein Item aus der Beutetabelle des Bosses ist garantiert
    if (boxType.bossLoot) {
      const bossItem = this.rollBossItem(boxType, guild, itemLevel, groupClassIds);
      items.push(bossItem);
      guild.addItem(bossItem);
      normalCount--;
    }

    // Raid-Pity: Ist die Pechsträhne lang genug, wird das erste Zufalls-Item legendär
    const raidPity = boxType.isRaidChest && guild.raidChestsSinceLegendary >= BALANCING.raidLegendaryPityAfter - 1;
    for (let i = 0; i < normalCount; i++) {
      let rarityId = this.rollRarity(boxType.chances, guild);
      if (raidPity && i === 0) {
        rarityId = 'legendary';
      }
      // Legendär (nur aus Raid-Kisten) ist immer eine Waffe oder ein Ring
      const template = rarityId === 'legendary' ? this.pickTemplate(boxType.legendarySlots || null) : this.pickTemplateForGuild(guild);
      const item = this.createItem(rarityId, guild.createItemId(), itemLevel, template);
      items.push(item);
      guild.addItem(item);
    }

    if (boxType.isRaidChest) {
      const gotLegendary = items.some((item) => item.rarityId === 'legendary');
      guild.raidChestsSinceLegendary = gotLegendary ? 0 : guild.raidChestsSinceLegendary + 1;
      // Raid-Zutaten zum Umschmieden von Set-Teilen
      const ingredients = this.random.integer(boxType.raidIngredients.min, boxType.raidIngredients.max);
      guild.addMaterials({ ashEssence: ingredients });
      items.ingredients = { ashEssence: ingredients }; // für die Anzeige beim Öffnen
    }

    guild.stats.boxesOpened++;
    guild.stats.itemsFound += items.length;

    items.sort((a, b) => a.getRarityRank() - b.getRarityRank());
    return items;
  }

  // Würfelt eine Seltenheit aus und kümmert sich um den Pity-Zähler.
  // minRarityId = freiwillig: mindestens diese Seltenheit (Boss-Items). Ein so garantiertes Lila zählt
  //               für die Pity wie ein gewürfeltes (der Zähler fängt wieder bei 0 an).
  rollRarity(chances, guild, minRarityId = null) {
    let rarityId = this.random.pickWeighted(chances);
    if (minRarityId && getRarityRank(rarityId) < getRarityRank(minRarityId)) {
      rarityId = minRarityId;
    }

    const epicRank = getRarityRank('epic');
    const pityReached = guild.itemsSinceEpic >= BALANCING.pityEpicAfterItems;

    // Pity: Nach zu langer Pechsträhne wird mindestens "Episch" garantiert
    if (pityReached && getRarityRank(rarityId) < epicRank) {
      rarityId = 'epic';
    }

    if (getRarityRank(rarityId) >= epicRank) {
      guild.itemsSinceEpic = 0;
    } else {
      guild.itemsSinceEpic++;
    }

    if (rarityId === 'legendary') {
      guild.stats.legendariesFound++;
    }

    return rarityId;
  }

  // Ein besonderes Item des Bosses, mindestens in seiner Mindest-Seltenheit.
  // Ist die Sammelbuch-Seite dieses Dungeons voll, gilt deren Mindest-Seltenheit (z.B. Lila), wenn sie höher ist.
  // groupClassIds = Klassen der Gruppe, die die Kiste erkämpft hat (für "Beute folgt der Gruppe")
  rollBossItem(boxType, guild, itemLevel, groupClassIds = []) {
    const entry = this.pickBossLootEntry(boxType, guild, groupClassIds);
    let minRarityId = entry.minRarity || null;
    const pageMinRarityId = guild.collection.getMinRarityFor(entry.id);
    if (pageMinRarityId && (minRarityId === null || getRarityRank(pageMinRarityId) > getRarityRank(minRarityId))) {
      minRarityId = pageMinRarityId;
    }
    let rarityId = this.rollRarity(boxType.chances, guild, minRarityId);
    // Legendär gibt es nur für Waffen und Ringe (Raid-Kisten): ein Boss-Rüstungsteil bleibt dann episch
    const template = getItemTemplate(entry.templateId);
    if (rarityId === 'legendary' && boxType.legendarySlots && !boxType.legendarySlots.includes(template.slot)) {
      rarityId = 'epic';
    }
    const item = this.createItem(rarityId, guild.createItemId(), itemLevel, template, entry.name,
      boxType.bossResistance || null);
    item.bossItemId = entry.id; // damit das Sammelbuch das Item erkennt
    item.setId = entry.setId || null; // Set-Teile der Set-Dungeons (siehe data/sets.js)
    return item;
  }

  // Welches Boss-Item kommt in die Kiste? ("Beute folgt der Gruppe")
  // - Set-Dungeon: Mit der Chance BALANCING.setPieceForGroupChance ist es ein Teil aus dem Set
  //   eines mitkämpfenden Helden, und zwar am liebsten ein Platz, der seiner Klasse noch fehlt.
  // - Level-Dungeon: Mit der Chance BALANCING.missingBossItemChance ist es ein Item, das im Sammelbuch noch fehlt.
  // - Sonst (und in Raid-Kisten) ganz zufällig aus der Beutetabelle.
  pickBossLootEntry(boxType, guild, groupClassIds) {
    const isSetChest = boxType.bossLoot.some((entry) => entry.setId);
    if (isSetChest) {
      // Sets der mitkämpfenden Helden, die in dieser Kiste liegen können (doppelte Klassen zählen doppelt)
      const groupSetIds = [];
      for (const classId of groupClassIds) {
        const entry = boxType.bossLoot.find((loot) => loot.setId && getSet(loot.setId).classId === classId);
        if (entry) {
          groupSetIds.push(entry.setId);
        }
      }
      if (groupSetIds.length > 0 && this.random.next() < BALANCING.setPieceForGroupChance) {
        // Am liebsten ein Set, dem noch ein Teil fehlt (sonst ein beliebiges Set der Gruppe)
        const setsWithGaps = groupSetIds.filter((setId) =>
          boxType.bossLoot.some((entry) => entry.setId === setId && this.isSetPieceMissing(guild, entry)));
        const setId = this.random.pick(setsWithGaps.length > 0 ? setsWithGaps : groupSetIds);
        const setEntries = boxType.bossLoot.filter((entry) => entry.setId === setId);
        const missing = setEntries.filter((entry) => this.isSetPieceMissing(guild, entry));
        return this.random.pick(missing.length > 0 ? missing : setEntries);
      }
    } else if (!boxType.isRaidChest && this.random.next() < BALANCING.missingBossItemChance) {
      const missing = boxType.bossLoot.filter((entry) => guild.collection.getBestRarity(entry.id) === null);
      if (missing.length > 0) {
        return this.random.pick(missing);
      }
    }
    return this.random.pick(boxType.bossLoot);
  }

  // Fehlt dieses Set-Teil der Gilde noch? Ja, wenn mehr Helden der Set-Klasse es nicht tragen,
  // als Exemplare im Inventar liegen (oder wenn die Gilde gar keinen Helden dieser Klasse hat).
  isSetPieceMissing(guild, entry) {
    const set = getSet(entry.setId);
    const slot = getItemTemplate(entry.templateId).slot;
    const heroesOfClass = guild.heroes.filter((hero) => hero.classId === set.classId);
    if (heroesOfClass.length === 0) {
      return true;
    }
    let heroesWithout = 0;
    for (const hero of heroesOfClass) {
      const worn = hero.equipment[slot];
      if (!worn || worn.bossItemId !== entry.id) {
        heroesWithout++;
      }
    }
    const copiesInInventory = guild.inventory.filter((item) => item.bossItemId === entry.id).length;
    return heroesWithout > copiesInInventory;
  }

  // Baut ein fertiges Item: zufällige Vorlage, passender Name, Werte mit leichter Streuung.
  // template und fixedName sind freiwillig (für Boss-Items mit festem Namen).
  // fixedResistance = Schadensart, gegen die das Item sicher eine Resistenz hat (Boss-Items),
  //                   sonst bekommt es mit etwas Glück eine zufällige.
  createItem(rarityId, itemId, itemLevel = 1, template = null, fixedName = null, fixedResistance = null) {
    if (template === null) {
      template = this.pickTemplate();
    }
    const rarity = getRarity(rarityId);
    const levelFactor = getItemLevelFactor(itemLevel);

    const stats = {};
    for (const statName in template.stats) {
      const baseValue = template.stats[statName];
      // ±15 % Zufall, damit nicht jedes Item gleich ist
      const variation = this.random.between(0.85, 1.15);
      stats[statName] = Math.max(1, Math.round(baseValue * rarity.statMultiplier * levelFactor * variation));
    }

    // Namenszusatz ("des Bären") als Nummer merken, damit der Name in jeder Sprache neu gebaut werden kann
    const suffixIndex = fixedName || rarityId === 'common' || rarityId === 'poor' || rarityId === 'legendary'
      ? null
      : Math.floor(this.random.next() * ITEM_SUFFIXES.length);
    const name = fixedName || buildItemName(template, rarityId, suffixIndex);
    const resistances = this.rollResistances(rarity, fixedResistance);
    const item = new Item(itemId, template.id, rarityId, name, stats, itemLevel, resistances);
    item.suffixIndex = suffixIndex;
    return item;
  }

  // Resistenz eines neuen Items: fest (Boss-Item) oder mit etwas Glück eine zufällige.
  // Ergebnis z.B. { acid: 8 } oder {} (keine Resistenz)
  rollResistances(rarity, fixedResistance) {
    if (rarity.resistance === 0) {
      return {};
    }
    if (fixedResistance) {
      return { [fixedResistance]: rarity.resistance };
    }
    if (this.random.next() < rarity.randomResistanceChance) {
      return { [this.random.pick(RESISTANCE_TYPES)]: rarity.resistance };
    }
    return {};
  }

  // Eine zufällige Item-Vorlage, gewichtet mit dropWeight (siehe items.js, ohne Angabe 1).
  // slots = freiwillig: nur Vorlagen dieser Plätze (z.B. ['weapon', 'ring'] für legendäre Raid-Beute)
  pickTemplate(slots = null) {
    const weights = {};
    for (const template of ITEM_TEMPLATES) {
      if (slots && !slots.includes(template.slot)) {
        continue;
      }
      weights[template.id] = template.dropWeight || 1;
    }
    return getItemTemplate(this.random.pickWeighted(weights));
  }

  // Eine zufällige Vorlage für ein Kisten-Item. Waffen und Schilde passen meist zum eigenen Kader:
  // Mit der Chance BALANCING.ownClassWeaponChance wird eine Waffe gegen eine getauscht, die ein eigener Held tragen darf.
  // Rüstung und Ringe bleiben ganz zufällig.
  pickTemplateForGuild(guild) {
    const template = this.pickTemplate();
    if (template.slot !== 'weapon' && template.slot !== 'offhand') {
      return template;
    }
    if (this.random.next() >= BALANCING.ownClassWeaponChance) {
      return template;
    }
    // Welche Waffen dürfen die eigenen Helden tragen? (gleicher Platz wie die gewürfelte)
    const usable = new Set();
    for (const hero of guild.heroes) {
      for (const templateId of hero.getClass().weapons) {
        if (getItemTemplate(templateId).slot === template.slot) {
          usable.add(templateId);
        }
      }
    }
    if (usable.size === 0 || usable.has(template.id)) {
      return template;
    }
    return getItemTemplate(this.random.pick([...usable]));
  }
}
