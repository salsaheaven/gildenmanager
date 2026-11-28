// ============================================================
// BALANCING
// Allgemeine Zahlen, an denen man drehen kann, damit sich das Spiel gut anfühlt.
// ============================================================

export const BALANCING = {
  // Gold zu Beginn eines neuen Spiels.
  // Reicht für eine Gruppe aus 5 grünen Helden (5 × 40) plus ein paar Mal neue Bewerber rufen,
  // oder für 4 grüne und einen blauen Helden.
  startGold: 350,

  // Kisten zu Beginn eines neuen Spiels (damit man sofort etwas öffnen kann)
  startBoxes: ['wood', 'wood', 'silver'],

  // Pity-System: Nach so vielen Items ohne Episch oder Legendär
  // ist das nächste Item garantiert mindestens episch.
  pityEpicAfterItems: 25,

  // Schrott-Verwertung: Items bis zu dieser Seltenheit gelten als "Schrott" (Weiß und Grau).
  // Knöpfe "Schrott verkaufen/zerlegen" und die automatische Verwertung neuer Kisten-Items nutzen diese Grenze.
  junkMaxRarity: 'common',
  // So oft wird eine Waffe (oder ein Schild) aus einer Kiste gegen eine getauscht, die ein eigener Held tragen darf (0.7 = 70 %)
  ownClassWeaponChance: 0.7,

  // Was die Schatzkammer zum Pity-Stand anzeigt. Bewusst ungenau: keine Zahlen, nur eine Stimmung.
  // fromProgress = ab welchem Anteil des Weges (0 = gerade Glück gehabt, 1 = gleich garantiert)
  // level        = wie stark die Anzeige leuchtet (0 bis 3)
  // Raid-Pity: Nach so vielen Raid-Kisten ohne Legendär ist die nächste garantiert legendär
  raidLegendaryPityAfter: 6,

  pityHints: [
    { fromProgress: 0,   level: 0, text: 'Das Glück schlummert noch.' },
    { fromProgress: 0.4, level: 1, text: 'Ein leises Kribbeln liegt in der Luft …' },
    { fromProgress: 0.7, level: 2, text: 'Etwas Großes kündigt sich an!' },
    { fromProgress: 0.9, level: 3, text: 'Das Glück ist dir ganz nah!' },
  ],

  // ---------- Helden & Taverne ----------

  // Wie viele Helden die Gilde höchstens haben kann (später erweiterbar durch die Kaserne)
  maxHeroes: 20,

  // Wie viele Bewerber gleichzeitig in der Taverne warten
  candidateCount: 4,

  // Garantie in der Taverne: Fehlt dem Kader für die nächste vollständige Gruppe diese Position
  // (systems/GroupCounter.js), sind mindestens so viele Bewerber dieser Position im Angebot.
  // positionIds aus data/groupRules.js, z.B. { healer: 1 } = solange kein Heiler übrig ist, kommt mindestens einer.
  candidateGuarantee: { healer: 1 },

  // Neue Bewerber kommen jeden Morgen (nach "Tag beenden").
  // Gold, um sofort neue Bewerber zu rufen
  candidateRerollCost: 20,

  // ---------- Dungeons ----------

  // So viele Berichte über abgeschlossene Runs werden aufgehoben
  keptReports: 10,
};
