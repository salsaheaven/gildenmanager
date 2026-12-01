// ============================================================
// HEROTASKSYSTEM – erledigt bei "Tag beenden" die Aufgaben der Helden, die nicht kämpfen,
// und bezahlt den Sold aller Helden.
//   Training        = EP ohne Risiko, kostet Gold (fehlt das Gold, fällt es aus)
//   Gold verdienen  = bringt etwa den eigenen Sold
//   Ausruhen        = nichts
// Die Zahlen stehen in data/heroTasks.js (TASK_RULES) und data/heroRarities.js (Sold).
// ============================================================

import { TASK_RULES } from '../data/heroTasks.js';
import { EXPERIENCE } from '../data/experience.js';
import { HERO_RARITIES } from '../data/heroRarities.js';

// EP für einen Tag Training: ein Anteil der EP eines Bosskampfs auf dem Level des Helden.
// guild = freiwillig, dann zählt die Trainingshalle mit
export function getTrainingXp(hero, guild = null) {
  const levelFactor = 1 + (hero.level - 1) * EXPERIENCE.xpGrowthPerDungeonLevel;
  const hallBonus = guild ? guild.hall.getEffect('trainingXpBonus', 0) : 0;
  return Math.round(EXPERIENCE.encounterXp.boss * levelFactor * TASK_RULES.trainingXpShareOfBoss * (1 + hallBonus));
}

// Was kostet ein Tag Training? (die Trainingshalle macht es billiger)
export function getTrainingCost(guild) {
  return Math.round(TASK_RULES.trainingCost * guild.hall.getEffect('trainingCostFactor', 1));
}

// Wie viel Gold verdient dieser Held an einem Tag mit "Gold verdienen"? (etwa sein Sold)
export function getGoldJobEarning(hero) {
  return Math.round(HERO_RARITIES[hero.rarityId].dailyWage * TASK_RULES.goldJobShareOfWage);
}

// Erledigt die Aufgaben. entries = [{ hero, taskId }] (nur Helden, die heute nicht kämpfen und nicht verletzt sind)
// random = Zufall des Spiels. Gibt pro Held ein Ergebnis zurück:
//   { heroId, name, taskId, xp, gold, levelsGained, newLevel, skipped }
//   gold = mit "Gold verdienen" verdientes Gold (sonst 0)
//   skipped = Grund, warum die Aufgabe ausfiel (z.B. 'noGold'), sonst null
export function resolveHeroTasks(guild, entries, random) {
  const results = [];
  for (const entry of entries) {
    const hero = entry.hero;
    const result = {
      heroId: hero.id, name: hero.name, taskId: entry.taskId,
      xp: 0, gold: 0, levelsGained: 0, newLevel: hero.level, skipped: null,
    };

    if (entry.taskId === 'training') {
      if (guild.spendGold(getTrainingCost(guild))) {
        result.xp = getTrainingXp(hero, guild);
        result.levelsGained = hero.addXp(result.xp);
        result.newLevel = hero.level;
      } else {
        result.skipped = 'noGold';
      }
    } else if (entry.taskId === 'goldJob') {
      result.gold = getGoldJobEarning(hero);
      guild.addGold(result.gold);
    }
    results.push(result);
  }
  return results;
}

// Sold aller Helden für einen Tag
export function getDailyWages(guild) {
  return guild.heroes.reduce((sum, hero) => sum + HERO_RARITIES[hero.rarityId].dailyWage, 0);
}

// Bezahlt den Sold, Held für Held in der Reihenfolge der Heldenliste.
// Wer nichts bekommt, ist unzufrieden (unpaidDays steigt); wer bezahlt wird, ist wieder zufrieden.
// Niemand verlässt deshalb die Gilde. Gibt { total, paid, unpaidNames } zurück.
export function payWages(guild) {
  const total = getDailyWages(guild);
  let paid = 0;
  const unpaidNames = [];
  for (const hero of guild.heroes) {
    const wage = HERO_RARITIES[hero.rarityId].dailyWage;
    if (guild.spendGold(wage)) {
      paid += wage;
      hero.unpaidDays = 0;
    } else {
      hero.unpaidDays++;
      unpaidNames.push(hero.name);
    }
  }
  return { total, paid, unpaidNames };
}
