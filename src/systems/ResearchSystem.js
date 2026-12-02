// ============================================================
// RESEARCHSYSTEM – Forschung im Gildenarchiv: starten, Forschungstag bei "Tag beenden", Wirkungen
// Inhalte und Zahlen: data/research.js. Stand der Gilde: entities/Research.js (guild.research).
//   - Immer nur eine Forschung gleichzeitig. Das Gold wird beim Start bezahlt.
//   - Stufe 2 eines Zweigs braucht ein Projekt aus Stufe 1, die Meisterschaft braucht Stufe 2.
//   - Umentscheiden: das andere Projekt derselben Stufe erforschen; fertig ersetzt es das alte.
//   - Meisterschaft: endlos wiederholbar, jede Stufe kostet baseCost × costGrowth^Stufe.
// ============================================================

import { RESEARCH_BRANCHES, getResearchBranch, findResearchProject } from '../data/research.js';
import { Research } from '../entities/Research.js';

// Was kostet die nächste Meisterschafts-Stufe dieses Zweigs?
export function getMasteryCost(guild, branchId) {
  const mastery = getResearchBranch(branchId).mastery;
  return Math.round(mastery.baseCost * Math.pow(mastery.costGrowth, guild.research.getMasteryLevel(branchId)));
}

// Darf dieses Projekt erforscht werden? Gibt 'ok' oder einen Grund zurück:
// 'unknown', 'busy' (schon eine Forschung), 'done' (schon erforscht), 'locked' (Stufe davor fehlt), 'notEnough' (Gold)
export function canStartProject(guild, projectId) {
  const found = findResearchProject(projectId);
  if (!found) {
    return 'unknown';
  }
  const research = guild.research;
  if (research.current !== null) {
    return 'busy';
  }
  if (research.getChosen(found.branch.id, found.tierIndex) === projectId) {
    return 'done';
  }
  if (found.tierIndex > 0 && research.getChosen(found.branch.id, found.tierIndex - 1) === null) {
    return 'locked';
  }
  if (!guild.canAfford(found.project.cost)) {
    return 'notEnough';
  }
  return 'ok';
}

// Startet ein Projekt (bezahlt sofort). Gibt 'ok' oder den Grund aus canStartProject zurück.
export function startProject(guild, projectId) {
  const check = canStartProject(guild, projectId);
  if (check !== 'ok') {
    return check;
  }
  const found = findResearchProject(projectId);
  guild.spendGold(found.project.cost);
  guild.research.current = { branchId: found.branch.id, tierIndex: found.tierIndex, projectId: projectId, daysLeft: found.project.days };
  return 'ok';
}

// Darf die nächste Meisterschafts-Stufe erforscht werden? 'ok', 'busy', 'locked' (letzte Stufe fehlt) oder 'notEnough'
export function canStartMastery(guild, branchId) {
  const branch = getResearchBranch(branchId);
  if (guild.research.current !== null) {
    return 'busy';
  }
  if (guild.research.getChosen(branchId, branch.tiers.length - 1) === null) {
    return 'locked';
  }
  if (!guild.canAfford(getMasteryCost(guild, branchId))) {
    return 'notEnough';
  }
  return 'ok';
}

// Startet die nächste Meisterschafts-Stufe (bezahlt sofort)
export function startMastery(guild, branchId) {
  const check = canStartMastery(guild, branchId);
  if (check !== 'ok') {
    return check;
  }
  guild.spendGold(getMasteryCost(guild, branchId));
  guild.research.current = { branchId: branchId, mastery: true, daysLeft: getResearchBranch(branchId).mastery.days };
  return 'ok';
}

// Ein Forschungstag (bei "Tag beenden"). Gibt zurück, was fertig geworden ist, sonst null:
// { branchId, projectId } bzw. { branchId, mastery: true, level }
export function advanceResearch(guild) {
  const research = guild.research;
  const current = research.current;
  if (current === null) {
    return null;
  }
  current.daysLeft--;
  if (current.daysLeft > 0) {
    return null;
  }
  research.current = null;
  if (current.mastery) {
    research.masteryLevels[current.branchId] = research.getMasteryLevel(current.branchId) + 1;
    return { branchId: current.branchId, mastery: true, level: research.masteryLevels[current.branchId] };
  }
  research.chosen[Research.slotKey(current.branchId, current.tierIndex)] = current.projectId;
  return { branchId: current.branchId, projectId: current.projectId };
}

// Summe einer Wirkung über alle erforschten Projekte und Meisterschafts-Stufen, z.B. getResearchEffect(guild, 'xpBonus')
export function getResearchEffect(guild, fieldName) {
  let total = 0;
  for (const branch of RESEARCH_BRANCHES) {
    branch.tiers.forEach((tier, tierIndex) => {
      const chosenId = guild.research.getChosen(branch.id, tierIndex);
      const project = tier.find((entry) => entry.id === chosenId);
      if (project && project.effects[fieldName]) {
        total += project.effects[fieldName];
      }
    });
    const perLevel = branch.mastery.effectsPerLevel[fieldName] || 0;
    total += perLevel * guild.research.getMasteryLevel(branch.id);
  }
  return total;
}

// Kampf-Wirkungen der Forschung für einen Dungeon-Run: { damageDone, damageTaken }
export function getDungeonResearchBonus(guild) {
  return {
    damageDone: getResearchEffect(guild, 'dungeonDamageDone'),
    damageTaken: getResearchEffect(guild, 'dungeonDamageTaken'),
  };
}

// Kampf-Wirkungen der Forschung für einen Raid-Tag:
// { damageDone, damageTaken, determinationBonus, lootMotivationBonus, veilFactor }
export function getRaidResearchBonus(guild) {
  return {
    damageDone: getResearchEffect(guild, 'raidDamageDone'),
    damageTaken: getResearchEffect(guild, 'raidDamageTaken'),
    determinationBonus: getResearchEffect(guild, 'determinationBonus'),
    lootMotivationBonus: getResearchEffect(guild, 'lootMotivationBonus'),
    veilFactor: getResearchEffect(guild, 'veilFactor'),
  };
}
