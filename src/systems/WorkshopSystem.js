// ============================================================
// WORKSHOPSYSTEM – Arbeiter in Schmiede, Alchemielabor und Handelskontor (entschieden 2026-11-30)
//   - Arbeiter anheuern (kostet einmal Gold) und entlassen
//   - Bestellung wählen: Schmiede = was hergestellt wird, Labor = welcher Trank (Handelskontor: keine Bestellung)
//   - Arbeitstag bei "Tag beenden" (runWorkshopDay): Lohn zahlen, Arbeit sammeln, fertige Stücke abliefern,
//     im Handelskontor bringen die Händler nach dem Lohn ihre Einnahmen
// Jeder Arbeiter schafft pro Tag einen Arbeitstag. Ein Item braucht workPerItem Arbeitstage, ein Trank je nach Stufe.
// Die Zahlen stehen in data/workshops.js, die Rezepte in data/alchemy.js, der Stand in entities/Workshop.js.
// ============================================================

import { getResearchEffect } from './ResearchSystem.js';
import { WORKSHOPS } from '../data/workshops.js';
import { BREW_RECIPES, getBrewRecipe } from '../data/alchemy.js';
import { ITEM_TEMPLATES, getItemTemplate } from '../data/items.js';
import { getSuitableClasses } from '../data/heroClasses.js';
import { getSet, SET_SLOTS } from '../data/sets.js';
import { getDungeon } from '../data/dungeons.js';

// ---------- Arbeiter ----------

// Wie viele Arbeiter kann die Werkstatt gerade beschäftigen? (0, wenn das Gebäude fehlt oder der Unterhalt fehlt)
export function getMaxWorkers(guild, buildingId) {
  return guild.hall.getBuildingEffect(buildingId, 'maxWorkers', 0);
}

// Lohn aller Arbeiter einer Werkstatt pro Tag
export function getDailyWorkshopWage(guild, buildingId) {
  return guild.workshops[buildingId].workers * WORKSHOPS[buildingId].dailyWage;
}

// Einen Arbeiter anheuern. Gibt 'ok', 'full' (keine Stelle frei) oder 'noGold' zurück.
export function hireWorker(guild, buildingId) {
  const workshop = guild.workshops[buildingId];
  if (workshop.workers >= getMaxWorkers(guild, buildingId)) {
    return 'full';
  }
  if (!guild.spendGold(WORKSHOPS[buildingId].hireCost)) {
    return 'noGold';
  }
  workshop.workers++;
  return 'ok';
}

// Einen Arbeiter entlassen (kostet nichts, bringt aber auch nichts zurück). Gibt 'ok' oder 'none' zurück.
export function dismissWorker(guild, buildingId) {
  const workshop = guild.workshops[buildingId];
  if (workshop.workers === 0) {
    return 'none';
  }
  workshop.workers--;
  return 'ok';
}

// ---------- Schmiede: Bestellungen ----------

// Stufe der Schmiede-Werkstatt (0 = keine Schmiede bzw. Unterhalt fehlt)
export function getForgeLevel(guild) {
  return guild.hall.getBuildingEffect('forge', 'workshopLevel', 0);
}

// Welche Bestell-Arten sind auf der aktuellen Stufe möglich? z.B. ['random', 'template']
export function getAvailableForgeOrders(guild) {
  const level = getForgeLevel(guild);
  const rules = WORKSHOPS.forge;
  const types = [];
  if (level >= 1) {
    types.push('random');
  }
  if (level >= rules.templateOrderLevel) {
    types.push('template');
  }
  if (level >= rules.classOrderLevel) {
    types.push('class');
  }
  if (level >= rules.masterwork.level) {
    types.push('masterwork');
  }
  return types;
}

// Neue Bestellung für die Schmiede. order = { type, templateId, classId, setId, slot }
// Ein Meisterstück kostet beim Bestellen einmal Gold; die Arbeit beginnt dafür von vorn.
// Wer ein laufendes Meisterstück abbricht, verliert das Gold und die Arbeit daran.
// Gibt 'ok', 'locked' (Stufe zu niedrig), 'invalid' (Angaben fehlen) oder 'noGold' zurück.
export function setForgeOrder(guild, order) {
  if (!getAvailableForgeOrders(guild).includes(order.type)) {
    return 'locked';
  }
  if (!isValidForgeOrder(order)) {
    return 'invalid';
  }
  const workshop = guild.workshops.forge;
  const wasMasterwork = workshop.order.type === 'masterwork';
  if (order.type === 'masterwork') {
    if (!guild.spendGold(WORKSHOPS.forge.masterwork.gold)) {
      return 'noGold';
    }
    // Nach dem Meisterstück geht es mit der bisherigen (normalen) Bestellung weiter
    workshop.orderBeforeMasterwork = wasMasterwork ? workshop.orderBeforeMasterwork : workshop.order;
    workshop.progress = 0;
  } else if (wasMasterwork) {
    workshop.orderBeforeMasterwork = null;
    workshop.progress = 0;
  }
  workshop.order = { ...order };
  return 'ok';
}

// Sind die Angaben der Bestellung vollständig?
function isValidForgeOrder(order) {
  if (order.type === 'template') {
    return ITEM_TEMPLATES.some((template) => template.id === order.templateId);
  }
  if (order.type === 'class') {
    return Boolean(order.classId);
  }
  if (order.type === 'masterwork') {
    return Boolean(order.setId && getSet(order.setId) && SET_SLOTS.includes(order.slot));
  }
  return order.type === 'random';
}

// Item-Level der hergestellten Items: Stufe des höchsten Dungeons, den die Gilde schon geschafft hat (sonst 1)
export function getForgeItemLevel(guild) {
  let level = 1;
  for (const dungeonId in guild.firstClearDays) {
    level = Math.max(level, getDungeon(dungeonId).level);
  }
  return level;
}

// ---------- Alchemielabor: Rezepte ----------

// Welche Rezepte können die Alchemisten gerade brauen? (ohne Labor: keine)
export function getAvailableRecipes(guild) {
  const tier = guild.hall.getBuildingEffect('alchemyLab', 'brewTier', 0);
  return BREW_RECIPES.filter((recipe) => recipe.tier <= tier);
}

// Welcher Trank soll gebraut werden? Gibt 'ok' oder 'locked' (Laborstufe zu niedrig) zurück.
export function setBrewRecipe(guild, recipeId) {
  if (!getAvailableRecipes(guild).some((recipe) => recipe.id === recipeId)) {
    return 'locked';
  }
  guild.workshops.alchemyLab.order = { recipeId: recipeId };
  return 'ok';
}

// ---------- Arbeitstag ----------

// ---------- Handelskontor ----------

// Wie viel Gold bringt ein Händler pro Tag ein? (0 ohne Kontor bzw. ohne bezahlten Unterhalt)
export function getTraderEarning(guild) {
  const level = guild.hall.getBuildingEffect('tradingPost', 'tradeLevel', 0);
  return level > 0 ? WORKSHOPS.tradingPost.earningByLevel[level] : 0;
}

// So viele Arbeitstage braucht das nächste Stück der Werkstatt
export function getWorkNeeded(guild, buildingId) {
  const workshop = guild.workshops[buildingId];
  if (buildingId === 'forge') {
    return workshop.order.type === 'masterwork' ? WORKSHOPS.forge.masterwork.work : WORKSHOPS.forge.workPerItem;
  }
  const recipe = getBrewRecipe(workshop.order.recipeId);
  return WORKSHOPS.alchemyLab.workPerPotionByTier[recipe.tier];
}

// Ein Arbeitstag in allen Werkstätten (bei "Tag beenden").
// lootSystem = stellt die Items her (gleiche Werte-Regeln wie bei Kisten), random = Zufall des Spiels.
// Gibt pro Werkstatt zurück, was passiert ist: { forge: {…}, alchemyLab: {…}, tradingPost: {…} }.
// Handelskontor: { workers, wage, paid, earned } (siehe tradeOneDay). Schmiede und Labor jeweils
//   { workers, wage, paid, products }
//   workers  = so viele haben heute gearbeitet (0, wenn keiner da ist oder das Gebäude nicht wirkt)
//   paid     = false: Das Gold reichte nicht für den Lohn, heute wurde dort nicht gearbeitet
//   products = fertige Stücke: Schmiede = Liste von Items (liegen im Inventar),
//              Labor = Liste von Verbrauchsgut-ids (liegen in der Vorratskammer), z.B. ['healingPotions']
export function runWorkshopDay(guild, lootSystem, random) {
  return {
    forge: workOneDay(guild, 'forge', () => produceForgeItem(guild, lootSystem, random)),
    alchemyLab: workOneDay(guild, 'alchemyLab', () => producePotion(guild)),
    tradingPost: tradeOneDay(guild),
  };
}

// Handelskontor: erst den Lohn zahlen (alles oder nichts), dann bringen die Händler ihre Einnahmen.
// Gibt { workers, wage, paid, earned } zurück (earned = eingenommenes Gold, ohne den Lohn abzuziehen).
function tradeOneDay(guild) {
  const workshop = guild.workshops.tradingPost;
  const result = { workers: workshop.workers, wage: 0, paid: true, earned: 0 };
  if (workshop.workers === 0 || getMaxWorkers(guild, 'tradingPost') === 0) {
    result.workers = 0;
    return result;
  }
  result.wage = getDailyWorkshopWage(guild, 'tradingPost');
  if (!guild.spendGold(result.wage)) {
    result.paid = false;
    return result;
  }
  result.earned = workshop.workers * getTraderEarning(guild);
  guild.addGold(result.earned);
  return result;
}

// Lohn zahlen, Arbeit sammeln und fertige Stücke herstellen (produce = stellt ein Stück her und gibt es zurück)
function workOneDay(guild, buildingId, produce) {
  const workshop = guild.workshops[buildingId];
  const result = { workers: workshop.workers, wage: 0, paid: true, products: [] };
  // Gebäude fehlt oder wirkt nicht (Unterhalt nicht bezahlt): Die Arbeiter stehen still und bekommen nichts
  if (workshop.workers === 0 || getMaxWorkers(guild, buildingId) === 0) {
    result.workers = 0;
    return result;
  }
  result.wage = getDailyWorkshopWage(guild, buildingId);
  if (!guild.spendGold(result.wage)) {
    result.paid = false;
    return result;
  }
  // Forschung (Werkstatt-Ordnung, Meisterwerkstatt): Jeder Arbeiter schafft etwas mehr pro Tag
  workshop.progress += workshop.workers * (1 + getResearchEffect(guild, 'workSpeedBonus'));
  while (workshop.progress >= getWorkNeeded(guild, buildingId)) {
    workshop.progress -= getWorkNeeded(guild, buildingId);
    result.products.push(produce());
  }
  return result;
}

// Ein Item nach der aktuellen Bestellung der Schmiede (liegt danach im Inventar)
function produceForgeItem(guild, lootSystem, random) {
  const workshop = guild.workshops.forge;
  const order = workshop.order;
  const itemLevel = getForgeItemLevel(guild);

  if (order.type === 'masterwork') {
    const set = getSet(order.setId);
    const rules = WORKSHOPS.forge.masterwork;
    const item = lootSystem.createItem(rules.rarityId, guild.createItemId(), itemLevel,
      getItemTemplate(set.templates[order.slot]), set.pieceNames[order.slot]);
    item.setId = set.id;
    item.bossItemId = set.id + '_' + order.slot; // wie ein Set-Teil aus dem Set-Dungeon (Name in jeder Sprache)
    guild.addItem(item);
    // Danach geht es mit der vorigen Bestellung weiter
    workshop.order = workshop.orderBeforeMasterwork || { type: 'random' };
    workshop.orderBeforeMasterwork = null;
    return item;
  }

  const rarityId = random.pickWeighted(WORKSHOPS.forge.rarityByLevel[getForgeLevel(guild)]);
  const item = lootSystem.createItem(rarityId, guild.createItemId(), itemLevel, pickForgeTemplate(guild, order, random));
  guild.addItem(item);
  return item;
}

// Welche Item-Vorlage? Feste Vorlage, eine für die gewählte Klasse oder eine für einen zufälligen Helden der Gilde
function pickForgeTemplate(guild, order, random) {
  if (order.type === 'template') {
    return getItemTemplate(order.templateId);
  }
  let classId = order.type === 'class' ? order.classId : null;
  if (classId === null && guild.heroes.length > 0) {
    classId = random.pick(guild.heroes).classId;
  }
  const fitting = ITEM_TEMPLATES.filter((template) =>
    classId === null || getSuitableClasses(template).some((heroClass) => heroClass.id === classId));
  return random.pick(fitting.length > 0 ? fitting : ITEM_TEMPLATES);
}

// Ein Trank nach dem gewählten Rezept (liegt danach in der Vorratskammer). Gibt die Verbrauchsgut-id zurück.
function producePotion(guild) {
  const consumableId = getBrewRecipe(guild.workshops.alchemyLab.order.recipeId).consumableId;
  guild.addSupply(consumableId);
  return consumableId;
}
