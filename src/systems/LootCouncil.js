// ============================================================
// LOOTCOUNCIL – Beuteverteilung im Raid (entschieden 2026-12-01, siehe "Beute verteilen" in KONZEPT.md)
// Wie in einer echten MMO-Gilde entscheidet der Gildenmeister, wer die besten Raid-Items bekommt:
//   - Items aus Raid-Kisten ab einer Seltenheit (RAID_RULES.lootCouncil.minRarity) kommen nicht ins Inventar,
//     sondern warten in guild.raidLoot. Bekommen darf sie nur, wer beim Raid-Tag dabei war.
//   - "Wollen" tut ein Item jeder dieser Helden, den es stärker macht (Hero.getUpgradeValue > 0).
//   - Wer es bekommt, legt es gleich an und kämpft am nächsten Raid-Tag motiviert.
//   - Alle anderen, die es gewollt hätten, gehen leer aus (lootPassedOver +1). Wer zu oft leer ausgeht,
//     wird ungeduldig und kämpft im Raid schlechter, bis er selbst etwas bekommt.
//   - "Ins Lager" legt das Item ins Inventar: Niemand ist zufrieden, alle, die es wollten, gehen leer aus.
// Die Zahlen stehen in data/raids.js (RAID_RULES.lootCouncil).
// ============================================================

import { RAID_RULES } from '../data/raids.js';
import { getRarityRank } from '../data/rarities.js';

// Kommt dieses Item zur Verteilung? (nur Items aus Raid-Kisten ab der Mindest-Seltenheit)
export function needsDistribution(item) {
  return getRarityRank(item.rarityId) >= getRarityRank(RAID_RULES.lootCouncil.minRarity);
}

// Ein Eintrag der wartenden Beute (oder null)
export function findRaidLoot(guild, itemId) {
  return guild.raidLoot.find((entry) => entry.item.id === itemId) || null;
}

// Wer will dieses Item? Raid-Helden, die es tragen können und die es stärker macht,
// sortiert nach dem größten Gewinn: [{ hero, gain }]
export function getLootWanters(guild, entry) {
  const wanters = [];
  for (const heroId of entry.eligibleHeroIds) {
    const hero = guild.findHero(heroId);
    if (!hero || !hero.canEquip(entry.item)) {
      continue;
    }
    const gain = hero.getUpgradeValue(entry.item);
    if (gain > 0) {
      wanters.push({ hero: hero, gain: Math.round(gain) });
    }
  }
  wanters.sort((a, b) => b.gain - a.gain);
  return wanters;
}

// Ist der Held ungeduldig (zu oft leer ausgegangen)?
export function isLootImpatient(hero) {
  return hero.lootPassedOver >= RAID_RULES.lootCouncil.impatientAfter;
}

// Wirkungen der Beuteverteilung auf einen Helden im Raid: { damageDone, damageTaken }
// (motiviert nach einem eigenen Item, ungeduldig nach zu oft leer ausgegangen, sonst 0)
// extraMotivation = zusätzlicher Schaden für Motivierte (Forschung "Beuteruhm")
export function getLootMoraleEffects(hero, extraMotivation = 0) {
  const rules = RAID_RULES.lootCouncil;
  if (hero.lootMotivated) {
    return { damageDone: rules.motivated.damageDone + extraMotivation, damageTaken: rules.motivated.damageTaken };
  }
  if (isLootImpatient(hero)) {
    return { damageDone: rules.impatient.damageDone, damageTaken: rules.impatient.damageTaken };
  }
  return { damageDone: 0, damageTaken: 0 };
}

// Nimmt den Eintrag aus der wartenden Beute. Alle, die es gewollt hätten (außer receiverId), gehen leer aus.
// Gibt das Item zurück.
export function takeRaidLoot(guild, entry, receiverId) {
  for (const wanter of getLootWanters(guild, entry)) {
    if (wanter.hero.id !== receiverId) {
      wanter.hero.lootPassedOver++;
    }
  }
  guild.raidLoot = guild.raidLoot.filter((other) => other !== entry);
  return entry.item;
}

// Der Held hat ein Raid-Item bekommen: zufrieden und motiviert für den nächsten Raid-Tag
export function rewardReceiver(hero) {
  hero.lootPassedOver = 0;
  hero.lootMotivated = true;
}
