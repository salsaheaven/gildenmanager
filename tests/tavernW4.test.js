// Tests für die Orientierung in der Taverne: Kader-Zähler, "fehlt dir", Heiler-Garantie, keine doppelten Vornamen.

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { Hero } from '../src/entities/Hero.js';
import { countRosterGroups, getMissingRequiredPositions } from '../src/systems/GroupCounter.js';
import { getPositionId } from '../src/data/groupRules.js';
import { BALANCING } from '../src/data/balancing.js';
import { FIRST_NAMES } from '../src/data/heroNames.js';

const LOOKS = { skin: '#f1c39b', hair: '#6b3f17' };

function gameWithClasses(classIds) {
  const game = new Game(11);
  game.guild.heroes = [];
  classIds.forEach((classId, index) => {
    game.guild.heroes.push(new Hero(100 + index, FIRST_NAMES[index] + ' Test', classId, 'uncommon', [], LOOKS));
  });
  return game;
}

describe('Taverne: Kader und nächste Gruppe', () => {
  it('zählt den ganzen Kader, auch verletzte Helden', () => {
    const game = gameWithClasses(['warrior', 'priest', 'mage', 'rogue', 'hunter']);
    game.guild.heroes[1].injuryDays = 3;
    expect(countRosterGroups(game.guild).groups).toBe(1);
    // Für die zweite Gruppe fehlen Tank und Heiler
    expect(getMissingRequiredPositions(game.guild)).toEqual(['tank', 'healer']);
  });

  it('3 Tanks, kein Heiler: Heiler fehlt, Tank nicht', () => {
    const game = gameWithClasses(['warrior', 'paladin', 'samurai']);
    expect(getMissingRequiredPositions(game.guild)).toEqual(['healer']);
  });

  it('fehlt ein Heiler, ist immer mindestens einer im Angebot', () => {
    expect(BALANCING.candidateGuarantee.healer).toBeGreaterThan(0);
    const game = gameWithClasses(['warrior', 'paladin', 'samurai', 'mage', 'rogue']);
    for (let i = 0; i < 30; i++) {
      game.refreshCandidates();
      const healers = game.guild.candidates.filter((candidate) => getPositionId(candidate.getClass()) === 'healer');
      expect(healers.length).toBeGreaterThanOrEqual(1);
      expect(game.guild.candidates.length).toBe(BALANCING.candidateCount);
    }
  });

  it('keine doppelten Vornamen, auch mit vollem Kader von 30 Helden', () => {
    const classes = [];
    for (let i = 0; i < 30; i++) {
      classes.push(['warrior', 'priest', 'mage'][i % 3]);
    }
    const game = gameWithClasses(classes);
    for (let i = 0; i < 20; i++) {
      game.refreshCandidates();
      const firstNames = game.guild.heroes.concat(game.guild.candidates).map((hero) => hero.name.split(' ')[0]);
      expect(new Set(firstNames).size).toBe(firstNames.length);
    }
  });

  it('genug verschiedene Vornamen für Kaserne Stufe 3 plus Bewerber', () => {
    expect(new Set(FIRST_NAMES).size).toBe(FIRST_NAMES.length);
    expect(FIRST_NAMES.length).toBeGreaterThanOrEqual(35 + BALANCING.candidateCount);
  });
});
