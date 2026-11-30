// ============================================================
// HEROCOUNTERS – Welche Sonderfähigkeiten (Konter) hat ein Held?
// Für die Symbole auf den Heldenkacheln: So sieht man auf einen Blick, wer unterbrechen, Flüche lösen,
// abfangen, Panzer brechen oder Wutanfälle dämpfen kann.
//
// Pro Konter gibt es drei Fälle (siehe data/counters.js):
//   'class'      = kann die Klasse fest (Spezialist)
//   'talent'     = hat der Held über ein gewähltes Talent gelernt
//   'learnable'  = könnte er über ein Talent lernen, hat es aber (noch) nicht gewählt
// Konter, die die Klasse gar nicht kann, kommen nicht in die Liste.
// ============================================================

import { COUNTERS } from '../data/counters.js';

// Liste von { counterId, source } in der Reihenfolge von COUNTERS, z.B.
// [{ counterId: 'cleanse', source: 'class' }, { counterId: 'block', source: 'class' }] für den Runenwirker
export function getHeroCounters(hero) {
  const result = [];
  for (const counter of COUNTERS) {
    if (counter.classIds.includes(hero.classId)) {
      result.push({ counterId: counter.id, source: 'class' });
      continue;
    }
    const talentEntry = counter.talents.find((entry) => entry.classId === hero.classId);
    if (!talentEntry) {
      continue;
    }
    const learned = hero.talentIds.includes(talentEntry.talentId);
    result.push({ counterId: counter.id, source: learned ? 'talent' : 'learnable' });
  }
  return result;
}
