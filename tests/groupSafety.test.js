// Tests für Paket W1 "Gruppen-Sicherheit und Morgen-Routine":
//   - stehende Gruppen setzen morgens von selbst aus, wenn Tank/Heiler fehlt oder zu wenige Helden da sind
//   - Ersatz springt morgens von selbst ein (ohne anderen Gruppen Leute wegzunehmen)
//   - "Alle ausrüsten" und Set-Vorrang bei "Bestes anlegen"
//   - Warnung bei "Tag beenden" vor aussichtslosen Runs und unerkundeten Dungeons

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { Item } from '../src/entities/Item.js';
import { GROUP_SAFETY } from '../src/data/groupRules.js';
import { chooseBestItems } from '../src/systems/BestGear.js';
import { getRiskLevelId, getRiskSummary } from '../src/ui/RiskBadge.js';

const START_TEAM = ['paladin', 'rogue', 'mage', 'bard', 'druid'];

// Gilde mit genau diesen Klassen (in dieser Reihenfolge)
function gameWith(classIds) {
  const game = new Game(7);
  game.foundGuild('', classIds);
  game.guild.inventory = [];
  return game;
}

function heroOf(game, classId, index = 0) {
  return game.guild.heroes.filter((hero) => hero.classId === classId)[index];
}

// Bildet eine stehende Gruppe, setzt sie heute aus, verletzt die genannten Helden und beginnt den nächsten Tag
function nextMorningWithInjured(game, heroIds, injured) {
  game.createStandingGroup('bearCave', heroIds, 'never');
  const group = game.guild.standingGroups[game.guild.standingGroups.length - 1];
  game.skipStandingGroupToday(group.id);
  for (const hero of injured) {
    hero.injuryDays = 3;
  }
  return group;
}

describe('Gruppen-Sicherheit beim morgendlichen Einplanen', () => {
  it('ohne Tank (verletzt, kein Ersatz) setzt die Gruppe aus, der Aufgaben-Kasten nennt den Grund', () => {
    const game = gameWith(START_TEAM);
    const ids = game.guild.heroes.map((hero) => hero.id);
    const group = nextMorningWithInjured(game, ids, [heroOf(game, 'paladin')]);
    game.endDay();

    expect(game.getTodaysExpedition(group.id)).toBeNull();
    expect(group.skipReason).toEqual({ id: 'injured', positionId: 'tank' });
    const todo = game.getDailyTodos().find((entry) => entry.id === 'groupSkipped');
    expect(todo.groupName).toBe('Gruppe A');
    expect(todo.reason.positionId).toBe('tank');
    // Die anderen sind frei für andere Aufgaben
    expect(game.guild.isHeroBusy(heroOf(game, 'rogue').id)).toBe(false);
  });

  it('mit freiem Ersatz derselben Position zieht die Gruppe los', () => {
    const game = gameWith(START_TEAM.concat(['warrior']));
    const ids = game.guild.heroes.slice(0, 5).map((hero) => hero.id);
    const group = nextMorningWithInjured(game, ids, [heroOf(game, 'paladin')]);
    game.endDay();

    const expedition = game.getTodaysExpedition(group.id);
    expect(expedition.getHeroIds()).toContain(heroOf(game, 'warrior').id);
    expect(group.skipReason).toBeNull();
    expect(game.getDailyTodos().some((entry) => entry.id === 'groupSkipped')).toBe(false);
  });

  it(`weniger als ${GROUP_SAFETY.minHeroes} Helden: Gruppe setzt aus`, () => {
    const game = gameWith(START_TEAM);
    const ids = game.guild.heroes.map((hero) => hero.id);
    const group = nextMorningWithInjured(game, ids,
      [heroOf(game, 'rogue'), heroOf(game, 'mage'), heroOf(game, 'bard')]);
    game.endDay();

    expect(game.getTodaysExpedition(group.id)).toBeNull();
    expect(group.skipReason).toEqual({ id: 'tooFew', count: 2 });
  });

  it('eine Gruppe, die nie einen Heiler hatte, zieht trotzdem los', () => {
    const game = gameWith(START_TEAM);
    const ids = ['paladin', 'rogue', 'mage', 'bard'].map((classId) => heroOf(game, classId).id);
    const group = nextMorningWithInjured(game, ids, []);
    game.endDay();
    expect(game.getTodaysExpedition(group.id)).not.toBeNull();
  });

  it('Ersatz nimmt einer anderen stehenden Gruppe niemanden weg', () => {
    const game = gameWith(START_TEAM.concat(['warrior', 'priest', 'hunter']));
    const groupA = nextMorningWithInjured(game,
      ['paladin', 'rogue', 'mage', 'bard', 'druid'].map((classId) => heroOf(game, classId).id), [heroOf(game, 'paladin')]);
    const groupB = nextMorningWithInjured(game,
      ['warrior', 'priest', 'hunter'].map((classId) => heroOf(game, classId).id), []);
    game.endDay();

    // Der Krieger gehört zu Gruppe B und bleibt dort
    expect(game.getTodaysExpedition(groupB.id).getHeroIds()).toContain(heroOf(game, 'warrior').id);
    expect(game.getTodaysExpedition(groupA.id)).toBeNull();
    expect(groupA.skipReason.positionId).toBe('tank');
  });

  it('kein Ersatz-Knopf ohne freien Ersatz; "Wieder einplanen" löscht den Grund; Grund wird gespeichert', () => {
    const game = gameWith(START_TEAM.concat(['hunter']));
    const ids = game.guild.heroes.slice(0, 5).map((hero) => hero.id);
    const group = nextMorningWithInjured(game, ids, [heroOf(game, 'paladin')]);
    game.endDay();
    expect(group.skipReason).not.toBeNull();

    const loaded = Game.fromSaveData(JSON.parse(JSON.stringify(game.toSaveData())));
    expect(loaded.guild.standingGroups[0].skipReason).toEqual(group.skipReason);

    // Von Hand wieder einplanen geht (der Spieler entscheidet), der Grund ist dann weg
    expect(game.planStandingGroup(group.id)).toBe(true);
    expect(group.skipReason).toBeNull();
    // Es gibt keinen freien Tank: kein Ersatz (der Jäger ist kein Tank)
    expect(game.findNextSubstitute(group.id)).toBeNull();
  });
});

describe('Bestes anlegen mit Set-Vorrang und "Alle ausrüsten"', () => {
  function clothItem(game, templateId, magic, setId = null) {
    const item = new Item(game.guild.createItemId(), templateId, 'epic', 'Test ' + templateId, { magic });
    item.setId = setId;
    return item;
  }

  it('zwei eigene Set-Teile gehen vor stärkere Einzelteile (2er-Bonus)', () => {
    const game = gameWith(START_TEAM);
    const mage = heroOf(game, 'mage');
    const setHead = clothItem(game, 'clothHelmet', 2, 'setMage');
    const setChest = clothItem(game, 'clothArmor', 2, 'setMage');
    game.guild.addItem(setHead);
    game.guild.addItem(setChest);
    game.guild.addItem(clothItem(game, 'clothHelmet', 40));
    game.guild.addItem(clothItem(game, 'clothArmor', 40));

    game.equipBestItems(mage.id);
    expect(mage.equipment.head.id).toBe(setHead.id);
    expect(mage.equipment.chest.id).toBe(setChest.id);
    expect(mage.getActiveSetBonuses()).toHaveLength(1);
  });

  it('ein einzelnes Set-Teil ohne Bonus hat keinen Vorrang', () => {
    const game = gameWith(START_TEAM);
    const mage = heroOf(game, 'mage');
    game.guild.addItem(clothItem(game, 'clothHelmet', 2, 'setMage'));
    const strongHead = clothItem(game, 'clothHelmet', 40);
    game.guild.addItem(strongHead);
    const choices = chooseBestItems(game.guild, mage);
    expect(choices.find((choice) => choice.slot === 'head').item.id).toBe(strongHead.id);
  });

  it('ein gesperrtes Item bleibt, auch wenn ein Set-Teil dafür bereitläge', () => {
    const game = gameWith(START_TEAM);
    const mage = heroOf(game, 'mage');
    const lockedHead = clothItem(game, 'clothHelmet', 1);
    lockedHead.locked = true;
    mage.equip(lockedHead);
    game.guild.addItem(clothItem(game, 'clothHelmet', 2, 'setMage'));
    game.guild.addItem(clothItem(game, 'clothArmor', 2, 'setMage'));
    game.equipBestItems(mage.id);
    expect(mage.equipment.head.id).toBe(lockedHead.id);
    // Mit dem gesperrten Kopf kommt kein 2er-Bonus zusammen: Die Brust nimmt er trotzdem (bester Wert, Platz war leer)
    expect(mage.equipment.chest.setId).toBe('setMage');
  });

  it('"Alle ausrüsten" rüstet alle Helden aus, eingeplante zuerst, und die "neu"-Markierung verschwindet', () => {
    const game = gameWith(START_TEAM);
    const rogue = heroOf(game, 'rogue');
    for (const hero of game.guild.heroes) {
      for (const slot in hero.equipment) {
        hero.equipment[slot] = null;
      }
    }
    // Ein Ring für alle: Der eingeplante Schurke bekommt ihn
    game.startExpedition('bearCave', [rogue.id], 'never');
    expect(game.getEquipOrder()[0]).toBe(rogue.id);
    game.guild.addItem(new Item(game.guild.createItemId(), 'magicRing', 'epic', 'Ring', { attack: 10, magic: 10, defense: 5, health: 20 }));
    game.guild.addItem(clothItem(game, 'clothHelmet', 20));
    expect(game.getDailyTodos().some((todo) => todo.id === 'newGear')).toBe(true);

    expect(game.equipAllHeroes()).toBe(2);
    expect(rogue.equipment.ring).not.toBeNull();
    expect(heroOf(game, 'mage').equipment.head).not.toBeNull();
    expect(game.getDailyTodos().some((todo) => todo.id === 'newGear')).toBe(false);
  });
});

describe('Warnung bei "Tag beenden" vor riskanten Runs', () => {
  it('"Aussichtslos" wird genannt, andere Stufen nicht', () => {
    const game = gameWith(START_TEAM);
    const warnings = game.getEndDayWarnings([
      { groupName: 'Gruppe A', dungeonId: 'ruinedChapel', riskId: 'hopeless' },
      { groupName: 'Gruppe B', dungeonId: 'bearCave', riskId: 'risky' },
    ]);
    const risky = warnings.filter((warning) => warning.id === 'riskyRun');
    expect(risky).toHaveLength(1);
    expect(risky[0].groupName).toBe('Gruppe A');
  });

  it('unerkundet: nur bei noch nie geschafften Dungeons, nicht beim ersten Dungeon', () => {
    const game = gameWith(START_TEAM);
    const unknown = (dungeonId) => game.getEndDayWarnings([{ groupName: 'Gruppe A', dungeonId, riskId: 'unknown' }])
      .filter((warning) => warning.id === 'riskyRun');
    expect(unknown('bearCave')).toHaveLength(0);
    expect(unknown('ruinedChapel')).toHaveLength(1);
    game.guild.dungeonClears.ruinedChapel = 1;
    expect(unknown('ruinedChapel')).toHaveLength(0);
  });

  it('getRiskLevelId passt zur Einschätzung der Anzeige', () => {
    const game = gameWith(START_TEAM);
    const heroes = game.guild.heroes;
    expect(getRiskLevelId(game, heroes, 'bearCave', 'never')).toBe('unknown');
    game.guild.dungeonKnowledge.bearCave = 99;
    expect(getRiskLevelId(game, heroes, 'bearCave', 'never')).toBe(getRiskSummary(game, heroes, 'bearCave', 'never').id);
  });
});
