// ============================================================
// AUFGABEN – was ein Held an einem Tag tun kann (1 Aufgabe pro Held und Tag)
//
// name        = Anzeige im Tagesplan
// description = kurze Erklärung
// color       = Farbe des Aufgaben-Schilds
// choosable   = true: Der Spieler kann sie einem freien Helden geben (im Tagesplan).
// unlock      = freiwillig: erst wählbar, wenn dieser Teil des Spiels freigeschaltet ist (siehe data/unlocks.js)
//               'dungeon', 'raid' und 'injured' ergeben sich von selbst (eingeplant, im Raid bzw. verletzt).
//
// Gestrichen 2026-11-29: "Aufträge erledigen" und "Rohstoffe sammeln" (laut Messung wirkungslos, siehe KONZEPT.md).
// Neu 2026-12-01: "Gold verdienen" bringt etwa den eigenen Sold (ein Held, der nicht kämpft, kostet dann nichts).
// Gestrichen 2026-12-01: "Erkunden" (Dungeonwissen und Kampfvorteil gibt es nicht mehr, alles ist von Anfang an bekannt).
//
// Gewählte Aufgaben bleiben stehen, bis man sie ändert (wer heute trainiert, trainiert morgen weiter).
// Erledigt werden sie bei "Tag beenden" (systems/HeroTaskSystem.js).
// ============================================================

export const HERO_TASKS = {
  dungeon: {
    name: 'Dungeon',
    description: 'Kämpft heute mit seiner Gruppe im Dungeon',
    color: '#ffd23f',
    choosable: false,
  },
  raid: {
    name: 'Raid',
    description: 'Kämpft heute im Raid',
    color: '#ff8000',
    choosable: false,
  },
  injured: {
    name: 'Kuriert sich aus',
    description: 'Ist verletzt und kann heute nicht kämpfen',
    color: '#ff6b6b',
    choosable: false,
  },
  rest: {
    name: 'Ruht sich aus',
    description: 'Hat heute keine Aufgabe',
    color: '#8f86a3',
    choosable: true,
  },
  training: {
    name: 'Training',
    description: 'Sammelt Erfahrung ohne Risiko, der Trainer kostet Gold',
    color: '#5aa9ff',
    choosable: true,
  },
  goldJob: {
    name: 'Gold verdienen',
    description: 'Nimmt Gelegenheitsarbeit in der Stadt an und verdient etwa seinen eigenen Sold',
    color: '#ffb000',
    choosable: true,
  },
};

// Zahlen für die Aufgaben (grob gesetzt, gebalanced wird am Ende)
export const TASK_RULES = {
  // Training: kostet so viel Gold pro Tag und bringt diesen Anteil der EP eines Bosskampfs auf dem eigenen Level.
  // Fehlt das Gold, fällt das Training aus (der Held ruht sich aus).
  trainingCost: 15,
  trainingXpShareOfBoss: 0.33,

  // Gold verdienen: bringt diesen Anteil des eigenen Solds (1 = genau der Sold, siehe dailyWage in heroRarities.js).
  // Seltene Helden verdienen also mehr, kosten aber auch mehr Sold.
  goldJobShareOfWage: 1,
};
