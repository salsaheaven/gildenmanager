// Tests für die Werkstätten mit Arbeitern (Schmiede und Alchemielabor, entschieden 2026-11-30)

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { WORKSHOPS } from '../src/data/workshops.js';
import { BUILDINGS } from '../src/data/buildings.js';
import { getSet } from '../src/data/sets.js';
import { getSuitableClasses } from '../src/data/heroClasses.js';
import { getWorkNeeded } from '../src/systems/WorkshopSystem.js';
import { getDailyWages } from '../src/systems/HeroTaskSystem.js';

const START_TEAM = ['warrior', 'priest', 'runeweaver', 'mage', 'rogue'];

// Gegründete Gilde mit viel Gold; Schmiede und Labor auf der gewünschten Stufe
function gameWithWorkshops(level = 1, seed = 41) {
  const game = new Game(seed);
  game.foundGuild('', START_TEAM);
  game.guild.gold = 100000;
  game.guild.inventory = [];
  game.guild.hall.levels.forge = level;
  game.guild.hall.levels.alchemyLab = level;
  return game;
}

describe('Werkstatt-Daten', () => {
  it('Schmiede und Labor haben pro Stufe mehr Arbeiterplätze', () => {
    for (const buildingId of ['forge', 'alchemyLab']) {
      const places = BUILDINGS[buildingId].levels.map((level) => level.effects.maxWorkers);
      expect(places[0]).toBeGreaterThan(0);
      expect(places[1]).toBeGreaterThan(places[0]);
      expect(places[2]).toBeGreaterThan(places[1]);
      expect(WORKSHOPS[buildingId].hireCost).toBeGreaterThan(0);
      expect(WORKSHOPS[buildingId].dailyWage).toBeGreaterThan(0);
    }
  });
});

describe('Arbeiter anheuern', () => {
  it('geht erst mit dem Gebäude, kostet Gold und hat eine Obergrenze', () => {
    const game = gameWithWorkshops(0);
    expect(game.hireWorker('forge')).toBe('full');
    game.guild.hall.levels.forge = 1;
    const goldBefore = game.guild.gold;
    expect(game.hireWorker('forge')).toBe('ok');
    expect(game.guild.gold).toBe(goldBefore - WORKSHOPS.forge.hireCost);
    expect(game.hireWorker('forge')).toBe('ok');
    expect(game.hireWorker('forge')).toBe('full'); // Stufe 1: 2 Plätze
    expect(game.dismissWorker('forge')).toBe('ok');
    expect(game.guild.workshops.forge.workers).toBe(1);
    game.guild.gold = 0;
    expect(game.hireWorker('forge')).toBe('noGold');
  });
});

describe('Schmiede', () => {
  it('ein Arbeiter liefert alle paar Tage ein Item, zwei Arbeiter doppelt so schnell; Lohn jeden Abend', () => {
    const game = gameWithWorkshops(1);
    game.hireWorker('forge');
    let items = 0;
    for (let day = 0; day < WORKSHOPS.forge.workPerItem * 2; day++) {
      const goldBefore = game.guild.gold;
      game.endDay();
      const forge = game.lastDaySummary.workshops.forge;
      expect(forge.paid).toBe(true);
      expect(forge.wage).toBe(WORKSHOPS.forge.dailyWage);
      expect(game.guild.gold).toBeLessThan(goldBefore);
      items += forge.products.length;
    }
    expect(items).toBe(2);
    expect(game.guild.inventory.length).toBe(2);

    game.hireWorker('forge');
    game.endDay();
    game.endDay();
    expect(game.guild.inventory.length).toBe(2 + 4 / WORKSHOPS.forge.workPerItem);
  });

  it('ohne Gold für den Lohn arbeitet niemand', () => {
    const game = gameWithWorkshops(1);
    game.hireWorker('forge');
    game.guild.gold = 0;
    game.endDay();
    // Ohne Gold fehlt auch der Unterhalt: Die Schmiede wirkt nicht, die Arbeiter stehen still
    expect(game.lastDaySummary.workshops.forge.products).toEqual([]);
    expect(game.guild.workshops.forge.progress).toBe(0);
    // Gold reicht für Sold und Unterhalt, aber nicht für den Lohn: nicht bezahlt, keine Arbeit
    const fresh = gameWithWorkshops(1, 42);
    fresh.hireWorker('forge');
    fresh.guild.gold = fresh.getDailyUpkeep() + getDailyWages(fresh.guild);
    fresh.endDay();
    expect(fresh.lastDaySummary.workshops.forge.paid).toBe(false);
    expect(fresh.guild.workshops.forge.progress).toBe(0);
  });

  it('zufällige Items passen einem Helden der Gilde, Item-Level = höchster geschaffter Dungeon', () => {
    const game = gameWithWorkshops(1);
    game.guild.firstClearDays.ruinedChapel = 2;
    game.hireWorker('forge');
    game.hireWorker('forge');
    for (let day = 0; day < 10; day++) {
      game.endDay();
    }
    const classIds = game.guild.heroes.map((hero) => hero.classId);
    expect(game.guild.inventory.length).toBeGreaterThan(5);
    for (const item of game.guild.inventory) {
      expect(item.itemLevel).toBe(5);
      expect(getSuitableClasses(item.getTemplate()).some((heroClass) => classIds.includes(heroClass.id)), item.name).toBe(true);
      expect(['common', 'uncommon', 'rare']).toContain(item.rarityId);
    }
  });

  it('Platz und Rüstungsart erst ab Stufe 2, Klasse ab Stufe 3', () => {
    const game = gameWithWorkshops(1);
    expect(game.setForgeOrder({ type: 'template', templateId: 'leatherHelmet' })).toBe('locked');
    game.guild.hall.levels.forge = 2;
    expect(game.setForgeOrder({ type: 'class', classId: 'hunter' })).toBe('locked');
    expect(game.setForgeOrder({ type: 'template', templateId: 'gibtsNicht' })).toBe('invalid');
    expect(game.setForgeOrder({ type: 'template', templateId: 'leatherHelmet' })).toBe('ok');
    game.hireWorker('forge');
    game.hireWorker('forge');
    game.endDay();
    expect(game.guild.inventory.every((item) => item.templateId === 'leatherHelmet')).toBe(true);

    game.guild.hall.levels.forge = 3;
    expect(game.setForgeOrder({ type: 'class', classId: 'hunter' })).toBe('ok');
    game.guild.inventory = [];
    for (let day = 0; day < 6; day++) {
      game.endDay();
    }
    for (const item of game.guild.inventory) {
      expect(getSuitableClasses(item.getTemplate()).some((heroClass) => heroClass.id === 'hunter'), item.name).toBe(true);
    }
  });

  it('Meisterstück: kostet Gold, liefert ein episches Set-Teil nach Wahl, danach die alte Bestellung', () => {
    const game = gameWithWorkshops(3);
    game.setForgeOrder({ type: 'class', classId: 'mage' });
    const goldBefore = game.guild.gold;
    expect(game.setForgeOrder({ type: 'masterwork', setId: 'setMage', slot: 'chest' })).toBe('ok');
    expect(game.guild.gold).toBe(goldBefore - WORKSHOPS.forge.masterwork.gold);
    expect(getWorkNeeded(game.guild, 'forge')).toBe(WORKSHOPS.forge.masterwork.work);
    for (let i = 0; i < 6; i++) {
      game.hireWorker('forge');
    }
    let masterwork = null;
    for (let day = 0; day < 5 && !masterwork; day++) {
      game.endDay();
      masterwork = game.lastDaySummary.workshops.forge.products.find((item) => item.setId) || null;
    }
    expect(masterwork).not.toBeNull();
    expect(masterwork.rarityId).toBe('epic');
    expect(masterwork.setId).toBe('setMage');
    expect(masterwork.name).toBe(getSet('setMage').pieceNames.chest);
    expect(game.guild.workshops.forge.order).toEqual({ type: 'class', classId: 'mage' });
  });

  it('wird gespeichert', () => {
    const game = gameWithWorkshops(2);
    game.hireWorker('forge');
    game.setForgeOrder({ type: 'template', templateId: 'plateHelmet' });
    game.endDay();
    const loaded = Game.fromSaveData(JSON.parse(JSON.stringify(game.toSaveData())));
    expect(loaded.guild.workshops.forge.workers).toBe(1);
    expect(loaded.guild.workshops.forge.order.templateId).toBe('plateHelmet');
    expect(loaded.guild.workshops.forge.progress).toBe(game.guild.workshops.forge.progress);
  });
});

describe('Alchemielabor', () => {
  it('Alchemisten brauen den gewählten Trank in die Vorratskammer; stärkere Tränke erst auf höherer Stufe', () => {
    const game = gameWithWorkshops(1);
    expect(game.setBrewRecipe('brewFury')).toBe('locked');
    expect(game.setBrewRecipe('brewMana')).toBe('ok');
    game.hireWorker('alchemyLab');
    game.hireWorker('alchemyLab');
    const before = game.guild.countSupply('manaPotions');
    const days = WORKSHOPS.alchemyLab.workPerPotionByTier[1] * 2;
    for (let day = 0; day < days; day++) {
      game.endDay();
    }
    expect(game.guild.countSupply('manaPotions') - before).toBe(4);
    game.guild.hall.levels.alchemyLab = 3;
    expect(game.setBrewRecipe('brewFury')).toBe('ok');
  });
});

describe('Handelskontor', () => {
  it('Händler bringen nach dem Lohn Gold ein, mehr auf höherer Stufe; ohne Kontor geht nichts', () => {
    const game = gameWithWorkshops(1);
    expect(game.hireWorker('tradingPost')).toBe('full'); // noch kein Kontor
    game.guild.hall.levels.tradingPost = 1;
    expect(game.hireWorker('tradingPost')).toBe('ok');
    expect(game.hireWorker('tradingPost')).toBe('ok');
    expect(game.hireWorker('tradingPost')).toBe('full');
    game.endDay();
    const trade = game.lastDaySummary.workshops.tradingPost;
    expect(trade.paid).toBe(true);
    expect(trade.wage).toBe(2 * WORKSHOPS.tradingPost.dailyWage);
    expect(trade.earned).toBe(2 * WORKSHOPS.tradingPost.earningByLevel[1]);
    expect(trade.earned).toBeGreaterThan(trade.wage);

    game.guild.hall.levels.tradingPost = 3;
    game.endDay();
    expect(game.lastDaySummary.workshops.tradingPost.earned).toBe(2 * WORKSHOPS.tradingPost.earningByLevel[3]);
  });

  it('lohnt sich erst nach vielen Tagen (nicht zu schnell reich)', () => {
    const rules = WORKSHOPS.tradingPost;
    const level1 = BUILDINGS.tradingPost.levels[0];
    const dailyProfit = 2 * (rules.earningByLevel[1] - rules.dailyWage) - level1.upkeep;
    const investment = level1.cost.gold + 2 * rules.hireCost;
    expect(dailyProfit).toBeGreaterThan(0);
    expect(investment / dailyProfit).toBeGreaterThanOrEqual(20);
  });
});
