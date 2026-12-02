// ============================================================
// FREISCHALTEN – welche Teile des Spiels wann dazukommen (das Tutorial)
// Am Anfang gibt es nur das Nötigste: Tagesplan, Helden, Dungeons, Kisten und Inventar.
// Alles andere erscheint, sobald es gebraucht wird, mit einem kurzen Hinweis in
// "Was gibt es heute zu tun?" (siehe systems/Unlocks.js und ui/TodoBox.js).
//
// id        = Kennung, nach der die Oberfläche fragt (game.isFeatureUnlocked)
// name      = Anzeige im Hinweis ("Neu: Taverne")
// text      = kurze Erklärung beim ersten Auftauchen
// screenId  = wohin der Hinweis springt (null = nirgends): ein Bildschirm oder eins der besonderen Ziele
//             'inventory' (Inventar-Fenster), 'collection' (Sammelbuch-Fenster), 'heroTalents' (Held mit freiem Talent),
//             siehe goToTodo in main.js
// condition = freigeschaltet, sobald EINE dieser Bedingungen erfüllt ist:
//   day        = ab diesem Tag
//   clears     = so viele geschaffte Dungeon-Runs insgesamt
//   heroLevel  = ein Held hat dieses Level erreicht
//   bossItems  = so viele Boss-Items stehen im Sammelbuch
// Einmal freigeschaltet bleibt es frei. Zahlen grob gesetzt.
// Pro Tag kommt höchstens eine Freischaltung, in der Reihenfolge dieser Liste: Wichtiges (Talente) steht deshalb weit oben.
// ============================================================

export const UNLOCKS = [
  {
    id: 'tavern', name: 'Taverne', screenId: 'tavern', condition: { day: 2 },
    text: 'In der Taverne warten jeden Tag neue Bewerber. Mehr Helden bedeuten mehr Gruppen.',
  },
  {
    id: 'talents', name: 'Talente', screenId: 'heroTalents', condition: { heroLevel: 5 },
    text: 'Ab Level 5 wählen Helden Talente. Jede Reihe bietet zwei Wege.',
  },
  {
    id: 'shop', name: 'Händler', screenId: 'shop', condition: { day: 3, clears: 1 },
    text: 'Der Händler verkauft Tränke. Zwei passende Tränke machen schwere Dungeons oft machbar: Jede Gruppe nimmt bis zu 2 mit in den Dungeon.',
  },
  {
    id: 'rivals', name: 'Andere Gilden', screenId: 'plan', condition: { day: 3 },
    text: 'Vier andere Gilden kämpfen um dieselben Dungeons. Ticker und Rangliste stehen im Tagesplan.',
  },
  {
    id: 'crafting', name: 'Verbessern', screenId: 'inventory', condition: { clears: 1, day: 5 },
    text: 'Im Inventar kannst du Items für Gold verbessern (+1 bis +10). Ab +6 kann es schiefgehen.',
  },
  {
    id: 'collection', name: 'Sammelbuch', screenId: 'collection', condition: { bossItems: 1 },
    text: 'Jedes Boss-Item kommt ins Sammelbuch. Eine volle Seite bringt einen Titel, und die Boss-Items dieses Dungeons kommen ab dann mindestens in Lila.',
  },
  {
    id: 'raid', name: 'Raid', screenId: 'raid', condition: { heroLevel: 30 },
    text: 'Die Aschenhallen sind offen! An Tag 6 und 7 jeder Woche zieht dein Raid (10 bis 20 Helden) los, an diesen Tagen gibt es keine Dungeons. Stell die Aufstellung im Reiter „Raid“ zusammen.',
  },
  {
    id: 'guildHall', name: 'Gildenhalle', screenId: 'hall', condition: { clears: 3, day: 8 },
    text: 'Baue die Gildenhalle aus: Kaserne, Lazarett, Schmiede und mehr. In Schmiede und Alchemielabor arbeiten angeheuerte Arbeiter jeden Tag für dich.',
  },
  {
    id: 'research', name: 'Gildenarchiv', screenId: 'research', condition: { heroLevel: 30 },
    text: 'Im Gildenarchiv erforschst du dauerhafte Vorteile für Gold: Kriegskunst, Raid-Taktik und Handwerk. Auf jeder Stufe wählst du eins von zwei Projekten, am Ende warten endlose Meisterschaften.',
  },
];

export function getUnlock(unlockId) {
  const unlock = UNLOCKS.find((entry) => entry.id === unlockId);
  if (!unlock) {
    throw new Error('Unbekannte Freischaltung: ' + unlockId);
  }
  return unlock;
}
