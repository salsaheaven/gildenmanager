// Tests für das Gildenarchiv (Forschung): Daten, Starten, Forschungstage, Umentscheiden, Meisterschaft, Wirkungen

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { RESEARCH_BRANCHES, findResearchProject } from '../src/data/research.js';
import { getResearchEffect, getMasteryCost } from '../src/systems/ResearchSystem.js';
import { getGuildUpgradeCost } from '../src/systems/CraftingSystem.js';
import { Item } from '../src/entities/Item.js';

const START_TEAM = ['paladin', 'rogue', 'mage', 'bard', 'druid'];

function richGame(seed = 5) {
  const game = new Game(seed);
  game.foundGuild('', START_TEAM);
  game.guild.gold = 100000;
  return game;
}

// Forscht ein Projekt fertig (Tage über "Tag beenden")
function research(game, projectId) {
  expect(game.startResearchProject(projectId)).toBe('ok');
  while (game.guild.research.current !== null) {
    game.endDay();
  }
}

describe('Forschungs-Daten', () => {
  it('3 Zweige, je 2 Stufen mit 2 Projekten, Meisterschaft; ids eindeutig, keine Gold-Einnahmen', () => {
    expect(RESEARCH_BRANCHES).toHaveLength(3);
    const ids = new Set();
    for (const branch of RESEARCH_BRANCHES) {
      expect(branch.tiers).toHaveLength(2);
      for (const tier of branch.tiers) {
        expect(tier).toHaveLength(2);
        for (const project of tier) {
          expect(ids.has(project.id)).toBe(false);
          ids.add(project.id);
          expect(project.cost).toBeGreaterThan(0);
          expect(project.days).toBeGreaterThan(0);
          expect(Object.keys(project.effects).length).toBeGreaterThan(0);
          expect(JSON.stringify(project.effects)).not.toMatch(/gold/i);
        }
      }
      expect(branch.mastery.costGrowth).toBeGreaterThan(1);
    }
  });
});

describe('Forschen', () => {
  it('kostet Gold, dauert Tage, nur eine gleichzeitig, Stufe 2 erst nach Stufe 1', () => {
    const game = richGame();
    expect(game.startResearchProject('assaultDrill')).toBe('locked');
    const gold = game.guild.gold;
    expect(game.startResearchProject('fieldSurgeon')).toBe('ok');
    expect(game.guild.gold).toBe(gold - findResearchProject('fieldSurgeon').project.cost);
    expect(game.startResearchProject('merchantNetwork')).toBe('busy');
    let days = 0;
    while (game.guild.research.current !== null) {
      game.endDay();
      days++;
    }
    expect(days).toBe(findResearchProject('fieldSurgeon').project.days);
    expect(game.lastDaySummary.finishedResearch).toEqual({ branchId: 'combat', projectId: 'fieldSurgeon' });
    expect(game.startResearchProject('fieldSurgeon')).toBe('done');
    expect(game.startResearchProject('assaultDrill')).toBe('ok');
  });

  it('Umentscheiden: das andere Projekt ersetzt das alte, Wirkung wechselt', () => {
    const game = richGame();
    research(game, 'fieldSurgeon');
    expect(getResearchEffect(game.guild, 'injuryDaysReduction')).toBe(1);
    research(game, 'battleChronicles');
    expect(getResearchEffect(game.guild, 'injuryDaysReduction')).toBe(0);
    expect(getResearchEffect(game.guild, 'xpBonus')).toBeCloseTo(0.15);
  });

  it('Meisterschaft: erst nach Stufe 2, endlos, jede Stufe teurer, Wirkung wächst', () => {
    const game = richGame();
    expect(game.startResearchMastery('raid')).toBe('locked');
    research(game, 'stubbornResolve');
    research(game, 'raidFormation');
    const first = getMasteryCost(game.guild, 'raid');
    expect(game.startResearchMastery('raid')).toBe('ok');
    while (game.guild.research.current !== null) {
      game.endDay();
    }
    expect(game.guild.research.getMasteryLevel('raid')).toBe(1);
    expect(getMasteryCost(game.guild, 'raid')).toBeGreaterThan(first);
    expect(getResearchEffect(game.guild, 'raidDamageDone')).toBeCloseTo(0.01);
    const loaded = Game.fromSaveData(JSON.parse(JSON.stringify(game.toSaveData())));
    expect(loaded.guild.research.getMasteryLevel('raid')).toBe(1);
    expect(loaded.guild.research.getChosen('raid', 1)).toBe('raidFormation');
  });
});

describe('Wirkungen', () => {
  it('Händlernetz senkt Preise, Sparsames Schmieden die Verbesserungs-Kosten', () => {
    const game = richGame();
    const price = game.getSupplyPrice('healingPotions');
    research(game, 'merchantNetwork');
    expect(game.getSupplyPrice('healingPotions')).toBe(Math.round(price * 0.8));
    const item = new Item(9999, 'sword', 'rare', 'Test', {}, 10);
    const before = getGuildUpgradeCost(game.guild, item).gold;
    research(game, 'thriftySmithing');
    expect(getGuildUpgradeCost(game.guild, item).gold).toBe(Math.round(before * 0.8));
  });

  it('Angriffsdrill macht Dungeon-Runs stärker (Bonus wird am Run gespeichert)', () => {
    const game = richGame();
    research(game, 'fieldSurgeon');
    research(game, 'assaultDrill');
    expect(game.getDungeonResearchBonus().damageDone).toBeCloseTo(0.05);
    for (const hero of game.guild.heroes) {
      hero.injuryDays = 0;
    }
    expect(game.startExpedition('bearCave', game.guild.heroes.map((hero) => hero.id))).toBe('ok');
    const report = game.endDay()[0];
    expect(report.expedition.researchBonus.damageDone).toBeCloseTo(0.05);
  });
});
