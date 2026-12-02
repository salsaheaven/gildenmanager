// ============================================================
// FORSCHUNG IM GILDENARCHIV – Goldfresser fürs Endgame (entschieden 2026-12-02, siehe KONZEPT.md)
// Die Regeln (starten, Forschungstag bei endDay, Wirkung) stehen in systems/ResearchSystem.js,
// den Stand der Gilde hält entities/Research.js.
//
// Drei Zweige mit je 2 Stufen. Auf jeder Stufe wählt man eins von zwei Projekten (wie bei den Talenten).
// Umentscheiden = das andere Projekt erforschen; ist es fertig, ersetzt es das alte (kostet also wieder Gold).
// Stufe 2 eines Zweigs braucht ein Projekt aus Stufe 1. Die Meisterschaft am Ende braucht Stufe 2
// und lässt sich endlos wiederholen, jede Stufe teurer als die vorige: Dort hat Gold immer einen Nutzen.
// Es wird immer nur EINE Forschung gleichzeitig betrieben. Fertig ist sie bei "Tag beenden".
// Bewusst keine Forschung, die Gold einbringt (sonst wäre das Archiv kein Goldfresser).
//
// Ein Projekt: { id, name, text, cost (Gold), days, effects }
// Meisterschaft: { id, name, text, baseCost, costGrowth (Faktor pro Stufe), days, effectsPerLevel }
//
// effects (werden über alle erforschten Projekte und Meisterschafts-Stufen zusammengezählt):
//   dungeonDamageDone / dungeonDamageTaken = Schaden bzw. erlittener Schaden in Dungeons (0.05 = +5 %)
//   raidDamageDone / raidDamageTaken       = dasselbe im Raid
//   xpBonus              = mehr EP aus Dungeons und Raids (0.15 = +15 %)
//   injuryDaysReduction  = Verletzungen dauern so viele Tage kürzer (mindestens 1 Tag)
//   workSpeedBonus       = Arbeiter in Schmiede und Alchemielabor schaffen mehr pro Tag (0.25 = +25 %)
//   consumablePriceFactor = Preise beim Händler (−0.2 = 20 % billiger)
//   upgradeChanceBonus   = mehr Erfolgschance beim Verbessern ab +6 (0.05 = +5 Prozentpunkte)
//   upgradeCostFactor    = Gold-Kosten beim Verbessern (−0.2 = 20 % billiger)
//   determinationBonus   = Raid-Entschlossenheit wirkt stärker (0.5 = jeder Stapel zählt 50 % mehr)
//   lootMotivationBonus  = Motivation nach einem Raid-Item: zusätzlicher Schaden (0.05 = +5 %)
//   veilFactor           = Schleier der Nacht wirkt schwächer (−0.25 = 25 % schwächer)
// Zahlen grob gesetzt und mit tools/bot-durchlauf.mjs geprüft.
// ============================================================

export const RESEARCH_BRANCHES = [
  {
    id: 'combat',
    name: 'Kriegskunst',
    description: 'Erfahrung, Erholung und Schlagkraft in Dungeons',
    tiers: [
      [
        { id: 'fieldSurgeon', name: 'Feldscher-Handbuch', text: 'Verletzungen dauern 1 Tag kürzer', cost: 700, days: 3,
          effects: { injuryDaysReduction: 1 } },
        { id: 'battleChronicles', name: 'Kampfchroniken', text: '+15 % EP aus Dungeons und Raids', cost: 700, days: 3,
          effects: { xpBonus: 0.15 } },
      ],
      [
        { id: 'assaultDrill', name: 'Angriffsdrill', text: '+5 % Schaden in Dungeons', cost: 1400, days: 4,
          effects: { dungeonDamageDone: 0.05 } },
        { id: 'shieldDrill', name: 'Schildwall-Drill', text: '−5 % erlittener Schaden in Dungeons', cost: 1400, days: 4,
          effects: { dungeonDamageTaken: -0.05 } },
      ],
    ],
    mastery: { id: 'weaponMastery', name: 'Waffenmeisterschaft', text: '+1 % Schaden in Dungeons pro Stufe',
      baseCost: 900, costGrowth: 1.35, days: 3, effectsPerLevel: { dungeonDamageDone: 0.01 } },
  },
  {
    id: 'raid',
    name: 'Raid-Taktik',
    description: 'Ausdauer, Beute und Schutz im Raid',
    tiers: [
      [
        { id: 'stubbornResolve', name: 'Zähe Entschlossenheit', text: 'Raid-Entschlossenheit wirkt 50 % stärker', cost: 800, days: 3,
          effects: { determinationBonus: 0.5 } },
        { id: 'lootGlory', name: 'Beuteruhm', text: 'Motivierte Helden machen +5 % mehr Schaden', cost: 800, days: 3,
          effects: { lootMotivationBonus: 0.05 } },
      ],
      [
        { id: 'veilLore', name: 'Schleierkunde', text: 'Der Schleier der Nacht wirkt 25 % schwächer', cost: 1600, days: 4,
          effects: { veilFactor: -0.25 } },
        { id: 'raidFormation', name: 'Raid-Formation', text: '−5 % erlittener Schaden im Raid', cost: 1600, days: 4,
          effects: { raidDamageTaken: -0.05 } },
      ],
    ],
    mastery: { id: 'raidMastery', name: 'Raid-Meisterschaft', text: '+1 % Schaden im Raid pro Stufe',
      baseCost: 1000, costGrowth: 1.35, days: 3, effectsPerLevel: { raidDamageDone: 0.01 } },
  },
  {
    id: 'craft',
    name: 'Handwerk',
    description: 'Werkstätten, Händler und Verbessern',
    tiers: [
      [
        { id: 'workshopOrganisation', name: 'Werkstatt-Ordnung', text: 'Arbeiter in Schmiede und Labor schaffen 25 % mehr', cost: 600, days: 3,
          effects: { workSpeedBonus: 0.25 } },
        { id: 'merchantNetwork', name: 'Händlernetz', text: 'Waren beim Händler 20 % billiger', cost: 600, days: 3,
          effects: { consumablePriceFactor: -0.2 } },
      ],
      [
        { id: 'fineSmithing', name: 'Feinschmiedekunst', text: '+5 % Chance beim Verbessern ab +6', cost: 1200, days: 4,
          effects: { upgradeChanceBonus: 0.05 } },
        { id: 'thriftySmithing', name: 'Sparsames Schmieden', text: 'Verbessern kostet 20 % weniger Gold', cost: 1200, days: 4,
          effects: { upgradeCostFactor: -0.2 } },
      ],
    ],
    mastery: { id: 'masterWorkshop', name: 'Meisterwerkstatt', text: 'Arbeiter schaffen 5 % mehr pro Stufe',
      baseCost: 800, costGrowth: 1.35, days: 3, effectsPerLevel: { workSpeedBonus: 0.05 } },
  },
];

// Ein Zweig nach id
export function getResearchBranch(branchId) {
  const branch = RESEARCH_BRANCHES.find((entry) => entry.id === branchId);
  if (!branch) {
    throw new Error('Unbekannter Forschungszweig: ' + branchId);
  }
  return branch;
}

// Ein Projekt nach id: { branch, tierIndex, project } oder null
export function findResearchProject(projectId) {
  for (const branch of RESEARCH_BRANCHES) {
    for (let tierIndex = 0; tierIndex < branch.tiers.length; tierIndex++) {
      const project = branch.tiers[tierIndex].find((entry) => entry.id === projectId);
      if (project) {
        return { branch, tierIndex, project };
      }
    }
  }
  return null;
}
