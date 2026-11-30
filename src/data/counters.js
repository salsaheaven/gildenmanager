// ============================================================
// KONTER – wer welche Boss-Mechanik kontern kann (für Kampf, Dungeonführer, Auto-Gruppe und Heldenliste)
//
// Klassen-Identität (entschieden 2026-11-30, siehe KONZEPT.md):
//   Jede Klasse ist entweder SPEZIALIST (kann einen Konter fest über ihre Klasse, macht dafür weniger Schaden
//   bzw. Heilung) oder KRAFTPAKET (kann keinen Konter, ist dafür in ihrer Rolle die Stärkste; 'strength' in heroClasses.js).
//   Konter gibt es nur noch über die Klasse, nicht mehr über Talente.
//   Jeder Konter liegt bei genau zwei Klassen auf verschiedenen Positionen, damit die Gruppe frei bleibt.
//
// id        = Art des Konters
// name      = Anzeige (Dungeonführer, Heldenliste)
// classIds  = Klassen, die ihn können (Spezialisten)
// Welche Mechanik welchen Konter braucht, steht in getCounterIds.
//
// Panzer brechen und Wutanfall dämpfen wirken über Punkte: Der Panzer bzw. Wutanfall des Bosses
// hat breakPoints Punkte, ein Spezialist bringt COUNTER_POINTS Punkte.
//   Panzer brechen: Jeder Treffer eines solchen Helden am Boss zieht seine Punkte ab.
//   Wutanfall dämpfen: Der Held nutzt seinen Zug, um den Boss zu beruhigen (zieht seine Punkte ab).
// ============================================================

export const COUNTERS = [
  { id: 'interrupt', name: 'Unterbrechen', classIds: ['rogue', 'hunter'] },
  { id: 'cleanse', name: 'Fluch lösen', classIds: ['runeweaver', 'shaman'] },
  { id: 'block', name: 'Abfangen', classIds: ['warrior', 'runeweaver'] },
  { id: 'breakShell', name: 'Panzer brechen', classIds: ['samurai', 'monk'] },
  { id: 'calm', name: 'Wutanfall dämpfen', classIds: ['bard', 'warlock'] },
];

// Punkte eines Spezialisten gegen Panzer und Wutanfall (siehe oben)
export const COUNTER_POINTS = 2;

// Welche Konter passen zu einer Boss-Mechanik? (ids aus COUNTERS)
export function getCounterIds(mechanic) {
  const ids = [];
  if (mechanic.interruptible) {
    ids.push('interrupt');
  }
  if (mechanic.type === 'curse') {
    ids.push('cleanse');
  }
  if (mechanic.type === 'tankBuster') {
    ids.push('block');
  }
  if (mechanic.type === 'shell') {
    ids.push('breakShell');
  }
  if (mechanic.type === 'frenzy') {
    ids.push('calm');
  }
  return ids;
}

export function getCounter(counterId) {
  return COUNTERS.find((counter) => counter.id === counterId);
}
