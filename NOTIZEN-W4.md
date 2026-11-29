# Notizen W4: Raid-Fortschritt, Erkunden und Taverne (2026-11-28)

Konzept-Entscheidungen und Messwerte dieses Arbeitspakets (zum Übernehmen in KONZEPT.md).

## 1. Raid-Entschlossenheit
- **Regel:** Jeder Wipe an einem Raid-Boss gibt dem Raid gegen **genau diesen Boss** einen Stapel: +5 % Schaden, −3 % erlittener Schaden, höchstens 5 Stapel (also bis +25 % / −15 %). Nach dem Sieg über den Boss fällt sie auf 0. Wipes am Trash zählen nicht.
- Zahlen in `RAID_RULES.determination` (`raids.js`), Zustand in `RaidPlan.determination` (gespeichert, pro Boss-id), gezählt in `Game.finishRaid`, angewendet in `simulateRaidRun` (nur im Kampf gegen diesen Boss). Bericht: `report.determinationGained`, pro Kampf `encounterResult.determination`.
- Raid-Bildschirm: „Entschlossenheit ■■■□□ +15 % Schaden · −9 % erlittener Schaden“ beim nächsten Boss, Erklärung in der Info-Blase.
- **Messung** (`node tools/raid-entschlossenheit.mjs nightThrone <Set-Teile> 14 20`; Standard-Test-Raid, 20 Helden Level 30, episch Stufe 30, ohne Talente; 14 Raid-Tage ≈ Tag 42–90; Wochen-Sperre wie im Spiel):

| Set-Teile pro Held | ohne Entschlossenheit | mit Entschlossenheit |
|---|---|---|
| 2 | Hrimvald 2/20 besiegt, Raid-Tage ohne Boss Ø 13,9 von 14 | Hrimvald 20/20 (Ø Raid-Tag 7,1), Raid-Tage ohne Boss Ø 12,5 |
| 2,5 (halb 2, halb 3) | Hrimvald 20/20, Zyra 8/20; Ø 0,4 Bosse pro Raid-Tag; Tage ohne Boss Ø 8,8 | Hrimvald 20/20, Zyra 20/20 (Ø Tag 5,5); Ø 0,6 Bosse pro Raid-Tag; Tage ohne Boss Ø 6,0 |
| 3 (volle Sets) | Morvath 13/20, Umbral 0/20 | Morvath 20/20 (Ø Tag 6,4), Umbral 1/20 |

- **Deutung:** Die Entschlossenheit verwandelt „0 Bosse an diesem Raid-Tag“ in spürbaren Fortschritt (ein schwerer Boss fällt nach 2–4 Wipes sicher). Den Endboss schafft der statische Test-Raid in keiner Variante; er hat aber keine Talente, keine Legendären und keine Verbesserungen und ist damit deutlich schwächer als ein echter Spielstand (Bot: 3 von 8 schaffen Vaelor bis Tag 90). Weil die Stapel nach dem Sieg auf 0 fallen und die Wochen-Sperre jeden Montag zurücksetzt, muss man die vorderen Bosse jede Woche ohne Bonus neu schaffen: Das bleibt die eigentliche Hürde (gewollt: Ausrüstung zählt weiter).
- **Offen:** Ob die Stapel auch nach dem Sieg erhalten bleiben sollen, bis der Raid ganz geschafft ist (stärker gegen die Mauer, aber weniger „Neustart“-Gefühl). Erst nach einer neuen 90-Tage-Bot-Messung entscheiden.

## 2. Dungeonwissen
- **Ein besiegter Boss gilt automatisch als aufgedeckt** (`revealDefeatedBosses` in `DungeonKnowledge.js`, nach jedem Run in `Game.finishExpedition`, auch bei gescheiterten Runs für die schon besiegten Bosse). Die Bärenhöhle ist nach dem ersten Sieg „voll erkundet“.
- **Erkunden wechselt von selbst:** Ist der Dungeon nach dem heutigen Erkunden ganz bekannt, erkundet der Held ab morgen den ersten offenen, nicht ganz erkundeten Dungeon (`findNextScoutingDungeon`). Ist alles bekannt: Training, ohne Gold für den Trainer: Ausruhen. Der heutige Tag zählt weiter als Vorbereitung (Kampfvorteil) für den alten Dungeon.
- Nachteil (bewusst): Wer einen bekannten Dungeon nur zur Vorbereitung erkunden will, muss die Aufgabe täglich neu setzen. Dafür vergeudet niemand mehr unbemerkt Helden-Tage.
- **Hinweis im Tagesabschluss:** `resolveHeroTasks` liefert pro Erkunder `nextTask` und den fertigen Text `note` (z.B. „Ganz erkundet! Mira erkundet ab morgen Die Ruinenkapelle.“, Texte `dayEnd.scoutingNext` usw.). **Noch einzubauen** in `DayEndOverlay.js` (gehört zu einem anderen Paket, hier nicht angefasst), in `describeTaskResult` im Erkunden-Zweig:
  `return t('dayEnd.scouting', { … }) + (task.note ? ' ' + task.note : '');`

## 3. Taverne
- Oben: „Dein Kader: 1 Gruppe · für die nächste Gruppe: 1 Heiler, 3 weitere Helden“. Gezählt wird der **ganze Kader** (auch verletzte und heute eingeplante Helden, `countRosterGroups`), denn es geht ums Anheuern, nicht um heute.
- Abzeichen **„fehlt dir“** auf Bewerbern, deren Pflicht-Position (Tank/Heiler) für die nächste vollständige Gruppe fehlt (`getMissingRequiredPositions`).
- Gruppen-Zähler überall: „für die nächste Gruppe“ statt „für Gruppe 1“.
- **Heiler-Garantie:** Fehlt dem Kader für die nächste Gruppe ein Heiler, ist mindestens ein Heiler im Angebot (`BALANCING.candidateGuarantee = { healer: 1 }`; der letzte Bewerber ohne diese Position wird durch einen Heiler gleicher Seltenheit ersetzt).
- **Doppelte Vornamen:** Die Prüfung gab es schon, aber es gab nur 24 Vornamen. Mit 20 Helden + 4 Bewerbern war die Liste erschöpft, dann durfte sich ein Name wiederholen. Jetzt 64 Vornamen (reicht für 35 Helden mit Kaserne + Bewerber).
- Bewerberkarten kompakter: Porträt links (kleiner), Name/Seltenheit/Klasse/Eigenschaften rechts, darunter Werte, Skills, Sold, Knopf. Auf dem Handy etwa 200 px pro Karte statt fast eines Bildschirms.

## 4. KI-Gilden
- `RIVAL_RULES.successFactorPerLevel` 0.9 → **0.915**: Die Erfolgschance der KI-Gilden sinkt pro Dungeon-Stufe weniger stark, sie schaffen die späten Dungeons jetzt rechtzeitig.
- **Messung** (`node tools/bot-durchlauf.mjs 90 12 level 0.5`, neu mit Server-First-Zählung):

| | vorher (0.9, 8 Spielstände) | 0.93 (8) | nachher 0.915 (12) |
|---|---|---|---|
| Server-Firsts des Bots (von 10) | Ø 4,1 | Ø 2,4 | Ø 2,7 |
| Erste KI-Gilde Spukmoor / Sonnentempel / Glutfeste | Tag 33 / 48 / 70 | 19 / 28 / 45 | 24 / 38 / 55 |
| Erste KI-Gilde Set-Dungeons | Tag 80 (nur 3 von 8) | 60–73 | 63–75 |

- Der Bot spielt mit nur einer Gruppe und schafft zwei der drei Set-Dungeons nie (zählen als „nicht Spieler“). Ein echter Spieler (mehrere Gruppen, Set-Dungeons ab ~Tag 55) holt damit grob **4–6 von 10**: im Ziel 3–6. Vorher holte der Bot schon 4,1, echte Spieler 5–10.
- Raid-Rennen unverändert: Die KI-Gilden kommen erst nach allen Dungeons (~Tag 75+) in die Raids; die Raid-Server-Firsts bleiben meist beim Spieler. Falls auch die umkämpft sein sollen: `raidSuccessFactor` erhöhen oder KI-Gilden schon vor dem letzten Set-Dungeon raiden lassen.
