# Notizen W2: Tagesabschluss und Kampfszene – schneller und belohnender

Konzept-Entscheidungen aus Paket W2 (zum Übertragen in KONZEPT.md):

## Tempo
- Standard-Tempo der Szene ist **2x** (`defaultSceneSpeed` in `combatRules.js`), ein einziger Tempo-Knopf schaltet 1x → 2x → 4x.
- Zeitraffer im Bosskampf in drei Stufen: ruhige Runden `quietRoundSpeed: 6`, Runden mit Ankündigung/Mechanik
  `mechanicRoundSpeed: 2`, Runden, in denen ein Held fällt, normal (1).
- Gemessen mit `node tools/kampfdauer.mjs 50` (grüne Standardgruppe auf Dungeon-Stufe), Bosskampf beim Standard-Tempo:
  - vorher (1x, quiet 3, Mechanik 1): Ø 33–143 s, längster 172 s (Hexenmoor)
  - nachher (2x, quiet 6, Mechanik 2): Ø 9–36 s, längster 44 s (Hexenmoor)
  - ganzer Run nachher bei 2x: 13 s (Bärenhöhle) bis 66 s (Sonnentempel)

## Höhepunkte
- Standard-Wahl im Tagesabschluss: **Höhepunkte / Alle / Keine** (immer sichtbar, auch in der Zusammenfassung).
- Als Szene laufen nur Runs mit Geschichte (`highlightRules` in `combatRules.js`, Logik in `systems/DayHighlights.js`):
  erster Versuch in einem Dungeon, Erstsieg, nicht geschafft, Gefallene, Raid.
  Innerhalb eines Höhepunkts laufen alle Bosskämpfe, Trash nur, wenn dort ein Held fällt oder der Kampf verloren geht.
- Routine-Runs erscheinen direkt als Ergebnis-Karte in der Zusammenfassung.
- Ein Knopf „Überspringen“ springt zur Zusammenfassung. Wählt man dort „Höhepunkte“ oder „Alle“, laufen die Szenen (noch einmal).
- Der Grund eines Höhepunkts wird bewusst **nicht** angezeigt (z.B. „Erstsieg“ würde das Ergebnis verraten).

## Belohnung in der Zusammenfassung
- Pro Held ein EP-Balken, der vom alten zum neuen Stand läuft; bei Level-Up läuft er voll, „Level Up!“ leuchtet auf
  (bleibt stehen), der Balken beginnt neu. Das große Level-Up-Banner kommt erst, wenn die Balken fertig sind.
- Meldungen des Abends (wieder fit, Freischaltungen, Server-First …) erscheinen als Chips in der Bilanz statt als Toasts;
  gleichartige werden zusammengefasst („3 Helden wieder fit“). Nur Meldungen mit Knopf bleiben Toasts.

## Offene Fragen
- Soll es eine Einstellung „Erstsiege immer ansehen, auch bei Keine“ geben?
- Lohnt ein kurzer „Höhepunkt-Grund“ nach der Szene (z.B. „Erster Sieg!“), ohne vorher etwas zu verraten?
