# Gildenmanager

Browser-Management-Spiel „Server First“ (intern weiter „Gildenmanager“): Man managt eine MMORPG-Gilde, kämpft aber nicht selbst.
Man rekrutiert, levelt, skillt und rüstet Helden aus, schickt sie in Dungeons, baut die Gildenhalle aus und lässt Arbeiter in Schmiede und Alchemielabor herstellen.
Pixel-Art. Rundenbasiert: 1 Runde = 1 Tag, jeder Held hat eine Aufgabe pro Tag. Kämpfe werden simuliert, als Szene abgespielt und als Bericht angezeigt.
Es gibt keine Spieluhr: Alles, was Zeit braucht, passiert in `Game.endDay()` (Knopf „Tag beenden“). Die Bild-Schleife in `main.js` treibt nur Animationen an.

**Oberstes Ziel: ein extrem motivierender Kern-Loop.** Dazu gehören Lootboxen, die Seltenheiten Grau → Weiß → Grün → Blau → Lila → Orange,
Klassen-Sets zum Sammeln, ein Pity-System und ständiges Feedback durch Sounds, Animationen und Fortschrittsbalken.
Bei jedem Feature fragen: Fühlt es sich gut an?

Das Spielkonzept (Entscheidungen, Loops, offene Fragen) steht in `KONZEPT.md`. Technik und Meilensteine beschreibt `PLAN.md`.
Neue Konzept-Entscheidungen immer in `KONZEPT.md` festhalten.

## Code-Stil
Das Projekt ist ein Vibecoding-Übungsprojekt. Der Code soll auch für Programmier-Einsteiger lesbar bleiben:
- **Eine Datei = ein Konzept** (wie Java-Klassen): `Hero.js`, `Item.js`, `LootBox.js` …
- **Deutsche Kommentare**, die jede Datei und jede Methode einfach erklären
- **Keine cleveren Tricks.** Lieber ausführlich und gut lesbar.
- **Inhalte und Zahlen stehen immer in `src/data/`**, nie in der Logik. So lassen sich Namen, Werte und Chancen ändern, ohne die Logik anzufassen.
- Nach jeder Änderung kurz und laienverständlich erklären, was in welcher Datei passiert ist

## Design-Grundsatz
**Jede Wahlmöglichkeit im Spiel braucht Vor- und Nachteile** (Klassen, Eigenschaften, Talente, Gebäude …).
Eine Option, die immer die beste ist, ist keine Wahl. Geprüft wird das per Simulation (Werkzeuge in `tools/`). Details stehen in `KONZEPT.md`.

## Arbeitsweise
- **Klein und spielbar:** Große Features in Schritte zerlegen, die jeweils einzeln spielbar sind. Nach jedem Schritt lokal committen. **Gepusht (und damit von GitHub Pages veröffentlicht) wird nur bei Meilensteinen**, z.B. wenn ein Review-Vorschlag komplett umgesetzt ist, nicht bei jeder kleinen Änderung.
  **Ausnahme UI-Änderungen:** Ein fertiger, getesteter Schritt, der nur die Oberfläche ändert (z.B. im UI-Neubau), wird gleich auf `main` gepusht, damit er direkt auf dem Handy testbar ist.
- **Modular, auch um Token zu sparen:** Kleine Dateien mit einer klaren Aufgabe. Für eine Änderung nur die betroffenen Dateien lesen, nicht das ganze Projekt. Die Übersicht unten zeigt, wo was liegt.
- Testhilfen wie ein Test-Menü oder ein Kampf-Labor sind ausdrücklich erwünscht, damit spätere Inhalte schnell prüfbar sind
- **Balancing läuft (seit 2026-11-19).** Ziel ist eine **spürbare Progression ohne Mauern**: Jeder Dungeon ist etwas schwerer als der vorige
  und mit Level, Ausrüstung und Vorbereitung (Tränke) aus dem vorigen Dungeon erreichbar. Feste Prozent-Zielwerte gelten nicht starr.
  Gemessen wird mit den Werkzeugen in `tools/` (vor allem `zielwerte.mjs` für die Kurve und `bot-durchlauf.mjs` für Tage bis zu jedem Dungeon).
  Zahlen bleiben in `src/data/`; bei jeder Balancing-Änderung vorher und nachher messen.
- **Keine Abwärtskompatibilität während der Entwicklung:** Alte Spielstände müssen nicht weiter funktionieren. Kein Umrechnungs-Code für alte Speicherformate; stattdessen `SAVE_VERSION` in `SaveManager.js` erhöhen, dann werden alte Stände ignoriert. Beim Testen einfach „Neu“ drücken.

## Aufbau
```
src/core/      Grundgerüst: Game (hält alles zusammen, alle Aktionen, Tageszähler, endDay), Random, SaveManager,
               Language (Sprache Deutsch/Englisch, t('bereich.name') schlägt Texte nach, Rückfall auf Deutsch; auch die Logik nutzt t() für Ticker und Kampfprotokoll),
               DataLanguage (schreibt beim Start die englischen Namen/Texte aus src/data/en/ in die Daten, nur bei Englisch)
src/entities/  Spielobjekte: Guild, Hero, Item, LootBox, CollectionBook (Sammelbuch: beste gefundene Seltenheit je Boss-Item, Titel, volle Seite = Boss-Items mindestens Lila),
               RivalGuild (eine KI-Gilde: welche Dungeons an welchem Tag),
               GuildHall (Gildenhalle: Stufe jedes Gebäudes, laufende Baustelle, Unterhalt bezahlt?; getEffect liefert die Wirkung),
               Research (Gildenarchiv: erforschte Projekte pro Zweig und Stufe, Meisterschafts-Stufen, laufende Forschung), Expedition (für heute geplanter Dungeon-Run, wird bei endDay ausgekämpft),
               StandingGroup (stehende Gruppe: Name, Dungeon, feste Mitglieder, Vorräte; wird jeden Morgen eingeplant),
               Workshop (Werkstatt von Schmiede, Alchemielabor bzw. Handelskontor: Arbeiter, Bestellung, Fortschritt),
               RaidPlan (Raid-Aufstellung in 4 Gruppen, Wochen-Sperre, heute ausgesetzt?)
src/systems/   Regeln/Abläufe: LootSystem, RecruitmentSystem (Bewerber, Taverne-Gebäude, countOwnedByRarity), ExperienceSystem (EP, Aufhol-Erfahrung, Verletzungen nach einem Run),
               DayPlan (welcher Held hat heute welche Aufgabe), HeroTaskSystem (Training, Gold verdienen, Sold bei endDay Held für Held, unzufrieden ohne Sold),
               RivalSystem (KI-Gilden kommen voran, Neuigkeiten-Ticker, Server-First, Rangliste; Raid-Rennen an Raid-Tagen),
               BuildingSystem (Bau starten, Bautag bei endDay, Unterhalt: alles oder nichts),
               ResearchSystem (Forschung starten, Forschungstag bei endDay, getResearchEffect = Summe der Wirkungen; wirkt auf Kampf, EP, Verletzungen, Werkstätten, Händlerpreise, Verbessern, Raid),
               NewGear (Markierung „neue Ausrüstung“: passende Items, die in der Liste des Platzes noch nicht gesehen wurden),
               DailyTodo („Was gibt es heute zu tun?“: Einträge mit Anzahl und Ziel-Bildschirm, neu Freigeschaltetes zuerst, „Neuer Dungeon offen“),
               Unlocks (schrittweises Freischalten = Tutorial: höchstens eins pro Tag, Bedingungen prüfen, Freigeschaltetes und gesehene Hinweise merken),
               StandingGroups (stehende Gruppen: Name, fehlende Mitglieder, Ersatz derselben Position, verfügbare Vorräte),
               DungeonDamageTypes (welche Schadensarten in einem Dungeon vorkommen; Erkunden/Dungeonwissen gibt es nicht mehr, alles ist bekannt),
               AutoGroup („Auto-Gruppe“: füllt leere Plätze mit freien Helden, Tank/Heiler zuerst, dann Konter für bekannte Mechaniken; getCounterStatus = Konter ✓/✗ einer Gruppe),
               RaidRules (Wochentag, Raid-Tage, Raid offen?, Aufstellung prüfen, wo es nach der Wochen-Sperre weitergeht), AutoRaid („Auto-Raid“: Helden auf 4 Gruppen verteilen),
               HeroCounters (welche Konter ein Held kann bzw. ob er ein Kraftpaket ist; für die Symbole der Heldenliste),
               GroupCounter (Helden nach Position, wie viele vollständige Gruppen die freien Helden ergeben, was fehlt; checkGroup prüft eine Gruppe),
               ItemNames (Item-Name aus Vorlage, Seltenheit, Namenszusatz-Nummer oder Boss-Item; beim Laden neu gebaut, damit ein Sprachwechsel greift),
               CraftingSystem (Verbessern +1 bis +10 für Gold, Fehlschlag ab +6; kein Material, kein Zerlegen),
               ClassTips („Helfen würde: …“: welche Klassen gegen die größte Ursache einer Niederlage helfen),
               EndEvaluation (Endauswertung nach dem Endboss: Rang nach Tagen, Statistik, Platz im Raid-Rennen),
               BestGear (Regeln für „Bestes anlegen“: gesperrt bleibt, Set-Vorrang ab 2 Teilen), GearValue (für wen ist ein Item ein Upgrade, „veraltet“),
               DayHighlights (welche Runs im Tagesabschluss als Szene laufen: Höhepunkte),
               LootCouncil (Beuteverteilung im Raid: epische Raid-Items warten in guild.raidLoot, wer will sie, Geben/Ins Lager, motiviert/ungeduldig im Raid),
               WorkshopSystem (Arbeiter anheuern/entlassen, Bestellungen, Arbeitstag bei endDay: Schmiede liefert Items je nach Stufe und Bestellung inkl. Meisterstück = Set-Teil nach Wahl, Labor braut Tränke, Händler im Handelskontor bringen Gold), TraitEffects (Eigenschaften, die nach einem Run wirken: Glückspilz)
src/systems/combat/  Kampf: CombatSimulator (Rundenablauf; simulateBattle = ein Bosskampf,
               simulateRun = ganzer Dungeon mit Trash, Bossen, Erholung, ohne Rückzug; simulateRaid = Raid-Bosskampf mit 4 Gruppen à 5; simulateRaidRun = Raid-Tag bis zum ersten Wipe),
               BattleTimeline (wann passiert was → Dauer eines Runs, mit Zeitraffer für Trash und ruhige Runden), Battle (Zustand + Zielwahl; Verbündete = nur die eigene Gruppe, groupIndex),
               Combatant (ein Kämpfer), HeroAI (welcher Skill?), EnemyAI (Boss-Mechaniken; Raid: Phasen, Tank-Stapel mit automatischem Tankwechsel, Gruppenschlag),
               AbilityEffects (was ein Skill bewirkt), OrderSettings (Talente, Set-Boni, Vorräte → ein Paket mit Wirkungen für den Kampf, Gruppen-Auren),
               CauseTracker (woher der Schaden an den Helden kommt, nicht gekonterte Panzer/Wutanfälle), CounterPoints (wie viel ein Held gegen Panzer und Wutanfall ausrichtet), SupplyEffects (Wirkung der mitgenommenen Vorräte im Run), DefeatAnalysis („Woran es lag“: Top 3 Ursachen + Tipp), ChanceEstimator (200 Kämpfe → Siegchance; estimateRunChances = ganzer Dungeon),
               TestGroup (Testgruppe fürs Labor, Klassen frei wählbar; createTestRaid = 4 Gruppen)
src/data/      Reine Inhalte: texts/de.js + texts/en.js (alle Texte der Oberfläche und der Logik nach Bereich, gleiche Namen in beiden Sprachen),
               en/ (englische Namen und Texte der Inhalte nach id, Liste in en/index.js; die deutschen stehen direkt in den Datendateien), rarities, items (Vorlagen, Rüstungsarten Platte/Leder/Stoff), lootBoxes (Legendär nur in Raid-Kisten: Waffen/Ringe, Raid-Pity), balancing, sprites (Pixel-Art als Text),
               heroClasses (15 Klassen inkl. Rüstungsart, nützliche Werte, Dauer-Fähigkeit `passive`, Begleiter `pet`, `strength` = Kraftpaket), abilities (inkl. Kampfwerte), heroRarities, traits, heroNames,
               enemies (Bosse + Diener/Trash, Texte der Mechanik-Arten), raidBosses (Raid-Bosse: Phasen, Tank-Stapel, Gruppenschlag), raids (Raid-Regeln: Raid-Tage, Mindestgröße, Beuteverteilung `lootCouncil`; Raid 1 „Die Aschenhallen“, Raid 2 „Der Nachtthron“ mit dem Endboss und dem „Schleier der Nacht“: ohne Klassen-Set geschwächt), endEvaluation (Ränge nach Spieltagen, Größe der Bestenliste), combatRules,
               dungeons (7 Level-Dungeons + 3 Set-Dungeons mit je 2 Bossen: Begegnungen, Stufe, Belohnung),
               scaling (Level-Obergrenze, Wachstum von Items und Gegnern pro Stufe, Rüstungs-Konstante),
               experience (EP pro Begegnung, EP-Kurve, Aufhol-Erfahrung, Dauer von Verletzungen),
               heroTasks (Aufgaben pro Tag: Dungeon, Kuriert sich aus, Ruht sich aus, Training, Gold verdienen (≈ eigener Sold); Zahlen in TASK_RULES),
               research (Gildenarchiv: 3 Zweige à 2 Stufen mit je 2 Projekten, endlose Meisterschaft mit steigenden Kosten),
               buildings (7 Gebäude à 3 Stufen inkl. Handelskontor und Taverne (mehr und seltenere Bewerber): Kosten nur Gold, Bauzeit, Unterhalt, Wirkungen inkl. Arbeiterplätze),
               startTeam (feste Starttruppe aus 5 Klassen, Pflicht-Rüstungsarten, Standard-Gildenname),
               groupRules (5 Positionen Tank/Heiler/Nahkampf/Fernkampf/Unterstützer, Reihenfolge der Heldenliste, was eine vollständige Gruppe braucht, Namen der stehenden Gruppen),
               riskLevels (Risiko-Einschätzung in Worten: Grenzen, Wörter, Farben; „Unbekannt“ nur ohne Helden),
               damageTypes (Schadensarten mit Farbe, Obergrenze für Resistenzen),
               defeatCauses (Tipps, Hinweise und Klassen-Tipps für „Woran es lag“),
               crafting (Verbessern: Gold-Kosten und Chancen; seit 2026-11-30 kein Material mehr),
               workshops (Werkstätten: Anheuern, Lohn, Arbeitstage pro Item/Trank, Seltenheit je Schmiede-Stufe, Bestell-Arten, Meisterstück, Einnahmen der Händler),
               alchemy (Tränke der Alchemisten: Stufe, welche Ware),
               talents (pro Klasse 3 Talentreihen à 2, Doppelwahl für seltene Helden, Umskillen-Kosten; keine Konter-Talente),
               counters (wer welche Mechanik kontert: je Konter genau 2 Spezialist-Klassen; 5 Konter: Unterbrechen, Fluch lösen, Abfangen, Panzer brechen, Wutanfall dämpfen;
                        Klassen ohne Konter sind Kraftpakete, siehe „Klassen-Identität“ in KONZEPT.md),
               rivalGuilds (4 KI-Gilden mit Persönlichkeit: Versuchs- und Erfolgschance),
               consumables (Verbrauchsgüter des Händlers: Preis, Grundware/Tagesangebot, Wirkung; 2 Vorrats-Plätze pro Gruppe),
               unlocks (Tutorial: welche Teile des Spiels wann freigeschaltet werden, mit Erklärungstext),
               sets (15 Klassen-Sets à 3 Teile, Boni bei 2 und 3 Teilen, 3er-Boni mit Encounter-Bonus je Rolle gegen Raid-Mechaniken, Set-Teile als Boss-Beute der 3 Set-Dungeons),
               gameInfo (Versionsnummer GAME_VERSION, bei jeder Veröffentlichung mit package.json erhöhen),
               manual (Handbuch im Spiel: Kapitel mit Absätzen, englisch in en/manual.js; bei neuen Mechaniken aktuell halten),
               collectionBook (Sammelbuch-Seiten pro Dungeon mit Titel und Mindest-Seltenheit der Boss-Items bei voller Seite; die Items kommen aus `bossLoot` in lootBoxes)
src/ui/        Ein Bildschirm/Bauteil pro Datei. Navigation: 5 Abschnitte Heute · Helden · Dungeons (Gruppen · Raid · Berichte) · Beute · Gilde (Gildenhalle · Archiv · Händler) mit Unterreitern (Liste SECTIONS in main.js).
               Bildschirme: DayPlanScreen (Tagesplan, Startseite, oben TodoBox = „Was gibt es heute zu tun?“), LootBoxScreen (Kisten öffnen, danach Verkaufen direkt im Ergebnis), ShopScreen (Händler + Vorratskammer),
               HeroScreen (+ RoleOverview = Kacheln nach Rolle (Tank, Schaden, Unterstützer, Heiler), darin Nahkampf/Fernkampf, mit Konter-Symbolen bzw. ⚡ Kraftpaket und Gruppen-Zähler; HeroDetailPanel = Plätze direkt unter dem Porträt, darunter Talente, Rest aufklappbar, Blättern ‹ ›; EquipPanel = Ausrüstungsliste für den angetippten Platz,
               auf dem Handy als Fenster von unten, nach Item-Level sortiert, Vergleich pro Wert; „Bestes anlegen“ am Helden), TavernScreen (Bewerber mit „Schon da: 2 Ungewöhnlich · 1 Selten“, Wirkung des Gebäudes Taverne), CombatLabScreen (Kampf-Labor, auch „Test-Raid“ mit 4 Gruppen),
               DungeonScreen (= Gruppen-Brett, Unterreiter „Gruppen“: eine Karte pro stehender Gruppe (GroupCard: Status-Farbe, Ziel, Porträts, Einschätzung,
               Bearbeiten/Aussetzen/Ausrüsten, Ersatz), Banner „Neu offen“, „+ Neue Gruppe“; Bearbeiten im GroupEditor = Vollbild mit Schritten
               1 Ziel (DungeonChooser = Liste der Dungeons mit Einschätzung für die Aufstellung) → 2 Aufstellung (5 Plätze, Auswahl von unten, Auto, Ausrüsten,
               Häkchen in Worten) → 3 Vorbereitung (Vorräte) + Dungeonführer, unten Einschätzung und „Einplanen“/„Speichern“;
               DungeonGuide = Dungeonführer: Niveau, Gegner und Bosse im Detail, Beute mit Sammelbuch-Sternen),
               ReportsScreen (Unterreiter „Berichte“: beendete Runs, RunViewer = ganzen Bericht zeigen),
               GuildHallScreen (Gildenhalle: Karte pro Gebäude, Bauen, Baustelle mit Balken; unter Schmiede, Labor und Kontor das WorkshopPanel),
               ResearchScreen (Unterreiter „Archiv“ im Abschnitt Gilde: laufende Forschung, pro Zweig 2 Stufen mit je 2 Projekten, Meisterschaft),
               RaidScreen (Raid: Raid-Tag, Bosse der Woche, Auto-Raid, 4 Gruppen tauschen, Bosse mit Phasen).
               DayEndOverlay = Tagesabschluss nach „Tag beenden“: Kämpfe (auch der Raid) als Szene (Wahl: Alle / Nur Bosse / Keine), danach Zusammenfassung mit Bilanz oben und Beute; „Bericht von gestern“ zeigt sie noch einmal.
               XpBar = animierter EP-Balken pro Held in der Zusammenfassung (Überlauf beim Level-Up).
               LevelUpBanner = großes „Level Up!“ mit Fanfare (nacheinander bei mehreren Helden, während des Tagesabschlusses zurückgehalten).
               InventoryOverlay = Inventar als Vollbild-Fenster mit Kategorien (Knopf „Inventar“ in der Reiterleiste), Mehrfachauswahl für Massen-Verkauf, „Veraltetes verkaufen“, Einstellung „Schrott automatisch verkaufen“.
               LootCouncilOverlay = „Beute verteilen“ als Vollbild-Fenster: pro Raid-Item die Helden, die es wollen (Gewinn, leer ausgegangen/ungeduldig), Geben oder Ins Lager.
               ManualOverlay = Handbuch als Vollbild-Fenster (Zahnrad-Menü → „Handbuch“): Kapitel-Knöpfe, Text auf Pergament.
               CollectionOverlay = Sammelbuch als Vollbild-Fenster (Knopf in der Schatzkammer): Seiten pro Dungeon, Sterne, „???“, Titel-Auswahl.
               CombatReport = Ergebnis, Schadensmesser und Kampfbericht (wiederverwendbar).
               DefeatCausesView = Kasten „Woran es lag“ (Ursachen mit Balken, Hinweise, Tipp) im Tagesabschluss und im Bericht.
               BattleScene = Kampf als Szene abspielen (Zahlen, Balken, Zauberbalken, großer Skill-Name, Tempo 1x/2x/4x); läuft über update(sekunden).
               Raid (result.isRaid): Boss oben, 4 Gruppenreihen mit kleinen Helden, Ziel-Gruppe eines Gruppenschlags rot.
               SkillTooltip = Fenster mit Skills und Abklingzeiten, wenn die Maus über einem Helden der Szene steht (Handy: antippen).
               Tempo der Szene: `pacing` (inkl. Zeitraffer `trashSpeed`, `quietRoundSpeed`, Raid `raidSpeed`), `sceneSpeeds` und `sceneAnimationRate` in `combatRules.js`.
               BattleEffects = Skill-Animationen (fx-Name aus den Daten → CSS-Klasse fx-… in main.css).
               SupplyPicker = Vorrats-Plätze einer Gruppe (Dungeon-Bildschirm + Tagesplan).
               NewsLine = eine Zeile aus dem Neuigkeiten-Ticker (Tagesplan + Tagesabschluss).
               EndEvaluationOverlay = Endauswertung als Vollbild (Rang, Statistik, Bestenliste, Weiterspielen); BestList = Bestenliste im Browser (localStorage, bleibt nach „Neu“).
               FoundingScreen = Startbildschirm „Gründe deine Gilde“ (Gildenname, Vorschau der festen Starttruppe), nur bei neuem Spielstand.
               EndDayCheck = Nachfrage bei „Tag beenden“, wenn Helden ohne Aufgabe oder Gruppen unvollständig sind (blockiert nie).
               NextTodoBar = Leiste „Noch X offen · Weiter: …“ unter den Unterreitern (nicht auf dem Tagesplan).
               StandingGroupControls = Anzeige und Knöpfe stehender Gruppen (Ersatz einsetzen, Bestes ausrüsten, Heute aussetzen, Wieder einplanen, Auflösen).
               LockButton = Knopf „Sperren“ an Items (Ausrüstungsliste, Inventar) und kleines 🔒; gesperrte Items tauscht „Bestes anlegen“ nicht aus, kein Verkaufen.
               SetInfo = Set-Zeile an Items und Set-Kasten am Helden (getragene Teile, aktive Boni).
               WorkshopPanel = Werkstatt unter Schmiede, Alchemielabor bzw. Handelskontor: Arbeiter −/+, Lohn, Fortschrittsbalken, Bestellung (Schmiede: zufällig/Vorlage/Klasse/Meisterstück mit Qualität; Labor: Trank, Vorrat; Kontor: Einnahmen und Gewinn).
               UpgradeControls = Verbessern in der Oberfläche (Knopf mit Gold-Kosten und Chance, Funken/Riss, Leuchten und „+3“ an verbesserten Items; Inventar + Ausrüstungsliste).
               TalentPanel = die 3 Talentreihen eines Helden zum Auswählen (Heldenbildschirm + Kampf-Labor).
               RiskBadge = Einschätzung eines Runs in Worten („Riskant · Gefallene: oft“, größte Gefahr), ohne Helden „Unbekannt“. Ergebnisse werden zwischengespeichert (Schlüssel: Helden, Dungeon, Vorräte); createDeferredRiskBadge rechnet Fehlendes im Hintergrund nach (Gruppen-Brett, Tagesplan).
               Gesperrtes (Tutorial) blendet applyUnlocks in main.js aus: Reiter über NavBar.setHidden, sonst CSS-Klassen locked-… am <body>.
               LanguageSetting = Sprache im Browser merken (erst Browser-Sprache), Umschalter DE/EN oben und auf dem Gründungs-Bildschirm lädt die Seite neu.
               Leisten: TopBar (Gildenname, Gold, Tag; Ton/Sprache/Neues Spiel im ⚙-Menü), NavBar (Abschnitte + Unterreiter, auf dem Handy unten). Helfer: PixelArt, Sound, Toast, format, TraitChip.
               InfoTip = Info-Blase (Handy: Antippen, PC: Maus drüber) statt Erklärsätzen; UiIcons = kleines Pixel-Symbol mit Zahl (Bilder icon… in sprites.js), Symbole für Positionen und Konter.
               DebugPanel = Test-Menü (Taste F2), öffnet auch das Kampf-Labor
tests/         Vitest-Tests (prüfen auch, ob die Daten gültig sind)
tools/         Mess-Werkzeuge für Balancing (Node-Skripte mit der echten Spiellogik, siehe tools/README.md)
```
- Die Logik (`core/`, `entities/`, `systems/`) kennt **keine** UI und kein `document`.
- Die UI ruft Methoden von `Game` auf und hört auf `game.on('changed')` bzw. auf weitere Events. Während `endDay` wird `changed` erst am Ende einmal gemeldet. Teure Bildschirme zeichnen unsichtbar nicht neu (Ereignis `screenshown` aus `main.js`, z.B. DungeonScreen).
- Jede Klasse, die gespeichert wird, hat `toSaveData()` und `static fromSaveData()`.
- Zufall läuft immer über `Random`, nie direkt über `Math.random()`. So bleibt er testbar und wird mitgespeichert.
- Balancing: Kampf-Labor und Mess-Werkzeuge in `tools/`. Leitlinie unter „Schwierigkeit“ in KONZEPT.md.
- **Aussehen „Gildenbuch“:** Leder-Hintergrund, Pergament-Karten (`.panel`), Messing, wachsrote Hauptknöpfe, Schriften Alegreya/Alegreya Sans. Farben nur über die Variablen oben in `main.css` (`--text`, `--gold`, `--good`, `--bad`, `--warn`, `--inset`, `--highlight` …), nie feste Farben: Auf Pergament werden sie automatisch dunkel. Seltenheits-Farben aus dem JavaScript über `--rarity` + Klasse `rarity-text`.
- Die Oberfläche muss auch auf dem Handy funktionieren (Breite ~390 px). Handy-Regeln stehen am Ende von `main.css` (`@media (max-width: 700px)`).
- **Zwei Sprachen:** Neue Texte der Oberfläche (und Meldungen der Logik) nie fest in den Code schreiben, sondern in `src/data/texts/de.js` und `en.js` eintragen und mit `t('bereich.name')` holen (ein Test prüft, dass beide Sprachen dieselben Namen haben). `t()` nie auf oberster Ebene einer Datei aufrufen (dort ist die Sprache noch nicht gesetzt), sondern erst beim Anzeigen.
  Neue Inhalte in `src/data/` (Namen, Beschreibungen, Tipps) bekommen ihre englische Fassung in `src/data/en/` (ein Test prüft, dass jede Übersetzung zu einem deutschen Eintrag passt).
- Pixel-Art steht als Text-Raster in `src/data/sprites.js`. Ein Zeichen ist ein Pixel, die Farben stehen in `PALETTE`.

## Befehle
- `npm run dev`: startet das Spiel unter http://localhost:5173
- `npm test`: führt alle Tests aus. Nach jeder Änderung ausführen.
- `npm run build`: erzeugt die fertige Version in `dist/`
