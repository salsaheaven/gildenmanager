# W3: Beute-Moment und Seltenheit wieder wertvoll

Konzept-Notizen und Messwerte für Arbeitspaket W3. Zum Übernehmen in `KONZEPT.md` (Abschnitt Beute / Sammelbuch / Pity).

## Entscheidungen (Vorschlag für KONZEPT.md)

- **Beute folgt der Gruppe.** Die Boss-Kiste merkt sich die Klassen der Gruppe, die sie erkämpft hat (`LootBox.groupClassIds`).
  - **Set-Dungeon:** Das garantierte Set-Teil ist mit 70 % (`BALANCING.setPieceForGroupChance`) aus dem Set eines
    mitkämpfenden Helden. Bevorzugt wird ein Set, dem noch ein Teil fehlt, und darin ein fehlender Platz
    („fehlt“ = mehr Helden der Klasse tragen es nicht, als Exemplare im Inventar liegen). Sonst ein beliebiges Set-Teil der Rüstungsart.
  - **Level-Dungeon:** Das Boss-Item ist mit 50 % (`BALANCING.missingBossItemChance`) eins, das im Sammelbuch noch fehlt.
    Das ersetzt die alte Regel „Keine Pity pro Boss-Item, rein zufällig“ in KONZEPT.md (Sammelbuch).
  - Raid-Kisten bleiben unverändert (rein zufällig).
- **Seltenheit:** Späte Kisten haben ein Item weniger (Tempel 5→4, Drachenhort 5→4, Set-Dungeons 4→3).
  Lila in Zufalls-Items: Moor 21→16 %, Tempel 25→14 %, Drachenhort 32→12 %, Set-Dungeons 35→8 %.
  Frühe Kisten (bis Frostgipfel) unverändert. Set-Teile bleiben immer Lila.
- **Lila-Pity** 25 → 12 Items. Ein garantiertes Lila (Set-Teil, `minRarity`) setzt den Zähler jetzt auch zurück.
- **Kisten-Moment:** Band „▲ Upgrade für <Name> (+12)“ auf jeder Karte, die einem Helden etwas bringt;
  bei gleicher Seltenheit kommen Upgrades zuletzt. Ruhende Truhe öffnet die nächste Kiste.
- **Veraltet:** Ein Item im Inventar ist veraltet, wenn es für keinen Helden ein Upgrade ist, nicht gesperrt ist und
  kein Boss-Item oder Set-Teil ist (`systems/GearValue.js`). Knopf „Veraltetes zerlegen (n)“ im Inventar.

## Messwerte

Bot (`node tools/bot-durchlauf.mjs 90 50 sets`, 50 Spielstände, eine Gruppe aus der Starttruppe; neuer Modus `sets`
wechselt am Ende reihum durch die 3 Set-Dungeons). Hinweis: Der Bot spielt nur eine Gruppe, daher weniger Items pro Tag als im Spieltest.

| Wert | vorher | nachher |
|---|---|---|
| Lila-Anteil aller Items Tag 46–90 | 43 % | 30 % |
| Lila unter den Zufalls-Items Tag 46–90 | 32 % | 10 % |
| Lila unter den Zufalls-Items Tag 22–45 | 19 % | 19 % |
| Lila davon Upgrade Tag 46–90 | 59 % | 67 % |
| Items pro Tag Tag 46–90 | 2.9 | 2.2 |
| Upgrade-Anteil aller Items Tag 46–90 | 41 % | 43 % |
| Set-Teile für eine Klasse der Gilde | 28 % | 78 % |
| Ø getragene eigene Set-Teile pro Held, Tag 60 / 90 | 0.1 / 0.3 | 0.5 / 1.2 |
| Boss-Items schon im Sammelbuch Tag 1–21 / 22–45 / 46–90 | 48 / 55 / 36 % | 41 / 51 / 29 % |
| Lila-Pity gegriffen | 22× in 13129 Würfen | 202× in 11524 Würfen |
| Angelegt am Tag 90: Lila | 70 % | 52 % |
| Erster Sieg Tempel / Drachenhort / Set-Dungeons (Ø Tag) | 49.1 / 52.1 / 58 | 48.3 / 51.8 / 56–58 |
| Erfolgsquote | 84 % | 83 % |

Modus `level` (30 Spielstände, immer nur der höchste passende Dungeon): Erfolgsquote 87 → 82 %, Tempel Tag 47.5 → 49.0,
Drachenhort 50.7 → 52.7 (28/27 statt 30/29 Spielstände dort angekommen). Etwas langsamer, aber im Rahmen
(Faustregel ±4 Prozentpunkte Zufall); im Modus `sets` kein Unterschied.

Raid 2 (`node tools/raid2-sets.mjs 100`, volle Klassen-Sets, Rest Blau/Lila; die Raid-Kisten selbst sind unverändert):

| Lila-Anteil ohne Set | Hrimvald | Zyra | Morvath | Umbral | Vaelor |
|---|---|---|---|---|---|
| 0 % | 86 % | 67 % | 79 % | 49 % | 27 % |
| 50 % | 95 % | 88 % | 92 % | 74 % | 42 % |
| 75 % | 98 % | 100 % | 95 % | 86 % | 85 % |
| 100 % | 100 % | 100 % | 99 % | 94 % | 91 % |

Bewertung: Raid 2 kippt nicht, solange die Helden ihre Waffen/Ringe überwiegend aus Raid 1 haben (Raid-Kisten: 50 % Lila + Legendär).
Wer nur mit Dungeon-Beute (jetzt ~50 % Lila angelegt) kommt, hat es bei Umbral/Vaelor deutlich schwerer. Wichtiger für Raid 2
ist der Schleier der Nacht: Die Sets kommen durch „Beute folgt der Gruppe“ etwa 4× schneller (0.3 → 1.2 Teile pro Held an Tag 90).
Offene Frage: Raid-2-Messung mit echtem Raid-1-Farmen (Bot mit 20 Helden) fehlt noch.
