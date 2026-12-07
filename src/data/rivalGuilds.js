// ============================================================
// KI-GILDEN – die Rivalen auf dem Server (Kulisse: Rangliste und Neuigkeiten-Ticker)
// Jede KI-Gilde arbeitet sich der Reihe nach durch die Dungeons. Jeden Abend:
//   1. Mit attemptChance versucht sie ihren nächsten Dungeon.
//   2. Mit successChance schafft sie ihn (schwerere Dungeons sind schwerer, siehe RIVAL_RULES).
// Raid-Rennen: Hat sie alle Dungeons geschafft, raidet sie an den Raid-Tagen (wie du) und versucht sich
// Boss für Boss an den Raids (Raid 1, dann Raid 2). Der Ticker meldet Versuche und Siege,
// der erste Sieg über einen Raid-Boss auf dem Server ist ein Server-First.
// Wer langsamer ist als die Rivalen, verliert nichts. Wer zuerst ist, bekommt Ruhm (Server-First).
// Die Logik steht in systems/RivalSystem.js. Zahlen grob gesetzt, gebalanced wird am Ende.
//
// id           = interner Name
// name         = Anzeigename
// color        = Farbe in Rangliste und Ticker
// personality  = Beschreibung der Persönlichkeit (Anzeige)
// attemptChance = Chance pro Tag, dass sie es versucht
// successChance = Chance, dass ein Versuch klappt (im ersten Dungeon)
// ============================================================

export const RIVAL_GUILDS = [
  {
    id: 'ironFists', name: 'Die Eisenfäuste', color: '#ff6b3a',
    personality: 'Draufgänger: versuchen fast jeden Tag ihr Glück, scheitern aber oft',
    attemptChance: 0.9, successChance: 0.3,
  },
  {
    id: 'silverWolves', name: 'Orden der Silberwölfe', color: '#b8c4d6',
    personality: 'Gründlich: langsam, aber stetig',
    attemptChance: 0.45, successChance: 0.75,
  },
  {
    id: 'fortuneKnights', name: 'Glücksritter von Kragmoor', color: '#9be15d',
    personality: 'Wankelmütig: mal schnell, mal tagelang nichts',
    attemptChance: 0.3, successChance: 0.6,
  },
  {
    id: 'ashenCrown', name: 'Aschenkrone', color: '#c77dff',
    personality: 'Elite: die schnellste Gilde des Servers',
    attemptChance: 0.85, successChance: 0.55,
  },
];

export const RIVAL_RULES = {
  // Je Dungeon-Stufe über 1 sinkt die Erfolgschance auf diesen Anteil (0.9 = jeweils 10 % weniger).
  // W4 (2026-11-28): 0.9 → 0.915, damit die KI-Gilden auch die späten Dungeons rechtzeitig schaffen und
  // Server-Firsts umkämpft sind (gemessen mit tools/bot-durchlauf.mjs, siehe NOTIZEN-W4.md)
  // 2026-12-07: 0.915 → 0.93 (Testspieler: die KI-Gilden waren zu langsam). Gemessen nur mit den KI-Gilden, 40 Seeds:
  // schnellste Gilde schafft den letzten Dungeon im Mittel an Tag 87 statt 107 (vorher nur 29 von 40)
  successFactorPerLevel: 0.93,
  // Nicht jeder Fehlschlag kommt in den Ticker (sonst wird er zu voll): Chance auf eine Meldung
  failNewsChance: 0.3,
  // So viele Meldungen merkt sich der Ticker
  keptNews: 30,
  // Raid-Rennen: Erfolgschance an einem Raid-Boss = successChance der Gilde × raidSuccessFactor
  // 2026-12-07: 0.35 → 0.5: erster Raid-Boss einer KI-Gilde im Mittel an Tag 98 (vorher 125), Endboss in 10 % der Läufe (Tag 118–140, vorher nie)
  raidSuccessFactor: 0.5,
  // Jeder gescheiterte Versuch an einem Boss erhöht die Chance beim nächsten Mal (die Gilde lernt dazu)
  raidLearningPerAttempt: 0.05,
};

export function getRivalGuild(rivalId) {
  const rival = RIVAL_GUILDS.find((entry) => entry.id === rivalId);
  if (!rival) {
    throw new Error('Unbekannte KI-Gilde: ' + rivalId);
  }
  return rival;
}
