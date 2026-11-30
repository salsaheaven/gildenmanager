// ============================================================
// COMBATSIMULATOR – spielt Kämpfe Runde für Runde durch
//
// Ablauf jeder Runde:
//   1. Rundenanfang: Abklingzeiten, Mana, Gift/Flüche, Effekte laufen ab, evtl. Rückzug beginnen
//   2. Alle Helden handeln (in der Reihenfolge der Gruppe). Mit Beschleunigung handelt ein Held zweimal.
//   3. Begleiter handeln (z.B. der Wolf des Jägers)
//   4. Alle Gegner handeln (Diener/Trash, dann Boss)
// Ein Kampf endet, wenn die Gegner besiegt sind, alle Helden gefallen sind,
// der Rückzug geschafft ist oder die maximale Rundenzahl erreicht ist.
//
// Einstiege:
//   simulateBattle   = ein einzelner Bosskampf mit frischen Helden (Kampf-Labor)
//   simulateRaid     = ein Raid-Bosskampf: 4 Gruppen à 5 Helden gegen einen Raid-Boss
//   simulateRaidRun  = ein Raid-Tag: ab einer Begegnung Trash und Bosse nacheinander, bis zum ersten Wipe
//   simulateRun      = ein ganzer Dungeon-Run: Begegnungen nacheinander, Leben und Mana gehen mit
//   runEncounter     = eine Begegnung mit bereits vorhandenen Kämpfern (wird von beiden benutzt)
//
// Gleicher Seed = gleicher Kampf. So lassen sich Kämpfe wiederholen und testen.
// ============================================================

import { t } from '../../core/Language.js';
import { getDefenseConstant } from '../../data/scaling.js';
import { Random } from '../../core/Random.js';
import { Combatant } from './Combatant.js';
import { Battle, scaleEnemyStats } from './Battle.js';
import { chooseAbility } from './HeroAI.js';
import { takeEnemyTurn, logSavedByTalent } from './EnemyAI.js';
import { applyGroupAuras } from './OrderSettings.js';
import { getCounterPoints, findCounterEffect } from './CounterPoints.js';
import { useAbility, useBasicAttack, heroDealsDamage } from './AbilityEffects.js';
import { ABILITIES } from '../../data/abilities.js';
import { COMBAT_RULES } from '../../data/combatRules.js';
import { getBoss, MINIONS } from '../../data/enemies.js';
import { getHeroClass } from '../../data/heroClasses.js';
import { getDungeon } from '../../data/dungeons.js';
import { getRaid, RAID_RULES } from '../../data/raids.js';
import { getRetreatRule } from '../../data/retreatRules.js';
import { TASK_RULES } from '../../data/heroTasks.js';
import { combineSupplyEffects, applySupplyEffects, applyManaAtStart, applyRestHealth, drinkEmergencyPotions } from './SupplyEffects.js';

// Macht aus einem Helden (entities/Hero.js) einen Kämpfer
// Talente mit Werte-Bonus (z.B. +20 % Leben) wirken hier auf die Werte.
// groupIndex = Nummer der Raid-Gruppe (0 bis 3), im Dungeon immer 0
export function createHeroCombatant(hero, groupIndex = 0) {
  const heroClass = hero.getClass();
  const settings = hero.getOrderSettings();
  const stats = { ...hero.getStats() };
  for (const statName in settings.statBonus) {
    stats[statName] = Math.round((stats[statName] || 0) * (1 + settings.statBonus[statName]));
  }
  return new Combatant({
    id: 'hero-' + hero.id,
    heroId: hero.id,
    classId: hero.classId,
    name: hero.name,
    side: 'hero',
    row: heroClass.row,
    stats: stats,
    resistances: hero.getResistances(),
    abilityIds: heroClass.abilities,
    basicAttack: heroClass.basicAttack,
    orderSettings: settings,
    passive: heroClass.passive,
    groupIndex: groupIndex,
  });
}

export function createBossCombatant(bossData, level = 1) {
  return new Combatant({
    id: 'boss',
    name: bossData.name,
    side: 'enemy',
    stats: scaleEnemyStats(bossData.stats, level),
    bossData: bossData,
  });
}

// ---------- Einstiege ----------

// Ein einzelner Bosskampf. options = { heroes: Hero-Liste, bossId, seed, recordLog,
//                                      enemyLevel (Stufe des Bosses, Standard 1) }
export function simulateBattle(options) {
  const random = new Random(options.seed);
  const heroes = options.heroes.map((hero) => createHeroCombatant(hero));
  applyGroupAuras(heroes);
  return runEncounter(heroes, { type: 'boss', bossId: options.bossId }, random, options.recordLog, {},
    options.enemyLevel || 1);
}

// Schleier der Nacht (veil in data/raids.js): Pro fehlendem Teil des eigenen Klassen-Sets macht der Held
// weniger Schaden und nimmt mehr. raid = Raid-Daten (oder null), combatant = Kämpfer, hero = Hero-Objekt dazu.
function applyRaidVeil(combatant, hero, raid) {
  if (!raid || !raid.veil) {
    return;
  }
  const missing = hero.getMissingSetPieces();
  combatant.orderSettings.veilMissingPieces = missing;
  combatant.orderSettings.damageDone += missing * raid.veil.perMissingPiece.damageDone;
  combatant.orderSettings.damageTaken += missing * raid.veil.perMissingPiece.damageTaken;
}

// Ein Raid-Bosskampf. options = { groups: [[Hero, …], …] (bis zu 4 Gruppen à 5), bossId, seed, recordLog,
//                                  enemyLevel (Stufe des Bosses, Standard 1),
//                                  raidId (freiwillig: Raid, aus dem der Boss stammt, z.B. für den Schleier der Nacht) }
// Heilung, Buffs und Auren wirken nur in der eigenen Gruppe (siehe Battle.getAlliedHeroes).
export function simulateRaid(options) {
  const random = new Random(options.seed);
  const raid = options.raidId ? getRaid(options.raidId) : null;
  const heroes = [];
  options.groups.forEach((group, groupIndex) => {
    for (const hero of group) {
      const combatant = createHeroCombatant(hero, groupIndex);
      applyRaidVeil(combatant, hero, raid);
      heroes.push(combatant);
    }
  });
  applyGroupAuras(heroes);
  const result = runEncounter(heroes, { type: 'boss', bossId: options.bossId }, random, options.recordLog, {},
    options.enemyLevel || 1);
  result.isRaid = true; // für die Kampfszene: Raid-Aufstellung mit 4 Gruppenreihen
  return result;
}

// Raid-Entschlossenheit (RAID_RULES.determination): Gegen einen Boss, an dem der Raid schon gewipet ist,
// machen alle Helden mehr Schaden und nehmen weniger. sign = +1 (vor dem Kampf) oder −1 (danach wieder weg).
function applyDetermination(heroes, stacks, sign) {
  const rules = RAID_RULES.determination;
  for (const hero of heroes) {
    hero.orderSettings.damageDone += sign * stacks * rules.damageDone;
    hero.orderSettings.damageTaken += sign * stacks * rules.damageTaken;
  }
}

// Ein Raid-Tag: Der Raid kämpft sich ab startIndex Begegnung für Begegnung vor, bis zum ersten Wipe
// (Leben und Mana gehen mit, zwischen den Begegnungen kurze Erholung wie im Dungeon).
// options = { groups: [[Hero, …], …], raidId, startIndex (erste Begegnung, wegen der Wochen-Sperre), seed, recordLog,
//             determination (freiwillig: { bossId: Stapel } = Raid-Entschlossenheit gegen diese Bosse, siehe RaidPlan) }
// Gibt { raidId, startIndex, outcome, encounters, heroes } zurück. outcome = 'success' (alles geschafft) oder
// das Ergebnis der verlorenen Begegnung ('defeat' / 'timeout').
export function simulateRaidRun(options) {
  const raid = getRaid(options.raidId);
  const random = new Random(options.seed);
  const startIndex = options.startIndex || 0;
  const heroes = [];
  options.groups.forEach((group, groupIndex) => {
    for (const hero of group) {
      const combatant = createHeroCombatant(hero, groupIndex);
      applyRaidVeil(combatant, hero, raid);
      heroes.push(combatant);
    }
  });
  applyGroupAuras(heroes);

  const encounters = [];
  let outcome = 'success';
  for (let i = startIndex; i < raid.encounters.length; i++) {
    if (i > startIndex) {
      restBetweenEncounters(heroes);
    }
    const encounter = raid.encounters[i];
    // Entschlossenheit wirkt nur gegen genau den Boss, an dem der Raid gewipet ist
    const stacks = encounter.type === 'boss' && options.determination ? (options.determination[encounter.bossId] || 0) : 0;
    applyDetermination(heroes, stacks, 1);
    const result = runEncounter(heroes, encounter, random, options.recordLog, {}, raid.level);
    applyDetermination(heroes, stacks, -1);
    result.isRaid = true; // für die Kampfszene: Raid-Aufstellung
    result.determination = stacks; // so viele Stapel Entschlossenheit wirkten in diesem Kampf
    encounters.push(result);
    if (result.outcome !== 'victory') {
      outcome = result.outcome;
      break;
    }
  }
  return {
    raidId: raid.id,
    startIndex: startIndex,
    outcome: outcome,
    encounters: encounters,
    heroes: heroes.map((hero) => ({ heroId: hero.heroId, name: hero.name, alive: hero.alive, hp: hero.hp, maxHp: hero.maxHp })),
  };
}

// Ein ganzer Dungeon-Run.
// options = { heroes, dungeonId, retreatRuleId, seed, recordLog, supplies }
//   supplies = freiwillig: mitgenommene Verbrauchsgüter (Liste von ids, siehe data/consumables.js)
//   scouting = freiwillig: Der Run ist durch Erkunden vorbereitet. 'partial' oder 'full' (Wissensstand, siehe
//              systems/DungeonKnowledge.js) bestimmt den Vorteil (scoutingBonus in data/heroTasks.js), null = kein Vorteil
// Gibt { dungeonId, outcome, encounters, heroes } zurück.
//   outcome = 'success', 'defeat', 'retreat' oder 'timeout'
export function simulateRun(options) {
  const dungeon = getDungeon(options.dungeonId);
  const retreatRule = getRetreatRule(options.retreatRuleId || 'never');
  const random = new Random(options.seed);
  const heroes = options.heroes.map((hero) => createHeroCombatant(hero));
  applyGroupAuras(heroes);
  const supplyEffects = combineSupplyEffects(options.supplies || []);
  if (options.scouting) {
    const bonus = TASK_RULES.scoutingBonus[options.scouting];
    supplyEffects.damageDone += bonus.damageDone || 0;
    supplyEffects.damageTaken += bonus.damageTaken || 0;
  }
  applySupplyEffects(heroes, supplyEffects);

  const encounters = [];
  let outcome = 'success';

  for (let i = 0; i < dungeon.encounters.length; i++) {
    // Rückzug zwischen zwei Begegnungen: sicher, es wird nicht mehr gekämpft
    if (i > 0 && shouldRetreatByRule(heroes, retreatRule)) {
      outcome = 'retreat';
      break;
    }
    if (i > 0) {
      restBetweenEncounters(heroes);
      applyRestHealth(heroes, supplyEffects);
    }
    applyManaAtStart(heroes, supplyEffects);

    const retreatOptions = { rule: retreatRule };
    const result = runEncounter(heroes, dungeon.encounters[i], random, options.recordLog, retreatOptions,
      dungeon.level);
    encounters.push(result);

    if (result.outcome !== 'victory') {
      outcome = result.outcome;
      break;
    }
  }

  return {
    dungeonId: dungeon.id,
    outcome: outcome,
    encounters: encounters,
    heroes: heroes.map((hero) => ({ heroId: hero.heroId, name: hero.name, alive: hero.alive, hp: hero.hp, maxHp: hero.maxHp })),
  };
}

// Eine Begegnung (Trash-Gruppe oder Boss) mit vorhandenen Helden-Kämpfern.
// encounter = { type: 'boss', bossId } oder { type: 'trash', name, enemies: [...] }
// retreatOptions = { rule (aus retreatRules.js) }
// level          = Stufe der Gegner (Stufe des Dungeons, siehe data/scaling.js)
export function runEncounter(heroes, encounter, random, recordLog, retreatOptions, level = 1) {
  // Die Statistik (Schadensmesser) zählt pro Begegnung neu
  for (const hero of heroes) {
    hero.damageDone = 0;
    hero.healingDone = 0;
    hero.damageTaken = 0;
  }

  const bossData = encounter.type === 'boss' ? getBoss(encounter.bossId) : null;
  // Rüstung wirkt je nach Stufe des Kampfs unterschiedlich stark
  for (const hero of heroes) {
    hero.defenseConstant = getDefenseConstant(level);
  }
  const boss = bossData ? createBossCombatant(bossData, level) : null;
  if (boss) {
    boss.defenseConstant = getDefenseConstant(level);
  }
  const battle = new Battle(heroes, boss, random, recordLog, level);
  if (encounter.type === 'trash') {
    for (const enemyId of encounter.enemies) {
      battle.spawnMinion(enemyId);
    }
  }
  // Begleiter kommen zu jeder Begegnung frisch dazu (nur, wenn ihr Held noch lebt)
  for (const hero of heroes) {
    if (hero.alive && getHeroClass(hero.classId).pet) {
      battle.summonPet(hero);
    }
  }

  const encounterName = bossData ? bossData.name : encounter.name;
  const maxRounds = bossData && bossData.isDummy ? bossData.dummyRounds : COMBAT_RULES.maxRounds;
  // Wer zu Beginn dabei ist (für die Kampfszene), mit dem aktuellen Leben aus vorigen Begegnungen
  const startingCombatants = heroes.concat(battle.pets, battle.enemies).map((combatant) => combatant.describe());
  battle.addLog(t('combat.fightBegins', { name: encounterName }), 'info');
  battle.takeSnapshot();

  while (!battle.isOver() && battle.round < maxRounds) {
    battle.round++;
    startRound(battle);
    checkRetreat(battle, retreatOptions);

    for (const hero of battle.heroes) {
      if (battle.isOver()) {
        break;
      }
      if (hero.alive && !hero.isStunned()) {
        takeHeroTurn(battle, hero);
        // Beschleunigung (Chronomant): gleich noch ein Zug
        if (hero.alive && hero.hasEffect('haste') && !battle.isOver()) {
          takeHeroTurn(battle, hero);
        }
      }
    }

    for (const pet of battle.pets) {
      if (battle.isOver()) {
        break;
      }
      if (pet.alive && !pet.isStunned() && !battle.retreating) {
        takePetTurn(battle, pet);
      }
    }

    // Kopie der Liste, weil der Boss während seines Zuges neue Diener rufen kann
    for (const enemy of battle.enemies.slice()) {
      if (battle.isOver()) {
        break;
      }
      if (enemy.alive) {
        takeEnemyTurn(battle, enemy);
      }
    }

    advanceRetreat(battle);
    battle.takeSnapshot();
  }

  const result = createResult(battle, encounter, encounterName, bossData, maxRounds);
  result.startingCombatants = startingCombatants;
  return result;
}

// ---------- Züge ----------

function takeHeroTurn(battle, hero) {
  warnIfOutOfMana(battle, hero);
  // Wutanfall des Bosses (Mechanik 'frenzy'): Spezialisten (Barde, Hexenmeister; siehe data/counters.js)
  // nutzen ihren Zug, um ihn zu dämpfen
  if (calmFrenzy(battle, hero)) {
    return;
  }
  const abilityId = chooseAbility(battle, hero);
  if (abilityId) {
    useAbility(battle, hero, abilityId, ABILITIES[abilityId]);
  } else if (!battle.retreating) {
    // Beim Rückzug wird nicht angegriffen
    useBasicAttack(battle, hero);
  }
}

// Dämpft den Wutanfall des Bosses, wenn dieser Held es kann. Gibt true zurück, wenn der Zug dafür verbraucht wurde.
function calmFrenzy(battle, hero) {
  const boss = battle.boss;
  if (!boss || !boss.alive || battle.retreating) {
    return false;
  }
  const frenzy = findCounterEffect(boss, 'frenzy');
  const points = getCounterPoints(hero, 'calm');
  if (!frenzy || points === 0) {
    return false;
  }
  frenzy.points -= points;
  battle.logAction(hero, 'Beruhigen', 'aura', [boss], true);
  if (frenzy.points <= 0) {
    boss.effects = boss.effects.filter((effect) => effect !== frenzy);
    battle.causes.addCountered(frenzy.name);
    battle.addLog(t('combat.calms', { hero: hero.name, frenzy: frenzy.name, boss: boss.name }), 'mechanic',
      { labels: [{ targetId: boss.id, text: t('combat.calmedLabel') }] });
  } else {
    battle.addLog(t('combat.soothes', { hero: hero.name, boss: boss.name }), 'info',
      { labels: [{ targetId: boss.id, text: t('combat.calmerLabel') }] });
  }
  return true;
}

// Begleiter: stellt sich einem Diener entgegen (der dann nur noch ihn angreift) und beißt ihn.
// Am liebsten nimmt er einen, der zufällig angreift, denn den kann der Tank nicht halten.
// Gibt es keinen Diener, greift er das normale Ziel an (z.B. den Boss).
function takePetTurn(battle, pet) {
  if (!pet.boundEnemy || !pet.boundEnemy.alive) {
    pet.boundEnemy = null;
    const free = battle.getLivingMinions().filter((minion) => !minion.boundTo || !minion.boundTo.alive);
    const randomAttacker = free.find((minion) => MINIONS[minion.minionId].targeting === 'random');
    const chosen = randomAttacker || free[0] || null;
    if (chosen) {
      pet.boundEnemy = chosen;
      chosen.boundTo = pet;
      battle.addLog(t('combat.petFaces', { pet: pet.name, target: chosen.name }), 'info',
        { labels: [{ targetId: chosen.id, text: t('combat.boundLabel') }] });
    }
  }
  const target = pet.boundEnemy || battle.getFocusTarget(pet);
  if (!target) {
    return;
  }
  battle.logAction(pet, pet.basicAttack.name, pet.basicAttack.fx, [target], false);
  heroDealsDamage(battle, pet, target, pet.basicAttack.name, pet.basicAttack.scaling, pet.basicAttack.power);
}

// Geht einem Heiler oder Zauberer das Mana aus, gibt es (einmal) eine Warnung.
// Erholt sich das Mana wieder über die Hälfte, kann später erneut gewarnt werden.
function warnIfOutOfMana(battle, hero) {
  if (hero.maxMana <= 0) {
    return;
  }
  const manaPercent = hero.getManaPercent();
  if (manaPercent < COMBAT_RULES.lowManaWarning && !hero.warnedLowMana) {
    hero.warnedLowMana = true;
    battle.causes.addOutOfMana(hero.name);
    battle.addLog(t('combat.lowMana', { name: hero.name }), 'warning', { labels: [{ targetId: hero.id, text: t('combat.noManaLabel') }] });
  } else if (manaPercent > 0.5) {
    hero.warnedLowMana = false;
  }
}

// ---------- Rückzug ----------

function countFallen(heroes) {
  return heroes.filter((hero) => !hero.alive).length;
}

function shouldRetreatByRule(heroes, rule) {
  return rule.afterFallen !== null && countFallen(heroes) >= rule.afterFallen;
}

// Am Rundenanfang: Soll der Rückzug beginnen (laut Rückzugsregel)?
function checkRetreat(battle, retreatOptions) {
  if (battle.retreating || !retreatOptions) {
    return;
  }
  const byRule = retreatOptions.rule && shouldRetreatByRule(battle.heroes, retreatOptions.rule);
  if (!byRule) {
    return;
  }
  battle.retreating = true;
  battle.retreatRoundsLeft = COMBAT_RULES.retreatRounds;
  const labels = battle.getLivingHeroes().map((hero) => ({ targetId: hero.id, text: t('combat.retreatLabel') }));
  battle.addLog(t('combat.retreat'), 'warning', { labels: labels });
}

// Am Rundenende: Rückzug eine Runde weiter, evtl. geschafft
function advanceRetreat(battle) {
  if (!battle.retreating || battle.getLivingHeroes().length === 0) {
    return;
  }
  battle.retreatRoundsLeft--;
  if (battle.retreatRoundsLeft <= 0) {
    battle.retreatFinished = true;
  }
}

// Zwischen zwei Begegnungen: etwas Leben und Mana zurück, alle Effekte enden. Gefallene bleiben gefallen.
function restBetweenEncounters(heroes) {
  for (const hero of heroes) {
    if (!hero.alive) {
      continue;
    }
    hero.heal(hero.maxHp * COMBAT_RULES.restHealthRegain);
    hero.mana = Math.min(hero.maxMana, hero.mana + hero.maxMana * COMBAT_RULES.restManaRegain);
    hero.shield = 0;
    hero.threat = 0;
    hero.effects = [];
    hero.cooldowns = {};
    hero.usedOnce = {};
    hero.warnedLowMana = false;
  }
}

// ---------- Rundenanfang ----------

// Abklingzeiten, Mana, Gift und Flüche, auslaufende Effekte
function startRound(battle) {
  if (battle.forcedTarget) {
    battle.forcedTarget.rounds--;
    if (battle.forcedTarget.rounds <= 0) {
      battle.forcedTarget = null;
    }
  }

  const everyone = battle.heroes.concat(battle.pets, battle.enemies);
  for (const combatant of everyone) {
    if (!combatant.alive) {
      continue;
    }
    combatant.startRound();
    // Notfall-Tränke (Heil- und Manatränke aus den Vorräten, siehe SupplyEffects.js)
    if (combatant.side === 'hero') {
      logEmergencyPotions(battle, combatant, drinkEmergencyPotions(combatant));
    }

    for (const effect of combatant.effects.slice()) {
      if (effect.kind === 'dot') {
        tickDamageOverTime(battle, combatant, effect, everyone);
      }
      if (effect.kind === 'hot') {
        tickHealOverTime(battle, combatant, effect, everyone);
      }
      effect.remaining--;
    }
    combatant.effects = combatant.effects.filter((effect) => effect.remaining > 0);
  }
}

// Kampfbericht und Szene: "Mara trinkt einen Heiltrank (+120 Leben)"
function logEmergencyPotions(battle, hero, drunk) {
  for (const potion of drunk) {
    if (potion.kind === 'heal') {
      battle.addLog(t('combat.drinksHealing', { name: hero.name, amount: potion.amount }), 'heal',
        { hits: [hero.describeHit(potion.amount, 'heal')], labels: [{ targetId: hero.id, text: t('combat.potionLabel') }] });
    } else {
      battle.addLog(t('combat.drinksMana', { name: hero.name, amount: potion.amount }), 'info',
        { labels: [{ targetId: hero.id, text: t('combat.potionLabel') }] });
    }
  }
}

// Gift und Flüche. Mit "growth" wird der Schaden jede Runde größer (Hexenmeister).
function tickDamageOverTime(battle, target, effect, everyone) {
  if (!target.alive) {
    return;
  }
  const growthFactor = 1 + (effect.growth || 0) * (effect.ticks || 0);
  effect.ticks = (effect.ticks || 0) + 1;
  // Flüche von Bossen: Unterstützer-Sets mindern den Schaden (curseDamageTaken, siehe data/sets.js)
  const curseFactor = effect.isBossCurse ? Math.max(0, 1 + target.orderSettings.curseDamageTaken) : 1;
  const result = target.takeDamage(effect.damagePerRound * growthFactor * curseFactor, true, effect.damageType || 'physical');
  const source = everyone.find((combatant) => combatant.id === effect.sourceId);
  if (source) {
    source.damageDone += result.damage;
  }
  // Flüche von Bossen zählen für "Woran es lag" zu ihrer Mechanik
  if (target.side === 'hero' && effect.cause) {
    battle.causes.addDamage(effect.cause, result.damage);
  }
  battle.addLog(t('combat.dotHurts', { effect: effect.name, target: target.name, amount: result.damage }), 'damage',
    { hits: [target.describeHit(result.damage, 'damage', false, 0, effect.damageType || 'physical')] });
  logSavedByTalent(battle, target, result);
  if (!target.alive) {
    battle.addLog(t(target.side === 'hero' ? 'combat.falls' : 'combat.defeated', { name: target.name }), 'death',
      { heroFallen: target.side === 'hero' });
  }
}

// Heilung über Zeit (Druide, Barde)
function tickHealOverTime(battle, target, effect, everyone) {
  const healed = target.heal(effect.healPerRound);
  const source = everyone.find((combatant) => combatant.id === effect.sourceId);
  if (source) {
    source.healingDone += healed;
  }
  if (healed > 0) {
    battle.addLog(t('combat.hotHeals', { effect: effect.name, target: target.name, amount: healed }), 'heal',
      { hits: [target.describeHit(healed, 'heal')] });
  }
}

// ---------- Ergebnis ----------

// Wie viel Leben haben die Gegner noch? (Boss: sein Leben, Trash: alle zusammen)
function getEnemyHpPercent(battle) {
  if (battle.boss) {
    return battle.boss.getHpPercent();
  }
  let hp = 0;
  let maxHp = 0;
  for (const enemy of battle.enemies) {
    hp += enemy.hp;
    maxHp += enemy.maxHp;
  }
  return maxHp > 0 ? hp / maxHp : 0;
}

function createResult(battle, encounter, encounterName, bossData, maxRounds) {
  let outcome;
  if (battle.isWon()) {
    outcome = 'victory';
  } else if (battle.retreatFinished) {
    outcome = 'retreat';
  } else if (battle.getLivingHeroes().length === 0) {
    outcome = 'defeat';
  } else {
    outcome = 'timeout';
  }

  if (bossData && bossData.isDummy) {
    battle.addLog(t('combat.timeUp', { rounds: maxRounds }), 'info');
  } else if (outcome === 'victory') {
    battle.addLog(t(bossData ? 'combat.bossDefeated' : 'combat.allEnemiesDefeated', { name: encounterName }), 'death');
  } else if (outcome === 'retreat') {
    battle.addLog(t('combat.safe'), 'warning');
  } else if (outcome === 'timeout') {
    battle.addLog(t('combat.exhausted'), 'warning');
  } else {
    battle.addLog(t('combat.wiped'), 'warning');
  }

  return {
    encounterType: encounter.type,
    encounterName: encounterName,
    bossId: bossData ? bossData.id : null,
    isDummy: Boolean(bossData && bossData.isDummy),
    outcome: outcome,
    victory: outcome === 'victory',
    timedOut: outcome === 'timeout',
    rounds: battle.round,
    bossHpPercent: getEnemyHpPercent(battle),
    heroes: battle.heroes.map((hero) => ({
      combatantId: hero.id,
      heroId: hero.heroId,
      classId: hero.classId,
      name: hero.name,
      alive: hero.alive,
      hp: hero.hp,
      maxHp: hero.maxHp,
      damageDone: Math.round(hero.damageDone),
      healingDone: Math.round(hero.healingDone),
      damageTaken: Math.round(hero.damageTaken),
    })),
    log: battle.log,
    snapshots: battle.snapshots,
    causes: battle.causes.toResult(), // woher der Schaden kam (siehe CauseTracker.js)
  };
}
