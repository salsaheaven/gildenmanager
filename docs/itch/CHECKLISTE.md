# itch.io: Checkliste zur Veröffentlichung

## Hochzuladen
- [ ] `release/server-first-<Version>-web.zip`, z.B. `server-first-0.1.0-alpha-web.zip` (erzeugen mit `npm run itch`; index.html liegt direkt in der ZIP-Wurzel)
- [ ] Titelbild: `docs/itch/cover.png` (630x500)
- [ ] Screenshots: `docs/itch/screenshots/` (7 Bilder im Gildenbuch-Design, PC und Handy; mindestens 3 hochladen)
- [ ] Seitentext aus `docs/itch/SEITE.md` (Englisch zuerst, Deutsch darunter)

## Einstellungen (Dashboard → Create new project)
1. **Title:** Server First; **Project URL** frei wählen.
2. **Short description / tagline:** aus SEITE.md.
3. **Classification:** Games; **Kind of project: HTML**.
4. **Uploads:** ZIP hochladen, Haken **"This file will be played in the browser"**.
5. **Embed options:**
   - Viewport dimensions: 1280 x 800
   - **Mobile friendly** aktivieren (Orientation: Portrait; das Spiel ist für ~390 px Breite gebaut)
   - **Fullscreen button** aktivieren
   - **Automatically start on page load** aktivieren
   - "Enable scrollbars" aus
6. **Pricing:** **No payments** (kostenlos).
7. **Release status:** *In development* (passt zu Early Access); Genre: Simulation; Tags aus SEITE.md.
8. **Custom noun / Lizenz:** unter "License" (falls angezeigt) GNU GPL v3 angeben; GitHub-Link in die Beschreibung (Platzhalter in SEITE.md prüfen!).
9. **Community:** **Comments** aktivieren (Feedback), optional Discussion board.
10. **Sprachen:** English, German.
11. **Visibility:** erst **Draft** speichern, **Preview** testen (PC und echtes Handy: Spielstand speichern, Sprache wechseln, Tag beenden), dann auf **Public** stellen.

## Test im Draft
- [ ] Gründungsbildschirm zeigt den Early-Access-Hinweis
- [ ] Spielen im Iframe funktioniert, Ton nach erstem Tippen
- [ ] Neu laden: Spielstand bleibt (localStorage im Iframe; im privaten Modus ggf. nicht)
- [ ] Fullscreen-Knopf, Handy im Hochformat
