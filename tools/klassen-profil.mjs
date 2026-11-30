// ============================================================
// KLASSEN-PROFIL – Ist jede Klasse in ihrer Rolle gut, und sind die Kraftpakete wirklich die Stärksten?
//
// Aufruf:  node tools/klassen-profil.mjs [Teil] [Runs pro Feld] [Position]
//   Teil "puppe":  reiner Schaden jeder Klasse an der Übungspuppe (20 Runden, Level 25, grüne Ausrüstung Stufe 24),
//                  allein mit Krieger + Priester, Ø aus 30 Kämpfen. Zeigt: Wer macht den meisten Schaden?
//   Teil "tausch": Grundgruppe Krieger + Priester + Schurke + Magier + Barde. Pro Position wird eine Klasse nach der
//                  anderen eingesetzt (z.B. alle Heiler statt des Priesters), jeder Dungeon auf seiner Stufe mit
//                  grüner Ausrüstung des vorigen Dungeons. Feld = Siege in %, am Ende der Durchschnitt.
//                  Zeigt: Wie viel bringt eine Klasse insgesamt (Werte UND Konter) in derselben Gruppe?
//   Teil "platz5": Krieger + Priester + Schurke + Magier, der 5. Platz wird mit jeder Klasse außer Tanks besetzt.
//                  Zeigt: Ist ein Unterstützer so viel wert wie ein weiterer Schadensmacher oder ein zweiter Heiler?
//   ohne Angabe: puppe und tausch. Position (freiwillig, nur bei "tausch"): nur diese Position messen, z.B. support
// Kraftpakete (⚡, 'strength' in heroClasses.js) sollen bei "puppe" bzw. in ihrer Rolle vorne liegen,
// Spezialisten gewinnen dafür dort, wo ihr Konter gebraucht wird (siehe KONZEPT.md, Klassen-Identität).
// ============================================================

import { simulateBattle } from '../src/systems/combat/CombatSimulator.js';
import { HERO_CLASSES, getHeroClass } from '../src/data/heroClasses.js';
import { DUNGEONS } from '../src/data/dungeons.js';
import { getPositionId } from '../src/data/groupRules.js';
import { createGroup, measureRuns } from './messhilfen.mjs';

const PART = process.argv[2] || 'alle';
const RUNS = Number(process.argv[3] || 200);
const ONLY_POSITION = process.argv[4] || null;
const BASE_GROUP = { tank: 'warrior', healer: 'priest', melee: 'rogue', ranged: 'mage', support: 'bard' };
const POSITION_ORDER = ['tank', 'healer', 'melee', 'ranged', 'support'];

function label(classId) {
  return (getHeroClass(classId).strength ? '⚡' : ' ') + classId;
}

function measureDummy() {
  console.log('Schaden an der Übungspuppe (Level 25, Ausrüstung Stufe 24, 20 Runden):');
  const rows = [];
  for (const heroClass of HERO_CLASSES) {
    let damage = 0;
    const fights = 30;
    for (let seed = 1; seed <= fights; seed++) {
      const group = createGroup(['warrior', 'priest', heroClass.id], 25, 24);
      const result = simulateBattle({ heroes: group, bossId: 'trainingDummy', seed });
      damage += result.heroes[2].damageDone;
    }
    rows.push({ classId: heroClass.id, positionId: getPositionId(heroClass), damage: Math.round(damage / fights) });
  }
  rows.sort((a, b) => b.damage - a.damage);
  for (const row of rows) {
    console.log('  ' + label(row.classId).padEnd(14) + row.positionId.padEnd(9) + String(row.damage).padStart(6));
  }
}

function measureSwaps() {
  console.log('Siege in % (Grundgruppe ' + Object.values(BASE_GROUP).join(', ') + '; eine Position getauscht):');
  console.log('  ' + ''.padEnd(24) + DUNGEONS.map((dungeon) => dungeon.id.slice(0, 6).padStart(7)).join('') + '      Ø');
  for (const positionId of POSITION_ORDER) {
    if (ONLY_POSITION && positionId !== ONLY_POSITION) {
      continue;
    }
    const candidates = HERO_CLASSES.filter((heroClass) => getPositionId(heroClass) === positionId);
    for (const heroClass of candidates) {
      const group = { ...BASE_GROUP, [positionId]: heroClass.id };
      const classIds = POSITION_ORDER.map((id) => group[id]);
      const wins = [];
      for (let i = 0; i < DUNGEONS.length; i++) {
        const dungeon = DUNGEONS[i];
        const itemLevel = i === 0 ? 0 : DUNGEONS[i - 1].level;
        wins.push(measureRuns({ classIds, dungeonId: dungeon.id, level: dungeon.level, itemLevel, runs: RUNS }).win);
      }
      const average = Math.round(wins.reduce((sum, win) => sum + win, 0) / wins.length);
      console.log('  ' + (positionId + ': ' + label(heroClass.id)).padEnd(24) + wins.map((win) => String(win).padStart(7)).join('') +
        String(average).padStart(7));
    }
  }
}

// 5. Platz: Unterstützer gegen weiteren Schadensmacher bzw. zweiten Heiler
function measureFifthSlot() {
  const base = ['warrior', 'priest', 'rogue', 'mage'];
  console.log('Siege in % (' + base.join(', ') + ' + 5. Platz):');
  console.log('  ' + ''.padEnd(24) + DUNGEONS.map((dungeon) => dungeon.id.slice(0, 6).padStart(7)).join('') + '      Ø');
  const candidates = HERO_CLASSES.filter((heroClass) => heroClass.role !== 'tank');
  candidates.sort((a, b) => POSITION_ORDER.indexOf(getPositionId(b)) - POSITION_ORDER.indexOf(getPositionId(a)));
  for (const heroClass of candidates) {
    const wins = [];
    for (let i = 0; i < DUNGEONS.length; i++) {
      const dungeon = DUNGEONS[i];
      const itemLevel = i === 0 ? 0 : DUNGEONS[i - 1].level;
      wins.push(measureRuns({ classIds: base.concat([heroClass.id]), dungeonId: dungeon.id, level: dungeon.level, itemLevel, runs: RUNS }).win);
    }
    const average = Math.round(wins.reduce((sum, win) => sum + win, 0) / wins.length);
    console.log('  ' + (getPositionId(heroClass) + ': ' + label(heroClass.id)).padEnd(24) + wins.map((win) => String(win).padStart(7)).join('') +
      String(average).padStart(7));
  }
}

if (PART === 'platz5') {
  measureFifthSlot();
}
if (PART === 'puppe' || PART === 'alle') {
  measureDummy();
}
if (PART === 'tausch' || PART === 'alle') {
  measureSwaps();
}
