// ============================================================
// DUNGEONSCREEN – das Gruppen-Brett (Unterreiter "Gruppen" im Dungeon-Bereich)
// Aufgebaut wie ein Einsatz-Brett in Planungsspielen: Im Mittelpunkt stehen die Gruppen, nicht die Dungeons.
//   - oben eine Zeile: Wie viele Helden sind frei, reicht es für eine weitere Gruppe (was fehlt)?
//   - an Raid-Tagen ein Hinweis (keine Dungeons heute)
//   - "Neuer Dungeon offen": Banner mit Knöpfen, um eine Gruppe dorthin zu schicken
//   - eine Karte pro Gruppe (GroupCard.js): Ziel, Status, Porträts, Einschätzung, wenige Knöpfe
//   - "+ Neue Gruppe"
// Bearbeiten und Neu-Bilden passiert im Gruppen-Editor (GroupEditor.js, Vollbild): Ziel → Aufstellung → Vorbereitung.
// Berichte stehen im eigenen Unterreiter (ReportsScreen.js), den Raid im Unterreiter "Raid".
// Ausgekämpft wird erst bei "Tag beenden". Eine Gruppe zieht jeden Tag los, bis man sie ändert oder auflöst.
// ============================================================

import { createDeferredRiskBadge } from './RiskBadge.js';
import { t } from '../core/Language.js';
import { DUNGEONS, getDungeon } from '../data/dungeons.js';
import { GROUP_RULES, getPositionName } from '../data/groupRules.js';
import { createGroupCard } from './GroupCard.js';
import { GroupEditor } from './GroupEditor.js';
import { createIconChip } from './UiIcons.js';
import { attachInfo } from './InfoTip.js';
import { Sound } from './Sound.js';

export class DungeonScreen {
  constructor(rootElement, game) {
    this.root = rootElement;
    this.game = game;
    this.editor = new GroupEditor(game);
    // Dungeon, der im Banner "Neuer Dungeon offen" hervorgehoben wird (z.B. aus dem Tagesplan), sonst null
    this.highlightDungeonId = null;

    this.root.innerHTML = `
      <div class="group-board">
        <section class="panel">
          <h2>${t('groups.title')}</h2>
          <div class="group-board-top"></div>
          <div class="group-board-list"></div>
        </section>
      </div>
    `;
    // Unsichtbar wird nicht neu gezeichnet: Die Einschätzungen der Gruppen kosten viele Simulationen.
    // Das Neuzeichnen kommt, sobald der Bildschirm gezeigt wird (Ereignis 'screenshown' aus main.js).
    this.needsRender = false;
    game.on('changed', () => this.renderIfVisible());
    rootElement.addEventListener('screenshown', () => {
      if (this.needsRender) {
        this.render();
      }
    });
    this.render();
  }

  // Zeichnet neu, wenn der Bildschirm gerade zu sehen ist, sonst erst beim nächsten Zeigen
  renderIfVisible() {
    if (this.root.hidden) {
      this.needsRender = true;
      return;
    }
    this.render();
  }

  // Aus dem Tagesplan ("Neuer Dungeon offen", "Zum Dungeon"): Brett zeigen, Dungeon im Banner hervorheben.
  // Gibt es noch keine Gruppe, öffnet sich gleich der Editor mit diesem Ziel.
  openDungeon(dungeonId) {
    this.highlightDungeonId = dungeonId;
    if (this.game.guild.standingGroups.length === 0 && this.game.guild.heroes.length > 0) {
      this.editor.open(null, dungeonId);
    }
    this.render();
    window.scrollTo(0, 0);
  }

  render() {
    this.needsRender = false;
    const top = this.root.querySelector('.group-board-top');
    top.innerHTML = '';
    if (this.game.areDungeonsClosedToday()) {
      const notice = document.createElement('div');
      notice.className = 'raid-day-notice';
      notice.textContent = t('dungeon.closed');
      attachInfo(notice, t('dungeon.closedInfo'));
      top.appendChild(notice);
    }
    if (this.game.guild.heroes.length > 0) {
      top.appendChild(this.createFreeHeroesLine());
    }
    const banner = this.createNewDungeonBanner();
    if (banner) {
      top.appendChild(banner);
    }

    const list = this.root.querySelector('.group-board-list');
    list.innerHTML = '';
    for (const group of this.game.guild.standingGroups) {
      list.appendChild(createGroupCard(this.game, group, (groupId) => this.editor.open(groupId)));
    }
    if (this.game.guild.standingGroups.length === 0) {
      list.insertAdjacentHTML('beforeend', '<p class="hint group-board-empty"></p>');
      list.querySelector('.group-board-empty').textContent = t('groups.noGroups');
    }
    list.appendChild(this.createNewGroupButton());
  }

  // "3 Helden frei · für eine weitere Gruppe fehlt: 1 Tank" (in Worten, nicht als Symbol-Rätsel)
  createFreeHeroesLine() {
    const result = this.game.countPossibleGroups();
    const freeCount = this.game.guild.heroes.filter((hero) => !hero.isInjured() && !this.game.guild.isHeroBusy(hero.id)).length;
    const missingParts = [];
    for (const positionId in GROUP_RULES.required) {
      if (result.missing[positionId]) {
        missingParts.push(result.missing[positionId] + ' ' + getPositionName(positionId));
      }
    }
    if (result.missing.any) {
      missingParts.push(t('heroes.moreHeroes', { count: result.missing.any }));
    }
    const text = result.groups > 0
      ? t('groups.freeEnough', { free: freeCount, groups: result.groups })
      : t('groups.freeMissing', { free: freeCount, missing: missingParts.join(', ') });
    const line = createIconChip('iconHero', text, t('groups.freeInfo'), result.groups > 0 ? 'ok' : '');
    line.classList.add('group-count-line');
    return line;
  }

  // Banner für einen offenen Dungeon, in den noch keine Gruppe zieht und der nie geschafft wurde
  // (oder den der Tagesplan gerade hervorgehoben hat): "Neu offen: Die Frostzinne" + "Gruppe A schicken" / "Neue Gruppe"
  createNewDungeonBanner() {
    const taken = this.game.guild.standingGroups.map((group) => group.dungeonId);
    let dungeon = this.highlightDungeonId && !taken.includes(this.highlightDungeonId) ? getDungeon(this.highlightDungeonId) : null;
    if (!dungeon) {
      const fresh = DUNGEONS.filter((entry) => this.game.isDungeonUnlocked(entry.id) && this.game.guild.getClears(entry.id) === 0 && !taken.includes(entry.id));
      dungeon = fresh.length > 0 ? fresh[fresh.length - 1] : null;
    }
    if (!dungeon || !this.game.isDungeonUnlocked(dungeon.id)) {
      return null;
    }
    const banner = document.createElement('div');
    banner.className = 'new-dungeon-banner';
    banner.innerHTML = '<div class="new-dungeon-text"></div><div class="new-dungeon-actions"></div>';
    banner.querySelector('.new-dungeon-text').textContent = t('groups.newDungeon', { name: dungeon.name, level: dungeon.level });
    const actions = banner.querySelector('.new-dungeon-actions');
    for (const group of this.game.guild.standingGroups) {
      // Knopf "Gruppe A hinschicken" und daneben, wie die Gruppe dort stünde (rechnet im Hintergrund nach)
      const wrap = document.createElement('span');
      wrap.className = 'new-dungeon-send';
      const button = document.createElement('button');
      button.textContent = t('groups.sendGroup', { group: group.name });
      button.addEventListener('click', () => {
        Sound.click();
        this.editor.open(group.id, dungeon.id);
      });
      wrap.appendChild(button);
      const heroes = group.heroIds.map((heroId) => this.game.guild.findHero(heroId)).filter((hero) => hero);
      wrap.appendChild(createDeferredRiskBadge(this.game, heroes, dungeon.id));
      actions.appendChild(wrap);
    }
    const newButton = document.createElement('button');
    newButton.textContent = t('groups.newGroupShort');
    newButton.addEventListener('click', () => {
      Sound.click();
      this.editor.open(null, dungeon.id);
    });
    actions.appendChild(newButton);
    return banner;
  }

  // Großer Knopf "+ Neue Gruppe" am Ende der Liste
  createNewGroupButton() {
    const button = document.createElement('button');
    button.className = 'new-group-button';
    button.textContent = t('groups.newGroupButton');
    button.disabled = this.game.guild.heroes.length === 0;
    button.addEventListener('click', () => {
      Sound.click();
      this.editor.open(null);
    });
    return button;
  }
}
