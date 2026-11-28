// ============================================================
// STANDINGGROUPS – Regeln für stehende Gruppen
//   - Name: der erste freie aus GROUP_NAMES ("Gruppe A", "Gruppe B" …)
//   - Wer fehlt heute? Mitglieder, die verletzt sind (ihr Platz bleibt leer)
//   - Ersatz: ein freier Held derselben Position, der höchste Level zuerst (nur für heute)
//   - Vorräte: so viele der gewohnten Vorräte, wie die Vorratskammer hergibt
//   - Sicherheit: Kann die Gruppe heute sicher losziehen? (Tank/Heiler da, genug Helden, siehe GROUP_SAFETY)
// Das Einplanen selbst macht Game (planStandingGroups, jeden Morgen).
// ============================================================

import { t } from '../core/Language.js';
import { GROUP_NAMES, GROUP_SAFETY, getPositionId } from '../data/groupRules.js';

// Erster freier Gruppenname
export function getFreeGroupName(guild) {
  const used = guild.standingGroups.map((group) => group.name);
  const free = GROUP_NAMES.find((name) => !used.includes(name));
  return free || t('logic.groupNumber', { number: guild.standingGroups.length + 1 });
}

// Mitglieder, die heute ausfallen, weil sie verletzt sind: [{ hero, positionId }]
export function getMissingMembers(guild, group) {
  const missing = [];
  for (const heroId of group.heroIds) {
    const hero = guild.findHero(heroId);
    if (hero && hero.isInjured()) {
      missing.push({ hero, positionId: getPositionId(hero.getClass()) });
    }
  }
  return missing;
}

// Ein freier Held derselben Position (nicht verletzt, heute nicht eingeplant), höchster Level zuerst. Sonst null.
export function findSubstitute(guild, positionId) {
  const candidates = guild.heroes.filter((hero) =>
    getPositionId(hero.getClass()) === positionId && !hero.isInjured() && !guild.isHeroBusy(hero.id));
  candidates.sort((a, b) => b.level - a.level);
  return candidates[0] || null;
}

// Sicherheits-Prüfung vor dem Losziehen (siehe GROUP_SAFETY in data/groupRules.js).
// heroIds = wer heute mitgehen würde (feste Mitglieder und Ersatz).
// Gibt null zurück, wenn alles passt, sonst den Grund, warum die Gruppe besser aussetzt:
//   { id: 'injured', positionId }  = z.B. der Tank ist verletzt und es gibt keinen Ersatz
//   { id: 'missing', positionId }  = der Tank fehlt aus einem anderen Grund (z.B. schon anders eingeplant)
//   { id: 'tooFew', count }        = nur so wenige Helden könnten mitgehen
export function getSafetyProblem(guild, group, heroIds) {
  const fixedHeroes = group.heroIds.map((heroId) => guild.findHero(heroId)).filter((hero) => hero);
  const goingPositions = heroIds.map((heroId) => getPositionId(guild.findHero(heroId).getClass()));
  for (const positionId of GROUP_SAFETY.requiredPositions) {
    // Nur Positionen, die die Gruppe in ihrer festen Aufstellung hat
    const fixedOfPosition = fixedHeroes.filter((hero) => getPositionId(hero.getClass()) === positionId);
    if (fixedOfPosition.length === 0 || goingPositions.includes(positionId)) {
      continue;
    }
    const injured = fixedOfPosition.some((hero) => hero.isInjured());
    return { id: injured ? 'injured' : 'missing', positionId };
  }
  if (heroIds.length < GROUP_SAFETY.minHeroes) {
    return { id: 'tooFew', count: heroIds.length };
  }
  return null;
}

// Die gewohnten Vorräte, soweit die Vorratskammer sie hergibt (z.B. nur 1 von 2 Heiltränken)
export function getAvailableSupplies(guild, supplies) {
  const available = [];
  const counted = {};
  for (const supplyId of supplies) {
    counted[supplyId] = (counted[supplyId] || 0) + 1;
    if (counted[supplyId] <= guild.countSupply(supplyId)) {
      available.push(supplyId);
    }
  }
  return available;
}
