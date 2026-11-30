// ============================================================
// HEROAI – entscheidet, was ein Held in seinem Zug tut
// Geht die Skills nach Priorität durch und nimmt den ersten, der
//   1. bereit ist (keine Abklingzeit),
//   2. genug Mana hat (die Kosten können durch Anweisungen steigen oder sinken) und
//   3. dessen Bedingung gerade zutrifft. Die Bedingung steht unter "when" in data/abilities.js,
//      kann aber durch eine Anweisung des Spielers ersetzt werden (data/heroOrders.js).
// Passt nichts, gibt es einen normalen Angriff.
// ============================================================

import { ABILITIES } from '../../data/abilities.js';
import { COMBAT_RULES } from '../../data/combatRules.js';
import { getHeroClass } from '../../data/heroClasses.js';

// Beim Rückzug machen die Helden keinen Schaden mehr, sie heilen und schützen sich nur
const RETREAT_SKILL_TYPES = ['heal', 'shield', 'buff', 'mana', 'cleanse', 'hot', 'revive', 'resetCooldowns'];

// Gibt die id des gewählten Skills zurück, oder null für einen normalen Angriff
export function chooseAbility(battle, hero) {
  const abilityIds = hero.abilityIds.slice();
  abilityIds.sort((a, b) => ABILITIES[a].priority - ABILITIES[b].priority);

  for (const abilityId of abilityIds) {
    const ability = ABILITIES[abilityId];
    if (!hero.isReady(abilityId)) {
      continue;
    }
    if (battle.retreating && !RETREAT_SKILL_TYPES.includes(ability.type)) {
      continue;
    }
    if (hero.mana < hero.getManaCost(ability)) {
      continue;
    }
    const condition = hero.orderSettings.abilityWhen[abilityId] || ability.when;
    if (isConditionMet(battle, hero, condition, ability, abilityId)) {
      return abilityId;
    }
  }
  return null;
}

// Alle Bedingungen, die in data/abilities.js unter "when" (oder in Anweisungen) stehen können
function isConditionMet(battle, hero, condition, ability, abilityId) {
  const casting = battle.getCasting();
  const enemiesThere = battle.getLivingEnemies().length > 0 && !battle.isDummyFight();
  const bossTarget = battle.getBossTarget();
  const lowestAlly = battle.getLowestAlly(hero);
  const healThreshold = COMBAT_RULES.healThreshold;

  switch (condition) {
    case 'always':
      return battle.getFocusTarget(hero) !== null;

    // Sobald der Skill bereit ist
    case 'ready':
      return true;

    // Nie benutzen
    case 'never':
      return false;

    // Die Gegner greifen gerade jemand anderen an.
    // Raid-Boss mit Tank-Stapeln: Hält schon ein anderer Tank den Boss, wird nicht gespottet,
    // denn den Wechsel übernimmt der automatische Tankwechsel (siehe EnemyAI.js).
    case 'notTanking':
      if (isOtherTankHoldingRaidBoss(battle, hero, bossTarget)) {
        return false;
      }
      return enemiesThere && bossTarget !== hero;

    // Ein Tank-Buster auf mich wird vorbereitet, oder ich habe wenig Leben
    case 'busterIncomingOrSelfLow': {
      const busterComing = casting !== null && casting.type === 'tankBuster' && bossTarget === hero;
      return busterComing || hero.getHpPercent() < COMBAT_RULES.selfDefenseThreshold;
    }

    // Nur wenn ein Tank-Buster angekündigt ist (bei Selbst-Skills: nur, wenn er mich trifft)
    case 'busterIncoming': {
      const busterComing = casting !== null && casting.type === 'tankBuster';
      // Ziel kann ein Talent ändern (z.B. Gottesschild auf den, den der Schlag trifft)
      const target = hero.orderSettings.abilityTarget[abilityId] || ability.target;
      return busterComing && (target !== 'self' || bossTarget === hero);
    }

    case 'allyHurt':
      return lowestAlly !== null && lowestAlly.getHpPercent() < healThreshold;

    // Wie allyHurt, aber nur, wenn auf dem Verletzten noch keine Heilung über Zeit von diesem Skill liegt
    case 'allyHurtWithoutHot':
      return lowestAlly !== null && lowestAlly.getHpPercent() < healThreshold && !lowestAlly.hasBuff(abilityId);

    // Ich selbst bin angeschlagen (Heilschwelle) bzw. in Not (Verteidigungsschwelle)
    case 'selfHurt':
      return enemiesThere && hero.getHpPercent() < healThreshold;

    case 'selfLow':
      return enemiesThere && hero.getHpPercent() < COMBAT_RULES.selfDefenseThreshold;

    // Ein großer Schlag auf mich ist angekündigt (für einmalige Schutz-Skills wie Gottesschild)
    case 'bigHitOnMe':
      return casting !== null && casting.type === 'tankBuster' && bossTarget === hero;

    // Ein Held ist gefallen (für Wiederbelebung)
    case 'allyFallen':
      return battle.getFallenAlly(hero) !== null;

    // Mindestens ein Held hat diesen Buff noch nicht (z.B. Lied der Klingen, Schwur der Standhaftigkeit)
    case 'groupBuffMissing':
      return enemiesThere && battle.getAlliedHeroes(hero).some((ally) => !ally.hasBuff(abilityId));

    // Wie groupBuffMissing, aber nur im Bosskampf (Kampfrausch hebt man sich für den Boss auf)
    case 'bossFightBuffMissing':
      return enemiesThere && battle.boss !== null && battle.getAlliedHeroes(hero).some((ally) => !ally.hasBuff(abilityId));

    // Ein anderer Held wartet auf wichtige Skills (mindestens 3 Runden Abklingzeit insgesamt)
    case 'allyOnCooldown': {
      const ally = battle.getAllyWithCooldowns(hero);
      return enemiesThere && ally !== null && ally.getTotalCooldown() >= 3;
    }

    // Irgendein anderer Held wartet auf einen Skill (Anweisung "Hüter der Zeit")
    case 'allyWaiting': {
      const ally = battle.getAllyWithCooldowns(hero);
      return enemiesThere && ally !== null && ally.getTotalCooldown() >= 1;
    }

    // Mein Ziel hat weniger als 30 % Leben (Hinrichtung)
    case 'targetLow': {
      const target = battle.getFocusTarget(hero);
      return target !== null && !battle.isDummyFight() && target.getHpPercent() < 0.3;
    }

    // Mein Ziel ist der Boss (z.B. Iaido-Erstschlag für den Boss aufheben)
    case 'onBoss': {
      const target = battle.getFocusTarget(hero);
      return target !== null && target === battle.boss;
    }

    // Es gibt Diener, die noch nicht festgehalten werden
    case 'minionsThere':
      return battle.getStrongestMinion() !== null;

    case 'allyBadlyHurt':
      return lowestAlly !== null && lowestAlly.getHpPercent() < healThreshold - 0.2;

    case 'lowMana':
      return hero.getManaPercent() < 0.3;

    case 'halfMana':
      return hero.getManaPercent() < 0.5;

    // Der, den die Gegner angreifen, hat keinen Schild
    case 'targetUnshielded':
      return enemiesThere && bossTarget !== null && bossTarget.shield <= 0;

    // Gruppenschaden wird vorbereitet, oder die Gruppe ist schon angeschlagen
    case 'groupThreatened': {
      const groupHitComing = isGroupHitComing(battle, hero, casting);
      return groupHitComing || battle.getAverageHeroHpPercent(hero) < healThreshold;
    }

    // Wie groupThreatened, aber nur im Bosskampf und nur, wenn der Buff noch fehlt
    // (Zeitraffer "Bei Not": nicht schon im Trash verbrauchen)
    case 'bossFightThreatened': {
      const buffMissing = battle.getAlliedHeroes(hero).some((ally) => !ally.hasBuff(abilityId));
      const threatened = isGroupHitComing(battle, hero, casting) || battle.getAverageHeroHpPercent(hero) < healThreshold;
      return enemiesThere && battle.boss !== null && buffMissing && threatened;
    }
    // Nur wenn Gruppenschaden angekündigt ist
    case 'groupHitIncoming':
      return isGroupHitComing(battle, hero, casting);

    case 'allyDebuffed':
      return battle.getAlliedHeroes(hero).some((ally) => ally.hasDebuff());

    case 'multipleEnemies':
      return battle.getLivingEnemies().length >= 2;

    case 'manyEnemies':
      return battle.getLivingEnemies().length >= 3;

    case 'bossCasting':
      return casting !== null;

    case 'bossCastingInterruptible':
      return casting !== null && casting.interruptible;

    // Das Ziel hat diesen Fluch bzw. dieses Gift noch nicht von mir
    case 'targetWithoutPoison': {
      const target = battle.getFocusTarget(hero);
      if (!target) {
        return false;
      }
      return !target.effects.some((effect) =>
        effect.kind === 'dot' && effect.sourceId === hero.id && effect.abilityId === abilityId);
    }

    default:
      throw new Error('Unbekannte Skill-Bedingung: ' + condition);
  }
}

// Ist Schaden an der Gruppe dieses Helden angekündigt? Im Raid zählt ein Gruppenschlag nur,
// wenn er die eigene Gruppe treffen wird.
function isGroupHitComing(battle, hero, casting) {
  if (casting === null) {
    return false;
  }
  if (casting.type === 'groupStrike') {
    return battle.boss.strikeGroupIndex === hero.groupIndex;
  }
  return casting.type === 'groupCast' || casting.type === 'frontWave';
}

// Hält ein anderer Tank gerade einen Raid-Boss mit Tank-Stapeln?
function isOtherTankHoldingRaidBoss(battle, hero, bossTarget) {
  const boss = battle.boss;
  if (!boss || !boss.alive || !boss.bossData.tankStacks || !bossTarget || bossTarget === hero) {
    return false;
  }
  return getHeroClass(bossTarget.classId).role === 'tank';
}
