// ============================================================
// SHOPSCREEN – der Händler (Abschnitt "Gilde"): Verbrauchsgüter kaufen, dazu die Vorratskammer
//   - Grundware, die es immer gibt (Heiltränke, Manatränke, Verbandszeug)
//   - das Tagesangebot (3 wechselnde Waren)
//   - die Vorratskammer: was die Gilde schon hat (gekauft oder im Alchemielabor gebraut)
// Die Waren stehen in data/consumables.js.
// ============================================================

import { t } from '../core/Language.js';
import { CONSUMABLES, SUPPLY_SLOTS } from '../data/consumables.js';
import { createSpriteCanvas } from './PixelArt.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';

export class ShopScreen {
  constructor(rootElement, game) {
    this.root = rootElement;
    this.game = game;
    this.root.innerHTML = `
      <section class="panel shop-screen">
        <h2>${t('loot.merchant')}</h2>
        <div class="potion-pitch"></div>
        <p class="hint shop-hint"></p>
        <h3>${t('loot.always')}</h3>
        <div class="shop-list shop-always"></div>
        <h3>${t('loot.todayOffer')}</h3>
        <div class="shop-list shop-daily"></div>
        <h3>${t('loot.storeroom')}</h3>
        <div class="supply-storage"></div>
      </section>
    `;
    game.on('changed', () => this.render());
    this.render();
  }

  render() {
    this.renderShop();
    this.renderStorage();
  }

  // Händler: Grundware (immer da) und das heutige Tagesangebot (wechselt jeden Tag)
  renderShop() {
    // Werbung für die Tränke: Sie sind der vorgesehene Weg über schwere Stellen
    this.root.querySelector('.potion-pitch').textContent = t('loot.potionPitch');
    this.root.querySelector('.shop-hint').textContent = t('loot.shopHint', { count: SUPPLY_SLOTS });
    const always = CONSUMABLES.filter((consumable) => consumable.stock === 'always');
    const daily = this.game.guild.dailyOffer.map((id) => CONSUMABLES.find((consumable) => consumable.id === id));
    this.fillShopList(this.root.querySelector('.shop-always'), always);
    this.fillShopList(this.root.querySelector('.shop-daily'), daily);
  }

  fillShopList(list, consumables) {
    list.innerHTML = '';
    for (const consumable of consumables) {
      const row = document.createElement('div');
      row.className = 'shop-entry';
      row.innerHTML = `
        <span class="supply-icon"></span>
        <span class="shop-text"><span class="box-name"></span><span class="shop-description"></span><span class="supply-strong-at"></span></span>
        <button class="buy-button"><span class="price">${this.game.getSupplyPrice(consumable.id)}</span></button>
      `;
      const icon = row.querySelector('.supply-icon');
      icon.textContent = consumable.icon;
      icon.style.color = consumable.color;
      row.querySelector('.box-name').textContent = consumable.name;
      row.querySelector('.shop-description').textContent = consumable.description;
      row.querySelector('.supply-strong-at').textContent = t('loot.strongAt', { text: consumable.strongAt });

      const buyButton = row.querySelector('.buy-button');
      buyButton.prepend(createSpriteCanvas('coin', 2));
      buyButton.disabled = !this.game.guild.canAfford(this.game.getSupplyPrice(consumable.id));
      buyButton.addEventListener('click', () => {
        if (this.game.buySupply(consumable.id)) {
          Sound.coin();
          showToast(t('loot.bought', { name: consumable.name }), consumable.color);
        }
      });
      list.appendChild(row);
    }
  }

  // Was in der Vorratskammer liegt
  renderStorage() {
    const storage = this.root.querySelector('.supply-storage');
    storage.innerHTML = '';
    for (const consumable of CONSUMABLES) {
      const count = this.game.guild.countSupply(consumable.id);
      if (count === 0) {
        continue;
      }
      const chip = document.createElement('span');
      chip.className = 'supply-chip';
      chip.style.setProperty('--supply-color', consumable.color);
      chip.textContent = consumable.icon + ' ' + consumable.name + ' ×' + count;
      chip.title = consumable.description;
      storage.appendChild(chip);
    }
    if (storage.children.length === 0) {
      storage.innerHTML = '<p class="empty">' + t('loot.storeEmpty') + '</p>';
    }
  }
}
