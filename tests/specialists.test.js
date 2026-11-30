// Tests für die Klassen-Identität (entschieden 2026-11-30, siehe KONZEPT.md):
// Jede Klasse ist Spezialist (Konter fest über die Klasse) oder Kraftpaket (kein Konter, 'strength' in heroClasses.js).
// Jeder Konter liegt bei genau zwei Klassen auf verschiedenen Positionen.

import { describe, it, expect } from 'vitest';
import { createTestGroup } from '../src/systems/combat/TestGroup.js';
import { simulateBattle } from '../src/systems/combat/CombatSimulator.js';
import { COUNTERS } from '../src/data/counters.js';
import { HERO_CLASSES, getHeroClass } from '../src/data/heroClasses.js';
import { getPositionId } from '../src/data/groupRules.js';
import { TALENTS } from '../src/data/talents.js';

// Testgruppe (Level 10) mit den gewählten Klassen; alle Kampftexte aus 3 Kämpfen
function fight(classIds, bossId) {
  const heroes = createTestGroup(10, 'uncommon', classIds);
  const texts = [];
  for (let seed = 1; seed <= 3; seed++) {
    const result = simulateBattle({ heroes, bossId, seed, recordLog: true });
    for (const entry of result.log) {
      texts.push(entry.text);
    }
  }
  return texts;
}

function hasLine(texts, ...parts) {
  return texts.some((text) => parts.every((part) => text.includes(part)));
}

describe('Spezialisten und Kraftpakete', () => {
  it('jede Klasse ist entweder Spezialist oder Kraftpaket, nie beides', () => {
    for (const heroClass of HERO_CLASSES) {
      const isSpecialist = COUNTERS.some((counter) => counter.classIds.includes(heroClass.id));
      const isPowerClass = Boolean(heroClass.strength);
      expect(isSpecialist !== isPowerClass, heroClass.id).toBe(true);
    }
  });

  it('jeder Konter liegt bei genau zwei Klassen auf verschiedenen Positionen', () => {
    for (const counter of COUNTERS) {
      expect(counter.classIds.length, counter.id).toBe(2);
      const positions = counter.classIds.map((classId) => getPositionId(getHeroClass(classId)));
      expect(positions[0], counter.id).not.toBe(positions[1]);
    }
  });

  it('jede Position hat ein Kraftpaket', () => {
    const positions = HERO_CLASSES.filter((heroClass) => heroClass.strength).map((heroClass) => getPositionId(heroClass));
    for (const positionId of ['tank', 'healer', 'melee', 'ranged', 'support']) {
      expect(positions, positionId).toContain(positionId);
    }
  });

  it('es gibt keine Konter-Talente mehr', () => {
    for (const classId in TALENTS) {
      for (const talent of TALENTS[classId].flat()) {
        expect(talent.description.startsWith('Konter'), talent.id).toBe(false);
      }
    }
  });
});

describe('Konter im Kampf', () => {
  it('der Jäger unterbricht Morvas Schattenwoge mit dem Störpfeil', () => {
    expect(hasLine(fight(['warrior', 'priest', 'mage', 'hunter', 'bard'], 'morva'), 'Störpfeil unterbricht')).toBe(true);
  });

  it('ohne Schurke und Jäger unterbricht niemand', () => {
    expect(hasLine(fight(['warrior', 'priest', 'mage', 'barbarian', 'bard'], 'morva'), 'unterbricht')).toBe(false);
  });

  it('der Schamane löst Flüche mit Reinigendem Wasser', () => {
    expect(hasLine(fight(['warrior', 'priest', 'mage', 'barbarian', 'shaman'], 'grezza'), 'Reinigendes Wasser')).toBe(true);
  });

  it('Samurai und Mönch brechen den Chitinpanzer von Skarrix, der Barbar nicht mehr', () => {
    for (const classId of ['samurai', 'monk']) {
      expect(hasLine(fight(['warrior', 'priest', classId], 'skarrix'), 'Chitinpanzer'), classId).toBe(true);
    }
    expect(hasLine(fight(['warrior', 'priest', 'barbarian'], 'skarrix'), 'bricht Chitinpanzer')).toBe(false);
  });

  it('Barde und Hexenmeister dämpfen den Frostzorn von Hrimgar, der Chronomant nicht mehr', () => {
    for (const classId of ['bard', 'warlock']) {
      expect(hasLine(fight(['warrior', 'priest', classId], 'hrimgar'), 'Frostzorn'), classId).toBe(true);
    }
    expect(hasLine(fight(['warrior', 'priest', 'chronomancer'], 'hrimgar'), 'dämpft Frostzorn')).toBe(false);
  });
});
