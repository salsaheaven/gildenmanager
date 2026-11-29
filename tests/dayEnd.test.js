// Tests für den Tagesabschluss: Höhepunkte, EP-Balken, zusammengefasste Meldungen, Tempo der Szene.

import { describe, it, expect } from 'vitest';
import { getHighlightReason, isHighlightRun, isHighlightEncounter } from '../src/systems/DayHighlights.js';
import { getXpBarSteps, applyRunResults } from '../src/systems/ExperienceSystem.js';
import { getXpForNextLevel } from '../src/data/experience.js';
import { groupToastEntries } from '../src/ui/Toast.js';
import { COMBAT_RULES } from '../src/data/combatRules.js';
import { Game } from '../src/core/Game.js';
import { suggestAutoGroup } from '../src/systems/AutoGroup.js';

// Ein Routine-Bericht: geschafft, nicht zum ersten Mal, niemand gefallen
const ROUTINE = { outcome: 'success', firstAttempt: false, firstClear: false, fallenNames: [] };

describe('Höhepunkte', () => {
  it('ein Routine-Sieg ist kein Höhepunkt', () => {
    expect(isHighlightRun(ROUTINE)).toBe(false);
    expect(getHighlightReason(ROUTINE)).toBe(null);
  });

  it('erster Versuch, Erstsieg, Niederlage, Gefallene und Raid sind Höhepunkte', () => {
    expect(getHighlightReason({ ...ROUTINE, firstAttempt: true })).toBe('firstAttempt');
    expect(getHighlightReason({ ...ROUTINE, firstClear: true })).toBe('firstClear');
    expect(getHighlightReason({ ...ROUTINE, outcome: 'defeat' })).toBe('defeat');
    expect(getHighlightReason({ ...ROUTINE, outcome: 'retreat' })).toBe('defeat');
    expect(getHighlightReason({ ...ROUTINE, fallenNames: ['Brakka'] })).toBe('fallen');
    expect(getHighlightReason({}, true)).toBe('raid');
  });

  it('Bosskämpfe laufen immer, Trash nur mit Geschichte', () => {
    expect(COMBAT_RULES.highlightRules.trashOnlyWithStory).toBe(true);
    const calm = { encounterType: 'trash', outcome: 'victory', log: [{ round: 1 }] };
    const fall = { encounterType: 'trash', outcome: 'victory', log: [{ round: 1, heroFallen: true }] };
    const lost = { encounterType: 'trash', outcome: 'defeat', log: [] };
    const boss = { encounterType: 'boss', outcome: 'victory', log: [] };
    expect(isHighlightEncounter(calm)).toBe(false);
    expect(isHighlightEncounter(fall)).toBe(true);
    expect(isHighlightEncounter(lost)).toBe(true);
    expect(isHighlightEncounter(boss)).toBe(true);
  });

  it('der Bericht eines Runs weiß, ob es der erste Versuch war', () => {
    const game = new Game(77);
    game.foundGuild('Test');
    const group = suggestAutoGroup(game.guild, 'bearCave', []);
    expect(game.startExpedition('bearCave', group, 'never', [])).toBe('ok');
    const first = game.endDay()[0];
    expect(first.firstAttempt).toBe(true);
    for (const hero of game.guild.heroes) {
      hero.injuryDays = 0;
    }
    expect(game.startExpedition('bearCave', group, 'never', [])).toBe('ok');
    const second = game.endDay()[0];
    expect(second.firstAttempt).toBe(false);
  });
});

describe('EP-Balken', () => {
  it('ohne Level-Up: ein Abschnitt vom alten zum neuen Stand', () => {
    const needed = getXpForNextLevel(3);
    const steps = getXpBarSteps({ levelBefore: 3, xpBefore: needed * 0.2, newLevel: 3, xpAfter: needed * 0.5 });
    expect(steps).toHaveLength(1);
    expect(steps[0].from).toBeCloseTo(0.2);
    expect(steps[0].to).toBeCloseTo(0.5);
    expect(steps[0].levelUp).toBe(false);
  });

  it('mit Level-Up: läuft voll und beginnt auf dem neuen Level von vorn', () => {
    const steps = getXpBarSteps({ levelBefore: 3, xpBefore: getXpForNextLevel(3) * 0.8, newLevel: 5, xpAfter: getXpForNextLevel(5) * 0.25 });
    expect(steps.map((step) => step.level)).toEqual([3, 4, 5]);
    expect(steps.map((step) => step.levelUp)).toEqual([true, true, false]);
    expect(steps[0].to).toBe(1);
    expect(steps[1].from).toBe(0);
    expect(steps[2].to).toBeCloseTo(0.25);
  });

  it('ohne alten Stand: nur der neue Stand', () => {
    const steps = getXpBarSteps({ newLevel: 2, xpAfter: 0 });
    expect(steps).toEqual([{ level: 2, from: 0, to: 0, levelUp: false }]);
  });

  it('applyRunResults liefert den alten und neuen EP-Stand mit', () => {
    const game = new Game(5);
    game.foundGuild('Test');
    const heroes = game.guild.heroes;
    heroes[0].xp = 10;
    const result = {
      heroes: heroes.map((hero) => ({ heroId: hero.id, alive: true })),
      encounters: [{ outcome: 'victory' }],
    };
    const dungeon = { level: 1, encounters: [{ type: 'boss' }] };
    const outcome = applyRunResults(game.guild, result, dungeon, game.random)[0];
    expect(outcome.levelBefore).toBe(1);
    expect(outcome.xpBefore).toBe(10);
    expect(outcome.xpAfter).toBe(heroes[0].xp);
  });
});

describe('Meldungen zusammenfassen', () => {
  it('gleichartige Meldungen werden eine, andere bleiben', () => {
    const entries = [
      { text: 'A ist wieder fit!', groupKey: 'healed' },
      { text: 'Neu frei: Händler' },
      { text: 'B ist wieder fit!', groupKey: 'healed' },
      { text: 'C ist wieder fit!', groupKey: 'healed' },
    ];
    const grouped = groupToastEntries(entries, { healed: (count) => count + ' Helden wieder fit' });
    expect(grouped.map((entry) => entry.text)).toEqual(['3 Helden wieder fit', 'Neu frei: Händler']);
  });

  it('eine einzelne Meldung behält ihren Text', () => {
    const grouped = groupToastEntries([{ text: 'A ist wieder fit!', groupKey: 'healed' }], { healed: () => 'x' });
    expect(grouped[0].text).toBe('A ist wieder fit!');
  });
});

describe('Tempo der Szene', () => {
  it('Standard-Tempo ist wählbar, ruhige Runden laufen schneller als Mechanik-Runden', () => {
    expect(COMBAT_RULES.sceneSpeeds).toContain(COMBAT_RULES.defaultSceneSpeed);
    expect(COMBAT_RULES.pacing.quietRoundSpeed).toBeGreaterThan(COMBAT_RULES.pacing.mechanicRoundSpeed);
    expect(COMBAT_RULES.pacing.mechanicRoundSpeed).toBeGreaterThanOrEqual(1);
  });
});
