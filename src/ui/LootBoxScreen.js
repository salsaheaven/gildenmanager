// ============================================================
// LOOTBOXSCREEN – die Schatzkammer: Kisten öffnen (Abschnitt "Beute")
// (Das Inventar und das Sammelbuch sind eigene Vollbild-Fenster, der Händler ist im Abschnitt "Gilde", siehe ShopScreen.)
//
// Ablauf beim Öffnen (das Herzstück der Motivation!):
//   1. Kiste wackelt (je besser die Kiste, desto länger)
//   2. Kiste springt auf und leuchtet in der Farbe des BESTEN Items darin
//   3. Items erscheinen nacheinander, das seltenste zuletzt
//   4. Bei Legendär: Bildschirm wackelt und blitzt
//   5. Boss-Items: Schild "Neu im Sammelbuch!" bzw. "Sammelbuch verbessert!", bei voller Seite ein Banner
// Ein Klick auf die Bühne überspringt die Animation.
//   Karten, die für einen Helden ein Upgrade sind, tragen ein Band "▲ Upgrade für <Name> (+12)";
//   bei gleicher Seltenheit kommen Upgrades zuletzt.
//   Die ruhende Truhe ist antippbar und öffnet die nächste Kiste.
//   6. Danach: Zerlegen direkt im Ergebnis. Items antippen (markiert ✓), dann "Markierte zerlegen".
//      "Schwache markieren" markiert alles unter Episch (ohne Boss-Items und gesperrte Items).
// ============================================================

import { t } from '../core/Language.js';
import { LOOT_BOXES, getLootBoxType } from '../data/lootBoxes.js';
import { formatItemValues } from './format.js';
import { BALANCING } from '../data/balancing.js';
import { createChestCanvas, createItemCanvas } from './PixelArt.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';
import { describeMaterials } from './UpgradeControls.js';
import { getSalvageYield } from '../systems/CraftingSystem.js';
import { getRarity, getRarityRank } from '../data/rarities.js';
import { findBestUpgrade } from '../systems/GearValue.js';

// Zeiten der Animation in Millisekunden
const FIRST_ITEM_DELAY = 450;
const TIME_BETWEEN_ITEMS = 500;
// Bei "Alle öffnen" kommen die Items schneller
const TIME_BETWEEN_ITEMS_FAST = 150;
// Bis zu dieser Breite gilt der Bildschirm als Handy (wie in main.css)
const MOBILE_WIDTH = 700;

export class LootBoxScreen {
  // inventory = das InventoryOverlay. Frische Items werden dort versteckt, bis sie aufgedeckt sind.
  // collection = das CollectionOverlay (Sammelbuch), wird über einen Knopf geöffnet
  constructor(rootElement, game, inventory, collection) {
    this.root = rootElement;
    this.game = game;
    this.inventory = inventory;
    this.collection = collection;

    // Zustand der laufenden Öffnung
    this.isOpening = false;
    this.currentBoxType = null;
    this.currentItems = [];
    this.revealedCount = 0;
    this.timers = [];

    this.root.innerHTML = `
      <div class="lootbox-screen">
        <section class="panel box-panel">
          <button class="collection-button"></button>
          <h2>${t('loot.yourChests')}</h2>
          <div class="box-list"></div>
          <div class="pity"></div>
        </section>

        <section class="panel stage">
          <div class="stage-flash"></div>
          <div class="stage-rays"></div>
          <div class="stage-chest"></div>
          <div class="stage-items"></div>
          <div class="stage-hint"></div>
          <div class="stage-actions"></div>
          <div class="collection-banner" hidden></div>
        </section>
      </div>
    `;

    this.stage = this.root.querySelector('.stage');
    this.chestElement = this.root.querySelector('.stage-chest');
    this.itemsElement = this.root.querySelector('.stage-items');
    this.hintElement = this.root.querySelector('.stage-hint');
    this.actionsElement = this.root.querySelector('.stage-actions');
    this.bannerElement = this.root.querySelector('.collection-banner');
    this.root.querySelector('.collection-button').addEventListener('click', () => this.collection.open());

    // Klick auf die Bühne während des Öffnens = Animation überspringen
    this.stage.addEventListener('click', (event) => {
      if (this.isOpening && !event.target.closest('button')) {
        this.skipAnimation();
      }
    });
    // Ruhende Truhe antippen = die nächste Kiste öffnen
    this.chestElement.addEventListener('click', () => {
      if (!this.isOpening && this.chestElement.classList.contains('idle') && this.game.guild.boxes.length > 0) {
        this.startOpening(this.game.guild.boxes[0].typeId);
      }
    });

    game.on('changed', () => this.renderSidePanel());
    this.renderSidePanel();
    this.showIdle();
  }

  // ---------- Linke Seite: eigene Kisten, Pity ----------

  renderSidePanel() {
    const progress = this.game.guild.collection.getProgress();
    this.root.querySelector('.collection-button').textContent = t('misc.collectionButton', { found: progress.found, total: progress.total });
    this.renderBoxList();
    this.renderPity();
    // Ohne Kisten bleibt die Deko-Kiste auf der Bühne klein (siehe main.css, "no-chests")
    this.root.querySelector('.lootbox-screen').classList.toggle('no-chests', this.game.guild.boxes.length === 0);
    if (!this.isOpening && this.chestElement.classList.contains('idle')) {
      this.updateIdleHint();
    }
  }

  renderBoxList() {
    const list = this.root.querySelector('.box-list');
    list.innerHTML = '';

    for (const boxType of LOOT_BOXES) {
      const count = this.game.guild.countBoxes(boxType.id);
      if (count === 0) {
        continue;
      }
      const button = document.createElement('button');
      button.className = 'box-entry';
      button.appendChild(createChestCanvas(boxType, 3));
      button.insertAdjacentHTML('beforeend', `
        <span class="box-name"></span>
        <span class="box-count">x${count}</span>
      `);
      button.querySelector('.box-name').textContent = boxType.name;
      button.disabled = this.isOpening;
      button.addEventListener('click', () => this.startOpening(boxType.id));
      list.appendChild(button);
    }

    // Mehrere Kisten: alle auf einmal öffnen
    const totalBoxes = this.game.guild.boxes.length;
    if (totalBoxes >= 2) {
      const allButton = document.createElement('button');
      allButton.className = 'open-all-button';
      allButton.textContent = t('loot.openAll', { count: totalBoxes });
      allButton.disabled = this.isOpening;
      allButton.addEventListener('click', () => this.openAll());
      list.appendChild(allButton);
    }

    if (list.children.length === 0) {
      list.innerHTML = '<p class="empty">' + t('loot.noChests') + '</p>';
    }
  }

  // Deutet an, dass bald etwas Gutes kommt (Vorfreude!), aber bewusst ohne genaue Zahlen.
  // Die Texte stehen in data/balancing.js unter pityHints.
  // Ist der Raid offen, gibt es eine zweite Zeile für Legendär aus Raid-Kisten (eigenes Pity).
  renderPity() {
    const pity = this.root.querySelector('.pity');
    const hint = getPityHint(this.game.guild.itemsSinceEpic / BALANCING.pityEpicAfterItems);
    pity.className = 'pity pity-level-' + hint.level;
    pity.innerHTML = '<span class="pity-rune">✦</span><span class="pity-text"></span>';
    pity.querySelector('.pity-text').textContent = hint.text;

    if (this.game.isRaidUnlocked()) {
      const raidHint = getPityHint(this.game.guild.raidChestsSinceLegendary / BALANCING.raidLegendaryPityAfter);
      const line = document.createElement('div');
      line.className = 'pity-raid pity-level-' + raidHint.level;
      line.textContent = t('loot.raidPity', { text: raidHint.text });
      pity.appendChild(line);
    }
  }

  // ---------- Bühne in der Mitte ----------

  showIdle() {
    this.stage.classList.remove('opened', 'big-glow');
    this.chestElement.innerHTML = '';
    this.itemsElement.innerHTML = '';
    this.actionsElement.innerHTML = '';
    // Die nächste Kiste (oder eine Holzkiste als Deko, damit die Bühne nicht leer ist)
    const nextBox = this.game.guild.boxes[0];
    this.chestElement.appendChild(createChestCanvas(nextBox ? nextBox.getType() : getLootBoxType('wood'), 10));
    this.chestElement.classList.add('idle');
    this.updateIdleHint();
  }

  // Hinweis unter der ruhenden Truhe: antippbar, wenn eine Kiste da ist
  updateIdleHint() {
    const nextBox = this.game.guild.boxes[0];
    this.chestElement.classList.toggle('tappable', Boolean(nextBox));
    this.hintElement.textContent = nextBox ? t('loot.tapChest', { name: nextBox.getName() }) : t('loot.pickChest');
  }

  startOpening(boxTypeId) {
    if (this.isOpening) {
      return;
    }
    const items = this.game.openBox(boxTypeId);
    if (!items) {
      return;
    }
    this.playOpening(getLootBoxType(boxTypeId), items, TIME_BETWEEN_ITEMS);
  }

  // "Alle öffnen": alle Kisten auf einmal öffnen und die Beute zusammen zeigen.
  // Gezeigt wird die beste Kiste, die Items kommen schneller nacheinander, das beste zuletzt.
  openAll() {
    if (this.isOpening) {
      return;
    }
    const allItems = [];
    let bestBoxType = null;
    let bestRank = -1;
    const autoJunk = { mode: this.game.guild.autoJunk, count: 0, gold: 0, materials: {} };
    const ingredients = {};
    for (const boxType of LOOT_BOXES) {
      while (this.game.guild.countBoxes(boxType.id) > 0) {
        const items = this.game.openBox(boxType.id);
        if (!items) {
          break;
        }
        // Gezeigt wird die Kiste, aus der das beste Item kommt
        const bestOfBox = Math.max(...items.map((item) => item.getRarityRank()));
        if (bestBoxType === null || bestOfBox > bestRank) {
          bestBoxType = boxType;
          bestRank = bestOfBox;
        }
        allItems.push(...items);
        if (items.autoJunk) {
          autoJunk.count += items.autoJunk.count;
          autoJunk.gold += items.autoJunk.gold;
          addMaterials(autoJunk.materials, items.autoJunk.materials);
        }
        if (items.ingredients) {
          addMaterials(ingredients, items.ingredients);
        }
      }
    }
    if (allItems.length === 0) {
      return;
    }
    allItems.sort((a, b) => a.getRarityRank() - b.getRarityRank());
    allItems.autoJunk = autoJunk;
    if (Object.keys(ingredients).length > 0) {
      allItems.ingredients = ingredients;
    }
    this.playOpening(bestBoxType, allItems, TIME_BETWEEN_ITEMS_FAST);
  }

  // Die Öffnen-Animation für bereits geöffnete Items abspielen: wackeln, aufspringen, Items nacheinander
  playOpening(boxType, items, timeBetweenItems) {
    // Für jedes Item merken, für wen es ein Upgrade ist (bevor etwas angelegt wird)
    this.upgradeInfo = new Map();
    for (const item of items) {
      this.upgradeInfo.set(item.id, findBestUpgrade(this.game.guild, item));
    }
    // Seltenstes zuletzt; bei gleicher Seltenheit kommen Upgrades nach den anderen (mehr Spannung)
    items.sort((a, b) => {
      if (a.getRarityRank() !== b.getRarityRank()) {
        return a.getRarityRank() - b.getRarityRank();
      }
      return (this.upgradeInfo.get(a.id) ? 1 : 0) - (this.upgradeInfo.get(b.id) ? 1 : 0);
    });
    this.isOpening = true;
    this.currentBoxType = boxType;
    this.currentItems = items;
    this.timeBetweenItems = timeBetweenItems;
    this.revealedCount = 0;
    this.inventory.hideItems(items);
    this.renderBoxList();

    // Phase 1: Wackeln
    this.stage.classList.remove('opened', 'big-glow');
    this.itemsElement.innerHTML = '';
    this.actionsElement.innerHTML = '';
    this.hintElement.textContent = '';
    this.bannerElement.hidden = true;
    this.chestElement.classList.remove('idle');
    this.chestElement.innerHTML = '';
    this.chestElement.appendChild(createChestCanvas(this.currentBoxType, 10));
    this.chestElement.style.setProperty('--shake-time', this.currentBoxType.shakeTime + 's');
    this.chestElement.classList.add('shaking');
    Sound.shake(this.currentBoxType.shakeTime);

    this.later(this.currentBoxType.shakeTime * 1000, () => this.burstOpen());
    // Auf dem Handy steht die Bühne unter der Kistenliste: hinscrollen, damit man das Öffnen sieht
    if (window.innerWidth <= MOBILE_WIDTH) {
      this.stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  // Phase 2: Kiste springt auf. Das Leuchten verrät schon die beste Seltenheit!
  burstOpen() {
    const bestItem = this.currentItems[this.currentItems.length - 1];
    const bestRarity = bestItem.getRarity();

    this.chestElement.classList.remove('shaking');
    this.chestElement.innerHTML = '';
    this.chestElement.appendChild(createChestCanvas(this.currentBoxType, 10, true, bestRarity.color));

    this.stage.style.setProperty('--glow', bestRarity.color);
    this.stage.classList.add('opened');
    if (bestItem.getRarityRank() >= 4) {
      this.stage.classList.add('big-glow');
    }
    Sound.boxOpen(bestItem.getRarityRank());

    // Phase 3: Items nacheinander zeigen
    for (let i = 0; i < this.currentItems.length; i++) {
      this.later(FIRST_ITEM_DELAY + i * this.timeBetweenItems, () => this.revealNextItem());
    }
    this.later(FIRST_ITEM_DELAY + this.currentItems.length * this.timeBetweenItems, () => this.finishOpening());
  }

  revealNextItem() {
    const item = this.currentItems[this.revealedCount];
    this.revealedCount++;

    const card = this.createItemCard(item);
    this.itemsElement.appendChild(card);
    // Handy: die neue Karte ins Bild holen (nicht hinter den festen Leisten unten verstecken)
    if (window.innerWidth <= MOBILE_WIDTH) {
      card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    // Automatisch verkaufte/zerlegte Items liegen nicht mehr im Inventar
    if (!item.autoJunked) {
      this.inventory.revealItem(item);
    }
    Sound.itemReveal(item.getRarityRank());
    if (item.collectionStatus) {
      Sound.collectionEntry(item.collectionStatus === 'improved');
    }
    if (item.completedPage) {
      this.showPageBanner(item.completedPage);
    }

    // Phase 4: Legendär = großes Spektakel
    if (item.rarityId === 'legendary') {
      this.stage.classList.remove('legendary-flash');
      void this.stage.offsetWidth; // Animation neu starten
      this.stage.classList.add('legendary-flash');
      document.body.classList.remove('screen-shake');
      void document.body.offsetWidth;
      document.body.classList.add('screen-shake');
      showToast(t('loot.legendary', { name: item.name }), item.getRarity().color);
    }
  }

  createItemCard(item) {
    const rarity = item.getRarity();
    const card = document.createElement('div');
    card.className = 'item-card rarity-' + item.rarityId;
    card.dataset.itemId = item.id;
    card.style.setProperty('--rarity', rarity.color);
    card.appendChild(createItemCanvas(item, 5));

    const name = document.createElement('div');
    name.className = 'card-name';
    name.textContent = item.name;
    card.appendChild(name);

    // Seltenheit und Stufe als zwei Teile, die bei schmalen Karten untereinander rutschen statt zu überlappen
    const rarityLabel = document.createElement('div');
    rarityLabel.className = 'card-rarity';
    rarityLabel.title = t('loot.rarityLevel', { rarity: rarity.name, level: item.itemLevel });
    const rarityPart = document.createElement('span');
    rarityPart.textContent = rarity.name;
    const levelPart = document.createElement('span');
    levelPart.textContent = t('loot.itemLevelShort', { level: item.itemLevel });
    rarityLabel.append(rarityPart, levelPart);
    card.appendChild(rarityLabel);

    const stats = document.createElement('div');
    stats.className = 'card-stats';
    stats.textContent = formatItemValues(item);
    card.appendChild(stats);

    // Upgrade-Band: für welchen Helden lohnt es sich?
    const upgrade = this.upgradeInfo ? this.upgradeInfo.get(item.id) : null;
    if (upgrade && !item.autoJunked) {
      card.classList.add('is-upgrade');
      const band = document.createElement('div');
      band.className = 'upgrade-band';
      band.textContent = t('loot.upgradeFor', { name: upgrade.hero.name, value: Math.max(1, Math.round(upgrade.value)) });
      card.appendChild(band);
    }

    // Schrott, der automatisch verwertet wurde (Einstellung im Inventar)
    if (item.autoJunked) {
      card.classList.add('auto-junked');
      const stamp = document.createElement('div');
      stamp.className = 'auto-junk-stamp';
      stamp.textContent = item.autoJunked === 'sell' ? t('loot.sold') : t('loot.salvaged');
      card.appendChild(stamp);
    }

    // Boss-Item: Was hat es im Sammelbuch bewirkt?
    if (item.collectionStatus) {
      const chip = document.createElement('div');
      chip.className = 'collection-chip ' + item.collectionStatus;
      chip.textContent = item.collectionStatus === 'new' ? t('misc.newInCollection') : t('misc.collectionImproved');
      card.appendChild(chip);
    }
    return card;
  }

  // Großes Banner, wenn eine Sammelbuch-Seite gerade voll geworden ist
  showPageBanner(page) {
    this.bannerElement.innerHTML = '<div class="collection-banner-title"></div><div class="collection-banner-text"></div>';
    this.bannerElement.querySelector('.collection-banner-title').textContent = t('loot.pageComplete');
    this.bannerElement.querySelector('.collection-banner-text').textContent =
      t('loot.newTitle', { title: page.title, rarity: getRarity(page.minRarity).name });
    this.bannerElement.hidden = false;
    Sound.collectionPage();
    showToast(t('loot.titleUnlocked', { title: page.title }), '#ffd23f');
  }

  // ---------- Zerlegen im Ergebnis ----------

  // Nach dem Öffnen: Karten lassen sich zum Zerlegen markieren (nicht bei gesperrten Items)
  enableSalvageSelection() {
    this.salvageIds = new Set();
    for (const card of this.itemsElement.querySelectorAll('.item-card')) {
      const item = this.game.guild.findItem(Number(card.dataset.itemId));
      if (!item || item.locked) {
        continue;
      }
      card.classList.add('salvage-selectable');
      card.addEventListener('click', () => {
        Sound.click();
        if (this.salvageIds.has(item.id)) {
          this.salvageIds.delete(item.id);
        } else {
          this.salvageIds.add(item.id);
        }
        this.updateSalvageMarks();
      });
    }
  }

  // Häkchen an den markierten Karten und der Text auf dem Knopf (mit dem Material, das es gibt)
  updateSalvageMarks() {
    for (const card of this.itemsElement.querySelectorAll('.item-card')) {
      card.classList.toggle('salvage-marked', this.salvageIds.has(Number(card.dataset.itemId)));
    }
    const button = this.actionsElement.querySelector('.salvage-result-button');
    if (!button) {
      return;
    }
    const total = {};
    for (const itemId of this.salvageIds) {
      const item = this.game.guild.findItem(itemId);
      if (!item) {
        continue;
      }
      const materials = getSalvageYield(item);
      for (const materialId in materials) {
        total[materialId] = (total[materialId] || 0) + materials[materialId];
      }
    }
    button.disabled = this.salvageIds.size === 0;
    button.textContent = this.salvageIds.size === 0
      ? t('loot.tapToMark')
      : t('loot.salvageCount', { count: this.salvageIds.size, materials: describeMaterials(total) });
  }

  // Knöpfe zum Zerlegen unter dem Ergebnis
  renderSalvageActions() {
    const row = document.createElement('div');
    row.className = 'button-row salvage-result-row';
    const markButton = document.createElement('button');
    markButton.className = 'salvage-mark-weak-button';
    markButton.textContent = t('loot.markWeak');
    markButton.title = t('loot.markWeakInfo');
    markButton.addEventListener('click', () => {
      Sound.click();
      for (const item of this.currentItems) {
        const stillThere = this.game.guild.findItem(item.id);
        if (stillThere && !item.locked && !item.bossItemId && getRarityRank(item.rarityId) < getRarityRank('epic')) {
          this.salvageIds.add(item.id);
        }
      }
      this.updateSalvageMarks();
    });
    const salvageButton = document.createElement('button');
    salvageButton.className = 'salvage-result-button';
    salvageButton.addEventListener('click', () => this.salvageMarked());
    row.append(markButton, salvageButton);
    this.actionsElement.prepend(row);
    this.updateSalvageMarks();
  }

  // Zerlegt alle markierten Items und blendet ihre Karten aus
  salvageMarked() {
    const total = {};
    let count = 0;
    for (const itemId of this.salvageIds) {
      const materials = this.game.salvageItem(itemId);
      if (!materials) {
        continue;
      }
      count++;
      for (const materialId in materials) {
        total[materialId] = (total[materialId] || 0) + materials[materialId];
      }
      const card = this.itemsElement.querySelector('.item-card[data-item-id="' + itemId + '"]');
      if (card) {
        card.classList.add('salvaged');
      }
    }
    this.salvageIds.clear();
    if (count > 0) {
      Sound.salvage();
      showToast(t('loot.itemsSalvaged', { count, materials: describeMaterials(total) }), '#c9b8ff');
    }
    this.updateSalvageMarks();
  }

  finishOpening() {
    // Automatische Verwertung melden
    if (this.currentItems && this.currentItems.autoJunk && this.currentItems.autoJunk.count > 0) {
      const auto = this.currentItems.autoJunk;
      showToast(auto.mode === 'sell' ? t('loot.autoSold', { count: auto.count, gold: auto.gold })
        : t('loot.autoSalvaged', { count: auto.count, materials: describeMaterials(auto.materials) }), '#9d9d9d');
    }
    // Raid-Kisten: die Raid-Zutaten dazu melden
    if (this.currentItems && this.currentItems.ingredients) {
      showToast(t('loot.ashEssence', { materials: describeMaterials(this.currentItems.ingredients) }), '#ff8000');
    }
    this.isOpening = false;
    this.timers = [];
    this.renderBoxList();
    this.renderActions();
    // Zerlegen im Ergebnis (erst, wenn Zerlegen freigeschaltet ist)
    if (this.game.isFeatureUnlocked('crafting')) {
      this.enableSalvageSelection();
      this.renderSalvageActions();
    }
  }

  // Knöpfe "Fertig" und "Noch eine öffnen" (direkt weitermachen)
  renderActions() {
    this.actionsElement.innerHTML = '';
    // "Fertig": Die Items liegen schon im Inventar, die Bühne wird wieder frei
    const doneButton = document.createElement('button');
    doneButton.className = 'big-button';
    doneButton.textContent = t('loot.done');
    doneButton.addEventListener('click', () => {
      Sound.click();
      this.showIdle();
      if (window.innerWidth <= MOBILE_WIDTH) {
        this.root.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    });
    this.actionsElement.appendChild(doneButton);

    const remaining = this.game.guild.countBoxes(this.currentBoxType.id);
    if (remaining > 0) {
      const againButton = document.createElement('button');
      againButton.className = 'big-button';
      againButton.textContent = t('loot.openAnother', { name: this.currentBoxType.name, count: remaining });
      againButton.addEventListener('click', () => this.startOpening(this.currentBoxType.id));
      this.actionsElement.appendChild(againButton);
    }
  }

  // Alles sofort zeigen
  skipAnimation() {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers = [];
    if (this.chestElement.classList.contains('shaking')) {
      this.burstOpen();
      for (const timer of this.timers) {
        clearTimeout(timer);
      }
      this.timers = [];
    }
    while (this.revealedCount < this.currentItems.length) {
      this.revealNextItem();
    }
    this.finishOpening();
  }

  // Führt eine Funktion später aus und merkt sich den Timer (zum Überspringen)
  later(milliseconds, callback) {
    this.timers.push(setTimeout(callback, milliseconds));
  }
}

// Stimmung zum Pity-Stand (progress = 0 bis 1): bewusst ungenau, Texte in data/balancing.js (pityHints)
function getPityHint(progress) {
  let hint = BALANCING.pityHints[0];
  for (const candidate of BALANCING.pityHints) {
    if (progress >= candidate.fromProgress) {
      hint = candidate;
    }
  }
  return hint;
}

// Material-Mengen zusammenzählen: target += source (beide { materialId: Anzahl })
function addMaterials(target, source) {
  for (const materialId in source) {
    target[materialId] = (target[materialId] || 0) + source[materialId];
  }
}
