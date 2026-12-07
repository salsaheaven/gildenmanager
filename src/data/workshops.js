// ============================================================
// WERKSTÄTTEN – Arbeiter in Schmiede, Alchemielabor und Handelskontor (entschieden 2026-11-30)
// Statt Material zu sammeln und selbst zu schmieden oder zu brauen, heuert man für Gold Arbeiter an.
// Sie arbeiten jeden Tag (bei "Tag beenden") und liefern Items, Tränke bzw. Gold.
//   Mehr Arbeiter   = schneller (jeder Arbeiter schafft pro Tag einen Arbeitstag)
//   Höhere Stufe    = bessere Items und mehr Auswahl (Schmiede) bzw. stärkere Tränke (Labor)
// Die Logik steht in systems/WorkshopSystem.js, der Stand der Gilde in entities/Workshop.js.
// Wie viele Arbeiter eine Werkstatt höchstens beschäftigen kann, steht in data/buildings.js (maxWorkers).
//
// Pro Werkstatt:
//   hireCost  = einmalige Kosten pro neuem Arbeiter (Gold)
//   dailyWage = Lohn pro Arbeiter und Tag. Reicht das Gold am Abend nicht für alle Löhne der Werkstatt,
//               arbeitet dort an diesem Tag niemand (alles oder nichts, wie beim Unterhalt).
//
// Zahlen grob gesetzt: Ein Item bzw. Trank kostet über den Lohn etwa 40 % dessen, was es beim Händler kosten würde
// bzw. 20–30 Gold. Gebalanced wird am Ende.
// ============================================================

export const WORKSHOPS = {
  forge: {
    hireCost: 60,
    dailyWage: 12,
    // So viele Arbeitstage braucht ein normales Item (1 Arbeiter = 1 Arbeitstag pro Tag)
    workPerItem: 2,
    // Seltenheit der Items je Schmiede-Stufe (Gewichte, wie bei den Kisten)
    rarityByLevel: {
      1: { common: 55, uncommon: 40, rare: 5 },
      2: { uncommon: 50, rare: 42, epic: 8 },
      3: { uncommon: 25, rare: 55, epic: 20 },
    },
    // Ab dieser Stufe kann man einen bestimmten Platz + Rüstungsart (eine Item-Vorlage) bestellen
    templateOrderLevel: 2,
    // Ab dieser Stufe kann man Items für eine bestimmte Klasse bestellen
    classOrderLevel: 3,
    // Meisterstück (ab Stufe 3): ein Teil eines Klassen-Sets nach Wahl, immer Episch.
    // Kostet beim Bestellen einmal gold und braucht work Arbeitstage. Danach geht es mit der vorigen Bestellung weiter.
    // 2026-12-07: gold 500 → 2000 (Testspieler: Set-Teil nach Wahl war zu billig, sparte 20–35 Tage)
    masterwork: { level: 3, gold: 2000, work: 16, rarityId: 'epic' },
  },
  alchemyLab: {
    hireCost: 40,
    dailyWage: 8,
    // Arbeitstage pro Trank je nach Rezept-Stufe (siehe data/alchemy.js)
    workPerPotionByTier: { 1: 3, 2: 4, 3: 5 },
  },
  // Handelskontor: Händler bringen jeden Tag Gold ein. Der Lohn wird zuerst bezahlt, danach kommen die Einnahmen.
  // Gewinn pro Händler und Tag = Einnahme − Lohn (Stufe 1: 10, Stufe 2: 13, Stufe 3: 16 Gold), dazu kommt der Unterhalt.
  // Absichtlich langsam: Stufe 1 mit 2 Händlern hat sich nach etwa 30 Tagen bezahlt gemacht, ganz ausgebaut nach etwa 35.
  tradingPost: {
    hireCost: 80,
    dailyWage: 10,
    earningByLevel: { 1: 20, 2: 23, 3: 26 },
  },
};

// Bestell-Arten der Schmiede (in dieser Reihenfolge in der Auswahl)
//   random     = zufällige Ausrüstung, die irgendeinem deiner Helden passt
//   template   = genau diese Item-Vorlage (Platz + Rüstungsart), ab templateOrderLevel
//   class      = zufällige Ausrüstung für diese Klasse, ab classOrderLevel
//   masterwork = Meisterstück: Set-Teil nach Wahl, ab masterwork.level
export const FORGE_ORDER_TYPES = ['random', 'template', 'class', 'masterwork'];
