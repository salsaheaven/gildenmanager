// ============================================================
// HEILER-VERGLEICH – Wie schlagen sich die drei Heiler in derselben Gruppe?
//
// Aufruf:  node tools/heiler-vergleich.mjs [Runs pro Feld]
// Gruppe: Krieger + <Heiler> + Magier + Schurke + Barbar (Barbar = zweiter Nahkämpfer vorne,
// damit Mechaniken auf die vordere Reihe nicht nur den Tank treffen).
// Jeder Dungeon auf seiner Stufe, Ausrüstung grün aus dem vorherigen Dungeon (wie gruppen-vergleich.mjs).
// Jedes Feld: "Siege % / Runs mit Gefallenen %".
// Gedacht für den Nahkampf-Druiden (2026-11-30): Ist er gleichwertig, aber anders?
// ============================================================

import { DUNGEONS } from '../src/data/dungeons.js';
import { measureRuns } from './messhilfen.mjs';

const RUNS = Number(process.argv[2] || 300);
const HEALERS = ['priest', 'runeweaver', 'druid'];

console.log('Dungeon'.padEnd(24), HEALERS.map((name) => name.padEnd(10)).join(' | '));
for (let i = 0; i < DUNGEONS.length; i++) {
  const dungeon = DUNGEONS[i];
  const itemLevel = i === 0 ? 0 : DUNGEONS[i - 1].level;
  const cells = [];
  for (const healer of HEALERS) {
    const classIds = ['warrior', healer, 'mage', 'rogue', 'barbarian'];
    const result = measureRuns({ classIds, dungeonId: dungeon.id, level: dungeon.level, itemLevel, runs: RUNS });
    cells.push((result.win + '/' + result.fall).padEnd(10));
  }
  console.log((dungeon.id + ' L' + dungeon.level).padEnd(24), cells.join(' | '));
}
