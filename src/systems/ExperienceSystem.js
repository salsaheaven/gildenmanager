// ============================================================
// EXPERIENCESYSTEM – verteilt nach einem Run Erfahrung und Verletzungen
// Die Zahlen stehen in data/experience.js.
//
// Ablauf für jeden Helden der Gruppe:
//   1. EP für alle gewonnenen Begegnungen (höhere Dungeon-Stufe = mehr EP)
//   2. weniger EP, wenn der Held über der Stufe des Dungeons liegt
//   3. doppelte EP (Aufhol-Erfahrung), wenn er weit unter den besten Helden der Gilde liegt
//   4. Wer gefallen ist, wird verletzt
// ============================================================

import { getResearchEffect } from './ResearchSystem.js';
import { EXPERIENCE, INJURIES, getXpForNextLevel } from '../data/experience.js';
import { SCALING } from '../data/scaling.js';

// EP für die ganze Gruppe aus einem Run (bevor sie pro Held angepasst werden)
// result  = Ergebnis von simulateRun, dungeon = Dungeon-Daten
export function calculateRunXp(result, dungeon) {
  const levelFactor = 1 + (dungeon.level - 1) * EXPERIENCE.xpGrowthPerDungeonLevel;
  let xp = 0;
  for (let i = 0; i < result.encounters.length; i++) {
    if (result.encounters[i].outcome === 'victory') {
      const type = dungeon.encounters[i].type;
      xp += EXPERIENCE.encounterXp[type] * levelFactor;
    }
  }
  return Math.round(xp);
}

// Durchschnittslevel der stärksten Helden der Gilde (Maßstab für die Aufhol-Erfahrung)
export function getTopHeroAverageLevel(guild) {
  const levels = guild.heroes.map((hero) => hero.level);
  levels.sort((a, b) => b - a);
  const top = levels.slice(0, EXPERIENCE.catchUpTopHeroes);
  if (top.length === 0) {
    return 1;
  }
  return top.reduce((sum, level) => sum + level, 0) / top.length;
}

// Bekommt dieser Held Aufhol-Erfahrung?
export function getsCatchUpXp(hero, guild) {
  return hero.level <= getTopHeroAverageLevel(guild) - EXPERIENCE.catchUpLevelGap;
}

// Faktor auf die EP für einen Helden (Abzug für zu leichte Dungeons, Aufhol-Bonus, Forschung "Kampfchroniken")
export function getHeroXpFactor(hero, dungeon, guild) {
  let factor = 1 + getResearchEffect(guild, 'xpBonus');
  const levelsAbove = hero.level - dungeon.level - EXPERIENCE.overLevelGrace;
  if (levelsAbove > 0) {
    factor = Math.max(EXPERIENCE.minOverLevelFactor, 1 - levelsAbove * EXPERIENCE.overLevelPenaltyPerLevel);
  }
  if (getsCatchUpXp(hero, guild)) {
    factor = factor * EXPERIENCE.catchUpMultiplier;
  }
  return factor;
}

// Verteilt EP und Verletzungen an die echten Helden der Gilde.
// random = Zufall des Spiels (fürs Lazarett: Mit etwas Glück wird ein Gefallener gar nicht verletzt)
// Gibt pro Held zurück: { heroId, name, xp, levelsGained, newLevel, catchUp, injured, savedByInfirmary,
//   levelBefore, xpBefore, xpAfter } (der alte und neue EP-Stand sind für den EP-Balken im Tagesabschluss)
export function applyRunResults(guild, result, dungeon, random) {
  const injuryAvoidChance = guild.hall.getEffect('injuryAvoidChance', 0);
  const groupXp = calculateRunXp(result, dungeon);
  const outcomes = [];

  for (const heroResult of result.heroes) {
    const hero = guild.findHero(heroResult.heroId);
    if (!hero) {
      continue;
    }
    // Erst den Faktor bestimmen, dann EP geben (sonst zählt das neue Level schon mit)
    const catchUp = getsCatchUpXp(hero, guild);
    const xp = Math.round(groupXp * getHeroXpFactor(hero, dungeon, guild));
    const levelBefore = hero.level;
    const xpBefore = hero.xp;
    const levelsGained = hero.addXp(xp);

    let injured = !heroResult.alive;
    let savedByInfirmary = false;
    if (injured && injuryAvoidChance > 0 && random.next() < injuryAvoidChance) {
      injured = false;
      savedByInfirmary = true;
    }
    if (injured) {
      // Forschung "Feldscher-Handbuch": Verletzungen dauern kürzer (mindestens 1 Tag)
      hero.injuryDays = Math.max(1, INJURIES.injuryDays - getResearchEffect(guild, 'injuryDaysReduction'));
    }

    outcomes.push({
      heroId: hero.id,
      name: hero.name,
      xp: xp,
      levelsGained: levelsGained,
      newLevel: hero.level,
      catchUp: catchUp,
      injured: injured,
      savedByInfirmary: savedByInfirmary,
      levelBefore: levelBefore,
      xpBefore: xpBefore,
      xpAfter: hero.xp,
    });
  }
  return outcomes;
}

// Wie füllt sich der EP-Balken eines Helden im Tagesabschluss? Gibt die Abschnitte in Reihenfolge zurück:
//   [{ level, from, to, levelUp }]  from/to = Füllstand von 0 bis 1 auf diesem Level,
//   levelUp = true: Der Balken läuft voll, dann kommt "Level Up!" und er beginnt beim nächsten Abschnitt von vorn.
// Beispiel: Level 3 mit 80 % → +50 % EP → [{ level: 3, from: 0.8, to: 1, levelUp: true }, { level: 4, from: 0, to: 0.3 }]
// heroResult = ein Eintrag aus applyRunResults. Fehlt der alte Stand (alter Bericht), gibt es nur den neuen Stand.
export function getXpBarSteps(heroResult) {
  const newLevel = heroResult.newLevel;
  const fillAt = (level, xp) => (level >= SCALING.maxLevel ? 1 : Math.min(1, xp / getXpForNextLevel(level)));
  if (heroResult.levelBefore === undefined || heroResult.xpBefore === undefined) {
    const fill = fillAt(newLevel, heroResult.xpAfter || 0);
    return [{ level: newLevel, from: fill, to: fill, levelUp: false }];
  }
  const steps = [];
  let level = heroResult.levelBefore;
  let from = fillAt(level, heroResult.xpBefore);
  // Für jedes gewonnene Level läuft der Balken einmal voll
  while (level < newLevel) {
    steps.push({ level: level, from: from, to: 1, levelUp: true });
    level++;
    from = 0;
  }
  steps.push({ level: newLevel, from: from, to: fillAt(newLevel, heroResult.xpAfter), levelUp: false });
  return steps;
}
