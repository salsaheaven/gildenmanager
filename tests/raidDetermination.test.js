// Tests für die Raid-Entschlossenheit: Jeder Wipe an einem Raid-Boss gibt einen Stapel gegen genau diesen Boss
// (höchstens maxStacks), nach dem Sieg über ihn fällt sie auf 0. Wirkt in simulateRaidRun, wird gespeichert.

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { Hero } from '../src/entities/Hero.js';
import { RaidPlan } from '../src/entities/RaidPlan.js';
import { RAID_RULES, getRaid } from '../src/data/raids.js';
import { isRaidDay } from '../src/systems/RaidRules.js';
import { simulateRaidRun } from '../src/systems/combat/CombatSimulator.js';
import { createTestRaid } from '../src/systems/combat/TestGroup.js';
import { LootSystem } from '../src/systems/LootSystem.js';
import { Random } from '../src/core/Random.js';
import { ITEM_TEMPLATES } from '../src/data/items.js';
import { getSuitableClasses } from '../src/data/heroClasses.js';

const LOOKS = { skin: '#f1c39b', hair: '#6b3f17' };
const RAID_CLASSES = [
  'warrior', 'paladin', 'priest', 'druid', 'runeweaver', 'priest',
  'mage', 'rogue', 'hunter', 'warlock', 'samurai', 'barbarian', 'bard', 'shaman',
];

// Eine Gilde mit 14 Helden auf Level 30 ohne Ausrüstung: Sie schafft den Trash, wipet aber am ersten Boss
function createRaidGame() {
  const game = new Game(7);
  RAID_CLASSES.forEach((classId, index) => {
    const hero = new Hero(index + 1, 'Held ' + (index + 1), classId, 'uncommon', [], LOOKS);
    hero.level = 30;
    game.guild.heroes.push(hero);
  });
  game.applyAutoRaid();
  return game;
}

// Spielt den nächsten Raid-Tag (Verletzungen werden vorher geheilt, damit alle mitkommen)
function playRaidDay(game) {
  while (!isRaidDay(game.day)) {
    game.day++;
  }
  for (const hero of game.guild.heroes) {
    hero.injuryDays = 0;
  }
  game.refreshRaidToday();
  game.endDay();
  return game.lastRaidReport;
}

describe('Raid-Entschlossenheit: Daten und RaidPlan', () => {
  it('Regeln stehen in RAID_RULES.determination', () => {
    const rules = RAID_RULES.determination;
    expect(rules.maxStacks).toBe(5);
    expect(rules.damageDone).toBeGreaterThan(0);
    expect(rules.damageTaken).toBeLessThan(0);
  });

  it('Stapel pro Boss, höchstens maxStacks, nach dem Sieg wieder 0', () => {
    const plan = new RaidPlan('nightThrone');
    expect(plan.getDetermination('zyra')).toBe(0);
    for (let i = 0; i < 8; i++) {
      plan.addDetermination('zyra');
    }
    expect(plan.getDetermination('zyra')).toBe(RAID_RULES.determination.maxStacks);
    // Ein anderer Boss hat eigene Stapel
    expect(plan.addDetermination('hrimvald')).toBe(1);
    plan.resetDetermination('zyra');
    expect(plan.getDetermination('zyra')).toBe(0);
    expect(plan.getDetermination('hrimvald')).toBe(1);
  });

  it('wird gespeichert und geladen', () => {
    const plan = new RaidPlan('ashHalls');
    plan.addDetermination('pyra');
    plan.addDetermination('pyra');
    const loaded = RaidPlan.fromSaveData(JSON.parse(JSON.stringify(plan.toSaveData())));
    expect(loaded.getDetermination('pyra')).toBe(2);
  });
});

describe('Raid-Entschlossenheit im Kampf', () => {
  it('wirkt nur gegen den Boss mit Stapeln, nicht gegen den Trash davor', () => {
    const result = simulateRaidRun({
      groups: createTestRaid(30, 'uncommon'), raidId: 'ashHalls', startIndex: 0, seed: 3,
      determination: { stoneColossus: 4 },
    });
    const raid = getRaid('ashHalls');
    result.encounters.forEach((encounterResult, index) => {
      const encounter = raid.encounters[index];
      const expected = encounter.type === 'boss' && encounter.bossId === 'stoneColossus' ? 4 : 0;
      expect(encounterResult.determination).toBe(expected);
    });
  });

  it('mehr Stapel = mehr Schaden am Boss (gleiche Seeds)', () => {
    let without = 0;
    let withStacks = 0;
    for (let seed = 1; seed <= 4; seed++) {
      // Start direkt am Steinkoloss (Begegnung 2), damit nur der Boss zählt
      const plain = simulateRaidRun({ groups: createTestRaid(30, 'uncommon'), raidId: 'ashHalls', startIndex: 2, seed });
      const strong = simulateRaidRun({
        groups: createTestRaid(30, 'uncommon'), raidId: 'ashHalls', startIndex: 2, seed, determination: { stoneColossus: 5 },
      });
      without += plain.encounters[0].heroes.reduce((sum, hero) => sum + hero.damageDone, 0) / plain.encounters[0].rounds;
      withStacks += strong.encounters[0].heroes.reduce((sum, hero) => sum + hero.damageDone, 0) / strong.encounters[0].rounds;
    }
    expect(withStacks).toBeGreaterThan(without * 1.1);
  });
});

describe('Raid-Entschlossenheit im Spiel', () => {
  it('jeder Wipe am Boss gibt einen Stapel, höchstens maxStacks', () => {
    const game = createRaidGame();
    const first = playRaidDay(game);
    // Die nackte Gilde wipet am Steinkoloss
    expect(first.determinationGained).toEqual({ bossId: 'stoneColossus', stacks: 1 });
    expect(game.guild.raidPlan.getDetermination('stoneColossus')).toBe(1);
    const second = playRaidDay(game);
    expect(second.determinationGained.stacks).toBe(2);
    // Der Kampf am Boss lief mit dem Stapel vom ersten Wipe
    expect(second.result.encounters[second.result.encounters.length - 1].determination).toBe(1);

    game.guild.raidPlan.determination.stoneColossus = RAID_RULES.determination.maxStacks;
    playRaidDay(game);
    expect(game.guild.raidPlan.getDetermination('stoneColossus')).toBe(RAID_RULES.determination.maxStacks);
  });

  it('nach dem Sieg über den Boss fällt die Entschlossenheit auf 0', () => {
    const game = createRaidGame();
    equipEpicGear(game);
    game.guild.raidPlan.determination.stoneColossus = 3;
    let report = null;
    for (let i = 0; i < 6; i++) {
      report = playRaidDay(game);
      if (report.defeatedBossIds.includes('stoneColossus')) {
        break;
      }
    }
    expect(report.defeatedBossIds).toContain('stoneColossus');
    expect(game.guild.raidPlan.getDetermination('stoneColossus')).toBe(0);
  });
});

// Epische Ausrüstung auf Stufe 30 in allen Plätzen (jeweils eine passende Vorlage), damit der erste Boss fällt
function equipEpicGear(game) {
  const lootSystem = new LootSystem(new Random(5));
  let itemId = 1000;
  for (const hero of game.guild.heroes) {
    for (const template of ITEM_TEMPLATES) {
      if (getSuitableClasses(template).some((heroClass) => heroClass.id === hero.classId)) {
        hero.equip(lootSystem.createItem('epic', itemId++, 30, template));
      }
    }
  }
}
