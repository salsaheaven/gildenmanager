// ============================================================
// WORKSHOPPANEL – die Werkstatt unter der Karte von Schmiede, Alchemielabor und Handelskontor (Gildenhalle)
//   - Arbeiter: "2 / 4 Arbeiter" mit Knöpfen − und + (Anheuern kostet Gold), Lohn pro Tag
//   - Fortschritt: Balken bis zum nächsten Item bzw. Trank ("1 / 2 Arbeitstage")
//   - Schmiede: Bestellung wählen (zufällig, Platz + Rüstungsart, Klasse, Meisterstück = Set-Teil nach Wahl),
//     darunter die Qualität (Seltenheiten in Prozent und Item-Stufe)
//   - Labor: welcher Trank gebraut wird, und wie viele davon in der Vorratskammer liegen
//   - Handelskontor: Einnahmen und Gewinn pro Händler und Tag (keine Bestellung, kein Fortschrittsbalken)
// Gesperrte Bestellungen stehen blass in der Auswahl mit "(ab Stufe 2)".
// Die Regeln stehen in systems/WorkshopSystem.js, die Zahlen in data/workshops.js.
// ============================================================

import { t } from '../core/Language.js';
import { WORKSHOPS, FORGE_ORDER_TYPES } from '../data/workshops.js';
import { BREW_RECIPES } from '../data/alchemy.js';
import { getConsumable } from '../data/consumables.js';
import { ITEM_TEMPLATES, SLOT_NAMES, getArmorTypeName } from '../data/items.js';
import { HERO_CLASSES } from '../data/heroClasses.js';
import { SETS, SET_SLOTS } from '../data/sets.js';
import { getRarity } from '../data/rarities.js';
import {
  getMaxWorkers, getDailyWorkshopWage, getWorkNeeded, getForgeLevel, getAvailableForgeOrders,
  getForgeItemLevel, getAvailableRecipes, getTraderEarning,
} from '../systems/WorkshopSystem.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';

// Die Werkstatt für ein Gebäude ('forge', 'alchemyLab' oder 'tradingPost'). Gibt ein Element zurück.
export function createWorkshopPanel(game, buildingId) {
  const panel = document.createElement('div');
  panel.className = 'workshop-panel';
  panel.innerHTML = '<div class="workshop-title"></div>';
  panel.querySelector('.workshop-title').textContent = buildingId === 'tradingPost' ? t('workshop.tradeTitle') : t('workshop.title');
  panel.appendChild(createWorkerRow(game, buildingId));
  if (buildingId === 'tradingPost') {
    panel.appendChild(createTradeLine(game));
    return panel;
  }
  panel.appendChild(createProgressRow(game, buildingId));
  if (buildingId === 'forge') {
    panel.appendChild(createForgeOrder(game));
  } else {
    panel.appendChild(createBrewOrder(game));
  }
  return panel;
}

// "2 / 4 Arbeiter · Lohn 24 Gold/Tag" mit − und + (Anheuern kostet einmal Gold)
function createWorkerRow(game, buildingId) {
  const guild = game.guild;
  const workshop = guild.workshops[buildingId];
  const rules = WORKSHOPS[buildingId];
  const max = getMaxWorkers(guild, buildingId);
  const row = document.createElement('div');
  row.className = 'workshop-row workshop-workers';
  row.innerHTML = '<span class="workshop-worker-text"></span>';
  row.querySelector('.workshop-worker-text').textContent = t(buildingId === 'tradingPost' ? 'workshop.traders' : 'workshop.workers', {
    count: workshop.workers, max, wage: getDailyWorkshopWage(guild, buildingId),
  });

  const minus = document.createElement('button');
  minus.className = 'workshop-dismiss';
  minus.textContent = '−';
  minus.title = t('workshop.dismissInfo');
  minus.disabled = workshop.workers === 0;
  minus.addEventListener('click', () => {
    Sound.click();
    game.dismissWorker(buildingId);
  });

  const plus = document.createElement('button');
  plus.className = 'workshop-hire';
  plus.textContent = t('workshop.hire', { gold: rules.hireCost });
  plus.title = t('workshop.hireInfo', { wage: rules.dailyWage });
  plus.disabled = workshop.workers >= max || !guild.canAfford(rules.hireCost);
  plus.addEventListener('click', () => {
    if (game.hireWorker(buildingId) === 'ok') {
      Sound.coin();
      showToast(t('workshop.hired'), '#ffd23f');
    }
  });
  row.append(minus, plus);
  return row;
}

// Balken bis zum nächsten Stück: "Nächstes Item: 1 / 2 Arbeitstage"
function createProgressRow(game, buildingId) {
  const workshop = game.guild.workshops[buildingId];
  const needed = getWorkNeeded(game.guild, buildingId);
  const row = document.createElement('div');
  row.className = 'workshop-progress';
  row.innerHTML = '<span class="workshop-progress-text"></span><div class="bar"><div class="bar-fill"></div></div>';
  let key = buildingId === 'forge' ? 'workshop.nextItem' : 'workshop.nextPotion';
  if (buildingId === 'forge' && workshop.order.type === 'masterwork') {
    key = 'workshop.nextMasterwork';
  }
  const perDay = workshop.workers > 0 ? t('workshop.perDay', { count: workshop.workers }) : t('workshop.noWorkers');
  row.querySelector('.workshop-progress-text').textContent = t(key, { done: Math.floor(workshop.progress), needed }) + ' · ' + perDay;
  row.querySelector('.bar-fill').style.width = Math.round((workshop.progress / needed) * 100) + '%';
  return row;
}

// ---------- Handelskontor ----------

// "Ein Händler bringt 20 Gold pro Tag (Gewinn nach Lohn: 10) · heute zusammen +20"
function createTradeLine(game) {
  const workers = game.guild.workshops.tradingPost.workers;
  const earning = getTraderEarning(game.guild);
  const profit = earning - WORKSHOPS.tradingPost.dailyWage;
  const line = document.createElement('div');
  line.className = 'hint workshop-quality';
  line.textContent = t('workshop.trade', { earning, profit, total: workers * profit });
  return line;
}

// ---------- Schmiede: Bestellung ----------

// Auswahl der Bestell-Art und darunter die passenden Angaben (Vorlage, Klasse, Set + Platz)
function createForgeOrder(game) {
  const guild = game.guild;
  const workshop = guild.workshops.forge;
  const available = getAvailableForgeOrders(guild);
  const box = document.createElement('div');
  box.className = 'workshop-order';

  const typeSelect = document.createElement('select');
  typeSelect.className = 'workshop-select';
  for (const type of FORGE_ORDER_TYPES) {
    const option = document.createElement('option');
    option.value = type;
    option.textContent = t('workshop.order_' + type) + (available.includes(type) ? '' : ' ' + t('workshop.fromLevel', { level: getUnlockLevel(type) }));
    option.disabled = !available.includes(type);
    typeSelect.appendChild(option);
  }
  typeSelect.value = workshop.order.type;
  box.appendChild(typeSelect);

  // Angaben zur gewählten Art (beim Wechsel neu aufgebaut, ohne gleich zu bestellen)
  const details = document.createElement('div');
  details.className = 'workshop-row workshop-order-details';
  box.appendChild(details);
  const showDetails = () => fillForgeDetails(game, details, typeSelect.value);
  typeSelect.addEventListener('change', () => {
    Sound.click();
    // Zufällig braucht keine Angaben: gleich bestellen
    if (typeSelect.value === 'random') {
      placeOrder(game, { type: 'random' });
      return;
    }
    showDetails();
  });
  showDetails();

  box.appendChild(createQualityLine(game));
  return box;
}

// Ab welcher Stufe gibt es diese Bestell-Art?
function getUnlockLevel(type) {
  const rules = WORKSHOPS.forge;
  if (type === 'template') {
    return rules.templateOrderLevel;
  }
  if (type === 'class') {
    return rules.classOrderLevel;
  }
  if (type === 'masterwork') {
    return rules.masterwork.level;
  }
  return 1;
}

// Die Auswahl-Felder für Vorlage, Klasse oder Meisterstück und der Knopf "Bestellen"
function fillForgeDetails(game, container, type) {
  container.innerHTML = '';
  const order = game.guild.workshops.forge.order;
  if (type === 'random') {
    return;
  }
  const selects = [];
  if (type === 'template') {
    selects.push(createSelect('templateId', ITEM_TEMPLATES.map((template) => ({
      value: template.id, label: describeTemplate(template),
    })), order.templateId));
  } else if (type === 'class') {
    selects.push(createSelect('classId', HERO_CLASSES.map((heroClass) => ({ value: heroClass.id, label: heroClass.name })), order.classId));
  } else if (type === 'masterwork') {
    selects.push(createSelect('setId', SETS.map((set) => ({ value: set.id, label: set.name })), order.setId));
    selects.push(createSelect('slot', SET_SLOTS.map((slot) => ({ value: slot, label: SLOT_NAMES[slot] })), order.slot));
  }
  container.append(...selects);

  const isCurrent = order.type === type && selects.every((select) => order[select.name] === select.value);
  const button = document.createElement('button');
  button.className = 'workshop-order-button';
  if (type === 'masterwork') {
    const cost = WORKSHOPS.forge.masterwork.gold;
    button.textContent = t('workshop.orderMasterwork', { gold: cost });
    button.title = t('workshop.masterworkInfo', { work: WORKSHOPS.forge.masterwork.work });
    button.disabled = !game.guild.canAfford(cost) || isCurrent;
  } else {
    button.textContent = isCurrent ? t('workshop.ordered') : t('workshop.order');
    button.disabled = isCurrent;
  }
  // Ändert man eine Auswahl, wird der Knopf wieder aktiv
  for (const select of selects) {
    select.addEventListener('change', () => {
      button.disabled = type === 'masterwork' ? !game.guild.canAfford(WORKSHOPS.forge.masterwork.gold) : false;
      if (type !== 'masterwork') {
        button.textContent = t('workshop.order');
      }
    });
  }
  button.addEventListener('click', () => {
    const newOrder = { type };
    for (const select of selects) {
      newOrder[select.name] = select.value;
    }
    placeOrder(game, newOrder);
  });
  container.appendChild(button);
  if (order.type === 'masterwork') {
    const warning = document.createElement('div');
    warning.className = 'hint workshop-warning';
    warning.textContent = t('workshop.masterworkRunning');
    container.appendChild(warning);
  }
}

// Bestellung abschicken und kurz melden
function placeOrder(game, order) {
  const result = game.setForgeOrder(order);
  if (result === 'ok') {
    Sound.click();
    showToast(order.type === 'masterwork' ? t('workshop.masterworkOrdered') : t('workshop.orderPlaced'), '#ffd23f');
  } else if (result === 'noGold') {
    showToast(t('workshop.noGold'), '#ff5a5a');
  }
}

// Eine Auswahlliste. options = [{ value, label }], current = vorgewählter Wert (sonst der erste)
function createSelect(name, options, current) {
  const select = document.createElement('select');
  select.className = 'workshop-select';
  select.name = name;
  for (const entry of options) {
    const option = document.createElement('option');
    option.value = entry.value;
    option.textContent = entry.label;
    select.appendChild(option);
  }
  if (current && options.some((entry) => entry.value === current)) {
    select.value = current;
  }
  return select;
}

// "Kopf · Leder: Lederkappe"
function describeTemplate(template) {
  const armorTypeName = getArmorTypeName(template);
  return SLOT_NAMES[template.slot] + (armorTypeName ? ' · ' + armorTypeName : '') + ': ' + template.name;
}

// "Qualität: Weiß 55 % · Grün 40 % · Blau 5 % · Item-Stufe 5" (Meisterstück: immer Episch)
function createQualityLine(game) {
  const line = document.createElement('div');
  line.className = 'hint workshop-quality';
  if (game.guild.workshops.forge.order.type === 'masterwork') {
    line.textContent = t('workshop.qualityMasterwork', { level: getForgeItemLevel(game.guild) });
    return line;
  }
  const weights = WORKSHOPS.forge.rarityByLevel[getForgeLevel(game.guild)];
  const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
  const parts = Object.keys(weights).map((rarityId) => getRarity(rarityId).name + ' ' + Math.round((weights[rarityId] / total) * 100) + ' %');
  line.textContent = t('workshop.quality', { rarities: parts.join(' · '), level: getForgeItemLevel(game.guild) });
  return line;
}

// ---------- Alchemielabor: Rezept ----------

// Auswahl des Tranks (gesperrte Rezepte blass mit "(ab Stufe 2)") und der Vorrat dieses Tranks
function createBrewOrder(game) {
  const guild = game.guild;
  const available = getAvailableRecipes(guild).map((recipe) => recipe.id);
  const box = document.createElement('div');
  box.className = 'workshop-order';
  const select = document.createElement('select');
  select.className = 'workshop-select';
  for (const recipe of BREW_RECIPES) {
    const option = document.createElement('option');
    option.value = recipe.id;
    const consumable = getConsumable(recipe.consumableId);
    option.textContent = consumable.icon + ' ' + consumable.name + ' · ' +
      t('workshop.workDays', { count: WORKSHOPS.alchemyLab.workPerPotionByTier[recipe.tier] }) +
      (available.includes(recipe.id) ? '' : ' ' + t('workshop.fromLevel', { level: recipe.tier }));
    option.disabled = !available.includes(recipe.id);
    select.appendChild(option);
  }
  select.value = guild.workshops.alchemyLab.order.recipeId;
  select.addEventListener('change', () => {
    if (game.setBrewRecipe(select.value) === 'ok') {
      Sound.click();
    }
  });
  box.appendChild(select);

  const stock = document.createElement('div');
  stock.className = 'hint workshop-quality';
  const recipe = BREW_RECIPES.find((entry) => entry.id === guild.workshops.alchemyLab.order.recipeId);
  stock.textContent = t('workshop.inStock', { name: getConsumable(recipe.consumableId).name, count: guild.countSupply(recipe.consumableId) });
  box.appendChild(stock);
  return box;
}
