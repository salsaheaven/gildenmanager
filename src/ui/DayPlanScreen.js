// ============================================================
// DAYPLANSCREEN – der Tagesplan: Wer macht heute was? (Startseite, möglichst kurz)
// Reihenfolge von oben nach unten:
//   1. "Was gibt es heute zu tun?" (TodoBox)
//   2. Tagesplan: Tag, Hinweis "X ohne Aufgabe", Kosten heute Abend und die Gruppen.
//      Jede Gruppe ist EINE Zeile: Name und Dungeon, Porträts, Einschätzung; leere Plätze sind rot.
//      Antippen klappt die Zeile auf: Vorräte tauschen, Anweisungen, Ersatz/Aussetzen/Auflösen, "Zum Dungeon".
//      An Raid-Tagen (sobald der Raid offen ist) steht oben die Raid-Zeile.
//      Darunter: "Gruppe einplanen" (nur wenn eine Gruppe möglich ist), "Bericht von gestern", "Tag beenden" (PC).
//   3. Helden ohne Kampf: freie Helden bekommen eine Aufgabe (Ausruhen, Training, Kräuter, Erkunden …).
//      Verletzte stehen zusammen in einer Zeile ("3 verletzt: A, B – morgen fit"), Verband nur, wenn welcher da ist.
//   4. Neues vom Server (Ticker und Rangliste), zugeklappt.
// Die volle Gruppen-Planung bleibt auf dem Dungeon-Bildschirm.
// Die Aufgaben selbst stehen in data/heroTasks.js, die Rechnung in systems/DayPlan.js.
// ============================================================

import { t } from '../core/Language.js';
import { getDayPlan } from '../systems/DayPlan.js';
import { HERO_TASKS } from '../data/heroTasks.js';
import { getJobGold, getTrainingCost } from '../systems/HeroTaskSystem.js';
import { createHeroCanvas } from './PixelArt.js';
import { createCompactRiskBadge } from './RiskBadge.js';
import { createIconChip } from './UiIcons.js';
import { createInfoIcon } from './InfoTip.js';
import { renderOrders } from './OrdersPanel.js';
import { createNewsLine } from './NewsLine.js';
import { createSupplyPicker } from './SupplyPicker.js';
import { getConsumable } from '../data/consumables.js';
import { DUNGEONS, getDungeon } from '../data/dungeons.js';
import { Sound } from './Sound.js';
import { createTodoBox } from './TodoBox.js';
import { requestEndDay } from './EndDayCheck.js';
import { getRunTitle, createRunControls, createPausedGroupRows } from './StandingGroupControls.js';
import { getBoss } from '../data/enemies.js';

// So viele Plätze hat eine Gruppe (leere Plätze werden rot gezeigt)
const GROUP_SIZE = 5;

// So viele Meldungen zeigt der Tagesplan
const TICKER_LINES = 4;

export class DayPlanScreen {
  // onGoTo(screenId, todo) = zu einem anderen Reiter wechseln (z.B. 'dungeons' oder 'tavern');
  //                          mit todo = { dungeonId } öffnet der Dungeon-Bildschirm gleich diesen Dungeon
  // onShowHero(heroId) = einen Helden im Heldenbildschirm zeigen (z.B. wegen neuer Ausrüstung)
  // lastReport = { has(), show() }: "Bericht von gestern" (die Zusammenfassung des letzten Abends)
  constructor(rootElement, game, onGoTo, onShowHero, lastReport) {
    this.root = rootElement;
    this.game = game;
    this.onGoTo = onGoTo;
    this.onShowHero = onShowHero;
    this.lastReport = lastReport;
    this.openGroups = new Set(); // aufgeklappte Gruppen-Zeilen (id der Expedition bzw. "paused-" + Gruppen-id)
    this.openOrders = new Set(); // ids der Gruppen, deren Anweisungen gerade aufgeklappt sind

    this.root.innerHTML = `
      <div class="day-plan-screen">
        <div class="todo-slot"></div>
        <section class="panel day-plan-main">
          <h2 class="day-plan-title"></h2>
          <div class="day-plan-chips">
            <span class="day-plan-hint"></span>
            <span class="day-plan-wages"></span>
          </div>
          <div class="day-plan-runs"></div>
          <div class="day-plan-actions">
            <button class="go-dungeons-button">${t('dayPlan.planGroup')}</button>
            <button class="yesterday-button" hidden>${t('dayPlan.yesterday')}</button>
            <button class="big-button plan-end-day-button">${t('topBar.endDay')}</button>
          </div>
        </section>
        <section class="panel">
          <h2>${t('dayPlan.noFight')}</h2>
          <div class="day-plan-injured"></div>
          <div class="day-plan-others"></div>
        </section>
        <details class="panel day-plan-server">
          <summary>${t('dayPlan.serverNews')}</summary>
          <div class="news-ticker"></div>
          <details class="leaderboard">
            <summary>${t('dayPlan.leaderboard')}</summary>
            <div class="leaderboard-list"></div>
          </details>
        </details>
      </div>
    `;

    this.root.querySelector('.go-dungeons-button').addEventListener('click', () => {
      Sound.click();
      // Ohne Helden geht es zur Taverne, sonst zu den Dungeons (siehe renderHeader)
      this.onGoTo(this.root.querySelector('.go-dungeons-button').dataset.target);
    });
    this.root.querySelector('.yesterday-button').addEventListener('click', () => {
      Sound.click();
      this.lastReport.show();
    });
    this.root.querySelector('.plan-end-day-button').addEventListener('click', () => {
      Sound.click();
      requestEndDay(this.game, this.onGoTo);
    });

    game.on('changed', () => this.render());
    this.render();
  }

  render() {
    const plan = getDayPlan(this.game.guild);
    // Ganz oben: "Was gibt es heute zu tun?" mit Sprüngen an die richtige Stelle
    const todoSlot = this.root.querySelector('.todo-slot');
    todoSlot.innerHTML = '';
    todoSlot.appendChild(createTodoBox(this.game, this.onGoTo));
    this.renderHeader(plan);
    this.root.querySelector('.yesterday-button').hidden = !this.lastReport.has();
    this.renderRuns();
    this.renderInjured(plan);
    this.renderOthers(plan);
    this.renderServer();
  }

  // ---------- Server: Ticker und Rangliste (zugeklappt) ----------

  renderServer() {
    const ticker = this.root.querySelector('.news-ticker');
    ticker.innerHTML = '';
    const latest = this.game.guild.news.slice(0, TICKER_LINES);
    for (const news of latest) {
      ticker.appendChild(createNewsLine(news));
    }
    if (latest.length === 0) {
      ticker.innerHTML = '<p class="empty"></p>';
      ticker.querySelector('.empty').textContent = t('dayPlan.quiet');
    }

    const list = this.root.querySelector('.leaderboard-list');
    list.innerHTML = '';
    const board = this.game.getLeaderboard();
    board.forEach((entry, index) => {
      const row = document.createElement('div');
      row.className = 'leaderboard-row' + (entry.isPlayer ? ' player' : '');
      row.style.setProperty('--guild-color', entry.color);
      row.innerHTML = '<span class="leaderboard-rank"></span><span class="leaderboard-name"></span><span class="leaderboard-progress"></span>';
      row.querySelector('.leaderboard-rank').textContent = (index + 1) + '.';
      row.querySelector('.leaderboard-name').textContent = entry.name;
      // Im Raid-Rennen zählt der Raid-Fortschritt, sonst die Dungeons
      if (entry.raidBest > 0) {
        row.querySelector('.leaderboard-progress').textContent = t('dayPlan.raidProgress',
          { best: entry.raidBest, total: entry.raidBossCount, day: entry.raidBestDay });
      } else {
        row.querySelector('.leaderboard-progress').textContent = entry.best === 0
          ? t('dayPlan.noDungeonYet')
          : t('dayPlan.dungeonProgress', { best: entry.best, total: DUNGEONS.length, day: entry.bestDay });
      }
      list.appendChild(row);
    });
  }

  // ---------- Überschrift, Hinweis, Kosten, Knöpfe ----------

  renderHeader(plan) {
    this.root.querySelector('.day-plan-title').textContent = t('dayPlan.title', { day: this.game.day }) +
      (this.game.areDungeonsClosedToday() ? t('dayPlan.raidDay') : '');

    // Kosten heute Abend (Sold + Trainer) als Münze mit Zahl, Einzelheiten in der Info-Blase
    const training = plan.counts.training * getTrainingCost(this.game.guild);
    const wages = this.root.querySelector('.day-plan-wages');
    wages.innerHTML = '';
    if (plan.entries.length > 0) {
      const costs = this.game.getDailyWages() + training;
      wages.appendChild(createIconChip('coin', '−' + costs, t('dayPlan.costsInfo', { wages: this.game.getDailyWages(), training })));
    }

    // Hinweis, was man als Nächstes tun könnte: kurz, die Erklärung in der Info-Blase
    const hint = this.root.querySelector('.day-plan-hint');
    hint.innerHTML = '';
    if (plan.entries.length === 0) {
      hint.textContent = t('dayPlan.noHeroes');
    } else if (plan.counts.rest > 0) {
      hint.appendChild(createIconChip('iconHero', t('dayPlan.idle', { count: plan.counts.rest }), t('dayPlan.idleInfo'), 'warn'));
    } else {
      hint.appendChild(createIconChip('iconHero', t('dayPlan.allBusy'), t('dayPlan.allBusyInfo'), 'ok'));
    }

    // "Gruppe einplanen" nur, wenn die freien Helden heute wirklich eine vollständige Gruppe ergeben.
    // Ohne Helden führt der Knopf stattdessen zur Taverne.
    const goButton = this.root.querySelector('.go-dungeons-button');
    const noHeroes = plan.entries.length === 0;
    const groupPossible = !this.game.areDungeonsClosedToday() && this.game.countPossibleGroups().groups > 0;
    goButton.hidden = !noHeroes && !groupPossible;
    goButton.textContent = noHeroes ? t('dayPlan.toTavern') : t('dayPlan.planGroup');
    goButton.dataset.target = noHeroes ? 'tavern' : 'dungeons';
    goButton.classList.add('glow');
  }

  // ---------- Gruppen im Dungeon ----------

  // Raid-Zeile (nur an Raid-Tagen, sobald der Raid offen ist; sonst null)
  createRaidRow() {
    const game = this.game;
    if (!game.areDungeonsClosedToday()) {
      return null;
    }
    const plan = game.guild.raidPlan;
    const raid = game.getRaid();
    const row = document.createElement('div');
    row.className = 'run-row day-plan-raid';
    row.innerHTML = '<div class="run-head"><b class="run-name"></b><span class="run-status"></span></div><div class="run-controls"></div>';
    row.querySelector('.run-name').textContent = t('misc.raidRow', { name: raid.name });
    const status = row.querySelector('.run-status');
    const nextIndex = game.getNextRaidEncounterIndex();
    if (nextIndex === null) {
      status.textContent = t('dayPlan.raidAllDefeated');
    } else if (plan.lastFoughtDay === game.day) {
      status.textContent = t('dayPlan.raidDone');
    } else if (plan.skippedDay === game.day) {
      status.textContent = t('dayPlan.raidSkipped');
    } else if (plan.activeToday) {
      const nextBoss = raid.encounters.slice(nextIndex).find((encounter) => encounter.type === 'boss');
      status.textContent = t('dayPlan.raidGoes', { count: game.checkRaid().heroCount, boss: getBoss(nextBoss.bossId).name });
    } else {
      status.textContent = t('dayPlan.raidNotReady', { problems: game.checkRaid().problems.join(', ') });
      row.classList.add('raid-not-ready');
    }
    const controls = row.querySelector('.run-controls');
    const goButton = document.createElement('button');
    goButton.textContent = t('dayPlan.lineup');
    goButton.addEventListener('click', () => {
      Sound.click();
      this.onGoTo('raid');
    });
    controls.appendChild(goButton);
    return row;
  }

  renderRuns() {
    const list = this.root.querySelector('.day-plan-runs');
    list.innerHTML = '';
    // An Raid-Tagen zuerst der Raid
    const raidRow = this.createRaidRow();
    if (raidRow) {
      list.appendChild(raidRow);
    }
    // Gruppen, die heute nicht losziehen (ausgesetzt oder alle verletzt), stehen oben
    this.renderPausedGroups(list);
    if (raidRow && this.game.guild.expeditions.length === 0) {
      return;
    }
    if (this.game.guild.expeditions.length === 0 && this.game.guild.standingGroups.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = t('dayPlan.noGroupToday');
      empty.appendChild(createInfoIcon(t('dayPlan.noGroupInfo')));
      list.appendChild(empty);
      return;
    }
    for (const expedition of this.game.guild.expeditions) {
      list.appendChild(this.createGroupRow(expedition));
    }
  }

  // Eine Gruppe als aufklappbare Zeile. Zugeklappt: Name · Dungeon, Porträts (leere Plätze rot), Einschätzung.
  // Aufgeklappt: Vorräte, Anweisungen, fehlende Mitglieder mit Ersatz/Aussetzen/Auflösen und "Zum Dungeon".
  createGroupRow(expedition) {
    const heroes = expedition.getHeroIds().map((heroId) => this.game.guild.findHero(heroId)).filter((hero) => hero);
    const row = this.createFoldableRow(expedition.id, getRunTitle(this.game, expedition));
    const portraits = row.querySelector('.day-plan-group-heroes');
    for (const hero of heroes) {
      portraits.appendChild(this.createPortrait(hero));
    }
    // Leere Plätze rot: Heute fehlt jemand (z.B. verletzt, kein Ersatz)
    for (let index = heroes.length; index < GROUP_SIZE; index++) {
      const emptySlot = document.createElement('span');
      emptySlot.className = 'day-plan-empty-slot';
      emptySlot.title = t('dayPlan.emptySlot');
      portraits.appendChild(emptySlot);
    }
    row.classList.toggle('has-empty-slot', heroes.length < GROUP_SIZE);
    row.querySelector('.day-plan-group-risk').appendChild(
      createCompactRiskBadge(this.game, heroes, expedition.dungeonId, expedition.retreatRuleId, expedition.supplies));

    const body = row.querySelector('.day-plan-group-body');
    body.appendChild(this.createSupplySection(expedition));
    body.appendChild(this.createOrdersSection(expedition, heroes));
    // Fehlende Mitglieder, Ersatz, Heute aussetzen, Auflösen (bzw. Absagen bei einmaligen Runs)
    body.appendChild(createRunControls(this.game, expedition));
    body.appendChild(this.createDungeonButton(expedition.dungeonId));
    return row;
  }

  // Gruppen, die heute nicht losziehen: Zeile mit Name und Grund, aufgeklappt die Knöpfe (Wieder einplanen …)
  renderPausedGroups(list) {
    const pausedGroups = this.game.guild.standingGroups.filter((group) => !this.game.getTodaysExpedition(group.id));
    // createPausedGroupRows liefert die Zeilen in derselben Reihenfolge; wir nehmen daraus nur die Knöpfe
    const fullRows = createPausedGroupRows(this.game);
    pausedGroups.forEach((group, index) => {
      const row = this.createFoldableRow('paused-' + group.id, group.name + ' · ' + getDungeon(group.dungeonId).name);
      row.classList.add('paused');
      const portraits = row.querySelector('.day-plan-group-heroes');
      for (const heroId of group.heroIds) {
        const hero = this.game.guild.findHero(heroId);
        if (hero) {
          portraits.appendChild(this.createPortrait(hero));
        }
      }
      const status = document.createElement('span');
      status.className = 'day-plan-group-status';
      status.textContent = fullRows[index].querySelector('.run-status').textContent;
      row.querySelector('.day-plan-group-risk').appendChild(status);
      const body = row.querySelector('.day-plan-group-body');
      body.appendChild(fullRows[index].querySelector('.run-controls'));
      body.appendChild(this.createDungeonButton(group.dungeonId));
      list.appendChild(row);
    });
  }

  // Grundgerüst einer aufklappbaren Gruppen-Zeile. Bleibt nach einer Änderung offen (die Seite wird dabei neu gebaut).
  createFoldableRow(openKey, title) {
    const row = document.createElement('details');
    row.className = 'day-plan-group';
    row.open = this.openGroups.has(openKey);
    row.innerHTML = `
      <summary class="day-plan-group-line">
        <b class="day-plan-group-name"></b>
        <span class="day-plan-group-heroes"></span>
        <span class="day-plan-group-risk"></span>
      </summary>
      <div class="day-plan-group-body"></div>
    `;
    row.querySelector('.day-plan-group-name').textContent = title;
    row.querySelector('.day-plan-group-name').title = t('dayPlan.groupDetails');
    // Antippen der Einschätzung öffnet nur deren Info-Blase und klappt die Zeile nicht auf
    row.querySelector('.day-plan-group-risk').addEventListener('click', (event) => event.preventDefault());
    row.addEventListener('toggle', () => {
      if (row.open) {
        this.openGroups.add(openKey);
      } else {
        this.openGroups.delete(openKey);
      }
    });
    return row;
  }

  // Kleines Porträt eines Helden (verletzte blass); Name, Klasse und Level stehen im Tooltip
  createPortrait(hero) {
    const portrait = createHeroCanvas(hero, 2);
    portrait.classList.add('day-plan-portrait');
    portrait.classList.toggle('injured', hero.isInjured());
    portrait.title = hero.name + ' · ' + hero.getClass().name + ' · ' + t('common.lv') + ' ' + hero.level;
    return portrait;
  }

  // Knopf "Zum Dungeon ›": öffnet den Dungeon-Bildschirm mit der Karte dieses Dungeons
  createDungeonButton(dungeonId) {
    const button = document.createElement('button');
    button.className = 'day-plan-to-dungeon';
    button.textContent = t('dayPlan.toDungeon');
    button.addEventListener('click', () => {
      Sound.click();
      this.onGoTo('dungeons', { dungeonId });
    });
    return button;
  }

  // Vorräte der Gruppe: tauschen ist bis zum Tagesende möglich (kompakt: Trank-Symbol, Hinweis als ⓘ)
  createSupplySection(expedition) {
    const section = document.createElement('div');
    section.className = 'day-plan-supplies plan-row';
    section.appendChild(createIconChip('iconPotion', '', t('dayPlan.suppliesInfo')));
    section.appendChild(createSupplyPicker(this.game.guild, expedition.supplies, expedition.supplies, (next) => {
      Sound.click();
      this.game.setExpeditionSupplies(expedition.id, next);
    }, true));
    return section;
  }

  // Aufklappbare Anweisungen der Gruppe. Bleibt nach einer Änderung offen (die Seite wird dabei neu gebaut).
  createOrdersSection(expedition, heroes) {
    const section = document.createElement('details');
    section.className = 'day-plan-orders';
    section.open = this.openOrders.has(expedition.id);
    section.innerHTML = '<summary>' + t('common.orders') + '</summary><div class="orders-list"></div>';
    section.addEventListener('toggle', () => {
      if (section.open) {
        this.openOrders.add(expedition.id);
      } else {
        this.openOrders.delete(expedition.id);
      }
    });
    renderOrders(section.querySelector('.orders-list'), heroes, (hero, orderId, optionId) => {
      Sound.click();
      this.game.setHeroOrder(hero.id, orderId, optionId);
    });
    return section;
  }

  // ---------- Verletzte: eine Zeile für alle ----------

  // "3 verletzt: Isolde, Ulrik – morgen fit · Bram – in 2 Tagen fit"
  // Liegt Verbandszeug in der Vorratskammer, gibt es darunter pro Verletztem einen kleinen Knopf.
  renderInjured(plan) {
    const box = this.root.querySelector('.day-plan-injured');
    box.innerHTML = '';
    const injured = plan.entries.filter((entry) => entry.taskId === 'injured').map((entry) => entry.hero);
    box.hidden = injured.length === 0;
    if (injured.length === 0) {
      return;
    }
    // Nach verbleibenden Tagen ordnen: wer morgen fit ist, zuerst
    const byDays = new Map();
    for (const hero of injured.slice().sort((a, b) => a.injuryDays - b.injuryDays)) {
      if (!byDays.has(hero.injuryDays)) {
        byDays.set(hero.injuryDays, []);
      }
      byDays.get(hero.injuryDays).push(hero.name.split(' ')[0]);
    }
    const parts = [];
    for (const [days, names] of byDays) {
      const when = days <= 1 ? t('dayPlan.fitTomorrow') : t('dayPlan.fitInDays', { days });
      parts.push(names.join(', ') + ' – ' + when);
    }
    const line = document.createElement('p');
    line.className = 'day-plan-injured-line';
    line.innerHTML = '<b></b> <span></span>';
    line.querySelector('b').textContent = t('dayPlan.injuredLine', { count: injured.length });
    line.querySelector('span').textContent = parts.join(' · ');
    box.appendChild(line);

    const bandages = getConsumable('bandages');
    const count = this.game.guild.countSupply(bandages.id);
    if (count === 0) {
      return;
    }
    const buttons = document.createElement('div');
    buttons.className = 'day-plan-bandages';
    for (const hero of injured) {
      buttons.appendChild(this.createBandageButton(hero, bandages, count));
    }
    box.appendChild(buttons);
  }

  // Verbandszeug: verkürzt die Verletzung um einen Tag
  createBandageButton(hero, bandages, count) {
    const button = document.createElement('button');
    button.className = 'bandage-button';
    button.textContent = t('dayPlan.bandageFor', { icon: bandages.icon, name: hero.name.split(' ')[0] });
    button.title = t('dayPlan.bandageInfo', { count, text: bandages.description });
    button.addEventListener('click', () => {
      if (this.game.useSupplyOnHero(bandages.id, hero.id)) {
        Sound.coin();
      }
    });
    return button;
  }

  // ---------- Helden ohne Kampf (und nicht verletzt) ----------

  renderOthers(plan) {
    const list = this.root.querySelector('.day-plan-others');
    list.innerHTML = '';
    const others = plan.entries.filter((entry) => entry.taskId !== 'dungeon' && entry.taskId !== 'injured');
    const injuredCount = plan.entries.filter((entry) => entry.taskId === 'injured').length;
    if (others.length === 0) {
      // Nur "alle kämpfen" sagen, wenn auch niemand verletzt ist (sonst steht dort schon die Verletzten-Zeile)
      if (injuredCount === 0) {
        list.innerHTML = '<p class="empty"></p>';
        list.querySelector('.empty').textContent = t('dayPlan.nobodyIdle');
      }
      return;
    }
    for (const entry of others) {
      list.appendChild(this.createHeroRow(entry.hero));
    }
  }

  // Eine Zeile: Bild, Name, Klasse, Level und die Auswahl der Aufgabe
  createHeroRow(hero) {
    const row = document.createElement('div');
    row.className = 'day-plan-hero';
    row.appendChild(createHeroCanvas(hero, 2));
    const text = document.createElement('span');
    text.className = 'day-plan-hero-text';
    text.innerHTML = '<span class="day-plan-hero-name"><b></b></span><span class="roster-sub"></span>';
    text.querySelector('b').textContent = hero.name.split(' ')[0];
    text.querySelector('.roster-sub').textContent = hero.getClass().name + ' · ' + t('common.lv') + ' ' + hero.level;
    text.title = hero.name;
    // Neue Ausrüstung für diesen Helden: kleine Pille, antippen springt zu ihm in den Heldenbildschirm
    if (this.game.getSlotsWithNewGear(hero.id).length > 0) {
      const badge = document.createElement('button');
      badge.className = 'new-gear-badge new-gear-button';
      badge.textContent = t('common.new');
      badge.title = t('dayPlan.newGearInfo');
      badge.addEventListener('click', () => {
        Sound.click();
        this.onShowHero(hero.id);
      });
      text.querySelector('.day-plan-hero-name').appendChild(badge);
    }
    row.appendChild(text);
    row.appendChild(this.createTaskPicker(hero));
    return row;
  }

  // Auswahl der Aufgabe für einen freien Helden. Beim Erkunden zusätzlich: welcher Dungeon?
  createTaskPicker(hero) {
    const picker = document.createElement('span');
    picker.className = 'task-picker';
    picker.style.setProperty('--task-color', HERO_TASKS[hero.task.taskId].color);

    const select = document.createElement('select');
    for (const taskId in HERO_TASKS) {
      // Nicht wählbar, oder noch nicht freigeschaltet (z.B. Rohstoffe sammeln erst mit der Gildenhalle)
      const unlock = HERO_TASKS[taskId].unlock;
      if (!HERO_TASKS[taskId].choosable || (unlock && !this.game.isFeatureUnlocked(unlock) && hero.task.taskId !== taskId)) {
        continue;
      }
      const option = document.createElement('option');
      option.value = taskId;
      option.textContent = HERO_TASKS[taskId].name;
      select.appendChild(option);
    }
    select.value = hero.task.taskId;
    select.title = HERO_TASKS[hero.task.taskId].description;
    select.addEventListener('change', () => {
      Sound.click();
      // Erkunden braucht einen Dungeon: zuerst den höchsten freigeschalteten nehmen
      const dungeonId = select.value === 'scouting' ? this.getHighestUnlockedDungeonId() : null;
      this.game.setHeroTask(hero.id, select.value, dungeonId);
    });
    picker.appendChild(select);

    if (hero.task.taskId === 'scouting') {
      const dungeonSelect = document.createElement('select');
      for (const dungeon of DUNGEONS) {
        if (!this.game.isDungeonUnlocked(dungeon.id)) {
          continue;
        }
        const option = document.createElement('option');
        option.value = dungeon.id;
        // Wissensstand, z.B. "Sonnentempel (1/2)", damit man sieht, wo es noch etwas aufzudecken gibt
        const knowledge = this.game.getDungeonKnowledge(dungeon.id);
        option.textContent = dungeon.name + ' (' + knowledge.known + '/' + knowledge.total + ')';
        dungeonSelect.appendChild(option);
      }
      dungeonSelect.value = hero.task.dungeonId;
      dungeonSelect.addEventListener('change', () => {
        Sound.click();
        this.game.setHeroTask(hero.id, 'scouting', dungeonSelect.value);
      });
      picker.appendChild(dungeonSelect);
    }
    if (hero.task.taskId === 'jobs') {
      const hint = document.createElement('span');
      hint.className = 'task-hint';
      hint.textContent = t('dayPlan.jobGold', { gold: getJobGold(hero) });
      picker.appendChild(hint);
    }
    return picker;
  }

  getHighestUnlockedDungeonId() {
    const unlocked = DUNGEONS.filter((dungeon) => this.game.isDungeonUnlocked(dungeon.id));
    return unlocked[unlocked.length - 1].id;
  }
}
