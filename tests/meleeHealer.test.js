// Tests für den Nahkampf-Heiler Druide (Dauer-Fähigkeit "Lebenshieb", healOnHit in data/heroClasses.js)

import { describe, it, expect } from 'vitest';
import { simulateBattle } from '../src/systems/combat/CombatSimulator.js';
import { createTestGroup } from '../src/systems/combat/TestGroup.js';
import { getHeroClass } from '../src/data/heroClasses.js';
import { getPositionId } from '../src/data/groupRules.js';
import { t } from '../src/core/Language.js';

describe('Nahkampf-Druide', () => {
  it('steht vorne, zählt aber weiter als Heiler', () => {
    const druid = getHeroClass('druid');
    expect(druid.row).toBe('front');
    expect(getPositionId(druid)).toBe('healer');
    expect(druid.passive.healOnHit).toBeGreaterThan(0);
  });

  it('seine normalen Angriffe heilen Verbündete', () => {
    const group = createTestGroup(10, 'uncommon', ['warrior', 'druid', 'mage', 'rogue', 'barbarian']);
    const druidName = group[1].name;
    // Der Satz aus texts, mit dem ein heilender Treffer im Kampfbericht steht (ohne die Zahl)
    const marker = t('combat.healOnHit', { caster: druidName, target: '§', amount: '§' }).split('§')[0];
    let healsFromHits = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const result = simulateBattle({ heroes: group, bossId: 'grimfang', seed, recordLog: true });
      healsFromHits += result.log.filter((entry) => entry.kind === 'heal' && entry.text.startsWith(marker)).length;
    }
    expect(healsFromHits).toBeGreaterThan(0);
  });
});
