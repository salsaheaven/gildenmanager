# Notizen W5: Leisten, Navigation und Tagesplan entschlacken

## Umgesetzt
- **TopBar:** Ton, Sprache und „Neues Spiel“ stecken im Zahnrad-Menü ⚙ (Neu weiter mit Nachfrage: zweimal tippen). Oben bleiben Gildenname, Gold, Tag. Handy: eine Zeile (97 → 55 px).
- **„Noch X offen · Weiter“** ist auf dem Handy ausgeblendet (CSS). Stattdessen: rote Zahl am Abschnitt „Heute“ (alle Geräte) und Pille „X offen“ am Knopf „Tag beenden“. Am PC bleibt die Leiste.
- **Abstand unten** (Handy): `#screen` 130 px unten, dazu `scroll-padding-bottom`, damit auch `scrollIntoView` nichts unter die festen Leisten schiebt.
- **Tagesplan:** Aufgaben-Kasten → Tagesplan mit Gruppen (eine aufklappbare Zeile pro Gruppe: Name · Dungeon, Porträts, leere Plätze rot, Einschätzung; aufgeklappt Vorräte, Anweisungen, Ersatz/Aussetzen/Auflösen, „Zum Dungeon ›“) → Helden ohne Kampf (Verletzte in einer Zeile, Verband-Knöpfe nur, wenn Verbandszeug da ist) → „Neues vom Server“ zugeklappt. Zählkacheln entfernt. „Gruppe einplanen“ nur, wenn eine Gruppe möglich ist (bzw. „Zur Taverne“ ohne Helden).
- **Sammelbuch:** Unterreiter-Knopf unter „Beute“ entfernt, es bleibt der Knopf in der Schatzkammer.
- **Platzhalter-Kiste** ohne Kisten klein (Klasse `no-chests` an `.lootbox-screen`, eine Zeile in LootBoxScreen.js).
- **„Neu“-Abzeichen** als kleine Pille.
- **Sprungziele:** `data/unlocks.js` kennt besondere Ziele `inventory`, `collection`, `heroTalents`; `goToTodo` in main.js öffnet Inventar/Sammelbuch bzw. den ersten Helden mit freiem Talent. Auch „Tag beenden“-Nachfrage nutzt jetzt goToTodo.
- **Gründungsbildschirm:** Satz zum Spielziel (Vaelor, „Der Nachtthron“).

## Auslegung / offen
- „Heldenkacheln nur 2 pro Reihe“ ließ sich im Test nicht nachstellen (Übersicht zeigte bis zu 5 Kacheln pro Reihe). Umgesetzt als: auf dem Handy teilen sich kleine Positionen (z.B. Tank 1 + Heiler 2) eine Reihe. Falls ein anderer Bildschirm gemeint war, bitte nachreichen.
- Nicht mehr benutzte Texte entfernt: topBar.reset/resetConfirm, nav.collection, dayPlan.groups/levelInfo/retreatInfo/bandage/bandageMissing.
- Alte CSS-Regeln (`.menu-buttons`, `.day-plan-counts`, `.day-plan-hero-tile`) stehen noch in main.css, werden aber nicht mehr benutzt (CSS sollte nur im W5-Block geändert werden).

## Messung (Handy 390×844, Höhe `.day-plan-screen`)
- Tag 1: 779 → 649 px
- Tag 15 (17 Helden, 3 Gruppen, 5 Verletzte): 2543 → 859 px (PC 1280: 2032 → 781 px)
