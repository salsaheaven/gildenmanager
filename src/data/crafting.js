// ============================================================
// VERBESSERN – Zahlen fürs Verbessern von Items (+1 bis +10)
// Die Logik steht in systems/CraftingSystem.js.
//
// Seit 2026-11-30 gibt es kein Material mehr (kein Arkanstaub, keine Kräuter, keine Aschenessenz, kein Zerlegen):
// Alles läuft über Gold. Items stellen die Arbeiter der Schmiede her, Tränke die Alchemisten (data/workshops.js).
// Eine Verbesserung steckt im Item: Wer es verkauft, bekommt nur den Grundwert.
// ============================================================

export const UPGRADE_RULES = {
  maxLevel: 10,
  // Jede Stufe erhöht alle Werte um diesen Anteil der Grundwerte (0.06 = +6 %, bei +10 also +60 %)
  statBonusPerLevel: 0.06,
  // Kosten für die Stufe n: goldPerLevel × n Gold
  // (vorher 3 × n Staub und 10 × n Gold; 1 Staub ≈ 1,5 Gold, weil ein zerlegtes Item etwa so viel Staub gab,
  //  wie es beim Verkaufen Gold bringt)
  goldPerLevel: 15,
  // Ab dieser Stufe kostet es zusätzlich Gold: (n − extraGoldFromLevel + 1) × extraGoldPerLevel
  // (bei +6 also 8 Gold mehr, bei +10 40 Gold mehr)
  extraGoldFromLevel: 6,
  extraGoldPerLevel: 8,
  // Erfolgschance für die Zielstufe (fehlt eine Stufe, klappt es immer).
  // Fehlschlag: Das Gold ist weg, das Item bleibt auf seiner Stufe.
  successChance: { 6: 0.8, 7: 0.65, 8: 0.5, 9: 0.35, 10: 0.25 },
};
