// ============================================================
// KRAFT GEGEN KONTER – Kommt eine Gruppe nur aus Kraftpaketen (kein einziger Konter) genauso weit
// wie eine Gruppe aus Spezialisten, die alle Mechaniken kontert? (Klassen-Identität, KONZEPT.md)
//
// Aufruf:  node tools/kraft-gegen-konter.mjs [Runs pro Feld]
// Jeder Dungeon auf seiner Stufe, grüne Ausrüstung des vorigen Dungeons. Feld = Siege in %.
//   Kraft:  Paladin, Priester, Barbar, Magier, Chronomant (alle Kraftpakete, kein Konter)
//   Konter: Krieger, Runenwirker, Schurke, Hexenmeister, Schamane (Abfangen, Fluch lösen, Unterbrechen, Wutanfall dämpfen)
//   Mix:    Krieger, Priester, Schurke, Magier, Schamane (wie ein Spieler, der gemischt aufstellt)
// Ziel: Keine Gruppe ist überall vorne. Ohne Konter wird es teurer (mehr Gefallene), aber nicht aussichtslos.
// ============================================================

import { DUNGEONS } from '../src/data/dungeons.js';
import { measureRuns } from './messhilfen.mjs';

const RUNS = Number(process.argv[2] || 200);
const GROUPS = {
  Kraft: ['paladin', 'priest', 'barbarian', 'mage', 'chronomancer'],
  Konter: ['warrior', 'runeweaver', 'rogue', 'warlock', 'shaman'],
  Mix: ['warrior', 'priest', 'rogue', 'mage', 'shaman'],
};

console.log('Dungeon'.padEnd(18) + Object.keys(GROUPS).map((name) => name.padStart(14)).join(''));
const sums = {};
for (let i = 0; i < DUNGEONS.length; i++) {
  const dungeon = DUNGEONS[i];
  const itemLevel = i === 0 ? 0 : DUNGEONS[i - 1].level;
  const cells = [];
  for (const name in GROUPS) {
    const result = measureRuns({ classIds: GROUPS[name], dungeonId: dungeon.id, level: dungeon.level, itemLevel, runs: RUNS });
    sums[name] = (sums[name] || 0) + result.win;
    cells.push((result.win + ' / ' + result.fall).padStart(14));
  }
  console.log((dungeon.id + ' L' + dungeon.level).padEnd(18) + cells.join(''));
}
console.log('Ø Siege'.padEnd(18) + Object.keys(GROUPS).map((name) => String(Math.round(sums[name] / DUNGEONS.length)).padStart(14)).join(''));
console.log('(Feld: Siege % / Runs mit Gefallenen %)');
