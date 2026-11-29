// ============================================================
// DAYHIGHLIGHTS – welche Kämpfe des Abends laufen bei "Höhepunkte" als Szene?
//
// Nicht jeder Run ist spannend. Den zehnten Sieg in der Bärenhöhle muss man nicht ansehen.
// Ein Run ist ein Höhepunkt, wenn er eine Geschichte hat:
//   - der Raid
//   - der erste Versuch in einem Dungeon
//   - zum ersten Mal geschafft
//   - nicht geschafft (Niederlage, Rückzug, Zeit abgelaufen)
//   - geschafft, aber mit Gefallenen
// Welche dieser Regeln gelten, steht in highlightRules in data/combatRules.js.
// Alle anderen Runs zeigt der Tagesabschluss gleich als Ergebnis-Karte.
//
// Innerhalb eines Höhepunkts laufen alle Bosskämpfe. Trash-Kämpfe nur, wenn dort etwas passiert
// (ein Held fällt oder der Kampf geht verloren), wenn trashOnlyWithStory eingeschaltet ist.
// ============================================================

import { COMBAT_RULES } from '../data/combatRules.js';

// Warum ist dieser Run ein Höhepunkt? Gibt den Namen der Regel zurück, oder null (kein Höhepunkt).
// report = Bericht des Runs (Game.finishExpedition oder Game.finishRaid), isRaid = true beim Raid
export function getHighlightReason(report, isRaid = false) {
  const rules = COMBAT_RULES.highlightRules;
  if (isRaid) {
    return rules.raid ? 'raid' : null;
  }
  if (rules.firstAttempt && report.firstAttempt) {
    return 'firstAttempt';
  }
  if (rules.firstClear && report.firstClear) {
    return 'firstClear';
  }
  if (rules.defeat && report.outcome !== 'success') {
    return 'defeat';
  }
  if (rules.fallen && report.fallenNames && report.fallenNames.length > 0) {
    return 'fallen';
  }
  return null;
}

// Ist dieser Run ein Höhepunkt?
export function isHighlightRun(report, isRaid = false) {
  return getHighlightReason(report, isRaid) !== null;
}

// Läuft diese Begegnung eines Höhepunkts als Szene?
// encounter = Ergebnis einer Begegnung (aus result.encounters, mit Kampfbericht "log")
export function isHighlightEncounter(encounter) {
  if (encounter.encounterType !== 'trash' || !COMBAT_RULES.highlightRules.trashOnlyWithStory) {
    return true;
  }
  if (encounter.outcome !== 'victory') {
    return true;
  }
  return (encounter.log || []).some((entry) => entry.heroFallen);
}
