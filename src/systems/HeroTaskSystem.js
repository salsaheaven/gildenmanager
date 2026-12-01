// ============================================================
// HEROTASKSYSTEM – erledigt bei "Tag beenden" die Aufgaben der Helden, die nicht kämpfen,
// und bezahlt den Sold aller Helden.
//   Training        = EP ohne Risiko, kostet Gold (fehlt das Gold, fällt es aus)
//   Gold verdienen  = bringt etwa den eigenen Sold
//   Erkunden        = deckt den nächsten Boss des Dungeons auf und bereitet die nächsten Runs dort vor.
//                     Ist der Dungeon danach ganz erkundet, wechselt die Aufgabe für morgen von selbst zum nächsten
//                     offenen, nicht ganz erkundeten Dungeon (oder auf Training bzw. Ausruhen, wenn alles bekannt ist).
//   Ausruhen        = nichts
// Die Zahlen stehen in data/heroTasks.js (TASK_RULES) und data/heroRarities.js (Sold).
// ============================================================

import { TASK_RULES } from '../data/heroTasks.js';
import { revealNextPart, getKnowledgeLevel, findNextScoutingDungeon } from './DungeonKnowledge.js';
import { getDungeon } from '../data/dungeons.js';
import { t } from '../core/Language.js';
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
//   { heroId, name, taskId, xp, gold, levelsGained, newLevel, scoutedDungeonId, revealedBossId, skipped }
//   gold = mit "Gold verdienen" verdientes Gold (sonst 0)
//   revealedBossId = beim Erkunden neu aufgedeckter Boss (null, wenn schon alles bekannt war)
//   skipped = Grund, warum die Aufgabe ausfiel (z.B. 'noGold'), sonst null
//   nextTask = beim Erkunden: neue Aufgabe ab morgen, wenn der Dungeon jetzt ganz erkundet ist
//              ({ taskId, dungeonId }, sonst null); note = der Hinweis dazu in Worten (sonst null)
export function resolveHeroTasks(guild, entries, random) {
  const results = [];
  for (const entry of entries) {
    const hero = entry.hero;
    const result = {
      heroId: hero.id, name: hero.name, taskId: entry.taskId,
      xp: 0, gold: 0, levelsGained: 0, newLevel: hero.level, scoutedDungeonId: null, revealedBossId: null,
      skipped: null, nextTask: null, note: null,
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
    } else if (entry.taskId === 'scouting') {
      const dungeonId = hero.task.dungeonId;
      if (dungeonId) {
        // Deckt den nächsten Boss auf (mehrere Erkunder am selben Tag decken mehrere auf)
        result.revealedBossId = revealNextPart(guild, dungeonId);
        // Ohne Kartenraum hält die Vorbereitung 1 Kampftag, mit Kartenraum länger
        guild.scoutedDungeons[dungeonId] = guild.hall.getEffect('scoutingRunDays', 1);
        result.scoutedDungeonId = dungeonId;
        // Ganz erkundet? Dann morgen woanders weiter, statt Tage zu vergeuden
        if (getKnowledgeLevel(guild, dungeonId) === 'full') {
          switchScoutingTask(guild, hero, result);
        }
      } else {
        result.skipped = 'noDungeon';
      }
    }
    results.push(result);
  }
  return results;
}

// Der Dungeon des Erkunders ist ganz erkundet: Die Aufgabe wechselt zum nächsten offenen, nicht ganz
// erkundeten Dungeon. Ist alles bekannt, trainiert er (oder ruht sich aus, wenn das Gold für den Trainer fehlt).
// Schreibt die neue Aufgabe und den Hinweis in result (nextTask, note).
function switchScoutingTask(guild, hero, result) {
  const nextDungeonId = findNextScoutingDungeon(guild);
  if (nextDungeonId) {
    hero.task = { taskId: 'scouting', dungeonId: nextDungeonId };
    result.note = t('dayEnd.scoutingNext', { name: hero.name, dungeon: getDungeon(nextDungeonId).name });
  } else if (guild.canAfford(getTrainingCost(guild))) {
    hero.task = { taskId: 'training', dungeonId: null };
    result.note = t('dayEnd.scoutingAllKnownTraining', { name: hero.name });
  } else {
    hero.task = { taskId: 'rest', dungeonId: null };
    result.note = t('dayEnd.scoutingAllKnownRest', { name: hero.name });
  }
  result.nextTask = { taskId: hero.task.taskId, dungeonId: hero.task.dungeonId };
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
