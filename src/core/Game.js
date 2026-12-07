// ============================================================
// GAME – das Herz des Spiels
// Hält alle Teile zusammen (Tag, Gilde, Systeme) und bietet die Aktionen an,
// die die Oberfläche auslösen kann (Kiste öffnen, Item verkaufen, Trank kaufen, Aufgaben verteilen, Tag beenden …).
//
// Das Spiel ist rundenbasiert: 1 Runde = 1 Tag. Jeder Held hat pro Tag eine Aufgabe
// (zurzeit: Dungeon oder Ausruhen). Erst bei "Tag beenden" (endDay) wird alles ausgekämpft.
//
// Ereignisse (Events): Die Oberfläche kann mit game.on('name', funktion) zuhören.
//   'changed'              → irgendetwas am Spielstand hat sich geändert
//   'candidatesRefreshed'  → neue Bewerber in der Taverne (Daten: Liste der Bewerber)
//   'expeditionFinished'   → ein Dungeon-Run ist ausgekämpft (Daten: der Bericht, siehe finishExpedition)
//   'dayEnding'            → gleich wird der Tag ausgewertet (z.B. um Level-Up-Banner zurückzuhalten)
//   'dayEnded'             → ein Tag ist vorbei (Daten: { day, reports })
//   'heroLevelUp'          → ein Held ist aufgestiegen (Daten: { hero, newLevel })
//   'heroHealed'           → ein verletzter Held ist wieder fit (Daten: der Held)
//   'raidFinished'         → der Raid des Tages ist ausgekämpft (Daten: der Bericht, siehe finishRaid)
//   'gameWon'              → der Endboss ist zum ersten Mal besiegt (Daten: die Endauswertung)
// ============================================================

import { upgradeItem } from '../systems/CraftingSystem.js';
import { getSlotsWithNewGear, markSlotSeen, markItemSeen } from '../systems/NewGear.js';
import { countPossibleGroups, groupHeroesByPosition, checkGroup } from '../systems/GroupCounter.js';
import { getPositionId, GROUP_NAMES } from '../data/groupRules.js';
import { getDailyTodos, getEndDayWarnings } from '../systems/DailyTodo.js';
import { suggestAutoGroup, getCounterStatus } from '../systems/AutoGroup.js';
import { getFreeGroupName, getMissingMembers, findSubstitute, getAvailableSupplies, getSafetyProblem } from '../systems/StandingGroups.js';
import { StandingGroup } from '../entities/StandingGroup.js';
import { updateUnlocks, getUnannouncedUnlocks } from '../systems/Unlocks.js';
import { UNLOCKS } from '../data/unlocks.js';
import { chooseBestItems } from '../systems/BestGear.js';
import { getItemName } from '../systems/ItemNames.js';
import { needsDistribution, findRaidLoot, getLootWanters, takeRaidLoot, rewardReceiver } from '../systems/LootCouncil.js';
import { getResearchEffect, getDungeonResearchBonus, getRaidResearchBonus, startProject, startMastery, advanceResearch } from '../systems/ResearchSystem.js';
import { getDungeonDamageTypes } from '../systems/DungeonDamageTypes.js';
import { START_TEAM_RULES, START_TEAM_CLASSES } from '../data/startTeam.js';
import { advanceRivals, recordPlayerClear, recordPlayerRaidKill, getLeaderboard } from '../systems/RivalSystem.js';
import { getDayPlan } from '../systems/DayPlan.js';
import { HERO_TASKS } from '../data/heroTasks.js';
import { resolveHeroTasks, payWages, getDailyWages } from '../systems/HeroTaskSystem.js';
import { startConstruction, payUpkeep, advanceConstruction, getDailyUpkeep, getNextLevel } from '../systems/BuildingSystem.js';
import { getBuilding, BUILD_RULES } from '../data/buildings.js';
import { hireWorker, dismissWorker, setForgeOrder, setBrewRecipe, runWorkshopDay } from '../systems/WorkshopSystem.js';
import { CONSUMABLES, DAILY_OFFER_COUNT, SUPPLY_SLOTS, getConsumable } from '../data/consumables.js';
import { suggestSupplies } from '../systems/SupplyAdvice.js';
import { t } from './Language.js';
import { estimateRunChances } from '../systems/combat/ChanceEstimator.js';
import { RISK_SIMULATION_COUNT } from '../data/riskLevels.js';
import { needsDefeatAnalysis, analyzeRun } from '../systems/combat/DefeatAnalysis.js';
import { Random } from './Random.js';
import { Guild } from '../entities/Guild.js';
import { LootSystem } from '../systems/LootSystem.js';
import { RecruitmentSystem } from '../systems/RecruitmentSystem.js';
import { BALANCING } from '../data/balancing.js';
import { getRarityRank } from '../data/rarities.js';
import { getDungeon } from '../data/dungeons.js';
import { Expedition } from '../entities/Expedition.js';
import { applyRunResults } from '../systems/ExperienceSystem.js';
import { getRaid, RAID_RULES, RAIDS } from '../data/raids.js';
import { getWeekday, getWeek, isRaidDay, isRaidUnlocked, getFightingGroups, checkRaid, getNextEncounterIndex } from '../systems/RaidRules.js';
import { suggestAutoRaid } from '../systems/AutoRaid.js';
import { createEndEvaluation } from '../systems/EndEvaluation.js';
import { simulateRaidRun } from '../systems/combat/CombatSimulator.js';
import { getGroupExtraChestItems } from '../systems/TraitEffects.js';

// Höchstens so viele Helden pro Raid-Gruppe
const RAID_GROUP_SIZE = RAID_RULES.groupSize;

export class Game {
  constructor(seed = Date.now()) {
    this.day = 1;            // der aktuelle Tag (beginnt bei 1). Zählt auch für die Endwertung.
    this.random = new Random(seed);
    this.guild = new Guild();
    this.lootSystem = new LootSystem(this.random);
    this.recruitmentSystem = new RecruitmentSystem(this.random);
    this.listeners = {};
    this.isEndingDay = false; // läuft gerade "Tag beenden"? (dann wird 'changed' erst am Ende gemeldet)

    this.recruitmentSystem.refreshCandidates(this.guild);
    this.refreshDailyOffer();
    this.lastRaidReport = null; // Bericht des letzten Raid-Tags (nur im Speicher, für den Tagesabschluss)
  }

  // ---------- Ereignisse ----------

  on(eventName, callback) {
    if (!this.listeners[eventName]) {
      this.listeners[eventName] = [];
    }
    this.listeners[eventName].push(callback);
  }

  emit(eventName, data) {
    // Während "Tag beenden" läuft, wird die Oberfläche nicht nach jeder kleinen Änderung neu gezeichnet
    // (z.B. einmal pro stehender Gruppe), sondern nur einmal am Ende (siehe endDay).
    if (eventName === 'changed' && this.isEndingDay) {
      return;
    }
    // Bei jeder Änderung neu ausrechnen, ob der Raid heute loszieht (Verletzte, neue Helden, Aufstellung …)
    if (eventName === 'changed') {
      this.refreshRaidToday();
    }
    const callbacks = this.listeners[eventName] || [];
    for (const callback of callbacks) {
      callback(data);
    }
  }

  // ---------- Runden (1 Runde = 1 Tag) ----------

  // Beendet den Tag: Alle geplanten Runs werden ausgekämpft, die anderen Helden erledigen ihre Aufgaben,
  // Verletzte heilen, der Sold wird bezahlt, es kommen neue Bewerber, und der nächste Tag beginnt.
  // Gibt die Berichte der heutigen Runs zurück (in der Reihenfolge, in der sie geplant wurden).
  // Was die Aufgaben und der Sold ergeben haben, steht danach in this.lastDaySummary.
  endDay() {
    this.isEndingDay = true;
    try {
      return this.runEndDay();
    } finally {
      this.isEndingDay = false;
      this.emit('changed'); // jetzt einmal alles neu zeichnen
    }
  }

  // Der eigentliche Ablauf von "Tag beenden" (siehe endDay)
  runEndDay() {
    const endedDay = this.day;
    const goldBefore = this.guild.gold; // für die Bilanz im Tagesabschluss
    this.emit('dayEnding');

    // 0. Wer macht heute was? (vor allem anderen, damit Verletzte von heute nicht noch trainieren)
    const plan = getDayPlan(this.guild);
    const taskEntries = plan.entries.filter((entry) =>
      entry.taskId !== 'dungeon' && entry.taskId !== 'raid' && entry.taskId !== 'injured');
    // Zieht heute der Raid los? (Wer heute fällt, ist danach verletzt: deshalb vorher merken)
    this.refreshRaidToday();
    const raidToday = this.guild.raidPlan.activeToday;

    // 1. Wer schon verletzt war, heilt einen Tag lang.
    //    (Zuerst, damit Helden, die heute fallen, morgen noch verletzt sind.)
    for (const hero of this.guild.heroes) {
      if (hero.healOneDay()) {
        this.emit('heroHealed', hero);
      }
    }

    // 2. Alle Runs von heute auskämpfen, an Raid-Tagen den Raid
    const reports = [];
    for (const expedition of this.guild.expeditions.slice()) {
      reports.push(this.finishExpedition(expedition));
    }
    this.lastRaidReport = raidToday ? this.finishRaid() : null;

    // 3. Aufgaben der anderen Helden (Training, Gold verdienen), danach der Sold für alle
    const taskResults = resolveHeroTasks(this.guild, taskEntries, this.random);
    for (const taskResult of taskResults) {
      if (taskResult.levelsGained > 0) {
        this.emit('heroLevelUp', { hero: this.guild.findHero(taskResult.heroId), newLevel: taskResult.newLevel });
      }
    }
    const wages = payWages(this.guild);
    // Danach der Unterhalt der Gebäude (Helden gehen vor: erst der Sold, dann die Gebäude)
    const upkeep = payUpkeep(this.guild);
    // Die Arbeiter in Schmiede und Alchemielabor arbeiten (nach Sold und Unterhalt: Ihr Lohn kommt zuletzt)
    const workshops = runWorkshopDay(this.guild, this.lootSystem, this.random);
    // Ein Bautag vergeht. Fertig ist ein Gebäude ab morgen nutzbar.
    const finishedBuilding = advanceConstruction(this.guild.hall);
    // Ein Forschungstag im Gildenarchiv. Fertig wirkt die Forschung ab sofort.
    const finishedResearch = advanceResearch(this.guild);

    // 4. Die KI-Gilden sind dran (nach deinen Runs: am selben Abend bist du zuerst)
    const rivalNews = advanceRivals(this.guild, endedDay, this.random);
    // Neuigkeiten des Abends: deine (schon im Ticker) und die der Rivalen
    const news = this.guild.news.filter((entry) => entry.day === endedDay);
    this.lastDaySummary = {
      day: endedDay, tasks: taskResults, wages: wages, upkeep: upkeep, finishedBuilding: finishedBuilding, workshops: workshops,
      finishedResearch: finishedResearch,
      news: news, rivalNews: rivalNews,
      goldChange: this.guild.gold - goldBefore, // Gold-Bilanz des Tages (Beute minus Sold, Unterhalt und Löhne)
    };

    // 5. Der nächste Tag beginnt: neue Bewerber in der Taverne, neues Tagesangebot beim Händler, stehende Gruppen einplanen
    this.day++;
    this.refreshCandidates();
    this.refreshDailyOffer();
    // Die stehenden Gruppen ziehen auch heute los (Verletzte fehlen)
    this.planStandingGroups();
    // Gestrige "Neu:"-Hinweise gelten jetzt als gesehen (jeder steht einen Tag im Aufgaben-Kasten),
    // dann neue Teile des Spiels freischalten (Tutorial, höchstens eins pro Tag)
    for (const unlockId of this.getUnannouncedUnlocks()) {
      this.guild.acknowledgedUnlocks.push(unlockId);
    }
    this.updateUnlocks();

    this.emit('dayEnded', { day: endedDay, reports: reports, summary: this.lastDaySummary, raidReport: this.lastRaidReport });
    return reports;
  }

  refreshCandidates() {
    const candidates = this.recruitmentSystem.refreshCandidates(this.guild);
    this.emit('candidatesRefreshed', candidates);
    this.emit('changed');
  }

  // ---------- Aktionen: Händler & Vorräte (siehe data/consumables.js) ----------

  // Würfelt das Tagesangebot neu: DAILY_OFFER_COUNT verschiedene Waren mit stock 'daily'
  refreshDailyOffer() {
    const remaining = CONSUMABLES.filter((consumable) => consumable.stock === 'daily').map((consumable) => consumable.id);
    const offer = [];
    while (offer.length < DAILY_OFFER_COUNT && remaining.length > 0) {
      const picked = this.random.pick(remaining);
      offer.push(picked);
      remaining.splice(remaining.indexOf(picked), 1);
    }
    this.guild.dailyOffer = offer;
  }

  // Kann man diese Ware heute kaufen? (Grundware immer, sonst nur im Tagesangebot)
  isOnSale(consumableId) {
    const consumable = getConsumable(consumableId);
    return consumable.stock === 'always' || this.guild.dailyOffer.includes(consumableId);
  }

  // Preis einer Ware beim Händler (Forschung "Händlernetz" macht sie billiger)
  getSupplyPrice(consumableId) {
    return Math.round(getConsumable(consumableId).price * (1 + getResearchEffect(this.guild, 'consumablePriceFactor')));
  }

  // Kauft eine Ware in die Vorratskammer. Gibt true zurück, wenn es geklappt hat.
  buySupply(consumableId) {
    if (!this.isOnSale(consumableId)) {
      return false;
    }
    if (!this.guild.spendGold(this.getSupplyPrice(consumableId))) {
      return false;
    }
    this.guild.addSupply(consumableId);
    this.emit('changed');
    return true;
  }

  // Benutzt Verbandszeug (oder eine andere Sofort-Ware) auf einem verletzten Helden
  useSupplyOnHero(consumableId, heroId) {
    const consumable = getConsumable(consumableId);
    const hero = this.guild.findHero(heroId);
    if (consumable.use !== 'instant' || !hero || !hero.isInjured() || this.guild.countSupply(consumableId) === 0) {
      return false;
    }
    this.guild.takeSupply(consumableId);
    hero.injuryDays = Math.max(0, hero.injuryDays - consumable.effects.injuryDays);
    this.emit('changed');
    return true;
  }

  // Ändert die Vorräte einer geplanten Gruppe. Die alten kommen zurück in die Vorratskammer,
  // die neuen werden herausgenommen. Gibt 'ok' oder einen Grund zurück.
  setExpeditionSupplies(expeditionId, supplyIds) {
    const expedition = this.guild.findExpedition(expeditionId);
    if (!expedition) {
      return 'notFound';
    }
    for (const supplyId of expedition.supplies) {
      this.guild.addSupply(supplyId);
    }
    expedition.supplies = [];
    const check = this.takeSuppliesForRun(supplyIds);
    if (check !== 'ok') {
      return check;
    }
    expedition.supplies = supplyIds.slice();
    // Eine stehende Gruppe merkt sich die neuen Vorräte auch für die nächsten Tage
    const group = this.findStandingGroup(expedition.standingGroupId);
    if (group) {
      group.supplies = supplyIds.slice();
    }
    this.emit('changed');
    return 'ok';
  }

  // Nimmt Vorräte für einen Run aus der Vorratskammer. Klappt es nicht ganz, wird nichts genommen.
  takeSuppliesForRun(supplyIds) {
    if (supplyIds.length > SUPPLY_SLOTS) {
      return 'tooManySupplies';
    }
    const needed = {};
    for (const supplyId of supplyIds) {
      if (getConsumable(supplyId).use !== 'run') {
        return 'notForRuns';
      }
      needed[supplyId] = (needed[supplyId] || 0) + 1;
    }
    for (const supplyId in needed) {
      if (this.guild.countSupply(supplyId) < needed[supplyId]) {
        return 'noSupplies';
      }
    }
    for (const supplyId of supplyIds) {
      this.guild.takeSupply(supplyId);
    }
    return 'ok';
  }

  // ---------- Aktionen: Kisten & Items ----------


  // Öffnet eine Kiste. Gibt die Items zurück (seltenstes zuletzt) oder null, wenn keine da ist.
  openBox(boxTypeId) {
    const box = this.guild.takeBox(boxTypeId);
    if (!box) {
      return null;
    }
    const items = box.open(this.lootSystem, this.guild);
    // Raid-Kisten: Die besten Items warten auf die Beuteverteilung (siehe systems/LootCouncil.js).
    // Bekommen darf sie, wer beim letzten Raid-Tag dabei war.
    if (box.getType().isRaidChest) {
      for (const item of items) {
        if (needsDistribution(item)) {
          this.guild.removeItem(item.id);
          this.guild.raidLoot.push({ item: item, eligibleHeroIds: this.guild.lastRaiderIds.slice() });
          item.awaitsDistribution = true; // für die Anzeige beim Öffnen
        }
      }
    }
    // Boss-Items ins Sammelbuch eintragen. Was neu oder besser ist, steht danach am Item (für die Anzeige).
    for (const item of items) {
      const entry = this.guild.collection.record(item);
      item.collectionStatus = entry.status;
      item.completedPage = entry.completedPage;
    }
    // Automatischer Verkauf: Schrott (Weiß und Grau) gleich verkaufen (siehe setAutoJunk).
    // Das Item bleibt in der Liste (für die Anzeige beim Öffnen), item.autoJunked sagt, dass es verkauft wurde.
    if (this.guild.autoJunk === 'sell') {
      const junkIds = items.filter((item) => this.isJunk(item)).map((item) => item.id);
      const result = this.sellItems(junkIds, false);
      for (const item of items) {
        if (junkIds.includes(item.id)) {
          item.autoJunked = 'sell';
        }
      }
      items.autoJunk = { count: result.count, gold: result.gold };
    }
    // Das erste Boss-Item schaltet das Sammelbuch frei
    this.updateUnlocks();
    this.emit('changed');
    return items;
  }

  // ---------- Beuteverteilung im Raid (siehe systems/LootCouncil.js) ----------

  // Wartende Raid-Beute mit allen, die sie wollen: [{ item, wanters: [{ hero, gain }] }]
  getRaidLoot() {
    return this.guild.raidLoot.map((entry) => ({ item: entry.item, wanters: getLootWanters(this.guild, entry) }));
  }

  // Gibt ein Raid-Item einem Helden: Er legt es gleich an und ist motiviert, die anderen gehen leer aus.
  // Gibt 'ok', 'notFound' oder 'cannotEquip' zurück.
  giveRaidLoot(itemId, heroId) {
    const entry = findRaidLoot(this.guild, itemId);
    const hero = this.guild.findHero(heroId);
    if (!entry || !hero) {
      return 'notFound';
    }
    if (!hero.canEquip(entry.item)) {
      return 'cannotEquip';
    }
    const item = takeRaidLoot(this.guild, entry, heroId);
    rewardReceiver(hero);
    this.guild.addItem(item);
    this.equipItemQuietly(heroId, item.id);
    this.emit('changed');
    return 'ok';
  }

  // Legt ein Raid-Item ins Lager (Inventar): Niemand bekommt es, alle, die es wollten, gehen leer aus.
  storeRaidLoot(itemId) {
    const entry = findRaidLoot(this.guild, itemId);
    if (!entry) {
      return false;
    }
    this.guild.addItem(takeRaidLoot(this.guild, entry, null));
    this.emit('changed');
    return true;
  }

  // Verkauft ein Item. Gibt das erhaltene Gold zurück (0, wenn es das Item nicht gibt oder es gesperrt ist).
  sellItem(itemId) {
    const found = this.guild.findItem(itemId);
    if (!found || found.locked) {
      return 0;
    }
    const item = this.guild.removeItem(itemId);
    const gold = item.getSellValue();
    this.guild.addGold(gold);
    this.emit('changed');
    return gold;
  }

  // ---------- Aktionen: Verbessern (siehe data/crafting.js) ----------

  // Verbessert ein Item um eine Stufe (im Inventar oder bei einem Helden angelegt).
  // Gibt 'success', 'failed', 'maxLevel', 'notEnough' oder 'notFound' zurück.
  upgradeItem(itemId) {
    const item = this.guild.findItemAnywhere(itemId);
    if (!item) {
      return 'notFound';
    }
    const result = upgradeItem(this.guild, item, this.random);
    this.emit('changed');
    return result;
  }

  // ---------- Schrott und Massen-Verkauf ----------

  // Ist das Item Schrott? Seltenheit höchstens BALANCING.junkMaxRarity, kein Boss-Item, nicht gesperrt
  isJunk(item) {
    return item.getRarityRank() <= getRarityRank(BALANCING.junkMaxRarity) && !item.bossItemId && !item.locked;
  }

  // Alle Schrott-Items im Inventar
  getJunkItems() {
    return this.guild.inventory.filter((item) => this.isJunk(item));
  }

  // Automatischer Verkauf von Schrott aus neuen Kisten: 'off' oder 'sell'
  setAutoJunk(mode) {
    if (!['off', 'sell'].includes(mode)) {
      return;
    }
    this.guild.autoJunk = mode;
    this.emit('changed');
  }

  // Verkauft mehrere Items auf einmal (gesperrte bleiben). Gibt { count, gold } zurück.
  // emitChange = false: kein 'changed' (wenn der Aufrufer selbst Bescheid gibt)
  sellItems(itemIds, emitChange = true) {
    let count = 0;
    let gold = 0;
    for (const itemId of itemIds) {
      const item = this.guild.findItem(itemId);
      if (!item || item.locked) {
        continue;
      }
      this.guild.removeItem(itemId);
      gold += item.getSellValue();
      count++;
    }
    this.guild.addGold(gold);
    if (emitChange) {
      this.emit('changed');
    }
    return { count: count, gold: gold };
  }

  // Verkauft alle Items einer Seltenheit (z.B. allen Schrott), gesperrte nicht. Gibt das Gold zurück.
  sellAllOfRarity(rarityId) {
    const toSell = this.guild.inventory.filter((item) => item.rarityId === rarityId && !item.locked);
    let gold = 0;
    for (const item of toSell) {
      this.guild.removeItem(item.id);
      gold += item.getSellValue();
    }
    this.guild.addGold(gold);
    this.emit('changed');
    return gold;
  }

  // ---------- Dungeons ----------

  // Ist der Dungeon freigeschaltet? (der erste immer, die anderen nach dem vorigen)
  isDungeonUnlocked(dungeonId) {
    const dungeon = getDungeon(dungeonId);
    return dungeon.unlockAfter === null || this.guild.getClears(dungeon.unlockAfter) > 0;
  }

  // Plant einen Run für heute. Ausgekämpft wird er erst bei "Tag beenden".
  // Gibt 'ok' oder einen Grund zurück:
  // 'locked' (Dungeon gesperrt), 'noHeroes', 'tooMany', 'busy' (ein Held ist heute schon eingeplant),
  // 'injured' (ein Held ist verletzt)
  // supplyIds = mitgenommene Verbrauchsgüter (freiwillig, höchstens SUPPLY_SLOTS)
  startExpedition(dungeonId, heroIds, supplyIds = []) {
    if (!this.isDungeonUnlocked(dungeonId)) {
      return 'locked';
    }
    // An Raid-Tagen gibt es keine Dungeon-Runs (5 Dungeon-Tage, 2 Raid-Tage pro Woche), sobald der Raid offen ist
    if (this.areDungeonsClosedToday()) {
      return 'raidDay';
    }
    if (heroIds.length === 0) {
      return 'noHeroes';
    }
    if (heroIds.length > 5) {
      return 'tooMany';
    }
    for (const heroId of heroIds) {
      const hero = this.guild.findHero(heroId);
      if (!hero || this.guild.isHeroBusy(heroId)) {
        return 'busy';
      }
      if (hero.isInjured()) {
        return 'injured';
      }
    }

    const supplyCheck = this.takeSuppliesForRun(supplyIds);
    if (supplyCheck !== 'ok') {
      return supplyCheck;
    }

    const seed = Math.floor(this.random.next() * 2147483647);
    const expedition = new Expedition(this.guild.nextExpeditionId, dungeonId, heroIds.slice(), seed,
      supplyIds.slice());
    this.guild.nextExpeditionId++;
    this.guild.expeditions.push(expedition);
    this.emit('changed');
    return 'ok';
  }

  // Nimmt einen geplanten Run wieder aus dem Tagesplan. Die Helden sind dann wieder frei.
  cancelExpedition(expeditionId) {
    const expedition = this.guild.findExpedition(expeditionId);
    if (!expedition) {
      return false;
    }
    // Die Vorräte kommen zurück in die Vorratskammer
    for (const supplyId of expedition.supplies) {
      this.guild.addSupply(supplyId);
    }
    this.guild.expeditions = this.guild.expeditions.filter((e) => e.id !== expeditionId);
    this.emit('changed');
    return true;
  }

  // Kämpft einen geplanten Run aus (beim Tagesende): Belohnung verteilen, Bericht schreiben.
  // Die Helden kämpfen so, wie sie jetzt ausgerüstet sind.
  finishExpedition(expedition) {
    const heroes = expedition.getHeroIds().map((heroId) => this.guild.findHero(heroId)).filter((hero) => hero);
    const result = expedition.resolve(heroes, getDungeonResearchBonus(this.guild));
    const dungeon = getDungeon(expedition.dungeonId);
    const success = result.outcome === 'success';

    const report = {
      expeditionId: expedition.id,
      dungeonId: dungeon.id,
      outcome: result.outcome,
      day: this.day,
      heroNames: result.heroes.map((hero) => hero.name),
      fallenNames: result.heroes.filter((hero) => !hero.alive).map((hero) => hero.name),
      gold: 0,
      trashGold: 0,
      supplies: expedition.supplies.slice(), // verbrauchte Vorräte
      chest: null,
      chestBonusItems: 0,   // Extra-Items durch "Glückspilz"
      chestBonusHero: null,
      collectionMinRarity: null, // volle Sammelbuch-Seite: Boss-Item der Kiste mindestens in dieser Seltenheit (z.B. 'epic')
      firstClear: false,
      firstAttempt: this.guild.getAttempts(dungeon.id) === 0, // der erste Versuch in diesem Dungeon? (für "Höhepunkte")
      serverFirst: false,   // als erste Gilde des Servers geschafft?
      // "Woran es lag": Top-Ursachen, Tipp und Hinweise (nur bei Niederlage oder Gefallenen, sonst null)
      analysis: needsDefeatAnalysis(result) ? analyzeRun(result) : null,
      expedition: expedition.toSaveData(), // zum erneuten Ansehen
    };

    this.guild.dungeonAttempts[dungeon.id] = this.guild.getAttempts(dungeon.id) + 1;

    // Kleines Gold für jede besiegte Trash-Gruppe, damit sich auch ein gescheiterter Run lohnt
    for (let i = 0; i < result.encounters.length; i++) {
      if (dungeon.encounters[i].type === 'trash' && result.encounters[i].outcome === 'victory') {
        report.trashGold += dungeon.rewards.trashGold || 0;
      }
    }
    this.guild.addGold(report.trashGold);
    if (success) {
      report.gold = dungeon.rewards.gold;
      report.chest = dungeon.rewards.chest;
      report.firstClear = this.guild.getClears(dungeon.id) === 0;
      // Zum ersten Mal geschafft: in die Rangliste und den Ticker, evtl. Server-First
      if (report.firstClear) {
        this.guild.firstClearDays[dungeon.id] = this.day;
        report.serverFirst = recordPlayerClear(this.guild, dungeon.id, this.day);
      }
      this.guild.addGold(dungeon.rewards.gold);
      // Ein Glückspilz in der Gruppe legt ein Item mehr in die Kiste
      const extraItems = getGroupExtraChestItems(heroes);
      report.chestBonusItems = extraItems.bonus;
      report.chestBonusHero = extraItems.heroName;
      // Items in der Stufe des Dungeons; die Klassen der Gruppe bestimmen, welche Set-Teile bevorzugt kommen
      const groupClassIds = heroes.map((hero) => hero.classId);
      this.guild.addBox(dungeon.rewards.chest, dungeon.level, extraItems.bonus, groupClassIds);
      // Volle Sammelbuch-Seite: Das Boss-Item kommt mindestens in Lila (siehe LootSystem.rollBossItem)
      report.collectionMinRarity = this.guild.collection.getDungeonMinRarity(dungeon.id);
      this.guild.dungeonClears[dungeon.id] = this.guild.getClears(dungeon.id) + 1;
    }

    // "Woran es lag": Ohne Vorräte gescheitert? Dann sagen, was die besten Tränke gebracht hätten
    if (!success && report.analysis && expedition.supplies.length === 0) {
      const note = this.getSupplyNote(heroes, expedition, report.analysis);
      if (note) {
        report.analysis.notes.push(note);
      }
    }

    // Erfahrung für alle gewonnenen Begegnungen, Verletzungen für Gefallene
    report.heroResults = applyRunResults(this.guild, result, dungeon, this.random);

    this.guild.expeditions = this.guild.expeditions.filter((e) => e.id !== expedition.id);
    this.guild.reports.unshift(report);
    this.guild.reports = this.guild.reports.slice(0, BALANCING.keptReports);

    this.emit('expeditionFinished', report);
    for (const heroResult of report.heroResults) {
      if (heroResult.levelsGained > 0) {
        this.emit('heroLevelUp', { hero: this.guild.findHero(heroResult.heroId), newLevel: heroResult.newLevel });
      }
    }
    this.emit('changed');
    return report;
  }

  // Hinweis für "Woran es lag" nach einer Niederlage ohne Vorräte (Tränke-Ratgeber, siehe systems/SupplyAdvice.js):
  // "Ohne Tränke losgezogen. Mit Wutelixier + Steinhaut hätte diese Gruppe etwa 70 % der Runs geschafft." Oder null.
  getSupplyNote(heroes, expedition, analysis) {
    const causeTypes = analysis.causes.map((cause) => cause.type);
    const suggestion = suggestSupplies(this.guild, expedition.dungeonId, causeTypes);
    if (suggestion.length === 0) {
      return null;
    }
    const chances = estimateRunChances({
      heroes, dungeonId: expedition.dungeonId, supplies: suggestion, count: RISK_SIMULATION_COUNT,
      researchBonus: getDungeonResearchBonus(this.guild),
    });
    if (chances.winRate <= 0) {
      return null;
    }
    const names = suggestion.map((id) => getConsumable(id).name).join(' + ');
    return t('logic.supplyNote', { names, chance: Math.round(chances.winRate * 100) });
  }

  // ---------- Aktionen: Helden ----------

  // Sofort neue Bewerber rufen (kostet Gold)
  rerollCandidates() {
    if (!this.guild.spendGold(BALANCING.candidateRerollCost)) {
      return false;
    }
    this.refreshCandidates();
    return true;
  }

  // Gründet die Gilde: Name und die feste Starttruppe (data/startTeam.js).
  // classIds = freiwillig andere Klassen (nur für Tests).
  // Geht nur einmal pro Spielstand. Gibt 'ok' oder 'alreadyFounded' zurück.
  foundGuild(guildName, classIds = START_TEAM_CLASSES) {
    if (this.guild.founded) {
      return 'alreadyFounded';
    }
    const cleanName = (guildName || '').trim().slice(0, START_TEAM_RULES.maxGuildNameLength);
    this.guild.name = cleanName || START_TEAM_RULES.defaultGuildName;
    for (const classId of classIds) {
      const takenNames = this.guild.heroes.map((other) => other.name.split(' ')[0]);
      const hero = this.recruitmentSystem.createHero(this.guild.createHeroId(), classId, START_TEAM_RULES.rarityId, takenNames);
      this.guild.heroes.push(hero);
    }
    this.guild.founded = true;
    this.updateUnlocks();
    this.emit('changed');
    return 'ok';
  }

  hireHero(candidateId) {
    const candidate = this.guild.findCandidate(candidateId);
    if (!candidate) {
      return 'notFound';
    }
    if (!this.guild.hasRoomForHero()) {
      return 'noRoom';
    }
    if (!this.guild.spendGold(candidate.getHireCost())) {
      return 'noGold';
    }
    this.guild.candidates = this.guild.candidates.filter((c) => c.id !== candidateId);
    this.guild.heroes.push(candidate);
    this.emit('changed');
    return 'ok';
  }

  // Entlässt einen Helden. Seine Ausrüstung kommt zurück ins Inventar.
  // Geht auch, wenn er heute mit einer Gruppe losziehen würde: Er verlässt seine Gruppe und den heutigen Run
  // (ein Run ohne Helden fällt aus, eine leere Gruppe löst sich auf) und die Raid-Aufstellung.
  // (Seit es stehende Gruppen gibt, ist fast jeder Held jeden Tag eingeplant; vorher ging Entlassen dann nie.)
  dismissHero(heroId) {
    const hero = this.guild.findHero(heroId);
    if (!hero) {
      return false;
    }
    this.releaseHeroesFromGroups([heroId]);
    this.guild.removeHero(heroId);
    this.guild.raidPlan.removeMissingHeroes(this.guild);
    this.emit('changed');
    return true;
  }

  // Name der stehenden Gruppe eines Helden (oder null), z.B. für "Wirklich entlassen? Verlässt Gruppe A"
  getGroupNameOfHero(heroId) {
    const group = this.guild.standingGroups.find((entry) => entry.heroIds.includes(heroId));
    return group ? group.name : null;
  }

  // Legt ein Item aus dem Inventar an. Das alte Item kommt zurück ins Inventar.
  equipItem(heroId, itemId) {
    if (!this.equipItemQuietly(heroId, itemId)) {
      return false;
    }
    this.emit('changed');
    return true;
  }

  // Wie equipItem, aber ohne 'changed' zu melden. Für Aktionen, die viele Items auf einmal anlegen
  // ("Bestes anlegen", "Alle ausrüsten", "Rückgängig"): Sie melden erst am Ende EINMAL 'changed'.
  // Sonst würde die ganze Oberfläche nach jedem einzelnen Item neu gezeichnet, und das dauert
  // bei vielen Helden und vollem Inventar sehr lange.
  equipItemQuietly(heroId, itemId) {
    const hero = this.guild.findHero(heroId);
    const item = this.guild.findItem(itemId);
    if (!hero || !item || !hero.canEquip(item)) {
      return false;
    }
    this.guild.removeItem(itemId);
    const previousItem = hero.equip(item);
    if (previousItem) {
      this.guild.addItem(previousItem);
      // Was er gerade abgelegt hat, ist für ihn nichts Neues
      markItemSeen(hero, previousItem.getSlot(), previousItem.id);
    }
    return true;
  }

  // Alle Helden nach Position: { tank: [...], healer: [...], melee, ranged, support } (siehe data/groupRules.js)
  getHeroesByPosition() {
    return groupHeroesByPosition(this.guild.heroes);
  }

  // "Was gibt es heute zu tun?": Liste von { id, count, screenId } (siehe systems/DailyTodo.js)
  getDailyTodos() {
    return getDailyTodos(this.guild, this.lastDaySummary);
  }

  // Offene Punkte, die etwas kosten, wenn der Tag jetzt endet (Nachfrage bei "Tag beenden", blockiert nie).
  // riskNotes = Einschätzungen der geplanten Runs aus der Oberfläche: [{ groupName, dungeonId, riskId }] (siehe systems/DailyTodo.js)
  getEndDayWarnings(riskNotes = []) {
    return getEndDayWarnings(this.guild, riskNotes);
  }

  // Wie viele vollständige Gruppen gehen heute noch aus den freien Helden? (siehe systems/GroupCounter.js)
  countPossibleGroups() {
    return countPossibleGroups(this.guild);
  }

  // "Auto-Gruppe": füllt die leeren Plätze mit freien Helden (Tank/Heiler zuerst, dann Konter für bekannte Mechaniken).
  // Gibt die ganze vorgeschlagene Gruppe als Liste von Helden-ids zurück (siehe systems/AutoGroup.js).
  suggestAutoGroup(dungeonId, selectedHeroIds) {
    return suggestAutoGroup(this.guild, dungeonId, selectedHeroIds);
  }

  // Prüft eine Gruppe (Liste von Helden-ids): Pflicht-Positionen besetzt, Gruppe voll? (siehe systems/GroupCounter.js)
  // Konter-Stand einer Gruppe für einen Dungeon: { counters: [{ id, name, covered }], unknownBosses }
  getCounterStatus(dungeonId, heroIds) {
    const heroes = heroIds.map((heroId) => this.guild.findHero(heroId)).filter((hero) => hero);
    return getCounterStatus(this.guild, dungeonId, heroes);
  }

  checkGroup(heroIds) {
    const heroes = heroIds.map((heroId) => this.guild.findHero(heroId)).filter((hero) => hero);
    return checkGroup(heroes);
  }

  // Plätze eines Helden mit neuer, passender Ausrüstung im Inventar (siehe systems/NewGear.js)
  getSlotsWithNewGear(heroId) {
    const hero = this.guild.findHero(heroId);
    return hero ? getSlotsWithNewGear(this.guild, hero) : [];
  }

  // Der Spieler hat die Ausrüstungsliste dieses Platzes geöffnet: Die Markierung verschwindet.
  markEquipSlotSeen(heroId, slot) {
    const hero = this.guild.findHero(heroId);
    if (!hero) {
      return;
    }
    markSlotSeen(this.guild, hero, slot);
    this.emit('changed');
  }

  // Legt für jeden Platz das beste passende Item aus dem Inventar an ("Bestes anlegen").
  // "Bestes" = höchste Summe der Werte, die der Klasse nützen (Hero.getUpgradeValue); Resistenzen zählen nicht.
  // Teile des eigenen Klassen-Sets haben Vorrang, sobald damit ein Set-Bonus entsteht; getragene Teile des eigenen Sets
  // und gesperrte Items (Schloss) bleiben dran. Die Regeln stehen in systems/BestGear.js.
  // Danach gelten alle Plätze als gesehen (keine "neu"-Markierung mehr).
  // Gibt zurück, wie viele Items angelegt wurden. Meldet am Ende einmal 'changed'.
  equipBestItems(heroId) {
    const count = this.equipBestItemsQuietly(heroId);
    this.emit('changed');
    return count;
  }

  // Wie equipBestItems, aber ohne 'changed' zu melden (für mehrere Helden auf einmal, siehe equipBestForGroup)
  equipBestItemsQuietly(heroId) {
    const hero = this.guild.findHero(heroId);
    if (!hero) {
      return 0;
    }
    let count = 0;
    for (const choice of chooseBestItems(this.guild, hero)) {
      if (this.equipItemQuietly(heroId, choice.item.id)) {
        count++;
      }
    }
    // Was jetzt noch im Inventar passt, ist nicht besser: Die Markierung "neu" verschwindet
    for (const slot in hero.equipment) {
      markSlotSeen(this.guild, hero, slot);
    }
    return count;
  }

  // "Alle ausrüsten": Alle Helden bekommen das Beste aus dem Inventar (Regeln wie bei "Bestes anlegen").
  // Wer heute eingeplant ist (Dungeon oder Raid), ist zuerst dran, danach die übrigen nach Level (höchster zuerst).
  // So bekommen die Helden, die heute kämpfen, bei Ringen und gleicher Rüstungsart das Beste.
  // Gibt zurück, wie viele Items insgesamt angelegt wurden.
  equipAllHeroes() {
    return this.equipBestForGroup(this.getEquipOrder());
  }

  // Reihenfolge für "Alle ausrüsten": Liste von Helden-ids (eingeplante zuerst, dann nach Level)
  getEquipOrder() {
    const planned = [];
    for (const expedition of this.guild.expeditions) {
      planned.push(...expedition.getHeroIds());
    }
    const others = this.guild.heroes.filter((hero) => !planned.includes(hero.id) && this.guild.isHeroBusy(hero.id));
    const rest = this.guild.heroes.filter((hero) => !planned.includes(hero.id) && !this.guild.isHeroBusy(hero.id));
    rest.sort((a, b) => b.level - a.level);
    return planned.concat(others.map((hero) => hero.id), rest.map((hero) => hero.id));
  }

  // Merkt sich, was diese Helden gerade tragen: { heldId: { platz: itemId oder null } } (für "Rückgängig")
  getEquipmentSnapshot(heroIds) {
    const snapshot = {};
    for (const heroId of heroIds) {
      const hero = this.guild.findHero(heroId);
      if (!hero) {
        continue;
      }
      snapshot[heroId] = {};
      for (const slot in hero.equipment) {
        snapshot[heroId][slot] = hero.equipment[slot] ? hero.equipment[slot].id : null;
      }
    }
    return snapshot;
  }

  // Stellt die gemerkte Ausrüstung wieder her ("Rückgängig" nach "Bestes anlegen").
  // Items, die es inzwischen nicht mehr im Inventar gibt (verkauft), werden übersprungen.
  restoreEquipment(snapshot) {
    for (const heroId in snapshot) {
      const hero = this.guild.findHero(Number(heroId));
      if (!hero) {
        continue;
      }
      for (const slot in snapshot[heroId]) {
        const wantedId = snapshot[heroId][slot];
        const current = hero.equipment[slot];
        if ((current ? current.id : null) === wantedId) {
          continue;
        }
        // Leise (ohne 'changed'), gemeldet wird einmal am Ende
        if (wantedId === null) {
          this.unequipItemQuietly(hero.id, slot);
        } else if (this.guild.findItem(wantedId)) {
          this.equipItemQuietly(hero.id, wantedId);
        }
      }
    }
    this.emit('changed');
  }

  // Sperrt ein Item oder öffnet das Schloss wieder (im Inventar oder angelegt).
  // Gesperrte Items tauscht "Bestes anlegen" nicht aus, und man kann sie nicht verkaufen.
  // Gibt den neuen Zustand zurück (true = gesperrt) oder null, wenn es das Item nicht gibt.
  toggleItemLock(itemId) {
    const item = this.guild.findItemAnywhere(itemId);
    if (!item) {
      return null;
    }
    item.locked = !item.locked;
    this.emit('changed');
    return item.locked;
  }

  // Rüstet mehrere Helden nacheinander mit dem Besten aus dem Inventar aus (z.B. eine Dungeon-Gruppe).
  // Die Reihenfolge zählt: Wer zuerst dran ist, bekommt bei Ringen und gleicher Rüstungsart das Beste.
  // Gibt zurück, wie viele Items insgesamt angelegt wurden. Meldet erst am Ende einmal 'changed'.
  equipBestForGroup(heroIds) {
    let count = 0;
    for (const heroId of heroIds) {
      count += this.equipBestItemsQuietly(heroId);
    }
    this.emit('changed');
    return count;
  }

  // ---------- Aktionen: Talente (siehe data/talents.js) ----------

  // Wählt ein Talent für einen Helden. Gibt true zurück, wenn es geklappt hat.
  chooseHeroTalent(heroId, talentId) {
    const hero = this.guild.findHero(heroId);
    if (!hero || !hero.chooseTalent(talentId)) {
      return false;
    }
    this.emit('changed');
    return true;
  }

  // Umskillen: Alle Talente des Helden werden zurückgesetzt, das kostet Gold (siehe Hero.getRespecCost).
  // Gibt 'ok' oder einen Grund zurück ('notFound', 'nothingToReset', 'noGold').
  respecHero(heroId) {
    const hero = this.guild.findHero(heroId);
    if (!hero) {
      return 'notFound';
    }
    if (hero.talentIds.length === 0) {
      return 'nothingToReset';
    }
    if (!this.guild.spendGold(hero.getRespecCost())) {
      return 'noGold';
    }
    hero.talentIds = [];
    this.emit('changed');
    return 'ok';
  }

  // ---------- Aktionen: Tagesaufgaben (siehe data/heroTasks.js) ----------

  // Gibt einem Helden eine Aufgabe für die Tage, an denen er nicht kämpft.
  // Gibt 'ok' oder einen Grund zurück ('notFound', 'notChoosable').
  setHeroTask(heroId, taskId) {
    const hero = this.guild.findHero(heroId);
    if (!hero) {
      return 'notFound';
    }
    if (!HERO_TASKS[taskId] || !HERO_TASKS[taskId].choosable) {
      return 'notChoosable';
    }
    hero.task = { taskId: taskId };
    this.emit('changed');
    return 'ok';
  }

  // Schadensarten eines Dungeons (ohne körperlichen Schaden), z.B. für den Dungeonführer
  getDungeonDamageTypes(dungeonId) {
    return getDungeonDamageTypes(dungeonId);
  }

  // Sold, den die Gilde jeden Abend zahlt
  getDailyWages() {
    return getDailyWages(this.guild);
  }

  // ---------- Gildenhalle (siehe data/buildings.js) ----------

  // Beginnt den Bau der nächsten Stufe eines Gebäudes. Gibt 'ok', 'maxLevel', 'busy' oder 'notEnough' zurück.
  buildBuilding(buildingId) {
    const result = startConstruction(this.guild, buildingId);
    if (result === 'ok') {
      this.emit('changed');
    }
    return result;
  }

  // ---------- Gildenarchiv: Forschung (siehe data/research.js und systems/ResearchSystem.js) ----------

  // Startet ein Forschungsprojekt (Gold wird sofort bezahlt). Gibt 'ok' oder einen Grund zurück
  // ('busy', 'done', 'locked', 'notEnough', 'unknown').
  startResearchProject(projectId) {
    const result = startProject(this.guild, projectId);
    if (result === 'ok') {
      this.emit('changed');
    }
    return result;
  }

  // Startet die nächste Meisterschafts-Stufe eines Zweigs. Gibt 'ok', 'busy', 'locked' oder 'notEnough' zurück.
  startResearchMastery(branchId) {
    const result = startMastery(this.guild, branchId);
    if (result === 'ok') {
      this.emit('changed');
    }
    return result;
  }

  // Kampf-Wirkungen der Forschung in Dungeons { damageDone, damageTaken } (z.B. für die Einschätzung)
  getDungeonResearchBonus() {
    return getDungeonResearchBonus(this.guild);
  }

  // Warnung vor einem Bau: Reicht das Gold danach nur noch für wenige Tage Sold und Unterhalt?
  // Gibt { days } zurück (so viele Tage reicht das restliche Gold, mit dem neuen Unterhalt) oder null (alles gut).
  getBuildWarning(buildingId) {
    const nextLevel = getNextLevel(this.guild.hall, buildingId);
    if (!nextLevel) {
      return null;
    }
    const level = this.guild.hall.getLevel(buildingId);
    const currentUpkeep = level > 0 ? getBuilding(buildingId).levels[level - 1].upkeep : 0;
    const dailyCosts = this.getDailyWages() + this.getDailyUpkeep() + nextLevel.upkeep - currentUpkeep;
    const goldAfter = this.guild.gold - nextLevel.cost.gold;
    const days = dailyCosts > 0 ? Math.floor(goldAfter / dailyCosts) : Infinity;
    return days < BUILD_RULES.warnDaysOfCosts ? { days: Math.max(0, days) } : null;
  }

  // Unterhalt aller Gebäude pro Tag
  getDailyUpkeep() {
    return getDailyUpkeep(this.guild.hall);
  }

  // ---------- Aktionen: Werkstätten (siehe systems/WorkshopSystem.js) ----------

  // Heuert einen Arbeiter für die Schmiede oder das Alchemielabor an. Gibt 'ok', 'full' oder 'noGold' zurück.
  hireWorker(buildingId) {
    const result = hireWorker(this.guild, buildingId);
    if (result === 'ok') {
      this.emit('changed');
    }
    return result;
  }

  // Entlässt einen Arbeiter. Gibt 'ok' oder 'none' zurück.
  dismissWorker(buildingId) {
    const result = dismissWorker(this.guild, buildingId);
    if (result === 'ok') {
      this.emit('changed');
    }
    return result;
  }

  // Neue Bestellung für die Schmiede, z.B. { type: 'template', templateId: 'plateHelmet' }.
  // Gibt 'ok', 'locked', 'invalid' oder 'noGold' (Meisterstück) zurück.
  setForgeOrder(order) {
    const result = setForgeOrder(this.guild, order);
    if (result === 'ok') {
      this.emit('changed');
    }
    return result;
  }

  // Welchen Trank brauen die Alchemisten? Gibt 'ok' oder 'locked' zurück.
  setBrewRecipe(recipeId) {
    const result = setBrewRecipe(this.guild, recipeId);
    if (result === 'ok') {
      this.emit('changed');
    }
    return result;
  }

  // ---------- Schrittweises Freischalten (siehe data/unlocks.js) ----------

  // Ist dieser Teil des Spiels schon freigeschaltet? (z.B. 'tavern', 'guildHall')
  isFeatureUnlocked(unlockId) {
    return this.guild.unlockedFeatures.includes(unlockId);
  }

  // Prüft die Bedingungen und schaltet frei, was dran ist. Meldet Neues mit dem Ereignis 'featureUnlocked'.
  updateUnlocks() {
    for (const unlockId of updateUnlocks(this.guild, this.day)) {
      this.emit('featureUnlocked', unlockId);
    }
  }

  // Freischaltungen, deren Hinweis noch nicht angeschaut wurde (für "Was gibt es heute zu tun?")
  getUnannouncedUnlocks() {
    return getUnannouncedUnlocks(this.guild);
  }

  // Der Spieler hat den Hinweis angeschaut: Er verschwindet aus "Was gibt es heute zu tun?"
  acknowledgeUnlock(unlockId) {
    if (!this.guild.acknowledgedUnlocks.includes(unlockId)) {
      this.guild.acknowledgedUnlocks.push(unlockId);
      this.emit('changed');
    }
  }

  // Test-Menü: alles auf einmal freischalten (ohne Hinweise)
  unlockEverything() {
    for (const unlock of UNLOCKS) {
      if (!this.guild.unlockedFeatures.includes(unlock.id)) {
        this.guild.unlockedFeatures.push(unlock.id);
      }
      this.acknowledgeUnlock(unlock.id);
    }
    this.emit('changed');
  }

  // ---------- Stehende Gruppen (siehe systems/StandingGroups.js) ----------

  // Bildet eine stehende Gruppe und plant sie gleich für heute ein. Ab morgen zieht sie jeden Tag von selbst los.
  // Gibt 'ok' oder einen Grund aus startExpedition zurück. Die Helden verlassen dabei ihre bisherige stehende Gruppe.
  // An Raid-Tagen wird die Gruppe nur angelegt und zieht ab dem nächsten Dungeon-Tag los.
  createStandingGroup(dungeonId, heroIds, supplyIds = []) {
    const closedToday = this.areDungeonsClosedToday();
    // Helden aus anderen Gruppen kommen mit (Gruppen-Editor): erst dort herausnehmen, dann einplanen
    if (this.isDungeonUnlocked(dungeonId) && heroIds.length > 0 && heroIds.length <= 5) {
      this.releaseHeroesFromGroups(heroIds);
    }
    if (closedToday) {
      const allThere = heroIds.length > 0 && heroIds.length <= 5 && heroIds.every((heroId) => this.guild.findHero(heroId));
      if (!this.isDungeonUnlocked(dungeonId) || !allThere) {
        return 'invalid';
      }
    } else {
      const result = this.startExpedition(dungeonId, heroIds, supplyIds);
      if (result !== 'ok') {
        return result;
      }
    }
    for (const other of this.guild.standingGroups) {
      other.heroIds = other.heroIds.filter((heroId) => !heroIds.includes(heroId));
    }
    this.guild.standingGroups = this.guild.standingGroups.filter((other) => other.heroIds.length > 0);
    const group = new StandingGroup(this.guild.nextStandingGroupId, getFreeGroupName(this.guild), dungeonId,
      heroIds.slice(), supplyIds.slice());
    group.nameIndex = GROUP_NAMES.indexOf(group.name);
    this.guild.nextStandingGroupId++;
    this.guild.standingGroups.push(group);
    if (!closedToday) {
      const expedition = this.guild.expeditions[this.guild.expeditions.length - 1];
      expedition.standingGroupId = group.id;
    }
    this.emit('changed');
    return 'ok';
  }

  findStandingGroup(groupId) {
    return this.guild.standingGroups.find((group) => group.id === groupId) || null;
  }

  // Der heutige Run einer stehenden Gruppe (null, wenn sie heute aussetzt)
  getTodaysExpedition(groupId) {
    return this.guild.expeditions.find((expedition) => expedition.standingGroupId === groupId) || null;
  }

  // Plant eine stehende Gruppe für heute ein, mit allen Mitgliedern, die heute können (nicht verletzt, nicht schon eingeplant),
  // und den gewohnten Vorräten, soweit da. Gibt true zurück, wenn sie heute loszieht.
  // withSubstitutes = true: Für verletzte Mitglieder springt gleich freier Ersatz derselben Position ein
  // (beim Einplanen von Hand, z.B. "Wieder einplanen"; morgens macht planStandingGroups das erst, wenn alle Gruppen stehen).
  planStandingGroup(groupId, withSubstitutes = true) {
    const group = this.findStandingGroup(groupId);
    if (!group || this.getTodaysExpedition(groupId) || !this.isDungeonUnlocked(group.dungeonId)) {
      return false;
    }
    const heroIds = group.heroIds.filter((heroId) => {
      const hero = this.guild.findHero(heroId);
      return hero && !hero.isInjured() && !this.guild.isHeroBusy(heroId);
    });
    if (heroIds.length === 0) {
      return false;
    }
    const supplies = getAvailableSupplies(this.guild, group.supplies);
    if (this.startExpedition(group.dungeonId, heroIds, supplies) !== 'ok') {
      return false;
    }
    this.guild.expeditions[this.guild.expeditions.length - 1].standingGroupId = group.id;
    group.skipReason = null;
    if (withSubstitutes) {
      this.fillSubstitutes(groupId);
    }
    return true;
  }

  // Jeden Morgen: alle stehenden Gruppen einplanen. Entlassene Helden fallen vorher aus ihrer Gruppe,
  // leere Gruppen lösen sich auf.
  // An Raid-Tagen (sobald der Raid offen ist) ziehen sie nicht los.
  // Ablauf (Paket W1 "Gruppen-Sicherheit"):
  //   1. Alle Gruppen mit ihren eigenen Mitgliedern einplanen (so nimmt keine Gruppe einer anderen die Leute weg)
  //   2. Für verletzte Mitglieder springt freier Ersatz derselben Position ein
  //   3. Ist eine Gruppe danach nicht sicher (Tank/Heiler fehlt, zu wenige Helden, siehe GROUP_SAFETY),
  //      setzt sie heute von selbst aus. Den Grund merkt sie sich in skipReason (für den Aufgaben-Kasten).
  planStandingGroups() {
    for (const group of this.guild.standingGroups) {
      group.heroIds = group.heroIds.filter((heroId) => this.guild.findHero(heroId));
      group.skipReason = null;
    }
    this.guild.standingGroups = this.guild.standingGroups.filter((group) => group.heroIds.length > 0);
    if (this.areDungeonsClosedToday()) {
      return;
    }
    // 1. Einplanen
    for (const group of this.guild.standingGroups) {
      this.planStandingGroup(group.id, false);
    }
    // 2. Ersatz
    for (const group of this.guild.standingGroups) {
      this.fillSubstitutes(group.id);
    }
    // 3. Sicherheits-Prüfung
    for (const group of this.guild.standingGroups) {
      if (!this.isDungeonUnlocked(group.dungeonId)) {
        continue;
      }
      const expedition = this.getTodaysExpedition(group.id);
      const heroIds = expedition ? expedition.getHeroIds() : [];
      const problem = getSafetyProblem(this.guild, group, heroIds);
      if (problem) {
        this.skipStandingGroupToday(group.id);
        group.skipReason = problem;
      }
    }
  }

  // Wer fehlt heute in der Gruppe? [{ hero, positionId }] (verletzte Mitglieder)
  getMissingMembers(groupId) {
    const group = this.findStandingGroup(groupId);
    return group ? getMissingMembers(this.guild, group) : [];
  }

  // Wer würde als Nächstes als Ersatz einspringen? Gibt einen freien Helden derselben Position
  // wie ein noch nicht ersetztes fehlendes Mitglied zurück, sonst null. Ändert nichts.
  findNextSubstitute(groupId) {
    const expedition = this.getTodaysExpedition(groupId);
    if (!expedition || expedition.heroIds.length >= 5) {
      return null;
    }
    const group = this.findStandingGroup(groupId);
    // Wer heute schon als Ersatz dabei ist (nicht in der Gruppe), zählt pro Position
    const substitutesByPosition = {};
    for (const heroId of expedition.heroIds) {
      if (!group.heroIds.includes(heroId)) {
        const positionId = getPositionId(this.guild.findHero(heroId).getClass());
        substitutesByPosition[positionId] = (substitutesByPosition[positionId] || 0) + 1;
      }
    }
    for (const missing of this.getMissingMembers(groupId)) {
      // Für dieses fehlende Mitglied springt schon jemand ein? Dann das nächste fehlende
      if (substitutesByPosition[missing.positionId] > 0) {
        substitutesByPosition[missing.positionId]--;
        continue;
      }
      const substitute = findSubstitute(this.guild, missing.positionId);
      if (substitute) {
        return substitute;
      }
    }
    return null;
  }

  // "Ersatz einsetzen": Für ein fehlendes Mitglied springt heute ein freier Held derselben Position ein.
  // Nur für heute, die Gruppe selbst bleibt gleich. Gibt den Ersatz-Helden zurück oder null.
  addSubstitute(groupId) {
    const substitute = this.findNextSubstitute(groupId);
    if (!substitute) {
      return null;
    }
    this.getTodaysExpedition(groupId).heroIds.push(substitute.id);
    this.emit('changed');
    return substitute;
  }

  // Setzt so viel Ersatz ein, wie es gibt (einen nach dem anderen). Gibt die Zahl der Ersatz-Helden zurück.
  fillSubstitutes(groupId) {
    let count = 0;
    while (this.addSubstitute(groupId)) {
      count++;
    }
    return count;
  }

  // Heute aussetzen: Der heutige Run der Gruppe fällt aus, morgen zieht sie wieder los.
  skipStandingGroupToday(groupId) {
    const expedition = this.getTodaysExpedition(groupId);
    return expedition ? this.cancelExpedition(expedition.id) : false;
  }

  // Verlegen: Die stehende Gruppe zieht ab jetzt in einen anderen Dungeon (Mitglieder und Vorräte bleiben).
  // Der heutige Run wird gleich auf den neuen Dungeon umgeplant. Gibt 'ok', 'locked' oder 'invalid' zurück.
  moveStandingGroup(groupId, dungeonId) {
    const group = this.findStandingGroup(groupId);
    if (!group || group.dungeonId === dungeonId) {
      return 'invalid';
    }
    if (!this.isDungeonUnlocked(dungeonId)) {
      return 'locked';
    }
    const wasPlanned = this.getTodaysExpedition(groupId) !== null;
    this.skipStandingGroupToday(groupId);
    group.dungeonId = dungeonId;
    if (wasPlanned && !this.areDungeonsClosedToday()) {
      this.planStandingGroup(groupId);
    }
    this.emit('changed');
    return 'ok';
  }

  // Bearbeiten: Ziel, Mitglieder und Vorräte einer stehenden Gruppe auf einmal ändern (Gruppen-Editor).
  // changes = { dungeonId, heroIds, supplies } (alle Angaben nötig).
  // Neue Mitglieder verlassen ihre bisherige stehende Gruppe (wie beim Bilden). Der heutige Run wird mit den
  // neuen Angaben neu eingeplant, wenn die Gruppe heute losgezogen wäre oder nur von selbst ausgesetzt hat
  // (z.B. Tank verletzt: Wer einen neuen Tank einsetzt, will, dass sie heute loszieht).
  // Hat der Spieler sie bewusst "heute aussetzen" lassen, bleibt es dabei.
  // Gibt 'ok', 'locked' (Dungeon noch gesperrt) oder 'invalid' (Gruppe fehlt, 0 oder mehr als 5 Helden) zurück.
  updateStandingGroup(groupId, changes) {
    const group = this.findStandingGroup(groupId);
    const heroIds = changes.heroIds || [];
    if (!group || heroIds.length === 0 || heroIds.length > 5 || !heroIds.every((heroId) => this.guild.findHero(heroId))) {
      return 'invalid';
    }
    if (!this.isDungeonUnlocked(changes.dungeonId)) {
      return 'locked';
    }
    const shouldPlan = this.getTodaysExpedition(groupId) !== null || group.skipReason !== null;
    this.skipStandingGroupToday(groupId);
    this.releaseHeroesFromGroups(heroIds, groupId);
    group.dungeonId = changes.dungeonId;
    group.heroIds = heroIds.slice();
    group.supplies = (changes.supplies || []).slice();
    group.skipReason = null;
    if (shouldPlan && !this.areDungeonsClosedToday()) {
      this.planStandingGroup(groupId);
    }
    this.emit('changed');
    return 'ok';
  }

  // Ein Held gehört immer nur zu einer Gruppe: Nimmt diese Helden aus allen anderen stehenden Gruppen
  // (und aus deren heutigem Run) heraus. Gruppen, die dadurch leer werden, lösen sich auf; ein heutiger Run
  // ohne Helden fällt aus. exceptGroupId = diese Gruppe bleibt unberührt (oder null).
  releaseHeroesFromGroups(heroIds, exceptGroupId = null) {
    for (const other of this.guild.standingGroups) {
      if (other.id === exceptGroupId || !other.heroIds.some((heroId) => heroIds.includes(heroId))) {
        continue;
      }
      other.heroIds = other.heroIds.filter((heroId) => !heroIds.includes(heroId));
      const otherRun = this.getTodaysExpedition(other.id);
      if (otherRun) {
        otherRun.heroIds = otherRun.heroIds.filter((heroId) => !heroIds.includes(heroId));
      }
    }
    // Heutige Runs, in denen diese Helden stecken (ohne stehende Gruppe oder als Ersatz): Helden heraus
    for (const expedition of this.guild.expeditions) {
      if (expedition.standingGroupId === exceptGroupId && exceptGroupId !== null) {
        continue;
      }
      expedition.heroIds = expedition.heroIds.filter((heroId) => !heroIds.includes(heroId));
    }
    for (const expedition of this.guild.expeditions.slice()) {
      if (expedition.getHeroIds().length === 0) {
        this.cancelExpedition(expedition.id);
      }
    }
    this.guild.standingGroups = this.guild.standingGroups.filter((other) => other.id === exceptGroupId || other.heroIds.length > 0);
  }

  // Auflösen: Die Gruppe gibt es nicht mehr, ihr heutiger Run fällt aus.
  disbandStandingGroup(groupId) {
    this.skipStandingGroupToday(groupId);
    this.guild.standingGroups = this.guild.standingGroups.filter((group) => group.id !== groupId);
    this.emit('changed');
  }

  // Alle Titel, die die Gilde tragen darf: aus vollen Sammelbuch-Seiten und aus eigenen Server-Firsts
  getAvailableTitles() {
    return this.guild.collection.getUnlockedTitles().concat(this.guild.earnedTitles);
  }

  // Wählt einen Gildentitel (null = keinen Titel tragen)
  selectGuildTitle(title) {
    if (title !== null && !this.getAvailableTitles().includes(title)) {
      return false;
    }
    this.guild.selectedTitle = title;
    this.emit('changed');
    return true;
  }

  // Rangliste aller Gilden (siehe systems/RivalSystem.js)
  getLeaderboard() {
    return getLeaderboard(this.guild);
  }

  // Nimmt ein Item ab und legt es ins Inventar
  unequipItem(heroId, slot) {
    if (!this.unequipItemQuietly(heroId, slot)) {
      return false;
    }
    this.emit('changed');
    return true;
  }

  // Wie unequipItem, aber ohne 'changed' zu melden (für "Rückgängig", siehe restoreEquipment)
  unequipItemQuietly(heroId, slot) {
    const hero = this.guild.findHero(heroId);
    if (!hero) {
      return false;
    }
    const item = hero.unequip(slot);
    if (!item) {
      return false;
    }
    this.guild.addItem(item);
    markItemSeen(hero, slot, item.id);
    return true;
  }

  // ---------- Speichern ----------

  // ---------- Raid (siehe data/raids.js, systems/RaidRules.js, entities/RaidPlan.js) ----------

  // Der gewählte Raid (in den es an Raid-Tagen geht)
  getRaid() {
    return getRaid(this.guild.raidPlan.selectedRaidId);
  }

  // Alle offenen Raids (Raid 2 öffnet nach dem ersten vollständigen Sieg in Raid 1)
  getUnlockedRaids() {
    return RAIDS.filter((raid) => isRaidUnlocked(this.guild, raid));
  }

  // Wählt, in welchen Raid es an Raid-Tagen geht. Gibt 'ok' oder 'locked' zurück.
  selectRaid(raidId) {
    if (!isRaidUnlocked(this.guild, getRaid(raidId))) {
      return 'locked';
    }
    this.guild.raidPlan.selectedRaidId = raidId;
    this.emit('changed');
    return 'ok';
  }

  // Wochentag (1 bis 7) und Woche des heutigen Tages
  getWeekday() {
    return getWeekday(this.day);
  }

  getWeek() {
    return getWeek(this.day);
  }

  isRaidDayToday() {
    return isRaidDay(this.day);
  }

  // Ist der gewählte Raid offen?
  isRaidUnlocked() {
    return isRaidUnlocked(this.guild, this.getRaid());
  }

  // Heute keine Dungeons? Erst wenn der erste Raid offen ist, werden die Raid-Tage zu reinen Raid-Tagen.
  // Vorher sind alle 7 Tage Dungeon-Tage.
  areDungeonsClosedToday() {
    return this.isRaidDayToday() && isRaidUnlocked(this.guild, RAIDS[0]);
  }

  // Reicht die Raid-Aufstellung? { ok, heroCount, tanks, healers, problems }
  checkRaid() {
    return checkRaid(this.guild, this.guild.raidPlan);
  }

  // Die in dieser Woche schon besiegten Bosse eines Raids (Wochen-Sperre; ohne Angabe: der gewählte Raid)
  getDefeatedRaidBossIds(raidId = this.guild.raidPlan.selectedRaidId) {
    return this.guild.raidPlan.getDefeatedBossIds(raidId, this.getWeek());
  }

  // Ab welcher Begegnung geht es diese Woche weiter? (null = alle Bosse dieser Woche besiegt)
  getNextRaidEncounterIndex() {
    return getNextEncounterIndex(this.getRaid(), this.getDefeatedRaidBossIds());
  }

  // Zieht der Raid heute los? Raid-Tag, Raid offen, noch Bosse übrig, nicht ausgesetzt,
  // heute noch nicht geraidet und die Aufstellung reicht. Das Ergebnis steht danach in raidPlan.activeToday.
  refreshRaidToday() {
    const plan = this.guild.raidPlan;
    plan.removeMissingHeroes(this.guild);
    const wouldRaid = this.areDungeonsClosedToday() && this.isRaidUnlocked() && this.getNextRaidEncounterIndex() !== null &&
      plan.skippedDay !== this.day && plan.lastFoughtDay !== this.day;
    const ready = this.checkRaid().ok;
    plan.activeToday = wouldRaid && ready;
    plan.notReadyToday = wouldRaid && !ready;
    plan.dungeonsClosedToday = this.areDungeonsClosedToday();
    return plan.activeToday;
  }

  // Stellt die Raid-Gruppen ein: groups = 4 Listen mit Helden-ids (je höchstens 5, jeder Held nur einmal).
  // Gibt 'ok' oder 'invalid' zurück.
  setRaidGroups(groups) {
    const plan = this.guild.raidPlan;
    const seen = [];
    if (groups.length !== plan.groups.length) {
      return 'invalid';
    }
    for (const group of groups) {
      if (group.length > RAID_GROUP_SIZE) {
        return 'invalid';
      }
      for (const heroId of group) {
        if (!this.guild.findHero(heroId) || seen.includes(heroId)) {
          return 'invalid';
        }
        seen.push(heroId);
      }
    }
    plan.groups = groups.map((group) => group.slice());
    this.emit('changed');
    return 'ok';
  }

  // "Auto-Raid": stellt den Raid aus den einsatzbereiten Helden zusammen (siehe systems/AutoRaid.js)
  applyAutoRaid() {
    return this.setRaidGroups(suggestAutoRaid(this.guild));
  }

  // Setzt einen Helden in eine Raid-Gruppe (aus einer anderen Gruppe oder neu dazu).
  // Ist die Gruppe voll, tauscht er mit target (Helden-id in der Zielgruppe) bzw. es geht nicht.
  // Gibt 'ok', 'full' oder 'invalid' zurück.
  moveRaidHero(heroId, groupIndex, swapWithHeroId = null) {
    const plan = this.guild.raidPlan;
    if (!this.guild.findHero(heroId) || groupIndex < 0 || groupIndex >= plan.groups.length) {
      return 'invalid';
    }
    const groups = plan.groups.map((group) => group.slice());
    const fromIndex = plan.getGroupIndexOf(heroId);
    if (fromIndex === groupIndex) {
      return 'ok';
    }
    const target = groups[groupIndex];
    if (swapWithHeroId !== null && target.includes(swapWithHeroId)) {
      // Tauschen: Der andere geht dorthin, wo dieser Held herkommt (oder aus dem Raid, wenn er neu dazukommt)
      target.splice(target.indexOf(swapWithHeroId), 1);
      if (fromIndex !== -1) {
        groups[fromIndex].push(swapWithHeroId);
      }
    } else if (target.length >= RAID_GROUP_SIZE) {
      return 'full';
    }
    if (fromIndex !== -1) {
      groups[fromIndex].splice(groups[fromIndex].indexOf(heroId), 1);
    }
    target.push(heroId);
    return this.setRaidGroups(groups);
  }

  // Nimmt einen Helden aus der Raid-Aufstellung
  removeRaidHero(heroId) {
    const groups = this.guild.raidPlan.groups.map((group) => group.filter((id) => id !== heroId));
    return this.setRaidGroups(groups);
  }

  // Heute nicht raiden bzw. doch wieder raiden
  skipRaidToday() {
    this.guild.raidPlan.skippedDay = this.day;
    this.emit('changed');
  }

  planRaidToday() {
    if (this.guild.raidPlan.skippedDay === this.day) {
      this.guild.raidPlan.skippedDay = 0;
    }
    this.emit('changed');
  }

  // Kämpft den Raid des Tages aus: ab dem nächsten Boss der Woche bis zum ersten Wipe.
  // Besiegte Bosse sind bis Wochenende gesperrt. Gold für Bosse und Trash, EP und Verletzungen wie im Dungeon.
  // Gibt den Bericht zurück: { raidId, day, outcome, startIndex, result (zum Abspielen), defeatedBossIds,
  //                            gold, heroResults, heroNames, fallenNames }
  finishRaid() {
    const raid = this.getRaid();
    const plan = this.guild.raidPlan;
    const startIndex = this.getNextRaidEncounterIndex();
    const groups = getFightingGroups(this.guild, plan);
    const seed = Math.floor(this.random.next() * 2147483647);
    // Wer heute im Raid kämpft, darf die Beute der heutigen Raid-Kisten bekommen (Beuteverteilung)
    this.guild.lastRaiderIds = groups.flat().map((hero) => hero.id);
    // Raid-Entschlossenheit: Stapel gegen Bosse, an denen der Raid schon gewipet ist (siehe RaidPlan)
    const result = simulateRaidRun({ groups: groups, raidId: raid.id, startIndex: startIndex, seed: seed, recordLog: true,
      determination: plan.determination, researchBonus: getRaidResearchBonus(this.guild) });

    const report = {
      raidId: raid.id,
      day: this.day,
      outcome: result.outcome,
      startIndex: startIndex,
      result: result,
      groups: groups.map((group) => group.map((hero) => hero.id)),
      defeatedBossIds: [],
      chests: [],           // Raid-Kisten (eine pro besiegtem Boss)
      serverFirstBossIds: [], // heute als erste Gilde des Servers besiegte Raid-Bosse
      raidCleared: false,   // alle Bosse des Raids heute geschafft?
      firstRaidClear: false, // zum ersten Mal ganz geschafft?
      unlockedRaidId: null, // dadurch neu geöffneter Raid
      endbossDefeated: false, // der Endboss des Spiels ist zum ersten Mal besiegt
      // Schleier der Nacht (nur Raids mit veil): so viele Helden kämpften ohne volles Klassen-Set
      veilHeroes: raid.veil ? groups.flat().filter((hero) => hero.getMissingSetPieces() > 0).length : 0,
      gold: 0,
      heroNames: result.heroes.map((hero) => hero.name),
      fallenNames: result.heroes.filter((hero) => !hero.alive).map((hero) => hero.name),
      heroResults: [],
      // Raid-Entschlossenheit nach einem Wipe am Boss: { bossId, stacks } (sonst null)
      determinationGained: null,
    };
    // Die Motivation durch ein Raid-Item gilt für genau einen Raid-Tag
    for (const hero of groups.flat()) {
      hero.lootMotivated = false;
    }
    result.encounters.forEach((encounterResult, offset) => {
      const encounter = raid.encounters[startIndex + offset];
      if (encounterResult.outcome !== 'victory') {
        // Wipe an einem Boss: Der Raid ist gegen ihn beim nächsten Mal entschlossener
        if (encounter.type === 'boss') {
          report.determinationGained = { bossId: encounter.bossId, stacks: plan.addDetermination(encounter.bossId) };
        }
        return;
      }
      if (encounter.type === 'boss') {
        plan.resetDetermination(encounter.bossId);
        plan.markBossDefeated(raid.id, encounter.bossId, this.getWeek());
        // Zum ersten Mal besiegt: in den Ticker, evtl. Server-First (Raid-Rennen)
        if (plan.bossKillDays[encounter.bossId] === undefined) {
          plan.bossKillDays[encounter.bossId] = this.day;
          if (recordPlayerRaidKill(this.guild, encounter.bossId, this.day)) {
            report.serverFirstBossIds.push(encounter.bossId);
          }
        }
        report.defeatedBossIds.push(encounter.bossId);
        report.gold += raid.bossGold;
        // Eine Raid-Kiste pro besiegtem Boss (Items in der Stufe des Raids)
        this.guild.addBox(encounter.chest, raid.level);
        report.chests.push(encounter.chest);
      } else {
        report.gold += raid.trashGold;
      }
    });
    // Ganz geschafft (letzter Boss besiegt)? Beim ersten Mal öffnet sich evtl. der nächste Raid,
    // und beim letzten Raid ist der Endboss besiegt (Endauswertung, siehe EndEvaluation.js)
    if (result.outcome === 'success') {
      const firstClear = plan.getClears(raid.id) === 0;
      plan.recordClear(raid.id, this.day);
      report.raidCleared = true;
      report.firstRaidClear = firstClear;
      if (firstClear) {
        const nextRaid = RAIDS.find((entry) => entry.unlockAfterRaid === raid.id);
        report.unlockedRaidId = nextRaid ? nextRaid.id : null;
        report.endbossDefeated = Boolean(raid.isFinal);
      }
    }
    // Der Endboss ist zum ersten Mal gefallen: Endauswertung (danach darf man weiterspielen)
    if (report.endbossDefeated && this.guild.endEvaluation === null) {
      this.guild.endEvaluation = createEndEvaluation(this.guild, this.day);
      this.emit('gameWon', this.guild.endEvaluation);
    }

    this.guild.addGold(report.gold);
    plan.lastFoughtDay = this.day;

    // EP für gewonnene Begegnungen, Verletzungen für Gefallene (wie im Dungeon, ab der heutigen ersten Begegnung)
    const foughtPart = { level: raid.level, encounters: raid.encounters.slice(startIndex) };
    report.heroResults = applyRunResults(this.guild, result, foughtPart, this.random);

    this.emit('raidFinished', report);
    for (const heroResult of report.heroResults) {
      if (heroResult.levelsGained > 0) {
        this.emit('heroLevelUp', { hero: this.guild.findHero(heroResult.heroId), newLevel: heroResult.newLevel });
      }
    }
    this.emit('changed');
    return report;
  }

  toSaveData() {
    return {
      day: this.day,
      randomState: this.random.state,
      guild: this.guild.toSaveData(),
    };
  }

  static fromSaveData(data) {
    const game = new Game();
    game.day = data.day || getDayFromOldClock(data.clock);
    game.random.state = data.randomState;
    game.guild = Guild.fromSaveData(data.guild);
    // Alte Spielstände haben noch keine Bewerber
    if (game.guild.candidates.length === 0) {
      game.recruitmentSystem.refreshCandidates(game.guild);
    }
    // Item-Namen in der aktuellen Sprache neu bauen (falls seit dem Speichern die Sprache gewechselt hat)
    for (const item of game.guild.getAllItems()) {
      item.name = getItemName(item);
    }
    for (const entry of game.guild.raidLoot) {
      entry.item.name = getItemName(entry.item);
    }
    // Ebenso die Namen der stehenden Gruppen ("Gruppe A" ↔ "Group A")
    for (const group of game.guild.standingGroups) {
      if (group.nameIndex >= 0) {
        group.name = GROUP_NAMES[group.nameIndex];
      }
    }
    return game;
  }
}

// Alte Spielstände (Echtzeit) hatten eine Spieluhr statt eines Tageszählers.
// 1 Spielsekunde war 1 Spielminute, ein Tag also 1440 Spielsekunden.
function getDayFromOldClock(clockData) {
  if (!clockData) {
    return 1;
  }
  return Math.floor(clockData.totalGameSeconds / 1440) + 1;
}
