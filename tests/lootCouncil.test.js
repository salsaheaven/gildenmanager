// Tests für die Beuteverteilung im Raid (systems/LootCouncil.js, Game.giveRaidLoot / storeRaidLoot)

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { RAID_RULES } from '../src/data/raids.js';
import { getRarityRank } from '../src/data/rarities.js';
import { getLootMoraleEffects, isLootImpatient, needsDistribution } from '../src/systems/LootCouncil.js';
import { EQUIPMENT_SLOTS } from '../src/entities/Hero.js';

const START_TEAM = ['paladin', 'rogue', 'mage', 'bard', 'druid'];

// Eine Gilde, deren Helden gerade geraidet haben, ohne Ausrüstung (dann will jeder passende Held jedes Item),
// und mit wartender Raid-Beute aus Raid-Kisten
function gameWithRaidLoot(seed = 3) {
  const game = new Game(seed);
  game.foundGuild('', START_TEAM);
  for (const hero of game.guild.heroes) {
    for (const slot of EQUIPMENT_SLOTS) {
      hero.equipment[slot] = null;
    }
  }
  game.guild.lastRaiderIds = game.guild.heroes.map((hero) => hero.id);
  for (let i = 0; i < 30 && game.getRaidLoot().filter((entry) => entry.wanters.length >= 2).length === 0; i++) {
    game.guild.addBox('raidChestColossus', 30);
    game.openBox('raidChestColossus');
  }
  return game;
}

describe('Beuteverteilung', () => {
  it('Raid-Kisten: Items ab Episch warten auf Verteilung, die anderen landen im Inventar', () => {
    const game = gameWithRaidLoot();
    expect(game.guild.raidLoot.length).toBeGreaterThan(0);
    for (const entry of game.guild.raidLoot) {
      expect(getRarityRank(entry.item.rarityId)).toBeGreaterThanOrEqual(getRarityRank(RAID_RULES.lootCouncil.minRarity));
      expect(entry.eligibleHeroIds).toEqual(game.guild.lastRaiderIds);
    }
    expect(game.guild.inventory.every((item) => !needsDistribution(item))).toBe(true);
    expect(game.getDailyTodos().some((todo) => todo.id === 'raidLoot')).toBe(true);
  });

  it('Geben: Der Held legt es an und ist motiviert, die anderen gehen leer aus', () => {
    const game = gameWithRaidLoot();
    const entry = game.getRaidLoot().find((candidate) => candidate.wanters.length >= 2);
    const [winner, loser] = entry.wanters.map((wanter) => wanter.hero);
    winner.lootPassedOver = 2;
    expect(game.giveRaidLoot(entry.item.id, winner.id)).toBe('ok');
    expect(winner.equipment[entry.item.getSlot()].id).toBe(entry.item.id);
    expect(winner.lootMotivated).toBe(true);
    expect(winner.lootPassedOver).toBe(0);
    expect(loser.lootPassedOver).toBe(1);
    expect(game.guild.raidLoot.some((other) => other.item.id === entry.item.id)).toBe(false);
  });

  it('Ins Lager: Item ins Inventar, alle, die es wollten, gehen leer aus', () => {
    const game = gameWithRaidLoot();
    const entry = game.getRaidLoot().find((candidate) => candidate.wanters.length >= 2);
    expect(game.storeRaidLoot(entry.item.id)).toBe(true);
    expect(game.guild.findItem(entry.item.id)).toBeTruthy();
    for (const wanter of entry.wanters) {
      expect(wanter.hero.lootPassedOver).toBe(1);
    }
  });

  it('Motiviert hilft, ungeduldig schadet (nur im Raid), wird gespeichert', () => {
    const game = gameWithRaidLoot();
    const hero = game.guild.heroes[0];
    expect(getLootMoraleEffects(hero).damageDone).toBe(0);
    hero.lootPassedOver = RAID_RULES.lootCouncil.impatientAfter;
    expect(isLootImpatient(hero)).toBe(true);
    expect(getLootMoraleEffects(hero).damageDone).toBe(RAID_RULES.lootCouncil.impatient.damageDone);
    hero.lootMotivated = true;
    expect(getLootMoraleEffects(hero).damageDone).toBe(RAID_RULES.lootCouncil.motivated.damageDone);
    const loaded = Game.fromSaveData(JSON.parse(JSON.stringify(game.toSaveData())));
    expect(loaded.guild.heroes[0].lootMotivated).toBe(true);
    expect(loaded.guild.raidLoot.length).toBe(game.guild.raidLoot.length);
  });
});
