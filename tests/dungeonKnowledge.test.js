// Tests für Dungeonwissen durch Erkunden (UI-Neubau Schritt 4).

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { getDungeon } from '../src/data/dungeons.js';
import { analyzeRun } from '../src/systems/combat/DefeatAnalysis.js';
import { UNKNOWN_CAUSE } from '../src/data/defeatCauses.js';
import { revealDefeatedBosses } from '../src/systems/DungeonKnowledge.js';

const START_TEAM = ['paladin', 'rogue', 'mage', 'bard', 'druid'];

function foundedGame() {
  const game = new Game(21);
  game.foundGuild('', START_TEAM);
  return game;
}


describe('Dungeonwissen', () => {
  it('am Anfang unbekannt, Erkunden deckt Boss für Boss auf', () => {
    const game = foundedGame();
    const dungeon = getDungeon('sunTemple'); // 2 Bosse: "Stück für Stück"
    expect(game.getDungeonKnowledge(dungeon.id)).toEqual({ known: 0, total: 2, level: 'none' });
    expect(game.getKnownDamageTypes(dungeon.id)).toEqual([]);

    game.guild.dungeonKnowledge[dungeon.id] = 1;
    expect(game.getDungeonKnowledge(dungeon.id).level).toBe('partial');
    const firstBoss = dungeon.encounters.findIndex((encounter) => encounter.type === 'boss');
    const lastBoss = dungeon.encounters.length - 1;
    expect(game.isEncounterKnown(dungeon.id, 0)).toBe(true);
    expect(game.isEncounterKnown(dungeon.id, firstBoss)).toBe(true);
    expect(game.isEncounterKnown(dungeon.id, lastBoss)).toBe(false);

    game.guild.dungeonKnowledge[dungeon.id] = 2;
    expect(game.getDungeonKnowledge(dungeon.id).level).toBe('full');
  });

  it('die Aufgabe Erkunden deckt auf und bereitet vor, der Vorteil hängt vom Wissen ab', () => {
    const game = foundedGame();
    const hero = game.guild.heroes[0];
    game.setHeroTask(hero.id, 'scouting', 'bearCave');
    expect(game.getScoutingLevel('bearCave')).toBe(null);
    game.endDay();
    expect(game.lastDaySummary.tasks.find((task) => task.heroId === hero.id).revealedBossId).toBe('grimfang');
    expect(game.getDungeonKnowledge('bearCave').level).toBe('full');
    expect(game.getScoutingLevel('bearCave')).toBe('full');
    // Ganz erkundet: Die Aufgabe wechselt von selbst (hier kein weiterer Dungeon offen → Training)
    expect(hero.task.taskId).toBe('training');
    // Absichtlich nochmal erkunden: nichts Neues, aber wieder vorbereitet
    game.setHeroTask(hero.id, 'scouting', 'bearCave');
    game.endDay();
    expect(game.lastDaySummary.tasks.find((task) => task.heroId === hero.id).taskId).toBe('scouting');
    expect(game.lastDaySummary.tasks.find((task) => task.heroId === hero.id).revealedBossId).toBe(null);
    expect(game.isDungeonScouted('bearCave')).toBe(true);
  });

  it('„Woran es lag“ bleibt bei unerkundeten Mechaniken vage', () => {
    const fakeRun = {
      outcome: 'defeat',
      heroes: [],
      encounters: [{
        causes: {
          damageBySource: [
            { key: 'mechanic:Zermalmender Prankenhieb', name: 'Zermalmender Prankenhieb', type: 'mechanic', hint: 'Geheim', damage: 100 },
            { key: 'attack:grimfang', name: 'Angriffe von Grimmzahn', type: 'attack', damage: 50 },
          ],
          missedInterrupts: { 'Zermalmender Prankenhieb': 2 },
          outOfMana: [],
        },
      }],
    };
    const vague = analyzeRun(fakeRun, ['Zermalmender Prankenhieb']);
    expect(vague.causes[0].name).toBe(UNKNOWN_CAUSE.name);
    expect(vague.tip).toBe(UNKNOWN_CAUSE.tip);
    expect(vague.notes[0]).not.toContain('Prankenhieb');

    const known = analyzeRun(fakeRun, []);
    expect(known.causes[0].name).toBe('Zermalmender Prankenhieb');
    expect(known.tip).toBe('Geheim');
  });
});

describe('Dungeonwissen ohne Erkunden und Wechsel der Erkundung (W4)', () => {
  it('ein besiegter Boss gilt als aufgedeckt', () => {
    const game = foundedGame();
    expect(game.getDungeonKnowledge('bearCave').level).toBe('none');
    const heroIds = game.guild.heroes.map((hero) => hero.id);
    // So lange in die Bärenhöhle, bis die Gruppe Grimmzahn einmal besiegt
    for (let day = 0; day < 10 && game.guild.getClears('bearCave') === 0; day++) {
      for (const hero of game.guild.heroes) {
        hero.injuryDays = 0;
      }
      game.startExpedition('bearCave', heroIds, 'never');
      game.endDay();
    }
    expect(game.guild.getClears('bearCave')).toBeGreaterThan(0);
    expect(game.getDungeonKnowledge('bearCave').level).toBe('full');
  });

  it('besiegte Bosse decken der Reihe nach auf, nie weniger als vorher', () => {
    const game = foundedGame();
    expect(revealDefeatedBosses(game.guild, 'sunTemple', 1)).toBe(1);
    expect(game.getDungeonKnowledge('sunTemple').known).toBe(1);
    expect(revealDefeatedBosses(game.guild, 'sunTemple', 0)).toBe(0);
    expect(game.getDungeonKnowledge('sunTemple').known).toBe(1);
    expect(revealDefeatedBosses(game.guild, 'sunTemple', 5)).toBe(1);
    expect(game.getDungeonKnowledge('sunTemple').level).toBe('full');
  });

  it('Erkunden wechselt zum nächsten offenen, nicht ganz erkundeten Dungeon', () => {
    const game = foundedGame();
    const hero = game.guild.heroes[0];
    game.guild.dungeonClears.bearCave = 1; // die Kapelle ist offen
    game.guild.dungeonKnowledge.bearCave = 1; // die Bärenhöhle ist schon ganz bekannt
    game.setHeroTask(hero.id, 'scouting', 'bearCave');
    game.endDay();
    const task = game.lastDaySummary.tasks.find((entry) => entry.heroId === hero.id);
    expect(task.nextTask).toEqual({ taskId: 'scouting', dungeonId: 'ruinedChapel' });
    expect(task.note).toContain(getDungeon('ruinedChapel').name);
    expect(hero.task).toEqual({ taskId: 'scouting', dungeonId: 'ruinedChapel' });
    // Der heutige Tag war trotzdem eine Vorbereitung für die Bärenhöhle
    expect(game.isDungeonScouted('bearCave')).toBe(true);
  });

  it('ist alles erkundet: Training, ohne Gold Ausruhen', () => {
    const game = foundedGame();
    const hero = game.guild.heroes[0];
    game.guild.dungeonKnowledge.bearCave = 1;
    game.guild.gold = 0;
    game.setHeroTask(hero.id, 'scouting', 'bearCave');
    game.endDay();
    expect(hero.task.taskId).toBe('rest');
    expect(game.lastDaySummary.tasks.find((entry) => entry.heroId === hero.id).note).toBeTruthy();
  });

  it('nicht ganz erkundet: die Aufgabe bleibt stehen', () => {
    const game = foundedGame();
    const hero = game.guild.heroes[0];
    game.guild.dungeonClears.bearCave = 1;
    game.guild.dungeonClears.ruinedChapel = 1;
    game.guild.dungeonClears.broodNests = 1;
    game.guild.dungeonClears.frostPeak = 1;
    game.guild.dungeonClears.witchMoor = 1;
    game.setHeroTask(hero.id, 'scouting', 'sunTemple'); // 2 Bosse: nach einem Tag erst halb erkundet
    game.endDay();
    expect(game.getDungeonKnowledge('sunTemple').level).toBe('partial');
    expect(hero.task).toEqual({ taskId: 'scouting', dungeonId: 'sunTemple' });
    expect(game.lastDaySummary.tasks.find((entry) => entry.heroId === hero.id).nextTask).toBe(null);
  });
});
