# Notizen W1: Gruppen-Sicherheit und Morgen-Routine

Konzept-Entscheidungen aus Paket W1 (zum Übertragen nach KONZEPT.md).

## 1. Stehende Gruppen: Ersatz und Sicherheit am Morgen
- Morgens (`Game.planStandingGroups`) in drei Schritten:
  1. Alle Gruppen mit ihren eigenen Mitgliedern einplanen. So nimmt keine Gruppe einer anderen die Leute als Ersatz weg.
  2. Für jedes verletzte Mitglied springt automatisch ein freier Held derselben Position ein (höchster Level zuerst, nur für heute).
  3. Sicherheits-Prüfung: Die Gruppe setzt heute von selbst aus, wenn
     - eine Pflicht-Position fehlt (Tank, Heiler), aber nur, wenn die Gruppe diese Position in ihrer festen Aufstellung hat.
       Wer bewusst ohne Heiler losschickt, soll nicht jeden Tag aussetzen.
     - weniger als **3 Helden** mitgehen könnten.
  - Zahlen in `src/data/groupRules.js` → `GROUP_SAFETY = { minHeroes: 3, requiredPositions: ['tank', 'healer'] }`.
- Den Grund merkt sich die Gruppe (`StandingGroup.skipReason`, wird mitgespeichert, jeden Morgen neu bestimmt).
  Aufgaben-Kasten: „Gruppe B setzt aus: Tank verletzt“ / „Heiler fehlt“ / „nur 2 Helden einsatzbereit“ (rot).
  Auch die Zeile der ausgesetzten Gruppe zeigt den Grund.
- Helden einer ausgesetzten Gruppe sind frei (sie erscheinen dann unter „ohne Aufgabe“). Sie werden nicht automatisch
  als Ersatz für andere Gruppen eingesetzt (einfach gehalten).
- „Wieder einplanen“ von Hand geht weiterhin auch ohne Tank: Der Spieler entscheidet bewusst. Dabei springt gleich Ersatz ein.
- „Ersatz einsetzen“ erscheint nur noch, wenn es wirklich einen freien Helden derselben Position gibt (`Game.findNextSubstitute`).
- An Raid-Tagen bleibt alles wie bisher (stehende Gruppen ziehen nicht los, kein Grund).

## 2. „Alle ausrüsten“ und Set-Vorrang
- Neue Datei `src/systems/BestGear.js` mit den Regeln für „Bestes anlegen“ (Platz für Platz):
  1. Gesperrte Items bleiben.
  2. Getragene Teile des eigenen Klassen-Sets bleiben (wie bisher).
  3. **Set-Vorrang:** Kommen mit Set-Teilen aus dem Inventar mindestens 2 Teile des eigenen Sets zusammen
     (kleinste Stufe aus `SET_BONUS_COUNTS`), werden sie angelegt, auch wenn ein Einzelteil mehr Werte hätte.
     Ein einzelnes Set-Teil ohne Bonus hat keinen Vorrang.
  4. Sonst das Item mit den meisten nützlichen Werten, wenn es besser ist als das getragene.
- Gilt für alle Wege: „Bestes anlegen“ am Helden, „Ausrüsten“ bei Gruppen, „Alle ausrüsten“.
- `Game.equipAllHeroes()`: alle Helden; wer heute eingeplant ist (Dungeon, dann Raid), zuerst, danach nach Level.
  So bekommen die Kämpfer des Tages bei Ringen und gleicher Rüstungsart das Beste.
- Knopf „Alle ausrüsten“ direkt im Aufgaben-Eintrag „X Helden haben neue Ausrüstung“. Toast „7 Upgrades angelegt“ mit „Rückgängig“.
  Danach gelten alle Plätze als gesehen, der Eintrag verschwindet.

## 3. Warnung vor riskanten Runs bei „Tag beenden“
- Die Nachfrage nennt zusätzlich pro geplantem Run:
  - „Gruppe A: Aussichtslos in Die Brutnester“ (Einschätzung `hopeless`)
  - „Gruppe B: Die verfallene Kapelle ist noch unerkundet“
- Die Einschätzung rechnet die Oberfläche aus (`RiskBadge.getRiskLevelId`, gleiche Simulation wie die Anzeige, ohne Tränke-Ratgeber).
  Die Logik (`DailyTodo.getEndDayWarnings(guild, riskNotes)`) bekommt nur die Ergebnisse und rechnet nichts.
- „Unerkundet“ wird nur gewarnt, wenn der Dungeon noch nie geschafft wurde. Der erste Dungeon (Tutorial) zählt nie,
  sonst käme die Nachfrage schon am ersten Tag.
- „Eher schwer“ (teilweise erkundet) und „Riskant“ warnen bewusst nicht: Nur echte Sackgassen.
- Die Nachfrage blockiert weiterhin nie („Trotzdem beenden“).

## Offene Fragen
- Sollen Helden einer automatisch ausgesetzten Gruppe als Ersatz für andere Gruppen einspringen dürfen?
- Soll „Alle ausrüsten“ auch auf dem Heldenbildschirm erscheinen (nicht nur im Aufgaben-Kasten)?
