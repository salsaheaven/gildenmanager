// ============================================================
// GEBÄUDE DER GILDENHALLE – was man bauen kann, was es kostet und was es bewirkt
// Die Regeln (bauen, Bauzeit, Unterhalt) stehen in systems/BuildingSystem.js,
// den Stand der Gilde (welche Stufe, was gerade gebaut wird) hält entities/GuildHall.js.
//
// Jedes Gebäude hat 3 Stufen. Pro Stufe:
//   cost      = Baukosten { gold } (seit 2026-11-30 nur Gold: vorher Gold + Staub, 1 Staub ≈ 1,5 Gold)
//   buildDays = so viele Tage dauert der Bau (fertig bei "Tag beenden")
//   upkeep    = Unterhalt in Gold pro Tag, solange das Gebäude steht (gilt für diese Stufe, nicht zusätzlich)
//   effects   = Wirkungen auf dieser Stufe (ersetzen die der Stufe davor). Mögliche Felder:
//     extraHeroSlots      = so viele Helden mehr in der Gilde (Kaserne)
//     injuryAvoidChance   = Chance, dass ein Gefallener gar nicht verletzt wird (Lazarett)
//     upgradeChanceBonus  = mehr Erfolgschance beim Verbessern ab +6 (Schmiede, 0.05 = +5 Prozentpunkte)
//     workshopLevel       = Stufe der Schmiede-Werkstatt: was die Arbeiter herstellen können (siehe data/workshops.js)
//     maxWorkers          = so viele Arbeiter kann die Werkstatt (Schmiede, Alchemielabor, Handelskontor) höchstens beschäftigen
//     tradeLevel          = Stufe des Handelskontors: wie viel Gold ein Händler pro Tag einbringt (siehe data/workshops.js)
//     brewTier            = welche Tränke die Alchemisten brauen können (Alchemielabor, siehe data/workshops.js)
//     trainingXpBonus     = mehr EP beim Training (Trainingshalle, 0.25 = +25 %)
//     trainingCostFactor  = Anteil der Trainingskosten (0.8 = 20 % billiger)
//     scoutingRunDays     = für wie viele Kampftage eine Erkundung hält (Kartenraum; ohne Kartenraum 1)
//     defeatForecast      = der Dungeon-Bildschirm zeigt vorab, woran die Gruppe wohl scheitern würde (Kartenraum)
//     extraCandidates     = so viele Bewerber mehr in der Taverne (Taverne, siehe candidateCount in data/balancing.js)
//     candidateRarityFactor = die Chancen auf seltene, epische und legendäre Bewerber mal diesen Faktor
//                           (Taverne; die häufigste Seltenheit bleibt gleich, siehe recruitChance in data/heroRarities.js)
//   text      = kurze Beschreibung der Stufe für die Anzeige
//
// Unterhalt: Reicht das Gold am Abend nicht für den ganzen Unterhalt, wird nichts bezahlt
// und kein Gebäude wirkt am nächsten Tag (bis wieder genug Gold da ist).
// Zahlen grob gesetzt, gebalanced wird am Ende.
// ============================================================

export const BUILDINGS = {
  barracks: {
    name: 'Kaserne',
    description: 'Schlafplätze für mehr Helden',
    levels: [
      { cost: { gold: 220 }, buildDays: 2, upkeep: 4, effects: { extraHeroSlots: 5 }, text: '+5 Heldenplätze' },
      { cost: { gold: 520 }, buildDays: 3, upkeep: 8, effects: { extraHeroSlots: 10 }, text: '+10 Heldenplätze' },
      { cost: { gold: 1050 }, buildDays: 4, upkeep: 14, effects: { extraHeroSlots: 15 }, text: '+15 Heldenplätze' },
    ],
  },
  infirmary: {
    name: 'Lazarett',
    description: 'Heiler kümmern sich um Gefallene, damit sie nicht ausfallen',
    levels: [
      { cost: { gold: 170 }, buildDays: 1, upkeep: 3, effects: { injuryAvoidChance: 0.25 }, text: '25 % der Gefallenen sind gleich wieder fit' },
      { cost: { gold: 460 }, buildDays: 2, upkeep: 6, effects: { injuryAvoidChance: 0.5 }, text: '50 % der Gefallenen sind gleich wieder fit' },
      { cost: { gold: 940 }, buildDays: 3, upkeep: 10, effects: { injuryAvoidChance: 0.75 }, text: '75 % der Gefallenen sind gleich wieder fit' },
    ],
  },
  forge: {
    name: 'Schmiede',
    description: 'Arbeiter stellen Ausrüstung her, Verbessern wird sicherer',
    levels: [
      { cost: { gold: 280 }, buildDays: 2, upkeep: 4, effects: { workshopLevel: 1, maxWorkers: 2, upgradeChanceBonus: 0.05 }, text: 'Bis zu 2 Arbeiter: zufällige Ausrüstung für deine Helden, +5 % Chance beim Verbessern' },
      { cost: { gold: 650 }, buildDays: 3, upkeep: 8, effects: { workshopLevel: 2, maxWorkers: 4, upgradeChanceBonus: 0.1 }, text: 'Bis zu 4 Arbeiter, bessere Items, Platz und Rüstungsart wählbar, +10 % Chance' },
      { cost: { gold: 1210 }, buildDays: 4, upkeep: 14, effects: { workshopLevel: 3, maxWorkers: 6, upgradeChanceBonus: 0.15 }, text: 'Bis zu 6 Arbeiter, noch bessere Items, für eine Klasse, Meisterstück: Set-Teil nach Wahl, +15 % Chance' },
    ],
  },
  alchemyLab: {
    name: 'Alchemielabor',
    description: 'Alchemisten brauen jeden Tag Tränke für die Vorratskammer',
    levels: [
      { cost: { gold: 160 }, buildDays: 1, upkeep: 3, effects: { brewTier: 1, maxWorkers: 2 }, text: 'Bis zu 2 Alchemisten: Heil-, Manatränke und Verbandszeug' },
      { cost: { gold: 450 }, buildDays: 2, upkeep: 6, effects: { brewTier: 2, maxWorkers: 4 }, text: 'Bis zu 4 Alchemisten, auch Schutztränke' },
      { cost: { gold: 900 }, buildDays: 3, upkeep: 10, effects: { brewTier: 3, maxWorkers: 6 }, text: 'Bis zu 6 Alchemisten, auch Wutelixier und Steinhaut' },
    ],
  },

  trainingHall: {
    name: 'Trainingshalle',
    description: 'Besseres Training für Helden, die nicht kämpfen',
    levels: [
      { cost: { gold: 220 }, buildDays: 2, upkeep: 4, effects: { trainingXpBonus: 0.25, trainingCostFactor: 0.8 }, text: 'Training +25 % EP, 20 % billiger' },
      { cost: { gold: 510 }, buildDays: 3, upkeep: 8, effects: { trainingXpBonus: 0.5, trainingCostFactor: 0.6 }, text: 'Training +50 % EP, 40 % billiger' },
      { cost: { gold: 990 }, buildDays: 4, upkeep: 12, effects: { trainingXpBonus: 0.75, trainingCostFactor: 0.4 }, text: 'Training +75 % EP, 60 % billiger' },
    ],
  },
  mapRoom: {
    name: 'Kartenraum',
    description: 'Karten und Berichte machen Erkundungen wertvoller',
    levels: [
      { cost: { gold: 170 }, buildDays: 1, upkeep: 3, effects: { scoutingRunDays: 2 }, text: 'Eine Erkundung hält 2 Kampftage' },
      { cost: { gold: 460 }, buildDays: 2, upkeep: 6, effects: { scoutingRunDays: 3 }, text: 'Eine Erkundung hält 3 Kampftage' },
      { cost: { gold: 940 }, buildDays: 3, upkeep: 10, effects: { scoutingRunDays: 3, defeatForecast: true }, text: 'Zeigt vorab, woran die Gruppe wohl scheitern würde' },
    ],
  },
  // Mehr und bessere Bewerber (entschieden 2026-12-01). Seltene Helden kosten aber auch mehr Anheuern und Sold.
  // Faktor 3 auf Stufe 3: etwa 57 % ungewöhnlich, 34 % selten, 7,5 % episch, 1 % legendär (statt 80/16/3,5/0,5).
  tavern: {
    name: 'Taverne',
    description: 'Ein besserer Ruf lockt mehr und bessere Bewerber an',
    levels: [
      { cost: { gold: 200 }, buildDays: 2, upkeep: 3, effects: { extraCandidates: 1, candidateRarityFactor: 1.5 }, text: '+1 Bewerber, seltene Bewerber 1,5-mal so oft' },
      { cost: { gold: 480 }, buildDays: 3, upkeep: 6, effects: { extraCandidates: 2, candidateRarityFactor: 2 }, text: '+2 Bewerber, seltene Bewerber doppelt so oft' },
      { cost: { gold: 950 }, buildDays: 4, upkeep: 10, effects: { extraCandidates: 3, candidateRarityFactor: 3 }, text: '+3 Bewerber, seltene Bewerber 3-mal so oft' },
    ],
  },
  // Händler verdienen jeden Tag Gold (entschieden 2026-11-30): ein langsamer, sicherer Weg zu mehr Gold.
  // Lohnt sich erst nach vielen Tagen (siehe data/workshops.js, tradingPost), damit man das Spiel nicht zu schnell "kauft".
  tradingPost: {
    name: 'Handelskontor',
    description: 'Händler machen jeden Tag Geschäfte und bringen Gold ein',
    levels: [
      { cost: { gold: 300 }, buildDays: 2, upkeep: 4, effects: { maxWorkers: 2, tradeLevel: 1 }, text: 'Bis zu 2 Händler' },
      { cost: { gold: 700 }, buildDays: 3, upkeep: 8, effects: { maxWorkers: 4, tradeLevel: 2 }, text: 'Bis zu 4 Händler, bessere Geschäfte' },
      { cost: { gold: 1300 }, buildDays: 4, upkeep: 14, effects: { maxWorkers: 6, tradeLevel: 3 }, text: 'Bis zu 6 Händler, die besten Geschäfte' },
    ],
  },
};

// Reihenfolge der Gebäude in der Anzeige
export const BUILDING_ORDER = ['barracks', 'tavern', 'infirmary', 'forge', 'alchemyLab', 'tradingPost', 'trainingHall', 'mapRoom'];

export function getBuilding(buildingId) {
  const building = BUILDINGS[buildingId];
  if (!building) {
    throw new Error('Unbekanntes Gebäude: ' + buildingId);
  }
  return building;
}
