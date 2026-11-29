// Tests für Eigenschaften, die nach einem Run wirken: "Glückspilz" ("Gierig" ist seit 2026-11-29 gestrichen)

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { createTestGroup } from '../src/systems/combat/TestGroup.js';
import { getGroupExtraChestItems } from '../src/systems/TraitEffects.js';
import { getLootBoxType } from '../src/data/lootBoxes.js';
import { LootBox } from '../src/entities/LootBox.js';
import { TRAITS } from '../src/data/traits.js';

// Eine starke Gruppe, die die Bärenhöhle sicher schafft. traitIds = Eigenschaften des ersten Helden
function gameWithGroup(traitIds) {
  const game = new Game(11);
  const group = createTestGroup(10);
  group.forEach((hero, index) => { hero.id = 100 + index; });
  group[0].traitIds = traitIds;
  game.guild.heroes.push(...group);
  return { game, heroIds: group.map((hero) => hero.id) };
}

describe('Eigenschaften nach dem Run', () => {
  it('Glückspilz: 1 Item mehr in der Boss-Kiste', () => {
    expect(getGroupExtraChestItems(createTestGroup(1)).bonus).toBe(0);

    const { game, heroIds } = gameWithGroup(['lucky']);
    game.startExpedition('bearCave', heroIds, 'never');
    const report = game.endDay()[0];
    expect(report.chestBonusItems).toBe(1);
    const items = game.openBox(report.chest);
    expect(items.length).toBe(getLootBoxType(report.chest).itemCount + 1);
  });

  it('ohne solche Helden gibt es keinen Bonus', () => {
    const { game, heroIds } = gameWithGroup([]);
    game.startExpedition('bearCave', heroIds, 'never');
    const report = game.endDay()[0];
    expect(report.chestBonusItems).toBe(0);
  });

  it('"Gierig" gibt es nicht mehr', () => {
    expect(TRAITS.some((trait) => trait.id === 'greedy')).toBe(false);
  });

  it('die Kiste merkt sich ihre Bonus-Items im Spielstand', () => {
    const box = LootBox.fromSaveData(new LootBox('chestGrimfang', 3, 1).toSaveData());
    expect(box.bonusItems).toBe(1);
    expect(box.itemLevel).toBe(3);
  });
});
