// Tests für die Sonderfähigkeiten-Symbole der Heldenliste (systems/HeroCounters.js)

import { describe, it, expect } from 'vitest';
import { RecruitmentSystem } from '../src/systems/RecruitmentSystem.js';
import { Random } from '../src/core/Random.js';
import { getHeroCounters } from '../src/systems/HeroCounters.js';
import { HERO_CLASSES } from '../src/data/heroClasses.js';

function makeHero(classId) {
  return new RecruitmentSystem(new Random(1)).createHero(1, classId, 'rare');
}

describe('Sonderfähigkeiten eines Helden', () => {
  it('der Runenwirker kann Fluch lösen und Abfangen fest über seine Klasse', () => {
    expect(getHeroCounters(makeHero('runeweaver'))).toEqual([
      { counterId: 'cleanse', source: 'class' },
      { counterId: 'block', source: 'class' },
    ]);
  });

  it('der Jäger könnte Unterbrechen lernen, nach der Talentwahl hat er es', () => {
    const hunter = makeHero('hunter');
    expect(getHeroCounters(hunter)).toEqual([{ counterId: 'interrupt', source: 'learnable' }]);
    hunter.talentIds.push('hunInterruptNet');
    expect(getHeroCounters(hunter)).toEqual([{ counterId: 'interrupt', source: 'talent' }]);
  });

  it('jede Klasse hat mindestens eine Sonderfähigkeit (fest oder lernbar)', () => {
    for (const heroClass of HERO_CLASSES) {
      expect(getHeroCounters(makeHero(heroClass.id)).length).toBeGreaterThan(0);
    }
  });
});
