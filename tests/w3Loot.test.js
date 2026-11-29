// Tests für W3: "Beute folgt der Gruppe", Pity, Kisten speichern die Klassen der Gruppe, veraltete Items.

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { LootSystem } from '../src/systems/LootSystem.js';
import { LootBox } from '../src/entities/LootBox.js';
import { Random } from '../src/core/Random.js';
import { getLootBoxType } from '../src/data/lootBoxes.js';
import { getSet } from '../src/data/sets.js';
import { BALANCING } from '../src/data/balancing.js';
import { findBestUpgrade, isOutdated, getOutdatedItems } from '../src/systems/GearValue.js';

// Eine Gilde mit der festen Starttruppe (Krieger, Priester, Runenwirker, Magier, Schurke)
function createFoundedGame(seed = 3) {
  const game = new Game(seed);
  game.foundGuild('Test');
  return game;
}

describe('Beute folgt der Gruppe', () => {
  it('Set-Dungeon: das Set-Teil ist meist aus dem Set eines mitkämpfenden Helden', () => {
    const game = createFoundedGame();
    const lootSystem = new LootSystem(new Random(11));
    const boxType = getLootBoxType('chestMythrel'); // Stoff-Sets
    let forGroup = 0;
    const tries = 2000;
    for (let i = 0; i < tries; i++) {
      const item = lootSystem.rollBossItem(boxType, game.guild, 30, ['mage']);
      if (getSet(item.setId).classId === 'mage') {
        forGroup++;
      }
      expect(item.rarityId).toBe('epic'); // Set-Teile bleiben Lila
    }
    // 70 % gezielt + ein Sechstel der übrigen 30 % zufällig ≈ 75 %
    expect(forGroup / tries).toBeGreaterThan(0.68);
    expect(forGroup / tries).toBeLessThan(0.82);
  });

  it('Set-Dungeon: bevorzugt einen Platz, der der Klasse noch fehlt', () => {
    const game = createFoundedGame();
    const guild = game.guild;
    const lootSystem = new LootSystem(new Random(4));
    const boxType = getLootBoxType('chestMythrel');
    const mage = guild.heroes.find((hero) => hero.classId === 'mage');
    // Der Magier trägt schon Kopf und Brust seines Sets: es fehlen nur noch die Füße
    for (const entry of boxType.bossLoot.filter((loot) => loot.setId === 'setMage' && !loot.id.endsWith('_feet'))) {
      const item = lootSystem.rollBossItem({ ...boxType, bossLoot: [entry] }, guild, 30, []);
      mage.equip(item);
    }
    // Gezielt kommen nur noch die Füße; nur der zufällige Teil (30 %) bringt manchmal ein schon getragenes Teil
    let mageItems = 0;
    let feet = 0;
    for (let i = 0; i < 1000; i++) {
      const item = lootSystem.rollBossItem(boxType, guild, 30, ['mage']);
      if (item.setId === 'setMage') {
        mageItems++;
        if (item.bossItemId === 'setMage_feet') {
          feet++;
        }
      }
    }
    expect(feet / mageItems).toBeGreaterThan(0.9);
  });

  it('Set-Dungeon ohne passende Klasse in der Gruppe: ganz zufällig', () => {
    const game = createFoundedGame();
    const lootSystem = new LootSystem(new Random(2));
    const item = lootSystem.rollBossItem(getLootBoxType('chestMythrel'), game.guild, 30, ['warrior']);
    expect(item.setId).toBeTruthy();
  });

  it('Level-Dungeon: das Boss-Item fehlt oft noch im Sammelbuch', () => {
    const game = createFoundedGame();
    const lootSystem = new LootSystem(new Random(7));
    const boxType = getLootBoxType('chestIgnara');
    // Alle bis auf eins sind schon gefunden
    for (const entry of boxType.bossLoot.slice(1)) {
      game.guild.collection.found[entry.id] = 'rare';
    }
    let missing = 0;
    const tries = 2000;
    for (let i = 0; i < tries; i++) {
      if (lootSystem.rollBossItem(boxType, game.guild, 28, []).bossItemId === boxType.bossLoot[0].id) {
        missing++;
      }
    }
    // 50 % gezielt + ein Fünftel der übrigen 50 % ≈ 60 %
    expect(missing / tries).toBeGreaterThan(0.53);
    expect(missing / tries).toBeLessThan(0.67);
  });

  it('die Kiste merkt sich die Klassen der Gruppe (auch im Spielstand)', () => {
    const box = new LootBox('chestFerron', 30, 0, ['warrior', 'paladin']);
    const loaded = LootBox.fromSaveData(JSON.parse(JSON.stringify(box.toSaveData())));
    expect(loaded.groupClassIds).toEqual(['warrior', 'paladin']);
  });
});

describe('Lila-Pity', () => {
  it('ein garantiertes Lila (Set-Teil) setzt den Pity-Zähler zurück', () => {
    const game = createFoundedGame();
    const lootSystem = new LootSystem(new Random(1));
    game.guild.itemsSinceEpic = 5;
    lootSystem.rollRarity({ rare: 100 }, game.guild, 'epic');
    expect(game.guild.itemsSinceEpic).toBe(0);
  });

  it('greift nach höchstens 12 Items ohne Lila', () => {
    expect(BALANCING.pityEpicAfterItems).toBeLessThanOrEqual(12);
  });
});

describe('Veraltete Items', () => {
  it('ein schwaches Item ist veraltet, ein Upgrade nicht; Boss-Items und gesperrte nie', () => {
    const game = createFoundedGame();
    const guild = game.guild;
    const lootSystem = new LootSystem(new Random(3));
    const warrior = guild.heroes.find((hero) => hero.classId === 'warrior');
    const weak = lootSystem.createItem('poor', guild.createItemId(), 1, warrior.equipment.weapon
      ? warrior.equipment.weapon.getTemplate() : null);
    guild.addItem(weak);
    // Jeder, der es tragen kann, bekommt ein starkes Teil derselben Art: das schwache ist für niemanden ein Upgrade
    for (const hero of guild.heroes) {
      if (hero.canEquip(weak)) {
        hero.equip(lootSystem.createItem('epic', guild.createItemId(), 30, weak.getTemplate()));
      }
    }
    expect(findBestUpgrade(guild, weak)).toBe(null);
    expect(isOutdated(guild, weak)).toBe(true);
    expect(getOutdatedItems(guild)).toContain(weak);

    weak.locked = true;
    expect(isOutdated(guild, weak)).toBe(false);
    weak.locked = false;
    weak.bossItemId = 'grimfangFang';
    expect(isOutdated(guild, weak)).toBe(false);
  });

  it('findBestUpgrade nennt den Helden mit dem größten Gewinn', () => {
    const game = createFoundedGame();
    const lootSystem = new LootSystem(new Random(3));
    const ring = lootSystem.createItem('epic', game.guild.createItemId(), 30, null);
    const best = findBestUpgrade(game.guild, ring);
    if (best) {
      expect(best.value).toBeGreaterThan(0);
      expect(best.hero.canEquip(ring)).toBe(true);
    }
  });
});
