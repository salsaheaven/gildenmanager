// ============================================================
// MATERIAL, ZERLEGEN, VERBESSERN, SCHMIEDEN – Zahlen für alles, was mit Material zu tun hat
// Die Logik steht in systems/CraftingSystem.js (Zerlegen, Verbessern) und systems/ForgeSystem.js (Schmieden, Umschmieden).
// Brau-Rezepte stehen in data/alchemy.js.
//
// Material: Arkanstaub (aus jedem zerlegten Item; für Verbessern, Schmieden, Umschmieden und Gebäude),
// Kräuter (von der Aufgabe "Kräuter sammeln", zum Brauen im Alchemielabor)
// und Aschenessenz (nur aus Raid-Kisten, zum Umschmieden von Set-Teilen).
// Gestrichen 2026-11-29: Kristalle und Rohstoffe sind im Staub aufgegangen (Kristall ≈ 5 Staub, Rohstoff ≈ 1 Staub).
// Eine Verbesserung steckt im Item: Wer es zerlegt oder verkauft, bekommt nur den Grundwert.
// ============================================================

export const MATERIALS = {
  dust: { name: 'Arkanstaub', icon: '✧', color: '#c9b8ff' },
  herbs: { name: 'Kräuter', icon: '❀', color: '#9be15d' },
  // Raid-Zutat: nur aus Raid-Kisten, zum Umschmieden von Set-Teilen (siehe SET_REFORGE_RULES)
  ashEssence: { name: 'Aschenessenz', icon: '✦', color: '#ff8000' },
};

// So viel Material gibt ein zerlegtes Item, je nach Seltenheit
export const SALVAGE_YIELD = {
  poor: { dust: 2 },
  common: { dust: 3 },
  uncommon: { dust: 6 },
  rare: { dust: 12 },
  epic: { dust: 22 },
  legendary: { dust: 36 },
};

export const UPGRADE_RULES = {
  maxLevel: 10,
  // Jede Stufe erhöht alle Werte um diesen Anteil der Grundwerte (0.06 = +6 %, bei +10 also +60 %)
  statBonusPerLevel: 0.06,
  // Kosten für die Stufe n: dustPerLevel × n Staub und goldPerLevel × n Gold
  dustPerLevel: 3,
  goldPerLevel: 10,
  // Ab dieser Stufe kostet es zusätzlich Staub: (n − extraDustFromLevel + 1) × extraDustPerLevel
  // (früher Kristalle; bei +6 also 5 Staub mehr, bei +10 25 Staub mehr)
  extraDustFromLevel: 6,
  extraDustPerLevel: 5,
  // Erfolgschance für die Zielstufe (fehlt eine Stufe, klappt es immer).
  // Fehlschlag: Material und Gold sind weg, das Item bleibt auf seiner Stufe.
  successChance: { 6: 0.8, 7: 0.65, 8: 0.5, 9: 0.35, 10: 0.25 },
};

// Schmieden (ab Schmiede Stufe 1): Man wählt eine Item-Vorlage (also Platz und Rüstungsart),
// heraus kommt immer ein weißes Item. Es gleicht Pech bei der Beute aus, ersetzt sie aber nicht.
// Kein Gold, nur Staub. Bewusst nicht billiger als Dungeon-Runs: Der Staub fehlt dann beim Verbessern.
export const FORGE_RULES = {
  rarityId: 'common',
  cost: { dust: 14 },
  // Item-Level: Stufe des höchsten Dungeons, den die Gilde schon geschafft hat (sonst 1)
};

// Umschmieden (ab Schmiede Stufe 2): Ein Rüstungsteil aus dem Inventar bekommt eine andere Rüstungsart
// (gleicher Platz, gleiche Seltenheit, gleiches Item-Level, Verbesserung und Resistenzen bleiben).
// Muss teurer sein, als das Teil im Dungeon zu farmen: Die Kosten wachsen mit der Seltenheit.
export const REFORGE_RULES = {
  baseCost: { dust: 40 },
  // Faktor auf die Kosten je Seltenheit
  rarityFactor: { poor: 1, common: 1, uncommon: 1.5, rare: 2, epic: 3, legendary: 4 },
};

// Set-Teile umschmieden (mit Raid-Zutaten): Ein Set-Teil wird zum gleichen Platz eines anderen Sets,
// auch einer anderen Rüstungsart (entschieden 2026-11-06). Seltenheit, Item-Level, Verbesserung und
// Resistenzen bleiben, die Werte kommen von der neuen Vorlage. Ausgleich für Pech im Endgame.
export const SET_REFORGE_RULES = {
  cost: { ashEssence: 2, dust: 20 },
};
