// ============================================================
// SCREENSHOTS – nimmt die Bilder für die README auf (docs/screenshots/)
// Startet frische Spiele (englische Oberfläche, wie die README) und bringt sie mit dem Test-Menü in einen ansehnlichen Zustand.
// Vorher den Spiel-Server starten: npx vite --port 5173 --strictPort   (oder: npm run dev)
// Dann: node tools/screenshots.cjs            -> alle Bilder
//       node tools/screenshots.cjs raid loot  -> nur die genannten Szenen
//       node tools/screenshots.cjs de         -> deutsche Oberfläche (Beschriftungen, auf die das Skript klickt, wechseln mit)
// Braucht Playwright (npx playwright install chromium, falls noch kein Browser da ist;
// liegt Playwright global, hilft NODE_PATH=/opt/node22/lib/node_modules).
// Umgebungsvariable SHOT_OUT = anderer Ausgabeordner (zum Ausprobieren, ohne die echten Bilder zu überschreiben).
// Alle Bilder: deviceScaleFactor 2. PC = 1280x800, Handy = 390x844.
// ============================================================
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT = (process.env.SHOT_OUT || path.join(__dirname, '..', 'docs', 'screenshots')) + '/';
fs.mkdirSync(OUT, { recursive: true });
const URL = 'http://localhost:5173/';
const ARGS = process.argv.slice(2);
// Sprache der Bilder und die Beschriftungen, auf die das Skript klickt (das Test-Menü bleibt immer deutsch)
const LANG = ARGS.includes('de') ? 'de' : 'en';
const ONLY = ARGS.filter((a) => a !== 'de' && a !== 'en'); // leer = alle Szenen
const WORDS = {
  de: { locale: 'de-DE', today: 'Heute', heroes: 'Helden', dungeons: 'Dungeons', loot: 'Beute', guild: 'Gilde', skip: 'Überspringen', nextDay: 'Weiter zu Tag', throne: 'Thronschatz', tavern: 'Taverne' },
  en: { locale: 'en-US', today: 'Today', heroes: 'Heroes', dungeons: 'Dungeons', loot: 'Loot', guild: 'Guild', skip: 'Skip', nextDay: 'On to day', throne: 'Throne Treasure', tavern: 'Tavern' },
}[LANG];

// ---------- Helfer ----------

// Öffnet eine neue Seite mit frischem Spiel (Handy oder PC) und klickt „Gilde gründen“.
async function newPage(browser, mobile) {
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: WORDS.locale }
    : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: WORDS.locale });
  const page = await ctx.newPage();
  await page.addInitScript((lang) => { try { localStorage.setItem('gildenmanager-sprache', lang); } catch (e) {} }, LANG);
  await page.goto(URL);
  await page.waitForTimeout(700);
  await page.evaluate(() => document.querySelector('.founding-start-button').click());
  await page.waitForTimeout(400);
  return page;
}

// Klickt das erste sichtbare Element (css), das den Text enthält. Gibt zurück, ob etwas geklickt wurde.
const js = (page, css, text) => page.evaluate(([c, t]) => {
  const el = [...document.querySelectorAll(c)].find((e) => (e.offsetParent || e.closest('.debug-panel')) && (!t || e.textContent.includes(t)));
  if (el) { el.click(); return true; } return false;
}, [css, text || '']);

// Drückt einen Knopf des Test-Menüs (auch wenn es zu ist), optional mehrfach.
async function debug(page, label, times = 1) {
  for (let i = 0; i < times; i++) {
    await page.evaluate((l) => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === l); if (b) b.click(); }, label);
    await page.waitForTimeout(150);
  }
}
// Räumt die Hinweis-Blasen (Toasts) weg, damit nichts verdeckt wird.
async function hideToasts(page) { await page.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; }); }
async function nav(page, label) { await js(page, '.nav-tab', label); await page.waitForTimeout(350); }
async function subNav(page, label) { await js(page, '.sub-tab', label); await page.waitForTimeout(350); }
const shot = (page, name, options) => page.screenshot({ path: OUT + name + '.png', ...(options || {}) });

// Plant mit „Auto“ eine Gruppe in der Bärenhöhle (oder dem angegebenen Dungeon) und startet sie.
async function planAutoRun(page, dungeonText) {
  await nav(page, WORDS.dungeons);
  if (dungeonText) { await js(page, '.dungeon-card', dungeonText); await page.waitForTimeout(300); }
  await js(page, 'button', 'Auto'); await page.waitForTimeout(300);
  await js(page, '.start-button'); await page.waitForTimeout(300);
}
// Beendet den Tag; bestätigt die Nachfrage, falls sie kommt.
async function endDay(page) {
  await page.evaluate(() => document.querySelector('.end-day-button').click());
  await page.waitForTimeout(700);
  await js(page, '.end-day-check-confirm');
  await page.waitForTimeout(800);
}
// Überspringt die Kampfszenen des Tagesabschlusses, bis die Zusammenfassung da ist.
async function skipScenes(page) {
  await js(page, 'button', WORDS.skip);
  await page.waitForTimeout(1500);
}
// Schließt das große „Level Up!“-Banner (es verdeckt sonst den Tagesabschluss). Wartet kurz, weil es erst nach den Szenen erscheint.
async function dismissBanner(page) {
  await page.waitForTimeout(500);
  for (let i = 0; i < 6; i++) {
    const open = await page.evaluate(() => { const b = document.querySelector('.level-up-banner'); if (b && !b.hidden) { b.click(); return true; } return false; });
    if (!open) return;
    await page.waitForTimeout(500);
  }
}
// Geht in den nächsten Tag (Knopf „Weiter zu Tag …“), schließt Level-Up-Banner.
async function nextDay(page) {
  await js(page, 'button', WORDS.nextDay);
  await page.waitForTimeout(2500);
  await dismissBanner(page);
}
// Spielt n Tage mit einer Auto-Gruppe in der Bärenhöhle durch (Szenen übersprungen).
async function playDays(page, n) {
  await planAutoRun(page);
  for (let d = 0; d < n; d++) {
    await endDay(page); await skipScenes(page); await nextDay(page);
  }
}

// Schaltet Raid 2 (Nachtthron) frei und wählt ihn aus: Der Spielstand im Browser wird beim nächsten Laden
// umgeschrieben (Raid 1 gilt als geschafft). Der Init-Skript-Trick ist nötig, weil das Spiel beim Neuladen
// seinen Stand selbst speichert und eine Änderung von außen sonst überschrieben würde.
async function openNightThrone(page) {
  await page.addInitScript(() => {
    try {
      if (!sessionStorage.getItem('shot-raid2')) return;
      sessionStorage.removeItem('shot-raid2');
      const data = JSON.parse(localStorage.getItem('gildenmanager-save'));
      const plan = data.game.guild.raidPlan;
      plan.clears = { ashHalls: 1 };
      plan.selectedRaidId = 'nightThrone';
      localStorage.setItem('gildenmanager-save', JSON.stringify(data));
    } catch (e) {}
  });
  await page.evaluate(() => { sessionStorage.setItem('shot-raid2', '1'); window.dispatchEvent(new Event('pagehide')); });
  await page.reload();
  await page.waitForTimeout(800);
}

// ---------- Szenen ----------
// Jede Szene bekommt einen frischen Browser-Kontext und räumt hinterher auf.
const SCENES = {
  // Kampfszene gegen einen Boss (PC): Tag beenden, mitten im Bosskampf aufnehmen
  async battle(browser) {
    const page = await newPage(browser, false);
    await debug(page, '+1000 Gold');
    await planAutoRun(page);
    await endDay(page);
    await page.waitForTimeout(2500); await hideToasts(page);
    await shot(page, 'battle');
    await page.context().close();
  },

  // Dasselbe auf dem Handy
  async 'battle-mobile'(browser) {
    const page = await newPage(browser, true);
    await planAutoRun(page);
    await endDay(page);
    await page.waitForTimeout(2500); await hideToasts(page);
    await shot(page, 'battle-mobile');
    await page.context().close();
  },

  // Tagesabschluss: Zusammenfassung mit Bilanz und EP-Balken (PC und Handy)
  async 'day-end'(browser) {
    for (const mobile of [false, true]) {
      // Bis zu 5 Versuche: Für die README soll der Run gewonnen sein (die Starttruppe verliert selten)
      for (let attempt = 0; attempt < 5; attempt++) {
        const page = await newPage(browser, mobile);
        await planAutoRun(page);
        await endDay(page); await skipScenes(page);
        await page.waitForTimeout(3000); // EP-Balken laufen lassen, danach kommt das Level-Up-Banner
        await dismissBanner(page);
        await page.waitForTimeout(500);
        const won = await page.evaluate(() => !document.querySelector('.day-run-card.outcome-defeat, .day-run-card.outcome-timeout'));
        if (!won && attempt < 4) {
          await page.context().close();
          continue;
        }
        await hideToasts(page);
        await shot(page, mobile ? 'day-end-mobile' : 'day-end');
        await page.context().close();
        break;
      }
    }
  },

  // Tagesplan (Handy) nach ein paar Tagen
  async 'day-plan'(browser) {
    const page = await newPage(browser, true);
    await debug(page, 'Alles freischalten');
    await debug(page, '+1000 Gold');
    await playDays(page, 3);
    await nav(page, WORDS.today); await hideToasts(page); await page.waitForTimeout(400);
    await shot(page, 'day-plan');
    await page.context().close();
  },

  // Dungeon-Planung (Handy): nach dem ersten Sieg die Gruppe in die nächste Dungeon-Karte schieben, Einschätzung in der Leiste unten
  async dungeon(browser) {
    const page = await newPage(browser, true);
    await debug(page, '+1000 Gold');
    await playDays(page, 1);
    // Kapelle erkunden lassen und die Helden etwas leveln: Dann zeigt die Einschätzung ein Wort
    // und darunter den Tränke-Hinweis ("With …: Doable") statt "Unbekannt"
    await debug(page, 'Alle Dungeons erkunden');
    await debug(page, '+1 Level (alle Helden)', 3);
    await nav(page, WORDS.dungeons); await hideToasts(page);
    await js(page, '.dungeon-card', 'Chapel'); await page.waitForTimeout(400);
    await js(page, 'button', 'Move Group'); await page.waitForTimeout(700);
    // Die (leere) Planungs-Karte zuklappen: Die Dungeon-Liste mit der Gruppe und ihrer Einschätzung ist aufgeräumter
    const open = await page.evaluate(() => Boolean(document.querySelector('.dungeon-plan-card')));
    if (open) { await js(page, '.dungeon-card', 'Chapel'); await page.waitForTimeout(500); }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1500);
    await hideToasts(page);
    await shot(page, 'dungeon');
    await page.context().close();
  },

  // Held im Detail (Handy), mit Ausrüstung und Talenten
  async hero(browser) {
    const page = await newPage(browser, true);
    await debug(page, 'Alles freischalten');
    await debug(page, '+1 Kiste jeder Art', 2);
    await debug(page, '+1 Level (alle Helden)', 4);
    await nav(page, WORDS.loot); await js(page, '.open-all-button'); await page.waitForTimeout(3000);
    await nav(page, WORDS.heroes); await js(page, '.hero-tile'); await page.waitForTimeout(400);
    await js(page, '.equip-best-button'); await page.waitForTimeout(500); await hideToasts(page);
    await shot(page, 'hero');
    await page.context().close();
  },

  // Taverne mit „fehlt dir“-Abzeichen (Handy)
  async tavern(browser) {
    const page = await newPage(browser, true);
    await debug(page, 'Alles freischalten');
    await debug(page, '+1000 Gold');
    await nav(page, WORDS.heroes); await subNav(page, WORDS.tavern);
    // Neue Bewerber würfeln, bis ein Held mit dem Abzeichen „you need this“ dabei ist (höchstens 8 Versuche)
    for (let i = 0; i < 8; i++) {
      if (await page.evaluate(() => !!document.querySelector('.candidate-needed'))) break;
      await js(page, '.reroll-button'); await page.waitForTimeout(300);
    }
    await page.evaluate(() => document.querySelector('.candidate-needed')?.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300); await hideToasts(page);
    await shot(page, 'tavern');
    await page.context().close();
  },

  // Kiste öffnen (PC): Raid-Beute mit seltenen Items und Upgrade-Band
  async loot(browser) {
    const page = await newPage(browser, false);
    await debug(page, 'Alles freischalten');
    await debug(page, 'Raid-Beute-Test: Raid-Kisten + Set-Kiste');
    await nav(page, WORDS.loot); await page.waitForTimeout(300);
    await js(page, '.box-entry', WORDS.throne); await page.waitForTimeout(5000); await hideToasts(page);
    await shot(page, 'loot');
    await page.context().close();
  },

  // Raid 2 (PC): 20 Helden, Schleier der Nacht, „Set x/3“. Nur die Aufstellung, kein Kampf.
  async raid(browser) {
    const page = await newPage(browser, false);
    await debug(page, 'Alles freischalten');
    await debug(page, 'Raid-Test: 20 Helden auf Level 30');
    await debug(page, 'Zum nächsten Raid-Tag springen');
    await openNightThrone(page);
    await nav(page, WORDS.dungeons); await subNav(page, 'Raid'); await page.waitForTimeout(400);
    await js(page, '.auto-raid-button'); await page.waitForTimeout(600); await hideToasts(page);
    await shot(page, 'raid');
    await page.context().close();
  },

  // Raid-Kampfszene (PC): 4 Gruppen gegen den Boss
  async 'raid-battle'(browser) {
    const page = await newPage(browser, false);
    await debug(page, 'Alles freischalten');
    await debug(page, 'Raid-Test: 20 Helden auf Level 30');
    await debug(page, 'Zum nächsten Raid-Tag springen');
    await nav(page, WORDS.dungeons); await subNav(page, 'Raid'); await page.waitForTimeout(400);
    await js(page, '.auto-raid-button'); await page.waitForTimeout(500); await hideToasts(page);
    await endDay(page);
    // Nach etwa 6 s: Runde ~12, der Steinkoloss kündigt seinen Gruppenschlag an (Zielgruppe rot) – ruhiger, gut lesbarer Moment
    await page.waitForTimeout(6000); await hideToasts(page);
    await shot(page, 'raid-battle');
    await page.context().close();
  },
};

(async () => {
  const browser = await chromium.launch();
  for (const name of Object.keys(SCENES)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    console.log('Szene:', name);
    try { await SCENES[name](browser); } catch (e) { console.log('  Fehler:', e.message); }
  }
  await browser.close();
})();
