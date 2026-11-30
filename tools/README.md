# Mess-Werkzeuge

Kleine Node-Skripte, die die **echte Spiellogik** aus `src/` benutzen, um Balancing-Fragen mit Zahlen zu beantworten.
Sie gehören nicht zum Spiel und werden nicht mit ausgeliefert. Entstanden aus dem Design-Review in `docs/review01/`.

Alle Messungen benutzen feste Seeds. Zwei Varianten werden also mit genau denselben Zufallszahlen verglichen.
Faustregel: Unterschiede bis etwa ±4 Prozentpunkte sind Zufall.

| Werkzeug | Frage | Aufruf |
|---|---|---|
| `bot-durchlauf.mjs` | Wie schnell kommt ein Bot voran? Erfolgsquote, Tage bis zu jedem Dungeon, Gold-Verlauf (Bestand, eingenommen, Tage mit unbezahltem Sold), Anteil Upgrade-Items, Server-Firsts gegen die KI-Gilden. Mit `ausgeben` gibt der Bot Gold aus (Gildenhalle, 2 Heiltränke pro Run, zerlegt Nicht-Upgrades): Ist Gold knapp? | `node tools/bot-durchlauf.mjs 60 20 level 0.5` (Modus `level`, `push`, `sets` oder `bereit` = höchster Dungeon mit ≥ 70 % Schätzung, dann Wert von 1 % Resistenz, 0 = ignorieren), `node tools/bot-durchlauf.mjs 90 6 level 0.5 ausgeben`, mit Händlern und Schmiede-Arbeitern: `node tools/bot-durchlauf.mjs 90 4 bereit 0.5 ausgeben werkstatt` |
| `siegchance.mjs` | Siegchance der Standardgruppe je Dungeon und Level, nackt und grün ausgerüstet | `node tools/siegchance.mjs` |
| `gruppen-vergleich.mjs` | Wie stark hängt der Erfolg von der Klassenmischung ab? (mit Ausrüstung aus dem vorherigen Dungeon) | `node tools/gruppen-vergleich.mjs` |
| `anweisungen.mjs` | Was bewirkt jedes Extrem einer Anweisung gegenüber „Ausgewogen“, in 4 Gruppen (zusammen alle 15 Klassen) und allen Dungeons? Am Ende: welche Optionen situativ sind, nie helfen oder immer helfen | `node tools/anweisungen.mjs 300` (etwa 1–2 Minuten), schneller für einen Dungeon: `node tools/anweisungen.mjs 200 bearCave` |
| `zielwerte.mjs` | Liegen die Siegchancen bei den Zielwerten aus KONZEPT.md („Schwierigkeit“)? | `node tools/zielwerte.mjs` |
| `resistenzen.mjs` | Was bringen 1–3 Rüstungsteile mit Resistenz gegen die Schadensart eines Dungeons? | `node tools/resistenzen.mjs` |
| `raid-entschlossenheit.mjs` | Wie schnell kommt ein Raid voran (Wochen-Sperre, bis zum ersten Wipe), ohne und mit Raid-Entschlossenheit? Erster Sieg je Boss, Bosse pro Raid-Tag | `node tools/raid-entschlossenheit.mjs nightThrone 2.5 14 20` (Raid, Set-Teile pro Held, Raid-Tage, Durchläufe) |
| `kampfdauer.mjs` | Wie lange dauert ein Run in Runden und Minuten (Tempo 1x), mit Zeitraffer und zum Vergleich ohne? | `node tools/kampfdauer.mjs` |
| `klassen-profil.mjs` | Sind die Kraftpakete in ihrer Rolle die Stärksten? Schaden an der Übungspuppe und Tausch-Test pro Position (eine Klasse nach der anderen in dieselbe Gruppe) | `node tools/klassen-profil.mjs alle 200` (Teil `puppe`, `tausch` oder `platz5` = Unterstützer gegen 2. Schadensmacher/Heiler; Position z.B. `support`) |
| `kraft-gegen-konter.mjs` | Kommt eine Gruppe nur aus Kraftpaketen genauso weit wie Spezialisten oder eine gemischte Gruppe? | `node tools/kraft-gegen-konter.mjs 200` |
| `heiler-vergleich.mjs` | Wie schlagen sich Priester, Runenwirker und (Nahkampf-)Druide in derselben Gruppe, Dungeon für Dungeon? | `node tools/heiler-vergleich.mjs 300` |

`messhilfen.mjs` enthält die gemeinsamen Bausteine (Testgruppe bauen, auch mit anderer Seltenheit der Ausrüstung, viele Runs messen).

Bei Balancing-Änderungen: vorher und nachher messen und beide Zahlen vergleichen.

## Sonstige Werkzeuge

| Werkzeug | Wozu | Aufruf |
|---|---|---|
| `screenshots.cjs` | Nimmt die Bilder für die README neu auf (`docs/screenshots/`, Handy und PC, Englisch; mit `de` als Zusatz auf Deutsch) | erst `npm run dev`, dann `node tools/screenshots.cjs` |
| `ausruest-messung.mjs` | Wie lange dauert „Alle ausrüsten“ bei vielen Helden und vollem Inventar, und wie oft würde die Oberfläche dabei neu gezeichnet? | `node tools/ausruest-messung.mjs 30 500` (Helden, Items) |
