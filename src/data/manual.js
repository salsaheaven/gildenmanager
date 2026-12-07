// ============================================================
// HANDBUCH – erklärt die Mechaniken des Spiels in kurzen Kapiteln (angezeigt von ui/ManualOverlay.js,
// zu öffnen über das Zahnrad-Menü oben rechts). Die englische Fassung steht in data/en/manual.js.
// Ein Kapitel: { id, title, paragraphs: [Text, …] }. Bitte aktuell halten, wenn sich eine Mechanik ändert.
// ============================================================

export const MANUAL_CHAPTERS = [
  {
    id: 'goal',
    title: 'Worum geht es?',
    paragraphs: [
      'Du bist Gildenmeister einer MMORPG-Gilde. Du kämpfst nicht selbst: Du stellst Helden ein, rüstest sie aus, bildest Gruppen und schickst sie in Dungeons und Raids.',
      'Ziel: Besiege Vaelor, den Weltenverschlinger, im Raid „Der Nachtthron“ – möglichst schneller als die vier anderen Gilden des Servers. Danach zeigt die Endauswertung deinen Rang. Du darfst weiterspielen.',
    ],
  },
  {
    id: 'day',
    title: 'Ein Tag',
    paragraphs: [
      'Das Spiel läuft in Tagen. Tagsüber planst du in Ruhe, nichts läuft weg. Erst mit „Tag beenden“ wird gekämpft, gearbeitet und bezahlt.',
      'Der Tagesplan zeigt oben „Was gibt es heute zu tun?“: Kisten öffnen, Talente wählen, Ersatz für eine Gruppe und mehr. Jede Zeile führt mit einem Tipp an die richtige Stelle.',
      'Helden ohne Gruppe bekommen eine Aufgabe: Training (EP gegen Gold), Gold verdienen (bringt etwa den eigenen Sold) oder Ausruhen. Jeden Abend zahlt die Gilde den Sold. Wer keinen bekommt, ist unzufrieden und kämpft schlechter.',
    ],
  },
  {
    id: 'heroes',
    title: 'Helden und Klassen',
    paragraphs: [
      'Jeder Held hat eine Position: Tank, Heiler, Nahkampf, Fernkampf oder Unterstützer. Eine vollständige Gruppe braucht 5 Helden, darunter einen Tank und einen Heiler.',
      'Spezialisten können eine Boss-Mechanik kontern (Unterbrechen, Fluch lösen, Abfangen, Panzer brechen, Wutanfall dämpfen). Kraftpakete können nichts davon, sind dafür in ihrer Rolle die Stärksten. Die Symbole in der Heldenliste zeigen, wer was kann.',
      'Seltenere Helden (Grün, Blau, Lila, Orange) haben bessere Werte und mehr Eigenschaften, kosten aber mehr beim Anheuern und mehr Sold. Ab Level 5, 15 und 25 wählt jeder Held ein Talent aus zwei. Umskillen kostet Gold.',
      'In der Taverne warten jeden Morgen neue Bewerber. Jede Karte zeigt, wie viele Helden dieser Klasse du schon hast.',
    ],
  },
  {
    id: 'groups',
    title: 'Gruppen und Dungeons',
    paragraphs: [
      'Eine Gruppe wird einmal gebildet und zieht dann jeden Tag in ihren Dungeon, bis du sie änderst. Im Gruppen-Editor wählst du Ziel, Aufstellung und Vorräte. „Auto“ füllt freie Plätze, „Ausrüsten“ legt das Beste an.',
      'Die Einschätzung („Sicher“, „Machbar“, „Riskant“, „Aussichtslos“) beruht auf vielen simulierten Kämpfen mit genau dieser Gruppe. Der Dungeonführer zeigt alle Bosse, ihre Mechaniken und Tipps.',
      'Wer im Dungeon fällt, ist danach ein paar Tage verletzt. Fehlt einer Gruppe deshalb der Tank oder Heiler, setzt sie aus, bis du Ersatz einsetzt.',
      'Tränke (2 Plätze pro Gruppe) machen schwere Bosse oft machbar. Nach einer Niederlage erklärt „Woran es lag“ die größten Ursachen und welche Klassen helfen würden.',
    ],
  },
  {
    id: 'loot',
    title: 'Beute und Ausrüstung',
    paragraphs: [
      'Besiegte Bosse geben Kisten. Die Seltenheiten: Grau, Weiß, Grün, Blau, Lila, Orange (Legendär). Nach vielen Kisten ohne Lila hilft ein Pity-System nach.',
      'Jeder Boss hat eigene Boss-Items. Sie kommen ins Sammelbuch. Eine volle Seite bringt einen Titel, und die Boss-Items dieses Dungeons kommen danach mindestens in Lila.',
      'Set-Teile sind türkis und tragen das Abzeichen „SET“. Jedes Set gehört genau einer Klasse (steht im Namen), nur sie kann es tragen. Ab 2 und 3 Teilen gibt es Boni. Im Nachtthron schwächt der Schleier der Nacht jeden Helden ohne volles Set.',
      'Items lassen sich für Gold bis +10 verbessern, ab +6 kann es schiefgehen. Gesperrte Items (Schloss) tauscht „Bestes anlegen“ nicht aus und sie können nicht verkauft werden.',
    ],
  },
  {
    id: 'hall',
    title: 'Gildenhalle und Werkstätten',
    paragraphs: [
      'In der Gildenhalle baust du Gebäude aus (Kaserne, Taverne, Lazarett, Schmiede, Alchemielabor, Handelskontor, Trainingshalle). Es gibt nur eine Baustelle gleichzeitig. Jedes Gebäude kostet jeden Tag Unterhalt; reicht das Gold nicht, wirkt am nächsten Tag kein Gebäude.',
      'In Schmiede und Alchemielabor heuerst du Arbeiter an. Sie stellen jeden Tag Ausrüstung bzw. Tränke her und bekommen Lohn. Im Handelskontor bringen Händler langsam Gold.',
    ],
  },
  {
    id: 'raid',
    title: 'Raids',
    paragraphs: [
      'Ab Level 30 öffnen die Raids. An Tag 6 und 7 jeder Woche zieht der Raid mit bis zu 20 Helden in 4 Gruppen los, an diesen Tagen gibt es keine Dungeons.',
      'Der Raid kämpft sich bis zum ersten Wipe vor. Besiegte Bosse bleiben bis zum Wochenende besiegt, danach beginnt der Raid von vorn. Jeder Wipe an einem Boss macht den Raid gegen ihn entschlossener.',
      'Die besten Raid-Items (ab Lila) verteilst du selbst. Wer etwas bekommt, kämpft am nächsten Raid-Tag motiviert. Wer oft leer ausgeht, obwohl er es gebraucht hätte, wird ungeduldig und kämpft schlechter.',
    ],
  },
  {
    id: 'research',
    title: 'Gildenarchiv',
    paragraphs: [
      'Im Gildenarchiv erforschst du dauerhafte Vorteile für Gold. Drei Zweige mit je zwei Stufen; auf jeder Stufe wählst du eins von zwei Projekten. Es läuft immer nur eine Forschung, sie dauert ein paar Tage.',
      'Am Ende jedes Zweigs wartet eine Meisterschaft, die du endlos wiederholen kannst. Jede Stufe kostet mehr als die vorige.',
    ],
  },
  {
    id: 'rivals',
    title: 'Andere Gilden',
    paragraphs: [
      'Vier KI-Gilden kämpfen um dieselben Dungeons und Raid-Bosse. Wer einen Dungeon als Erster schafft, holt den Server-First. Ticker und Rangliste stehen im Tagesplan.',
    ],
  },
];
