// ============================================================
// RAIDS – große Kämpfe mit bis zu 20 Helden in 4 Gruppen (siehe "Raids" in KONZEPT.md)
//
// RAID_RULES = Regeln für alle Raids:
//   raidDays     = an welchen Wochentagen geraidet wird (1 = erster Tag der Woche … 7 = letzter).
//                  An Raid-Tagen gibt es keine Dungeon-Runs (5 Dungeon-Tage, 2 Raid-Tage pro Woche).
//   daysPerWeek  = so viele Tage hat eine Woche (die Wochen-Sperre gilt pro Woche)
//   groupCount   = so viele Raid-Gruppen
//   groupSize    = so viele Helden pro Gruppe
//   minHeroes    = mit weniger Helden darf der Raid nicht los (mit weniger als 20 wird es deutlich schwerer)
//   minTanks     = so viele Tanks braucht der Raid mindestens (wegen des Tankwechsels)
//   minHealers   = so viele Heiler braucht der Raid mindestens
//   determination = Raid-Entschlossenheit (gegen Raid-Mauern): Jeder Wipe an einem Raid-Boss gibt dem Raid
//                  gegen genau diesen Boss einen Stapel, höchstens maxStacks. Pro Stapel zählen
//                  damageDone (+0.05 = +5 % Schaden) und damageTaken (−0.03 = −3 % erlittener Schaden).
//                  Nach dem Sieg über den Boss fallen seine Stapel auf 0 (siehe entities/RaidPlan.js).
//   lootCouncil  = Beuteverteilung (siehe systems/LootCouncil.js, entschieden 2026-12-01):
//                  Items aus Raid-Kisten ab minRarity kommen nicht ins Inventar, sondern warten, bis man entscheidet,
//                  welcher Raid-Held sie bekommt (oder sie ins Lager legt).
//                  motivated  = wer ein Item bekommt, kämpft am nächsten Raid-Tag mit diesen Wirkungen
//                  impatientAfter = wer so oft leer ausging, obwohl er das Item gebraucht hätte, ist "ungeduldig"
//                  impatient  = Wirkungen im Raid, solange er ungeduldig ist (bis er selbst etwas bekommt)
//                  (damageDone +0.1 = +10 % Schaden, damageTaken −0.05 = −5 % erlittener Schaden)
//
// Ein Raid (RAIDS):
//   id, name, description = Anzeige
//   level        = Stufe der Gegner
//   unlockLevel  = der Raid öffnet, sobald ein Held dieses Level hat
//   unlockAfterRaid = freiwillig: der Raid öffnet erst, wenn dieser Raid einmal ganz geschafft ist
//   isFinal      = der letzte Raid: Sein letzter Boss ist der Endboss des Spiels (danach die Endauswertung)
//   encounters   = Begegnungen in Reihenfolge, wie bei den Dungeons:
//                  { type: 'trash', name, enemies: [Gegner-ids aus MINIONS] } oder { type: 'boss', bossId, chest }
//                  (Raid-Bosse stehen in raidBosses.js, 1–2 Trash-Gruppen vor jedem Boss;
//                   chest = Raid-Kiste aus lootBoxes.js, die dieser Boss gibt)
//   bossGold     = Gold für jeden besiegten Boss
//                  (2026-11-29 etwa halbiert, ebenso trashGold, damit Gold auch im Endgame knapp bleibt)
//   veil         = freiwillig: Fluch auf allen Helden, der nur mit dem eigenen Klassen-Set (data/sets.js) schwächer wird.
//                  { name, text, perMissingPiece: { damageDone, damageTaken } }: pro fehlendem Set-Teil (von 3)
//                  zählen diese Werte einmal (mit vollem Set wirkt der Schleier gar nicht).
//   trashGold    = Gold für jede besiegte Trash-Gruppe
//
// Ablauf eines Raid-Tags: Der Raid kämpft sich Begegnung für Begegnung vor, bis zum ersten Wipe.
// Besiegte Bosse bleiben bis zum Ende der Woche besiegt (Wochen-Sperre), der nächste Raid-Tag macht
// beim nächsten Boss weiter (mit dem Trash davor). Jede Woche beginnt der Raid von vorn.
// Zahlen per Simulation eingestellt (siehe KONZEPT.md, Balancing).
// ============================================================

export const RAID_RULES = {
  raidDays: [6, 7],
  daysPerWeek: 7,
  groupCount: 4,
  groupSize: 5,
  minHeroes: 10,
  minTanks: 2,
  minHealers: 4,
  // 2026-12-07: maxStacks 5 → 8, damit wiederholte Wipes an einem Boss länger helfen (Raid 2 weniger Set-Glück)
  determination: { maxStacks: 8, damageDone: 0.05, damageTaken: -0.03 },
  lootCouncil: {
    minRarity: 'epic',
    motivated: { damageDone: 0.1, damageTaken: -0.05 },
    impatientAfter: 3,
    impatient: { damageDone: -0.1, damageTaken: 0 },
  },
};

export const RAIDS = [
  {
    id: 'ashHalls',
    name: 'Die Aschenhallen',
    description: 'Unter dem erloschenen Vulkan herrscht der Aschenkönig. Vier Wächter stehen zwischen deiner Gilde und seinem Thron.',
    level: 30,
    unlockLevel: 30,
    encounters: [
      { type: 'trash', name: 'Vorhof der Asche', enemies: ['templeConstruct', 'templeConstruct', 'templeConstruct', 'emberImp', 'emberImp', 'emberImp'] },
      { type: 'trash', name: 'Steinerne Wache', enemies: ['ironGuard', 'ironGuard', 'ironGuard', 'ironGuard', 'emberImp', 'emberImp'] },
      { type: 'boss', bossId: 'stoneColossus', chest: 'raidChestColossus' },
      { type: 'trash', name: 'Seuchengruben', enemies: ['ghoul', 'ghoul', 'ghoul', 'ghoul', 'bogCorpse', 'bogCorpse'] },
      { type: 'boss', bossId: 'plagueMaw', chest: 'raidChestMorgul' },
      { type: 'trash', name: 'Glutkammer', enemies: ['emberImp', 'emberImp', 'emberImp', 'emberImp', 'drakeling', 'drakeling'] },
      { type: 'trash', name: 'Feuerchor', enemies: ['sunAcolyte', 'sunAcolyte', 'sunAcolyte', 'sunAcolyte', 'drakeling', 'drakeling'] },
      { type: 'boss', bossId: 'pyra', chest: 'raidChestPyra' },
      { type: 'trash', name: 'Thronwache', enemies: ['ironGuard', 'ironGuard', 'ironGuard', 'drakeling', 'drakeling', 'drakeling'] },
      { type: 'boss', bossId: 'ashKing', chest: 'raidChestAshKing' },
    ],
    bossGold: 150,
    trashGold: 15,
  },
  {
    id: 'nightThrone',
    name: 'Der Nachtthron',
    description: 'Hinter dem Eistor wartet Vaelor, der Weltenverschlinger. Wer ihn besiegt, rettet die Welt – und gewinnt das Spiel.',
    level: 30,
    unlockLevel: 30,
    unlockAfterRaid: 'ashHalls',
    isFinal: true,
    // Schleier der Nacht: Raid 2 ist nur mit den Klassen-Sets aus den Set-Dungeons zu schaffen
    veil: {
      name: 'Schleier der Nacht',
      text: 'Pro fehlendem Teil des eigenen Klassen-Sets: +10 % erlittener Schaden, −10 % Schaden. Mit vollem Set wirkt der Schleier nicht.',
      // 2026-12-07: 0.15 → 0.10 (Testspieler: Raid 2 hing zu stark vom Set-Glück ab), siehe KONZEPT.md
      perMissingPiece: { damageDone: -0.10, damageTaken: 0.10 },
    },
    encounters: [
      { type: 'trash', name: 'Eistor', enemies: ['frostWolf', 'frostWolf', 'frostWolf', 'iceKobold', 'iceKobold', 'iceKobold'] },
      { type: 'boss', bossId: 'hrimvald', chest: 'raidChestHrimvald' },
      { type: 'trash', name: 'Sturmgalerie', enemies: ['wisp', 'wisp', 'wisp', 'wisp', 'livingTome', 'livingTome'] },
      { type: 'trash', name: 'Gewitterbrücke', enemies: ['wisp', 'wisp', 'iceKobold', 'iceKobold', 'frostWolf', 'frostWolf'] },
      { type: 'boss', bossId: 'zyra', chest: 'raidChestZyra' },
      { type: 'trash', name: 'Knochengrube', enemies: ['ghoul', 'ghoul', 'ghoul', 'ghoul', 'bogCorpse', 'bogCorpse'] },
      { type: 'boss', bossId: 'morvath', chest: 'raidChestMorvath' },
      { type: 'trash', name: 'Schattenkapelle', enemies: ['cultist', 'cultist', 'cultist', 'cultist', 'ghoul', 'ghoul'] },
      { type: 'trash', name: 'Pfad der Finsternis', enemies: ['cultist', 'cultist', 'ghoul', 'ghoul', 'drakeling', 'drakeling'] },
      { type: 'boss', bossId: 'umbral', chest: 'raidChestUmbral' },
      { type: 'trash', name: 'Vorhof des Throns', enemies: ['drakeling', 'drakeling', 'drakeling', 'drakeling', 'ironGuard', 'ironGuard'] },
      { type: 'boss', bossId: 'vaelor', chest: 'raidChestVaelor' },
    ],
    bossGold: 180,
    trashGold: 20,
  },
];

export function getRaid(raidId) {
  const raid = RAIDS.find((entry) => entry.id === raidId);
  if (!raid) {
    throw new Error('Unbekannter Raid: ' + raidId);
  }
  return raid;
}
