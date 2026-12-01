// ============================================================
// LOOTCOUNCILOVERLAY – "Beute verteilen" als Vollbild-Fenster (Beuteverteilung im Raid, siehe systems/LootCouncil.js)
// Pro wartendem Raid-Item eine Pergament-Karte:
//   - oben das Item (Bild, Name in Seltenheitsfarbe, Art, Werte)
//   - darunter alle Raid-Helden, die es stärker machen würde, der größte Gewinn zuerst:
//     Porträt, Name, Klasse, "+38 Stärke", wie oft er schon leer ausging bzw. "Ungeduldig",
//     und der Knopf "Geben" (er legt es gleich an und ist am nächsten Raid-Tag motiviert)
//   - unten "Ins Lager": niemand bekommt es (alle, die es wollten, gehen leer aus)
// Geöffnet aus "Was gibt es heute zu tun?", dem Raid-Bildschirm und nach dem Öffnen einer Raid-Kiste.
// Schließen mit dem X oder der Escape-Taste.
// ============================================================

import { t } from '../core/Language.js';
import { RAID_RULES } from '../data/raids.js';
import { createItemCanvas, createHeroCanvas } from './PixelArt.js';
import { formatItemValues, describeItemKind } from './format.js';
import { isLootImpatient } from '../systems/LootCouncil.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';

export class LootCouncilOverlay {
  constructor(game) {
    this.game = game;
    this.isOpen = false;

    this.root = document.createElement('div');
    this.root.className = 'inventory-overlay loot-council-overlay';
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="inventory-header">
        <h2>${t('lootCouncil.title')} <span class="loot-council-count"></span></h2>
        <button class="close-button" title="${t('loot.closeEsc')}">✕</button>
      </div>
      <p class="hint loot-council-intro"></p>
      <div class="loot-council-list"></div>
    `;
    document.body.appendChild(this.root);

    this.root.querySelector('.close-button').addEventListener('click', () => this.close());
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });
    game.on('changed', () => this.render());
  }

  open() {
    Sound.click();
    this.isOpen = true;
    this.root.hidden = false;
    document.body.classList.add('overlay-open');
    this.render();
  }

  close() {
    Sound.click();
    this.isOpen = false;
    this.root.hidden = true;
    document.body.classList.remove('overlay-open');
  }

  render() {
    if (!this.isOpen) {
      return;
    }
    const rules = RAID_RULES.lootCouncil;
    const loot = this.game.getRaidLoot();
    this.root.querySelector('.loot-council-count').textContent = loot.length > 0 ? '(' + loot.length + ')' : '';
    this.root.querySelector('.loot-council-intro').textContent = t('lootCouncil.intro', {
      bonus: Math.round(rules.motivated.damageDone * 100),
      after: rules.impatientAfter,
      malus: Math.round(-rules.impatient.damageDone * 100),
    });
    const list = this.root.querySelector('.loot-council-list');
    list.innerHTML = '';
    if (loot.length === 0) {
      list.innerHTML = '<p class="empty"></p>';
      list.querySelector('.empty').textContent = t('lootCouncil.empty');
      return;
    }
    for (const entry of loot) {
      list.appendChild(this.createItemCard(entry));
    }
  }

  // Eine Karte für ein Raid-Item: Item oben, darunter die Helden, die es wollen
  createItemCard(entry) {
    const item = entry.item;
    const card = document.createElement('section');
    card.className = 'panel loot-council-card';
    card.style.setProperty('--rarity', item.getRarity().color);
    card.innerHTML = `
      <div class="loot-council-item">
        <div class="loot-council-item-icon"></div>
        <div class="loot-council-item-text">
          <b class="rarity-text loot-council-item-name"></b>
          <span class="hint loot-council-item-kind"></span>
          <span class="loot-council-item-values"></span>
        </div>
      </div>
      <div class="loot-council-wanters"></div>
      <button class="loot-council-store"></button>
    `;
    card.querySelector('.loot-council-item-icon').appendChild(createItemCanvas(item, 3));
    card.querySelector('.loot-council-item-name').textContent = item.getDisplayName();
    card.querySelector('.loot-council-item-kind').textContent = item.getRarity().name + ' · ' + describeItemKind(item);
    card.querySelector('.loot-council-item-values').textContent = formatItemValues(item);

    const wanters = card.querySelector('.loot-council-wanters');
    if (entry.wanters.length === 0) {
      wanters.innerHTML = '<p class="hint"></p>';
      wanters.querySelector('p').textContent = t('lootCouncil.nobody');
    }
    for (const wanter of entry.wanters) {
      wanters.appendChild(this.createWanterRow(item, wanter));
    }

    const store = card.querySelector('.loot-council-store');
    store.textContent = entry.wanters.length > 0 ? t('lootCouncil.storeAnyway') : t('lootCouncil.store');
    store.addEventListener('click', () => {
      Sound.click();
      this.game.storeRaidLoot(item.id);
    });
    return card;
  }

  // Ein Held, der das Item will: Porträt, Name, Gewinn, Geduld und "Geben"
  createWanterRow(item, wanter) {
    const hero = wanter.hero;
    const row = document.createElement('div');
    row.className = 'loot-council-wanter';
    row.innerHTML = `
      <span class="loot-council-portrait"></span>
      <span class="loot-council-hero">
        <b class="loot-council-hero-name"></b>
        <span class="hint loot-council-hero-class"></span>
      </span>
      <span class="loot-council-gain"></span>
      <button class="primary loot-council-give"></button>
    `;
    row.querySelector('.loot-council-portrait').appendChild(createHeroCanvas(hero, 1));
    row.querySelector('.loot-council-hero-name').textContent = hero.name;
    row.querySelector('.loot-council-hero-class').textContent = this.describeMood(hero);
    row.querySelector('.loot-council-gain').textContent = t('lootCouncil.gain', { gain: wanter.gain });
    row.querySelector('.loot-council-give').textContent = t('lootCouncil.give');
    if (isLootImpatient(hero)) {
      row.classList.add('impatient');
    }
    row.querySelector('.loot-council-give').addEventListener('click', () => {
      if (this.game.giveRaidLoot(item.id, hero.id) === 'ok') {
        Sound.itemReveal(item.getRarityRank());
        showToast(t('lootCouncil.given', { name: hero.name, item: item.getDisplayName() }), item.getRarity().color);
      }
    });
    return row;
  }

  // "Paladin · 2× leer ausgegangen", "Paladin · Ungeduldig!" oder "Paladin · Motiviert"
  describeMood(hero) {
    const className = hero.getClass().name;
    if (isLootImpatient(hero)) {
      return className + ' · ' + t('lootCouncil.impatient', { count: hero.lootPassedOver });
    }
    if (hero.lootMotivated) {
      return className + ' · ' + t('lootCouncil.motivated');
    }
    if (hero.lootPassedOver > 0) {
      return className + ' · ' + t('lootCouncil.passedOver', { count: hero.lootPassedOver });
    }
    return className;
  }
}
