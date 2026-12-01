// ============================================================
// GROUPEDITOR – eine Gruppe zusammenstellen oder bearbeiten (Vollbild-Fenster, wie bei Planungsspielen)
// Der Ablauf von oben nach unten, wie ein Aufbruch-Bildschirm:
//   1. Ziel:         der Dungeon (Zeile mit Stufe und Erfolgen, "Ändern ›" öffnet die Liste aller Dungeons)
//   2. Aufstellung:  5 große Plätze. Antippen öffnet die Auswahl der Helden von unten. "Auto" füllt die leeren Plätze,
//                    "Ausrüsten" legt das Beste an. Darunter in Worten, was fehlt (Tank, Heiler, Konter).
//   3. Vorbereitung: Vorräte und Rückzug; Anweisungen und Dungeonführer aufklappbar
//   Unten fest: Einschätzung und der große Knopf "Einplanen" (neue Gruppe) bzw. "Speichern".
//   Oben: "‹ Zurück" (verwirft Änderungen) und bei bestehenden Gruppen "Auflösen" (zweimal tippen).
// Eine Gruppe zieht jeden Tag in ihren Dungeon, bis man sie ändert oder auflöst (stehende Gruppe).
// Gespeichert wird erst mit dem Knopf unten (Game.createStandingGroup bzw. Game.updateStandingGroup).
// ============================================================

import { t } from '../core/Language.js';
import { DUNGEONS, getDungeon } from '../data/dungeons.js';
import { RETREAT_RULES } from '../data/retreatRules.js';
import { COMBAT_RULES } from '../data/combatRules.js';
import { GROUP_RULES, getPositionId, getPositionName } from '../data/groupRules.js';
import { createHeroCanvas, createSpriteCanvas } from './PixelArt.js';
import { renderRoleTiles } from './RoleOverview.js';
import { renderDungeonChooser } from './DungeonChooser.js';
import { renderDungeonGuide } from './DungeonGuide.js';
import { renderOrders } from './OrdersPanel.js';
import { createSupplyPicker } from './SupplyPicker.js';
import { createCompactRiskBadge, getRiskSummary } from './RiskBadge.js';
import { announceEquipBest } from './HeroDetailPanel.js';
import { POSITION_ICONS } from './UiIcons.js';
import { createInfoIcon } from './InfoTip.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';

export class GroupEditor {
  constructor(game) {
    this.game = game;
    this.isOpen = false;
    this.state = null; // siehe open()
    this.guideSections = {}; // welche Bereiche des Dungeonführers offen sind

    this.root = document.createElement('div');
    this.root.className = 'group-editor';
    this.root.hidden = true;
    document.body.appendChild(this.root);

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });
    game.on('changed', () => {
      if (this.isOpen) {
        this.render();
      }
    });
  }

  // Öffnet den Editor. groupId = bestehende Gruppe bearbeiten (oder null = neue Gruppe),
  // dungeonId = vorgewählter Dungeon (freiwillig, z.B. ein neu freigeschalteter)
  open(groupId = null, dungeonId = null) {
    const group = groupId !== null ? this.game.findStandingGroup(groupId) : null;
    this.state = {
      groupId: group ? group.id : null,
      dungeonId: dungeonId || (group ? group.dungeonId : this.getDefaultDungeonId()),
      heroIds: group ? group.heroIds.slice() : [],
      retreatRuleId: group ? group.retreatRuleId : 'never',
      supplies: group ? group.supplies.slice() : [],
      view: 'main',   // 'main' = Übersicht, 'target' = Liste der Dungeons
      picker: null,   // Auswahl von unten: null oder { heroId (wird ersetzt) | null, positionId | null, showAll }
      openSections: { orders: false, guide: false },
      confirmDisband: false,
    };
    this.isOpen = true;
    this.root.hidden = false;
    document.body.classList.add('overlay-open');
    this.render();
    this.root.scrollTop = 0;
  }

  close() {
    Sound.click();
    this.isOpen = false;
    this.root.hidden = true;
    document.body.classList.remove('overlay-open');
  }

  // Neue Gruppe: der höchste offene Dungeon, den noch keine Gruppe hat (sonst der höchste offene)
  getDefaultDungeonId() {
    const unlocked = DUNGEONS.filter((dungeon) => this.game.isDungeonUnlocked(dungeon.id));
    const taken = this.game.guild.standingGroups.map((group) => group.dungeonId);
    const free = unlocked.filter((dungeon) => !taken.includes(dungeon.id));
    const list = free.length > 0 ? free : unlocked;
    return list[list.length - 1].id;
  }

  getGroup() {
    return this.state.groupId !== null ? this.game.findStandingGroup(this.state.groupId) : null;
  }

  getHeroes() {
    return this.state.heroIds.map((heroId) => this.game.guild.findHero(heroId)).filter((hero) => hero);
  }

  render() {
    // Die Gruppe wurde inzwischen aufgelöst (z.B. weil alle Mitglieder in andere Gruppen gewechselt sind)
    if (this.state.groupId !== null && !this.getGroup()) {
      this.close();
      return;
    }
    // Entlassene Helden fallen heraus
    this.state.heroIds = this.state.heroIds.filter((heroId) => this.game.guild.findHero(heroId));
    this.root.innerHTML = '';
    this.root.appendChild(this.createHeader());
    const body = document.createElement('div');
    body.className = 'group-editor-body';
    this.root.appendChild(body);
    if (this.state.view === 'target') {
      this.renderTargetView(body);
      return;
    }
    body.appendChild(this.createTargetSection());
    body.appendChild(this.createLineupSection());
    body.appendChild(this.createPreparationSection());
    body.appendChild(this.createGuideSection());
    this.root.appendChild(this.createFooter());
  }

  // ---------- Kopf ----------

  createHeader() {
    const header = document.createElement('div');
    header.className = 'group-editor-header';
    const back = document.createElement('button');
    back.className = 'group-editor-back';
    back.textContent = this.state.view === 'target' ? t('groups.backToGroup') : t('groups.back');
    back.addEventListener('click', () => {
      if (this.state.view === 'target') {
        Sound.click();
        this.state.view = 'main';
        this.render();
        return;
      }
      this.close();
    });
    const title = document.createElement('h2');
    const group = this.getGroup();
    if (this.state.view === 'target') {
      title.textContent = t('groups.chooseTarget');
    } else {
      title.textContent = group ? group.name : t('groups.newGroup');
    }
    header.append(back, title);
    if (group && this.state.view === 'main') {
      const disband = document.createElement('button');
      disband.className = 'disband-button' + (this.state.confirmDisband ? ' confirm' : '');
      disband.textContent = this.state.confirmDisband ? t('parts.disbandConfirm') : t('parts.disband');
      disband.addEventListener('click', () => {
        Sound.click();
        if (!this.state.confirmDisband) {
          this.state.confirmDisband = true;
          this.render();
          return;
        }
        this.game.disbandStandingGroup(group.id);
        showToast(t('parts.disbanded', { group: group.name }), '#9d9d9d');
        this.close();
      });
      header.appendChild(disband);
    }
    return header;
  }

  // ---------- 1. Ziel ----------

  createTargetSection() {
    const dungeon = getDungeon(this.state.dungeonId);
    const section = createSection('1', t('groups.target'));
    const row = document.createElement('button');
    row.className = 'target-row';
    row.innerHTML = '<span class="target-main"><b class="target-name"></b><span class="target-facts"></span></span><span class="target-change"></span>';
    row.querySelector('.target-name').textContent = dungeon.name;
    const clears = this.game.guild.getClears(dungeon.id);
    row.querySelector('.target-facts').textContent = [
      t('groups.level', { level: dungeon.level }),
      t('groups.recommendedGear', { gear: dungeon.recommendedGearScore }),
      clears > 0 ? t('groups.clears', { count: clears }) : t('groups.neverCleared'),
    ].join(' · ');
    row.querySelector('.target-change').textContent = t('groups.change');
    row.addEventListener('click', () => {
      Sound.click();
      this.state.view = 'target';
      this.render();
      this.root.scrollTop = 0;
    });
    section.appendChild(row);
    return section;
  }

  // Liste aller Dungeons zum Wählen (statt der Übersicht)
  renderTargetView(body) {
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = this.state.heroIds.length > 0 ? t('groups.targetHintRisk') : t('groups.targetHint');
    body.appendChild(hint);
    const list = document.createElement('div');
    body.appendChild(list);
    renderDungeonChooser(list, this.game, {
      selectedId: this.state.dungeonId,
      heroes: this.getHeroes(),
      retreatRuleId: this.state.retreatRuleId,
      supplies: this.state.supplies,
      onChoose: (dungeonId) => {
        this.state.dungeonId = dungeonId;
        this.state.view = 'main';
        this.render();
      },
    });
  }

  // ---------- 2. Aufstellung ----------

  createLineupSection() {
    const section = createSection('2', t('groups.lineup'));
    if (this.game.guild.heroes.length === 0) {
      section.insertAdjacentHTML('beforeend', '<p class="empty">' + t('heroes.noHeroes') + '</p>');
      return section;
    }
    section.appendChild(this.createSlots());
    const buttons = document.createElement('div');
    buttons.className = 'lineup-buttons';
    buttons.append(this.createAutoButton(), this.createEquipButton());
    section.appendChild(buttons);
    section.appendChild(this.createLineupChecks());
    if (this.state.picker) {
      section.appendChild(this.createPicker());
    }
    return section;
  }

  // Die 5 Plätze: gewählte Helden, dann leere (fehlende Tank/Heiler zuerst, mit Symbol)
  createSlots() {
    const heroes = this.getHeroes();
    const check = this.game.checkGroup(this.state.heroIds);
    const missingPositions = [];
    for (const positionId in check.required) {
      for (let i = check.required[positionId].have; i < check.required[positionId].need; i++) {
        missingPositions.push(positionId);
      }
    }
    const row = document.createElement('div');
    row.className = 'slot-row editor-slots';
    for (const hero of heroes) {
      const slot = document.createElement('button');
      slot.className = 'group-slot filled';
      slot.classList.toggle('injured', hero.isInjured());
      slot.style.setProperty('--rarity', hero.getRarity().color);
      slot.title = hero.name + ' · ' + hero.getClass().name + ' · ' + t('common.lv') + ' ' + hero.level;
      slot.appendChild(createHeroCanvas(hero, 3));
      slot.insertAdjacentHTML('beforeend', '<span class="group-slot-name"></span><span class="group-slot-sub"></span>');
      slot.querySelector('.group-slot-name').textContent = hero.name.split(' ')[0];
      slot.querySelector('.group-slot-sub').textContent = hero.isInjured()
        ? t('groups.injuredSlot') : hero.getClass().name + ' ' + hero.level;
      slot.addEventListener('click', () => this.openPicker(hero.id, null));
      row.appendChild(slot);
    }
    for (let i = heroes.length; i < GROUP_RULES.size; i++) {
      const positionId = missingPositions[i - heroes.length] || null;
      const slot = document.createElement('button');
      slot.className = 'group-slot empty' + (positionId ? ' needed' : '');
      slot.appendChild(createSpriteCanvas(positionId ? POSITION_ICONS[positionId] : 'iconHero', 3));
      slot.insertAdjacentHTML('beforeend', '<span class="group-slot-name"></span>');
      slot.querySelector('.group-slot-name').textContent = positionId ? getPositionName(positionId) : '+';
      slot.addEventListener('click', () => this.openPicker(null, positionId));
      row.appendChild(slot);
    }
    return row;
  }

  // "Auto · Sicher": füllt leere Plätze mit freien Helden (siehe systems/AutoGroup.js), Einschätzung steht drauf
  createAutoButton() {
    const button = document.createElement('button');
    button.className = 'auto-group-button';
    button.appendChild(createSpriteCanvas('iconBolt', 2));
    button.title = t('dungeon.autoInfo');
    const proposal = this.game.suggestAutoGroup(this.state.dungeonId, this.state.heroIds);
    button.insertAdjacentHTML('beforeend', '<span>' + t('dungeon.auto') + '</span>');
    if (proposal.length === this.state.heroIds.length) {
      button.disabled = true;
      return button;
    }
    const heroes = proposal.map((heroId) => this.game.guild.findHero(heroId));
    const summary = getRiskSummary(this.game, heroes, this.state.dungeonId, this.state.retreatRuleId, this.state.supplies);
    button.insertAdjacentHTML('beforeend', '<span class="auto-group-risk"></span>');
    const risk = button.querySelector('.auto-group-risk');
    risk.textContent = '· ' + summary.name;
    risk.style.color = summary.color;
    button.addEventListener('click', () => {
      Sound.click();
      this.state.heroIds = proposal.slice();
      this.state.picker = null;
      this.render();
    });
    return button;
  }

  createEquipButton() {
    const button = document.createElement('button');
    button.className = 'equip-group-button';
    button.appendChild(createSpriteCanvas('iconArmor', 2));
    button.insertAdjacentHTML('beforeend', '<span>' + t('common.equip') + '</span>');
    button.title = t('dungeon.equipInfo');
    button.disabled = this.state.heroIds.length === 0;
    button.addEventListener('click', () => {
      const snapshot = this.game.getEquipmentSnapshot(this.state.heroIds);
      const count = this.game.equipBestForGroup(this.state.heroIds);
      announceEquipBest(this.game, count, t('dungeon.group'), snapshot);
    });
    return button;
  }

  // In Worten statt Symbolen: "✓ Tank · ✓ Heiler · 5/5" und "Konter: ✓ Unterbrechen · ✗ Fluch lösen"
  createLineupChecks() {
    const box = document.createElement('div');
    box.className = 'lineup-checks';
    const check = this.game.checkGroup(this.state.heroIds);
    const parts = [];
    for (const positionId in check.required) {
      const ok = check.required[positionId].have >= check.required[positionId].need;
      parts.push(createCheck(ok, getPositionName(positionId)));
    }
    parts.push(createCheck(check.count === check.size, t('groups.heroCount', { count: check.count, size: check.size })));
    box.appendChild(createCheckLine(t('groups.checkGroup'), parts));

    const counterStatus = this.game.getCounterStatus(this.state.dungeonId, this.state.heroIds);
    if (counterStatus.counters.length > 0) {
      box.appendChild(createCheckLine(t('groups.checkCounters'),
        counterStatus.counters.map((counter) => createCheck(counter.covered, counter.name))));
    }
    if (counterStatus.unknownBosses > 0) {
      const unknown = document.createElement('div');
      unknown.className = 'hint';
      unknown.textContent = t('groups.unknownBosses', { count: counterStatus.unknownBosses });
      box.appendChild(unknown);
    }
    // Ø Level und Ø Ausrüstung im Vergleich zum Dungeon
    const heroes = this.getHeroes();
    if (heroes.length > 0) {
      const dungeon = getDungeon(this.state.dungeonId);
      const averageLevel = Math.round(heroes.reduce((sum, hero) => sum + hero.level, 0) / heroes.length * 10) / 10;
      const averageGear = Math.round(heroes.reduce((sum, hero) => sum + hero.getGearScore(), 0) / heroes.length);
      box.appendChild(createCheckLine(t('groups.checkStrength'), [
        createCheck(averageLevel >= dungeon.level, t('groups.avgLevel', { level: averageLevel, needed: dungeon.level })),
        createCheck(averageGear >= dungeon.recommendedGearScore, t('groups.avgGear', { gear: averageGear, needed: dungeon.recommendedGearScore }), true),
      ]));
    }
    return box;
  }

  // ---------- Auswahl der Helden ----------

  openPicker(heroId, positionId) {
    Sound.click();
    this.state.picker = { heroId: heroId, positionId: positionId, showAll: false };
    this.render();
    const picker = this.root.querySelector('.hero-pick-sheet');
    if (picker) {
      picker.scrollIntoView({ block: 'nearest' });
    }
  }

  // Kacheln nach Rolle; Helden aus anderen Gruppen tragen deren Namen (sie wechseln beim Speichern hierher)
  createPicker() {
    const picker = this.state.picker;
    const sheet = document.createElement('div');
    sheet.className = 'hero-pick-sheet';
    const replacing = picker.heroId !== null ? this.game.guild.findHero(picker.heroId) : null;
    const title = replacing ? t('dungeon.replace', { name: replacing.name }) :
      (picker.positionId ? t('dungeon.pickPosition', { position: getPositionName(picker.positionId) }) : t('dungeon.pickHero'));
    sheet.innerHTML = '<div class="hero-pick-head"><b></b><button class="hero-pick-close">✕</button></div><div class="hero-pick-list"></div>';
    sheet.querySelector('b').textContent = title;
    sheet.querySelector('.hero-pick-close').addEventListener('click', () => {
      Sound.click();
      this.state.picker = null;
      this.render();
    });
    if (replacing) {
      const remove = document.createElement('button');
      remove.className = 'hero-pick-remove';
      remove.textContent = t('dungeon.removeFromGroup', { name: replacing.name.split(' ')[0] });
      remove.addEventListener('click', () => {
        Sound.click();
        this.state.heroIds = this.state.heroIds.filter((heroId) => heroId !== replacing.id);
        this.state.picker = null;
        this.render();
      });
      sheet.querySelector('.hero-pick-head').after(remove);
    }
    const onlyPosition = picker.showAll ? null : (picker.positionId || (replacing ? getPositionId(replacing.getClass()) : null));
    renderRoleTiles(sheet.querySelector('.hero-pick-list'), this.game, {
      onlyPosition: onlyPosition,
      isSelected: (hero) => this.state.heroIds.includes(hero.id),
      // Verletzte können nicht neu dazukommen; wer schon drin ist, ist nur zum Ersetzen da
      isDisabled: (hero) => (hero.isInjured() && !this.state.heroIds.includes(hero.id)) ||
        (this.state.heroIds.includes(hero.id) && hero !== replacing),
      getNote: (hero) => this.getOtherGroupNote(hero),
      onSelect: (heroId) => this.pickHero(heroId),
    });
    if (onlyPosition) {
      const all = document.createElement('button');
      all.className = 'hero-pick-all';
      all.textContent = t('dungeon.allPositions');
      all.addEventListener('click', () => {
        Sound.click();
        this.state.picker = { heroId: picker.heroId, positionId: null, showAll: true };
        this.render();
      });
      sheet.appendChild(all);
    }
    return sheet;
  }

  // "Gr. B", wenn der Held zu einer anderen stehenden Gruppe gehört (sonst leer)
  getOtherGroupNote(hero) {
    const other = this.game.guild.standingGroups.find((group) => group.id !== this.state.groupId && group.heroIds.includes(hero.id));
    return other ? other.name : '';
  }

  // Einen Helden einsetzen bzw. den ersetzten herausnehmen (Reihenfolge bleibt erhalten)
  pickHero(heroId) {
    Sound.click();
    const replacingId = this.state.picker.heroId;
    if (replacingId === heroId) {
      this.state.picker = null;
      this.render();
      return;
    }
    const order = this.state.heroIds.slice();
    if (replacingId !== null) {
      order[order.indexOf(replacingId)] = heroId;
    } else if (order.length < GROUP_RULES.size) {
      order.push(heroId);
    }
    this.state.heroIds = order;
    // Nach dem Einsetzen gleich den nächsten leeren Platz anbieten (schnelles Füllen), sonst zu
    this.state.picker = order.length < GROUP_RULES.size && replacingId === null ? { heroId: null, positionId: null, showAll: true } : null;
    this.render();
  }

  // ---------- 3. Vorbereitung ----------

  createPreparationSection() {
    const section = createSection('3', t('groups.preparation'));
    // Vorräte
    const supplies = document.createElement('div');
    supplies.className = 'prep-row';
    supplies.insertAdjacentHTML('beforeend', '<span class="prep-label"></span>');
    supplies.querySelector('.prep-label').textContent = t('groups.supplies');
    const group = this.getGroup();
    const expedition = group ? this.game.getTodaysExpedition(group.id) : null;
    // Was die Gruppe heute schon aus der Kammer genommen hat, zählt als verfügbar
    const reserved = expedition ? expedition.supplies : [];
    supplies.appendChild(createSupplyPicker(this.game.guild, this.state.supplies, reserved, (next) => {
      Sound.click();
      this.state.supplies = next;
      this.render();
    }, true));
    section.appendChild(supplies);

    // Rückzug: drei Knöpfe "Nie / nach 1 / nach 2 Gefallenen"
    const retreat = document.createElement('div');
    retreat.className = 'prep-row';
    retreat.insertAdjacentHTML('beforeend', '<span class="prep-label"></span>');
    retreat.querySelector('.prep-label').textContent = t('groups.retreat');
    for (const rule of RETREAT_RULES) {
      const button = document.createElement('button');
      button.className = 'filter-button retreat-button';
      button.classList.toggle('active', rule.id === this.state.retreatRuleId);
      button.textContent = rule.name;
      button.addEventListener('click', () => {
        Sound.click();
        this.state.retreatRuleId = rule.id;
        this.render();
      });
      retreat.appendChild(button);
    }
    retreat.appendChild(createInfoIcon(t('dungeon.retreatInfo', { rounds: COMBAT_RULES.retreatRounds })));
    section.appendChild(retreat);

    // Anweisungen (aufklappbar, ändern sofort die Helden)
    const orders = this.createDetails('orders', t('common.orders'));
    const heroes = this.getHeroes();
    if (heroes.length === 0) {
      orders.querySelector('.details-body').innerHTML = '<p class="hint">' + t('misc.pickHeroesFirst') + '</p>';
    } else {
      renderOrders(orders.querySelector('.details-body'), heroes, (hero, orderId, optionId) => {
        this.game.setHeroOrder(hero.id, orderId, optionId);
      });
    }
    section.appendChild(orders);
    return section;
  }

  // Dungeonführer: Gegner, Bosse und Beute des Ziels (aufklappbar)
  createGuideSection() {
    const details = this.createDetails('guide', t('groups.guide'));
    details.classList.add('editor-guide');
    renderDungeonGuide(details.querySelector('.details-body'), this.game, getDungeon(this.state.dungeonId), this.guideSections);
    return details;
  }

  // Aufklappbarer Bereich, der seinen Zustand beim Neuzeichnen behält
  createDetails(key, title) {
    const details = document.createElement('details');
    details.className = 'plan-section';
    details.innerHTML = '<summary></summary><div class="details-body"></div>';
    details.querySelector('summary').textContent = title;
    details.open = this.state.openSections[key];
    details.addEventListener('toggle', () => {
      this.state.openSections[key] = details.open;
    });
    return details;
  }

  // ---------- Fußleiste ----------

  createFooter() {
    const footer = document.createElement('div');
    footer.className = 'group-editor-footer';
    const heroes = this.getHeroes();
    const unlocked = this.game.isDungeonUnlocked(this.state.dungeonId);
    if (heroes.length > 0 && unlocked) {
      footer.appendChild(createCompactRiskBadge(this.game, heroes, this.state.dungeonId, this.state.retreatRuleId, this.state.supplies));
    } else {
      footer.insertAdjacentHTML('beforeend', '<span class="hint"></span>');
      footer.querySelector('.hint').textContent = t('groups.pickHeroes');
    }
    const button = document.createElement('button');
    button.className = 'big-button group-save-button';
    button.textContent = this.getGroup() ? t('groups.save') : t('groups.plan');
    button.disabled = heroes.length === 0 || !unlocked;
    button.addEventListener('click', () => this.save());
    footer.appendChild(button);
    return footer;
  }

  // Speichern: neue Gruppe bilden oder die bestehende ändern
  save() {
    const state = this.state;
    const group = this.getGroup();
    const result = group
      ? this.game.updateStandingGroup(group.id, { dungeonId: state.dungeonId, heroIds: state.heroIds, retreatRuleId: state.retreatRuleId, supplies: state.supplies })
      : this.game.createStandingGroup(state.dungeonId, state.heroIds, state.retreatRuleId, state.supplies);
    if (result !== 'ok') {
      showToast(t('common.notPossible'), '#ff6b6b');
      return;
    }
    Sound.boxArrived();
    const saved = group || this.game.guild.standingGroups[this.game.guild.standingGroups.length - 1];
    const when = this.game.getTodaysExpedition(saved.id) ? t('dungeon.fromToday') : t('dungeon.fromNextDay');
    showToast(t(group ? 'groups.saved' : 'dungeon.planned', { group: saved.name, when, name: getDungeon(state.dungeonId).name }), '#ffd23f');
    this.isOpen = false;
    this.root.hidden = true;
    document.body.classList.remove('overlay-open');
  }
}

// Abschnitt mit Nummer und Überschrift ("2 Aufstellung")
function createSection(number, title) {
  const section = document.createElement('section');
  section.className = 'editor-section';
  section.innerHTML = '<h3 class="editor-step"><span class="editor-step-number"></span><span class="editor-step-title"></span></h3>';
  section.querySelector('.editor-step-number').textContent = number;
  section.querySelector('.editor-step-title').textContent = title;
  return section;
}

// Zeile "Gruppe: ✓ Tank ✓ Heiler ✗ 4/5"
function createCheckLine(label, parts) {
  const line = document.createElement('div');
  line.className = 'check-line';
  line.insertAdjacentHTML('beforeend', '<span class="check-label"></span>');
  line.querySelector('.check-label').textContent = label;
  line.append(...parts);
  return line;
}

// Ein Häkchen oder Kreuz mit Text. soft = nur Warnung (orange statt rot)
function createCheck(ok, text, soft = false) {
  const check = document.createElement('span');
  check.className = 'check ' + (ok ? 'ok' : (soft ? 'warn' : 'missing'));
  check.textContent = (ok ? '✓ ' : (soft ? '! ' : '✗ ')) + text;
  return check;
}
