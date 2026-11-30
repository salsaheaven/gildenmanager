// ============================================================
// HEROCOUNTERS – Welche Sonderfähigkeiten (Konter) hat ein Held?
// Für die Symbole auf den Heldenkacheln: So sieht man auf einen Blick, wer unterbrechen, Flüche lösen,
// abfangen, Panzer brechen oder Wutanfälle dämpfen kann.
// Konter gibt es nur über die Klasse (Spezialisten, siehe data/counters.js). Kraftpakete haben keinen.
// ============================================================

import { COUNTERS } from '../data/counters.js';
import { getHeroClass } from '../data/heroClasses.js';

// Liste der Konter-ids in der Reihenfolge von COUNTERS, z.B. ['cleanse', 'block'] für den Runenwirker
export function getHeroCounters(hero) {
  return COUNTERS.filter((counter) => counter.classIds.includes(hero.classId)).map((counter) => counter.id);
}

// Ist die Klasse ein Kraftpaket (kein Konter, dafür in ihrer Rolle die Stärkste)? Erkennbar an 'strength' in heroClasses.js.
export function isPowerClass(classId) {
  return Boolean(getHeroClass(classId).strength);
}
