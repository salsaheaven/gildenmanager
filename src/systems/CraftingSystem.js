// ============================================================
// CRAFTINGSYSTEM – Verbessern von Items (+1 bis +10), kostet nur Gold
// Die Zahlen stehen in data/crafting.js. Der Zufall (Erfolg ab +6) läuft über Random.
// (Zerlegen gibt es seit 2026-11-30 nicht mehr: Schrott wird verkauft.)
// ============================================================

import { getResearchEffect } from './ResearchSystem.js';
import { UPGRADE_RULES } from '../data/crafting.js';

// Kann das Item noch verbessert werden?
export function canBeUpgraded(item) {
  return item.upgradeLevel < UPGRADE_RULES.maxLevel;
}

// Was kostet die nächste Stufe, und wie sicher klappt sie?
// chanceBonus = zusätzliche Chance durch Schmiede und Forschung (z.B. 0.05), höchstens bis 100 %
// costFactor = Änderung der Gold-Kosten durch Forschung (−0.2 = 20 % billiger)
// Ab +6 kommt Extra-Gold dazu (siehe UPGRADE_RULES).
// Gibt { targetLevel, gold, chance } zurück (oder null, wenn schon +10).
export function getUpgradeCost(item, chanceBonus = 0, costFactor = 0) {
  if (!canBeUpgraded(item)) {
    return null;
  }
  const targetLevel = item.upgradeLevel + 1;
  let extraGold = 0;
  if (targetLevel >= UPGRADE_RULES.extraGoldFromLevel) {
    extraGold = (targetLevel - UPGRADE_RULES.extraGoldFromLevel + 1) * UPGRADE_RULES.extraGoldPerLevel;
  }
  return {
    targetLevel: targetLevel,
    gold: Math.round((UPGRADE_RULES.goldPerLevel * targetLevel + extraGold) * (1 + costFactor)),
    chance: Math.min(1, (UPGRADE_RULES.successChance[targetLevel] || 1) + chanceBonus),
  };
}

// Kosten und Chance für diese Gilde: mit Schmiede (Gildenhalle) und Forschung (Feinschmiedekunst, Sparsames Schmieden)
export function getGuildUpgradeCost(guild, item) {
  const chanceBonus = guild.hall.getEffect('upgradeChanceBonus', 0) + getResearchEffect(guild, 'upgradeChanceBonus');
  return getUpgradeCost(item, chanceBonus, getResearchEffect(guild, 'upgradeCostFactor'));
}

// Hat die Gilde genug Gold dafür?
export function canAffordUpgrade(guild, cost) {
  return guild.canAfford(cost.gold);
}

// Versucht die nächste Stufe. Das Gold wird immer verbraucht.
// Gibt 'success', 'failed', 'maxLevel' oder 'notEnough' zurück.
export function upgradeItem(guild, item, random) {
  const cost = getGuildUpgradeCost(guild, item);
  if (cost === null) {
    return 'maxLevel';
  }
  if (!canAffordUpgrade(guild, cost)) {
    return 'notEnough';
  }
  guild.spendGold(cost.gold);
  if (cost.chance < 1 && random.next() >= cost.chance) {
    return 'failed';
  }
  item.upgradeLevel = cost.targetLevel;
  return 'success';
}
