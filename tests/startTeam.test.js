// Tests für die Starttruppe, die gestrichenen Aufgaben und Erkunden für mehrere Gruppen (M3, Schritt 1).

import { describe, it, expect } from 'vitest';
import { START_TEAM_CLASSES, START_TEAM_RULES } from '../src/data/startTeam.js';
import { getHeroClass } from '../src/data/heroClasses.js';
import { Game } from '../src/core/Game.js';
import { estimateRunChances } from '../src/systems/combat/ChanceEstimator.js';

// Paladin (Platte), Schurke (Leder), Magier (Stoff), Barde (Stoff), Druide (Leder)
const GOOD_TEAM = ['paladin', 'rogue', 'mage', 'bard', 'druid'];

describe('Starttruppe', () => {
  it('feste Truppe: 5 Klassen, alle Rüstungsarten', () => {
    expect(START_TEAM_CLASSES).toHaveLength(5);
    const armorTypes = START_TEAM_CLASSES.map((classId) => getHeroClass(classId).armorType);
    for (const armorType of START_TEAM_RULES.requiredArmorTypes) {
      expect(armorTypes, armorType).toContain(armorType);
    }
  });

  it('schafft die Bärenhöhle ohne Ausrüstung meistens (Verletzte sind in Ordnung)', () => {
    const game = new Game(23);
    game.foundGuild('');
    const chances = estimateRunChances({ heroes: game.guild.heroes, dungeonId: 'bearCave', retreatRuleId: 'never', count: 60 });
    expect(chances.winRate).toBeGreaterThanOrEqual(0.8);
  });

  it('foundGuild: die 5 grünen Start-Helden, Name, nur einmal; wird gespeichert', () => {
    const game = new Game(21);
    expect(game.guild.founded).toBe(false);
    expect(game.foundGuild('  Die Eisernen  ')).toBe('ok');
    expect(game.guild.name).toBe('Die Eisernen');
    expect(game.guild.heroes.map((hero) => hero.classId)).toEqual(START_TEAM_CLASSES);
    for (const hero of game.guild.heroes) {
      expect(hero.rarityId).toBe(START_TEAM_RULES.rarityId);
      expect(hero.level).toBe(1);
    }
    expect(game.foundGuild('Nochmal')).toBe('alreadyFounded');

    const loaded = Game.fromSaveData(JSON.parse(JSON.stringify(game.toSaveData())));
    expect(loaded.guild.founded).toBe(true);
    expect(loaded.guild.heroes).toHaveLength(5);
  });

  it('ohne Namen gibt es den Standardnamen', () => {
    const game = new Game(22);
    game.foundGuild('   ');
    expect(game.guild.name).toBe(START_TEAM_RULES.defaultGuildName);
  });
});

describe('Gestrichene Aufgaben (2026-11-29)', () => {
  it('"Aufträge erledigen" und "Rohstoffe sammeln" gibt es nicht mehr', () => {
    const game = new Game(23);
    game.foundGuild('', GOOD_TEAM);
    const hero = game.guild.heroes[0];
    expect(game.setHeroTask(hero.id, 'jobs')).toBe('notChoosable');
    expect(game.setHeroTask(hero.id, 'gatherRaw')).toBe('notChoosable');
  });
});

describe('Erkunden mit mehreren Gruppen', () => {
  it('eine Erkundung gilt für alle Gruppen eines Tages im selben Dungeon, danach ist sie verbraucht', () => {
    const game = new Game(26);
    game.guild.gold = 100000;
    while (game.guild.heroes.length < 8) {
      if (game.guild.candidates.length === 0) {
        game.refreshCandidates();
      }
      game.hireHero(game.guild.candidates[0].id);
    }
    const ids = game.guild.heroes.map((hero) => hero.id);
    game.guild.scoutedDungeons.bearCave = 1;
    game.guild.dungeonKnowledge.bearCave = 1; // Vorteil gibt es nur mit Wissen
    expect(game.startExpedition('bearCave', ids.slice(0, 4), 'never')).toBe('ok');
    expect(game.startExpedition('bearCave', ids.slice(4, 8), 'never')).toBe('ok');
    const reports = game.endDay();
    expect(reports).toHaveLength(2);
    expect(reports.every((report) => report.scouted)).toBe(true);
    expect(game.isDungeonScouted('bearCave')).toBe(false);
  });
});

describe('Klassen der Starttruppe', () => {
  it('die Beispiel-Truppe deckt Platte, Leder und Stoff ab', () => {
    const armorTypes = new Set(GOOD_TEAM.map((classId) => getHeroClass(classId).armorType));
    expect([...armorTypes].sort()).toEqual(['cloth', 'leather', 'plate']);
  });
});
