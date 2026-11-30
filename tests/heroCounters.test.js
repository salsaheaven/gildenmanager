// Tests für die Stärken-Symbole der Heldenliste (systems/HeroCounters.js)

import { describe, it, expect } from 'vitest';
import { RecruitmentSystem } from '../src/systems/RecruitmentSystem.js';
import { Random } from '../src/core/Random.js';
import { getHeroCounters, isPowerClass } from '../src/systems/HeroCounters.js';

function makeHero(classId) {
  return new RecruitmentSystem(new Random(1)).createHero(1, classId, 'rare');
}

describe('Stärken eines Helden', () => {
  it('der Runenwirker kann Fluch lösen und Abfangen', () => {
    expect(getHeroCounters(makeHero('runeweaver'))).toEqual(['cleanse', 'block']);
    expect(isPowerClass('runeweaver')).toBe(false);
  });

  it('der Jäger kann Unterbrechen fest über seine Klasse', () => {
    expect(getHeroCounters(makeHero('hunter'))).toEqual(['interrupt']);
  });

  it('der Magier ist ein Kraftpaket ohne Konter', () => {
    expect(getHeroCounters(makeHero('mage'))).toEqual([]);
    expect(isPowerClass('mage')).toBe(true);
  });
});
