// ============================================================
// BOT-DURCHLAUF – ein Bot spielt das echte Spiel viele Tage lang und misst den Fortschritt
//
// Aufruf:  node tools/bot-durchlauf.mjs [Tage] [Spielstände] [Modus] [Resistenz-Gewicht] [ausgeben] [werkstatt]
//   Modus "level": nimmt den höchsten Dungeon, dessen Stufe höchstens dem Ø Gruppenlevel entspricht
//   Modus "push":  nimmt immer den höchsten freigeschalteten Dungeon
//   Modus "bereit": nimmt den höchsten freien Dungeon, den die Gruppe laut Schätzung (20 Kämpfe) zu mindestens 70 % schafft
//                  (wie ein Spieler, der nach der Einschätzung geht). Hier zählt Ausrüstung, nicht nur das Level.
//   Modus "sets":  wie "level", wechselt aber Tag für Tag zwischen allen Dungeons der höchsten passenden Stufe
//                  (am Ende also reihum durch die 3 Set-Dungeons, so wie ein Spieler Set-Teile sammelt)
//   Resistenz-Gewicht: so viele Werte-Punkte ist 1 % passende Resistenz für den Bot wert (Standard 0.5,
//                      0 = Resistenzen ignorieren). So lässt sich messen, wie viel Resistenzen bringen.
//   ausgeben: freiwillig. Dann gibt der Bot Gold aus wie ein sparsamer Spieler: Er baut die Gildenhalle aus
//             (sobald freigeschaltet, immer die niedrigste Stufe zuerst), nimmt 2 Heiltränke mit, wenn das Gold reicht,
//             und verkauft alles, was für keinen Helden ein Upgrade ist. So zeigt sich, ob Gold knapp ist.
//   werkstatt: freiwillig, nur zusammen mit "ausgeben". Der Bot heuert zusätzlich Händler im Handelskontor an
//             und steckt übriges Gold in Schmiede-Arbeiter (zufällige Items für seine Helden). So zeigt sich,
//             wie schnell man sich mit Gold nach vorne "kaufen" kann.
// Beispiel: node tools/bot-durchlauf.mjs 60 20 level 0.5
//           node tools/bot-durchlauf.mjs 90 6 level 0.5 ausgeben
//
// Der Bot gründet die Gilde mit der festen Starttruppe, schickt die Gruppe jeden Tag los (wenn niemand
// verletzt ist), öffnet alle Kisten und verkauft Schrott. Vor jedem Run rüstet er für den Ziel-Dungeon aus:
// pro Platz das Teil mit den meisten nützlichen Werten plus Resistenz gegen die Schadensarten des Dungeons.
// ============================================================

import { Game } from '../src/core/Game.js';
import { DUNGEONS, getDungeonDamageTypes } from '../src/data/dungeons.js';
import { EQUIPMENT_SLOTS } from '../src/entities/Hero.js';
import { getSet } from '../src/data/sets.js';
import { BALANCING } from '../src/data/balancing.js';
import { BUILDING_ORDER } from '../src/data/buildings.js';
import { getConsumable } from '../src/data/consumables.js';
import { getNextLevel } from '../src/systems/BuildingSystem.js';
import { WORKSHOPS } from '../src/data/workshops.js';
import { estimateRunChances } from '../src/systems/combat/ChanceEstimator.js';

const DAYS = Number(process.argv[2] || 60);
const SAVEGAMES = Number(process.argv[3] || 20);
const MODE = process.argv[4] || 'level';
const RESISTANCE_WEIGHT = process.argv[5] === undefined ? 0.5 : Number(process.argv[5]);
const SPEND = process.argv[6] === 'ausgeben';
const WORKSHOPS_ON = SPEND && process.argv[7] === 'werkstatt';
// Modus "bereit": so sicher muss ein Run laut Schätzung sein, und so viele Kämpfe werden dafür simuliert
const READY_CHANCE = 0.7;
const READY_SIMULATIONS = 20;
const REPORT_DAYS = [10, 20, 30, 45, 60, 90];
// Ausgeben: So viel Gold behält der Bot immer übrig (für Sold und Unterhalt)
const GOLD_RESERVE = 150;

const stats = {
  firstClearDays: {},  // Dungeon-id → Liste: an welchem Tag zum ersten Mal geschafft
  runs: 0,
  successes: 0,
  daysWithoutRun: 0,   // Tage, an denen jemand verletzt war
  longestLosingStreak: 0,
  chests: 0,
  items: 0,
  upgradeItems: 0,     // Items, die für irgendeinen Helden ein Upgrade waren
  chestsWithoutUpgrade: 0,
  levelAt: {},
  goldAt: {},
  goldEarnedAt: {},
  goldSpentAt: {},     // Gold, das bis zu diesem Tag für Gebäude und Tränke ausgegeben wurde (nur "ausgeben")
  buildingLevelsAt: {},// Summe der Gebäude-Stufen (nur "ausgeben", höchstens 18)    // Gold, das bis zu diesem Tag insgesamt hereinkam (ohne Ausgaben)
  unpaidWageDays: 0,   // Tage, an denen mindestens ein Held keinen Sold bekam
  setPiecesAt: {},     // Ø getragene Teile des eigenen Klassen-Sets pro Held
  stuckSavegames: 0,   // Spielstände, in denen keine volle Gruppe zustande kam
  resistanceRuns: 0,   // Runs in Dungeons mit besonderer Schadensart (Schatten, Säure …)
  resistanceSum: 0,    // Summe der passenden Resistenz pro Held in diesen Runs
  loot: {},            // Beute-Statistik pro Zeitraum (siehe LOOT_PERIODS)
  equippedRarities: {},// Seltenheiten der angelegten Ausrüstung am letzten Tag
  pityHits: 0,         // so oft hat die Lila-Pity ein Item aufgewertet
  rarityRolls: 0,      // so oft wurde eine Seltenheit ausgewürfelt
  playerServerFirsts: [], // pro Spielstand: so viele Dungeon-Server-Firsts holte der Bot (von 10)
  rivalFirstDays: {},  // Dungeon-id → Liste: an welchem Tag die erste KI-Gilde ihn schaffte
};

// Zeiträume für die Beute-Statistik: [erster Tag, letzter Tag]
const LOOT_PERIODS = [['Tag 1-21', 1, 21], ['Tag 22-45', 22, 45], ['Tag 46-90', 46, 90]];
for (const period of LOOT_PERIODS) {
  stats.loot[period[0]] = {
    days: 0, items: 0, upgrades: 0, rarities: {}, epics: 0, epicUpgrades: 0,
    randomItems: 0, randomEpics: 0,      // Zufalls-Items (ohne Boss-Items und Set-Teile) und davon Lila
    bossItems: 0, bossItemsKnown: 0,     // Boss-Items (ohne Set-Teile) und davon schon im Sammelbuch
    setPieces: 0, setPiecesOwnClass: 0, setPiecesKnown: 0, // Set-Teile, davon für eine Klasse der Gilde, davon schon im Sammelbuch
  };
}
// Zu welchem Zeitraum gehört ein Tag?
function getLootPeriod(day) {
  const period = LOOT_PERIODS.find((entry) => day >= entry[1] && day <= entry[2]);
  return period ? stats.loot[period[0]] : null;
}
for (const dungeon of DUNGEONS) {
  stats.firstClearDays[dungeon.id] = [];
}

// Welcher Dungeon heute? (siehe Modus oben)
function chooseDungeon(game, heroes) {
  const unlocked = DUNGEONS.filter((dungeon) => game.isDungeonUnlocked(dungeon.id));
  if (MODE === 'push') {
    return unlocked[unlocked.length - 1];
  }
  // "bereit": der höchste freie Dungeon, für den die Gruppe (passend ausgerüstet) mindestens READY_CHANCE schafft
  if (MODE === 'bereit') {
    for (let i = unlocked.length - 1; i >= 0; i--) {
      for (const hero of heroes) {
        equipForDungeon(game, hero, unlocked[i]);
      }
      const chances = estimateRunChances({ heroes, dungeonId: unlocked[i].id, count: READY_SIMULATIONS });
      if (chances.winRate >= READY_CHANCE) {
        return unlocked[i];
      }
    }
    return unlocked[0];
  }
  const averageLevel = heroes.reduce((sum, hero) => sum + hero.level, 0) / heroes.length;
  const fitting = unlocked.filter((dungeon) => dungeon.level <= Math.max(1, averageLevel));
  if (MODE === 'sets') {
    const highest = fitting[fitting.length - 1].level;
    const sameLevel = fitting.filter((dungeon) => dungeon.level === highest);
    return sameLevel[game.day % sameLevel.length];
  }
  return fitting[fitting.length - 1];
}

// Wie gut ist ein Item für diesen Helden in diesem Dungeon? Nützliche Werte plus passende Resistenz.
function scoreItem(hero, item, damageTypes) {
  let score = hero.getItemPower(item);
  for (const damageType of damageTypes) {
    score += (item.resistances[damageType] || 0) * RESISTANCE_WEIGHT;
  }
  return score;
}

// Vor dem Run: pro Platz das Teil mit der besten Bewertung für diesen Dungeon anlegen
function equipForDungeon(game, hero, dungeon) {
  const damageTypes = getDungeonDamageTypes(dungeon.id);
  for (const slot of EQUIPMENT_SLOTS) {
    const current = hero.equipment[slot];
    let best = current;
    let bestScore = current ? scoreItem(hero, current, damageTypes) : 0;
    for (const item of game.guild.inventory) {
      if (item.getSlot() !== slot || !hero.canEquip(item)) {
        continue;
      }
      const score = scoreItem(hero, item, damageTypes);
      if (score > bestScore) {
        best = item;
        bestScore = score;
      }
    }
    if (best !== current) {
      game.equipItem(hero.id, best.id);
    }
  }
}

// Ausgeben: das Gebäude mit der niedrigsten Stufe ausbauen, wenn Gold (plus Rücklage) reicht.
// Gibt das ausgegebene Gold zurück.
function buildCheapest(game) {
  const guild = game.guild;
  if (!game.isFeatureUnlocked('guildHall') || guild.hall.construction) {
    return 0;
  }
  // Werkstatt-Modus: Handelskontor und Schmiede zuerst (bei gleicher Stufe)
  const preferred = WORKSHOPS_ON ? ['tradingPost', 'forge'] : [];
  const base = preferred.concat(BUILDING_ORDER.filter((buildingId) => !preferred.includes(buildingId)));
  const order = base.sort((a, b) => guild.hall.getLevel(a) - guild.hall.getLevel(b));
  for (const buildingId of order) {
    const nextLevel = getNextLevel(guild.hall, buildingId);
    if (nextLevel && guild.gold >= nextLevel.cost.gold + GOLD_RESERVE && game.buildBuilding(buildingId) === 'ok') {
      return nextLevel.cost.gold;
    }
  }
  return 0;
}

// Werkstatt: erst Händler (bringen Gold), dann Schmiede-Arbeiter anheuern, solange Plätze frei sind
// und danach noch die Rücklage übrig bleibt (Schmiede: doppelte Rücklage, Gebäude gehen vor)
function hireWorkers(game) {
  for (const [buildingId, reserve] of [['tradingPost', GOLD_RESERVE], ['forge', 2 * GOLD_RESERVE]]) {
    const hireCost = WORKSHOPS[buildingId].hireCost;
    while (game.guild.gold >= hireCost + reserve && game.hireWorker(buildingId) === 'ok') {
      // weiter, bis alle Plätze voll sind oder das Gold knapp wird
    }
  }
}

// Ausgeben: 2 Heiltränke kaufen, wenn das Gold (plus Rücklage) reicht. Gibt die Vorräte für den Run zurück.
function buyPotions(game) {
  const price = getConsumable('healingPotions').price;
  if (game.guild.gold < 2 * price + GOLD_RESERVE) {
    return [];
  }
  game.buySupply('healingPotions');
  game.buySupply('healingPotions');
  return ['healingPotions', 'healingPotions'];
}

// Ausgeben: alles verkaufen, was für keinen Helden ein Upgrade ist (gesperrte Items nicht)
function sellUnused(game) {
  const heroes = game.guild.heroes;
  const isUseful = (item) => heroes.some((hero) => hero.canEquip(item) && hero.getUpgradeValue(item) > 0);
  const ids = game.guild.inventory.filter((item) => !item.locked && !isUseful(item)).map((item) => item.id);
  game.sellItems(ids);
}

// Alle Kisten öffnen und zählen, wie viele Items für irgendwen ein Upgrade (nach Werten) sind
// day = wievielter Tag des Durchlaufs (für die Beute-Statistik pro Zeitraum)
function openAllChests(game, day) {
  const guild = game.guild;
  const period = getLootPeriod(day);
  const ownClasses = guild.heroes.map((hero) => hero.classId);
  while (guild.boxes.length > 0) {
    const knownBefore = { ...guild.collection.found }; // Sammelbuch vor dem Öffnen
    const items = game.openBox(guild.boxes[0].typeId);
    stats.chests++;
    stats.items += items.length;
    let upgrades = 0;
    for (const item of items) {
      const isUpgrade = guild.heroes.some((hero) => hero.canEquip(item) && hero.getUpgradeValue(item) > 0);
      if (isUpgrade) {
        upgrades++;
      }
      if (period) {
        period.items++;
        period.rarities[item.rarityId] = (period.rarities[item.rarityId] || 0) + 1;
        if (isUpgrade) {
          period.upgrades++;
        }
        if (item.rarityId === 'epic') {
          period.epics++;
          if (isUpgrade) {
            period.epicUpgrades++;
          }
        }
        if (!item.bossItemId) {
          period.randomItems++;
          if (item.rarityId === 'epic') {
            period.randomEpics++;
          }
        }
        if (item.setId) {
          period.setPieces++;
          if (ownClasses.includes(getSet(item.setId).classId)) {
            period.setPiecesOwnClass++;
          }
          if (knownBefore[item.bossItemId]) {
            period.setPiecesKnown++;
          }
        } else if (item.bossItemId) {
          period.bossItems++;
          if (knownBefore[item.bossItemId]) {
            period.bossItemsKnown++;
          }
        }
      }
    }
    stats.upgradeItems += upgrades;
    if (upgrades === 0) {
      stats.chestsWithoutUpgrade++;
    }
  }
}

for (let savegame = 1; savegame <= SAVEGAMES; savegame++) {
  const game = new Game(savegame * 1000 + 7);
  const guild = game.guild;
  // Mitzählen, wie oft die Lila-Pity greift: Würfelt das Spiel eine Seltenheit aus, während der Zähler voll ist,
  // ist das Ergebnis garantiert Lila (siehe LootSystem.rollRarity)
  const originalRollRarity = game.lootSystem.rollRarity.bind(game.lootSystem);
  game.lootSystem.rollRarity = (...args) => {
    stats.rarityRolls++;
    if (guild.itemsSinceEpic >= BALANCING.pityEpicAfterItems) {
      stats.pityHits++;
    }
    return originalRollRarity(...args);
  };
  // Start-Kisten öffnen
  while (guild.boxes.length > 0) {
    game.openBox(guild.boxes[0].typeId);
  }
  // Wie ein Spieler: Gilde gründen, das bringt die feste Starttruppe (data/startTeam.js)
  if (game.foundGuild('Bot-Gilde') !== 'ok' || guild.heroes.length !== 5) {
    stats.stuckSavegames++;
    continue;
  }
  const startDay = game.day;
  let losingStreak = 0;
  let goldEarned = 0;
  let goldSpent = 0;
  for (let day = 1; day <= DAYS; day++) {
    const ready = guild.heroes.filter((hero) => !hero.isInjured());
    if (ready.length === 5) {
      const dungeon = chooseDungeon(game, ready);
      for (const hero of ready) {
        equipForDungeon(game, hero, dungeon);
      }
      // Messen, wie viel passende Resistenz die Gruppe trägt
      const damageTypes = getDungeonDamageTypes(dungeon.id);
      if (damageTypes.length > 0) {
        stats.resistanceRuns++;
        for (const hero of ready) {
          for (const damageType of damageTypes) {
            stats.resistanceSum += (hero.getResistances()[damageType] || 0) / ready.length;
          }
        }
      }
      let supplies = [];
      if (SPEND) {
        supplies = buyPotions(game);
        goldSpent += supplies.length * getConsumable('healingPotions').price;
      }
      game.startExpedition(dungeon.id, ready.map((hero) => hero.id), 'never', supplies);
    } else {
      stats.daysWithoutRun++;
    }

    if (SPEND) {
      goldSpent += buildCheapest(game);
    }
    if (WORKSHOPS_ON) {
      hireWorkers(game);
    }
    const reports = game.endDay();
    // Gold-Verlauf: Was kam heute herein? (Bilanz des Tages plus Sold und Unterhalt, die schon abgezogen sind)
    const summary = game.lastDaySummary;
    const workshopWages = ['forge', 'alchemyLab', 'tradingPost']
      .reduce((sum, buildingId) => sum + (summary.workshops[buildingId].paid ? summary.workshops[buildingId].wage : 0), 0);
    goldEarned += summary.goldChange + summary.wages.paid + (summary.upkeep.paid || 0) + workshopWages;
    if (summary.wages.unpaidNames.length > 0) {
      stats.unpaidWageDays++;
    }
    for (const report of reports) {
      stats.runs++;
      if (report.outcome === 'success') {
        stats.successes++;
        losingStreak = 0;
      } else {
        losingStreak++;
        stats.longestLosingStreak = Math.max(stats.longestLosingStreak, losingStreak);
      }
      if (report.firstClear) {
        stats.firstClearDays[report.dungeonId].push(game.day - startDay);
      }
    }
    // Ausgeben: Was gestern nicht angelegt wurde, wird verkauft (vor dem Öffnen, damit die neue Beute bis morgen bleibt)
    if (SPEND) {
      sellUnused(game);
    }
    openAllChests(game, day);
    if (getLootPeriod(day)) {
      getLootPeriod(day).days++;
    }
    if (day === DAYS) {
      for (const hero of guild.heroes) {
        for (const slot of EQUIPMENT_SLOTS) {
          const item = hero.equipment[slot];
          const rarityId = item ? item.rarityId : 'leer';
          stats.equippedRarities[rarityId] = (stats.equippedRarities[rarityId] || 0) + 1;
        }
      }
    }
    game.sellAllOfRarity('poor');

    if (REPORT_DAYS.includes(day)) {
      (stats.levelAt[day] ||= []).push(guild.heroes.reduce((sum, hero) => sum + hero.level, 0) / 5);
      (stats.goldAt[day] ||= []).push(guild.gold);
      (stats.goldEarnedAt[day] ||= []).push(goldEarned);
      (stats.goldSpentAt[day] ||= []).push(goldSpent);
      (stats.buildingLevelsAt[day] ||= []).push(BUILDING_ORDER.reduce((sum, id) => sum + guild.hall.getLevel(id), 0));
      // Wie viele Teile ihres eigenen Klassen-Sets die Helden tragen (0 bis 3, Ø pro Held)
      (stats.setPiecesAt[day] ||= []).push(guild.heroes.reduce((sum, hero) => sum + hero.getOwnSetPieceCount(), 0) / guild.heroes.length);
    }
  }
  // Server-Firsts in den Dungeons: wie viele holte der Bot, wann waren die KI-Gilden zuerst?
  let playerFirsts = 0;
  for (const dungeon of DUNGEONS) {
    const first = guild.serverFirsts[dungeon.id];
    if (first && first.isPlayer) {
      playerFirsts++;
    }
    const rivalDays = guild.rivals.map((rival) => rival.clears[dungeon.id]).filter((day) => day !== undefined);
    if (rivalDays.length > 0) {
      (stats.rivalFirstDays[dungeon.id] ||= []).push(Math.min(...rivalDays));
    }
  }
  stats.playerServerFirsts.push(playerFirsts);
}

// ---------- Ausgabe ----------

function average(list) {
  if (list.length === 0) {
    return '-';
  }
  return (list.reduce((sum, value) => sum + value, 0) / list.length).toFixed(1);
}
function percent(part, total) {
  return total > 0 ? Math.round((part / total) * 100) + ' %' : '-';
}

console.log('Modus', MODE, '·', DAYS, 'Tage ·', SAVEGAMES, 'Spielstände · Resistenz-Gewicht', RESISTANCE_WEIGHT, SPEND ? '· gibt Gold aus' : '');
if (stats.stuckSavegames > 0) {
  console.log('ACHTUNG:', stats.stuckSavegames, 'Spielstände ohne volle Gruppe (nicht mitgezählt)');
}
for (const dungeonId in stats.firstClearDays) {
  const days = stats.firstClearDays[dungeonId];
  console.log('Erster Sieg', dungeonId.padEnd(13), 'Ø Tag', average(days), '(' + days.length + ' Spielstände)');
}
console.log('Runs', stats.runs, '· Erfolgsquote', percent(stats.successes, stats.runs),
  '· Tage ohne Run (Verletzte)', stats.daysWithoutRun, '· längste Pechsträhne', stats.longestLosingStreak);
console.log('Kisten', stats.chests, '· Items', stats.items, '· davon Upgrade', percent(stats.upgradeItems, stats.items),
  '· Kisten ganz ohne Upgrade', percent(stats.chestsWithoutUpgrade, stats.chests));
console.log('Ø passende Resistenz pro Held in Dungeons mit Schatten/Säure …:',
  stats.resistanceRuns > 0 ? (stats.resistanceSum / stats.resistanceRuns).toFixed(1) + ' %' : '-');
console.log('Server-Firsts des Bots (Dungeons, von ' + DUNGEONS.length + '): Ø', average(stats.playerServerFirsts),
  '· je Spielstand', stats.playerServerFirsts.join(' '));
for (const dungeonId in stats.rivalFirstDays) {
  console.log('Erste KI-Gilde', dungeonId.padEnd(13), 'Ø Tag', average(stats.rivalFirstDays[dungeonId]),
    '(' + stats.rivalFirstDays[dungeonId].length + ' Spielstände)');
}
for (const day in stats.levelAt) {
  console.log('Tag', day, '· Ø Level', average(stats.levelAt[day]), '· Ø Gold', average(stats.goldAt[day]),
    '· Ø Gold eingenommen', average(stats.goldEarnedAt[day]),
    ...(SPEND ? ['· ausgegeben', average(stats.goldSpentAt[day]), '· Gebäude-Stufen', average(stats.buildingLevelsAt[day])] : []),
    '· Ø eigene Set-Teile pro Held', average(stats.setPiecesAt[day]));
}

console.log('Tage mit unbezahltem Sold (alle Spielstände):', stats.unpaidWageDays);

// Beute-Statistik: Seltenheiten, Upgrades, Boss-Items und Set-Teile pro Zeitraum
const RARITY_ORDER = ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary'];
for (const name in stats.loot) {
  const loot = stats.loot[name];
  if (loot.items === 0) {
    continue;
  }
  const rarityText = RARITY_ORDER.map((rarityId) => rarityId + ' ' + percent(loot.rarities[rarityId] || 0, loot.items)).join(' · ');
  console.log('Beute', name.padEnd(10), '· Items/Tag', (loot.items / Math.max(1, loot.days)).toFixed(1),
    '· Upgrade', percent(loot.upgrades, loot.items), '·', rarityText);
  console.log('     ', ''.padEnd(10), '· Lila unter den Zufalls-Items', percent(loot.randomEpics, loot.randomItems));
  console.log('     ', ''.padEnd(10), '· Lila davon Upgrade', percent(loot.epicUpgrades, loot.epics),
    '· Boss-Items schon im Sammelbuch', percent(loot.bossItemsKnown, loot.bossItems), '(' + loot.bossItems + ')',
    '· Set-Teile für eigene Klasse', percent(loot.setPiecesOwnClass, loot.setPieces),
    '· schon im Sammelbuch', percent(loot.setPiecesKnown, loot.setPieces), '(' + loot.setPieces + ')');
}
console.log('Lila-Pity gegriffen:', stats.pityHits, 'Mal bei', stats.rarityRolls, 'Würfen (nach', BALANCING.pityEpicAfterItems, 'Items ohne Lila)');
const equippedTotal = Object.values(stats.equippedRarities).reduce((sum, value) => sum + value, 0);
console.log('Angelegt am letzten Tag:', Object.keys(stats.equippedRarities).map((rarityId) =>
  rarityId + ' ' + percent(stats.equippedRarities[rarityId], equippedTotal)).join(' · '));
