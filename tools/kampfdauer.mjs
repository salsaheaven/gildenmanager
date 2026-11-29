// ============================================================
// KAMPFDAUER – Wie lange dauert ein Run in Runden und als Kampfszene?
//
// Aufruf:  node tools/kampfdauer.mjs [Runs]
// Die Sekunden werden genauso berechnet wie in der Szene (computeEncounterTimeline),
// plus die Pause zwischen den Begegnungen im Tagesabschluss.
// Gezeigt wird:
//   - der ganze Run bei 1x mit Zeitraffer (so läuft die Szene) und zum Vergleich ohne
//   - ein Bosskampf beim Standard-Tempo der Szene (defaultSceneSpeed in combatRules.js):
//     Durchschnitt und längster Bosskampf
//   - der ganze Run beim Standard-Tempo
// ============================================================

import { simulateRun } from '../src/systems/combat/CombatSimulator.js';
import { computeEncounterTimeline } from '../src/systems/combat/BattleTimeline.js';
import { DUNGEONS } from '../src/data/dungeons.js';
import { COMBAT_RULES } from '../src/data/combatRules.js';
import { STANDARD_GROUP, createGroup } from './messhilfen.mjs';

const RUNS = Number(process.argv[2] || 100);
const PAUSE_BETWEEN_ENCOUNTERS = 1.2; // wie TRAVEL_SECONDS in DayEndOverlay.js
const DEFAULT_SPEED = COMBAT_RULES.defaultSceneSpeed || 1; // Standard-Tempo der Szene

console.log('Standard-Tempo der Szene:', DEFAULT_SPEED + 'x');
for (const dungeon of DUNGEONS) {
  // Gruppe auf der Stufe des Dungeons, grün ausgerüstet: ein typischer Run
  let rounds = 0;
  let seconds = 0;
  let secondsWithoutTimeLapse = 0;
  let wins = 0;
  let bossFights = 0;
  let bossSeconds = 0;
  let longestBoss = 0;
  for (let i = 0; i < RUNS; i++) {
    const group = createGroup(STANDARD_GROUP, dungeon.level, dungeon.level);
    const result = simulateRun({ heroes: group, dungeonId: dungeon.id, seed: 1 + i * 7919, recordLog: true });
    if (result.outcome === 'success') {
      wins++;
    }
    for (const encounter of result.encounters) {
      const duration = computeEncounterTimeline(encounter.log, encounter.encounterType).duration;
      rounds += encounter.rounds;
      seconds += duration + PAUSE_BETWEEN_ENCOUNTERS;
      secondsWithoutTimeLapse += computeEncounterTimeline(encounter.log).duration + PAUSE_BETWEEN_ENCOUNTERS;
      if (encounter.encounterType === 'boss') {
        bossFights++;
        bossSeconds += duration / DEFAULT_SPEED;
        longestBoss = Math.max(longestBoss, duration / DEFAULT_SPEED);
      }
    }
  }
  console.log(dungeon.id.padEnd(13), 'Lv', String(dungeon.level).padStart(2) + ':',
    'Ø', (rounds / RUNS).toFixed(1), 'Runden,',
    'Run Ø', Math.round(seconds / RUNS), 's bei 1x',
    '(ohne Zeitraffer ' + Math.round(secondsWithoutTimeLapse / RUNS) + ' s),',
    'Run Ø', Math.round(seconds / RUNS / DEFAULT_SPEED), 's bei ' + DEFAULT_SPEED + 'x,',
    'Boss Ø', Math.round(bossSeconds / Math.max(1, bossFights)), 's, max', Math.round(longestBoss), 's,',
    'Siege', Math.round((wins / RUNS) * 100) + ' %');
}
