// Tests für stehende Gruppen (UI-Neubau Schritt 5).

import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';

const START_TEAM = ['paladin', 'rogue', 'mage', 'bard', 'druid'];

// Gründet eine Gilde und heuert weitere Helden an, bis es count sind
function gameWithHeroes(count) {
  const game = new Game(31);
  game.foundGuild('', START_TEAM);
  game.guild.gold = 100000;
  while (game.guild.heroes.length < count) {
    if (game.guild.candidates.length === 0) {
      game.refreshCandidates();
    }
    game.hireHero(game.guild.candidates[0].id);
  }
  return game;
}

function startTeamIds(game) {
  return game.guild.heroes.slice(0, 5).map((hero) => hero.id);
}

describe('Stehende Gruppen', () => {
  it('werden heute eingeplant und ziehen jeden Tag wieder los', () => {
    const game = gameWithHeroes(5);
    expect(game.createStandingGroup('bearCave', startTeamIds(game), 'never')).toBe('ok');
    const group = game.guild.standingGroups[0];
    expect(group.name).toBe('Gruppe A');
    expect(game.getTodaysExpedition(group.id)).not.toBeNull();

    // Heute aussetzen (niemand wird verletzt), am nächsten Morgen zieht die Gruppe von selbst los
    game.skipStandingGroupToday(group.id);
    game.endDay();
    const expedition = game.getTodaysExpedition(group.id);
    expect(expedition).not.toBeNull();
    expect(expedition.getHeroIds()).toEqual(group.heroIds);
  });

  it('Heute aussetzen und Auflösen', () => {
    const game = gameWithHeroes(5);
    game.createStandingGroup('bearCave', startTeamIds(game), 'never');
    const groupId = game.guild.standingGroups[0].id;
    expect(game.skipStandingGroupToday(groupId)).toBe(true);
    expect(game.getTodaysExpedition(groupId)).toBeNull();
    expect(game.guild.standingGroups).toHaveLength(1);

    game.endDay();
    expect(game.getTodaysExpedition(groupId)).not.toBeNull();
    game.disbandStandingGroup(groupId);
    expect(game.guild.standingGroups).toHaveLength(0);
    expect(game.guild.expeditions).toHaveLength(0);
  });

  it('verletzte Mitglieder fehlen, Ersatz derselben Position springt morgens von selbst ein (nur heute)', () => {
    const game = new Game(31);
    game.foundGuild('', ['paladin', 'rogue', 'mage', 'bard', 'druid', 'warrior']);
    const tank = game.guild.heroes[0];
    const otherTank = game.guild.heroes[5];
    game.createStandingGroup('bearCave', startTeamIds(game), 'never');
    const groupId = game.guild.standingGroups[0].id;
    game.skipStandingGroupToday(groupId);
    tank.injuryDays = 2;
    game.endDay();

    expect(game.getMissingMembers(groupId).map((entry) => entry.hero.id)).toEqual([tank.id]);
    const expedition = game.getTodaysExpedition(groupId);
    expect(expedition.getHeroIds()).toContain(otherTank.id);
    expect(game.guild.standingGroups[0].heroIds).not.toContain(otherTank.id);
    expect(game.getDailyTodos().some((todo) => todo.id === 'groupMissing')).toBe(false);
    // Kein zweiter Ersatz für dasselbe fehlende Mitglied
    expect(game.findNextSubstitute(groupId)).toBeNull();
    expect(game.addSubstitute(groupId)).toBeNull();
  });

  it('ein Held gehört nur zu einer Gruppe, wird mitgespeichert', () => {
    const game = gameWithHeroes(5);
    const ids = startTeamIds(game);
    game.createStandingGroup('bearCave', ids, 'never');
    game.skipStandingGroupToday(game.guild.standingGroups[0].id);
    game.createStandingGroup('bearCave', ids.slice(0, 2), 'never');
    // Die erste Gruppe hat die beiden abgegeben
    expect(game.guild.standingGroups).toHaveLength(2);
    expect(game.guild.standingGroups[0].heroIds).toHaveLength(3);
    expect(game.guild.standingGroups[1].name).toBe('Gruppe B');
    const loaded = Game.fromSaveData(JSON.parse(JSON.stringify(game.toSaveData())));
    expect(loaded.guild.standingGroups.map((group) => group.name)).toEqual(['Gruppe A', 'Gruppe B']);
  });

  it('Verlegen: Gruppe zieht ab heute in einen neuen Dungeon, "Neuer Dungeon offen" verschwindet', () => {
    const game = gameWithHeroes(5);
    game.createStandingGroup('bearCave', startTeamIds(game), 'never');
    const group = game.guild.standingGroups[0];
    // Gesperrt: geht nicht
    expect(game.moveStandingGroup(group.id, 'ruinedChapel')).toBe('locked');
    game.guild.dungeonClears.bearCave = 1;
    const newDungeon = () => game.getDailyTodos().find((todo) => todo.id === 'newDungeon');
    expect(newDungeon().dungeonId).toBe('ruinedChapel');

    expect(game.moveStandingGroup(group.id, 'ruinedChapel')).toBe('ok');
    expect(group.dungeonId).toBe('ruinedChapel');
    expect(game.getTodaysExpedition(group.id).dungeonId).toBe('ruinedChapel');
    expect(newDungeon()).toBeUndefined();
  });
});

describe('Gruppe bearbeiten (Gruppen-Editor)', () => {
  it('ändert Ziel, Mitglieder, Rückzug und Vorräte; der heutige Run wird neu eingeplant', () => {
    const game = gameWithHeroes(7);
    game.guild.firstClearDays.bearCave = 1;
    game.guild.dungeonClears.bearCave = 1;
    const ids = game.guild.heroes.map((hero) => hero.id);
    expect(game.createStandingGroup('bearCave', ids.slice(0, 5), 'never')).toBe('ok');
    const group = game.guild.standingGroups[0];
    const newIds = [ids[0], ids[1], ids[2], ids[5], ids[6]];
    expect(game.updateStandingGroup(group.id, { dungeonId: 'ruinedChapel', heroIds: newIds, retreatRuleId: 'afterOne', supplies: [] })).toBe('ok');
    expect(group.dungeonId).toBe('ruinedChapel');
    expect(group.heroIds).toEqual(newIds);
    expect(group.retreatRuleId).toBe('afterOne');
    const run = game.getTodaysExpedition(group.id);
    expect(run.dungeonId).toBe('ruinedChapel');
    expect(run.getHeroIds().sort()).toEqual(newIds.slice().sort());
    // Herausgenommene Helden sind wieder frei
    expect(game.guild.isHeroBusy(ids[3])).toBe(false);
  });

  it('holt Helden aus einer anderen Gruppe; gesperrte Dungeons und leere Gruppen gehen nicht', () => {
    const game = gameWithHeroes(10);
    const ids = game.guild.heroes.map((hero) => hero.id);
    game.createStandingGroup('bearCave', ids.slice(0, 5), 'never');
    game.createStandingGroup('bearCave', ids.slice(5, 10), 'never');
    const [groupA, groupB] = game.guild.standingGroups;
    expect(game.updateStandingGroup(groupA.id, { dungeonId: 'bearCave', heroIds: [], retreatRuleId: 'never', supplies: [] })).toBe('invalid');
    expect(game.updateStandingGroup(groupA.id, { dungeonId: 'frostPeak', heroIds: ids.slice(0, 5), retreatRuleId: 'never', supplies: [] })).toBe('locked');
    const swapped = [ids[0], ids[1], ids[2], ids[3], ids[9]];
    expect(game.updateStandingGroup(groupA.id, { dungeonId: 'bearCave', heroIds: swapped, retreatRuleId: 'never', supplies: [] })).toBe('ok');
    expect(groupB.heroIds).not.toContain(ids[9]);
    expect(game.getTodaysExpedition(groupB.id).getHeroIds()).not.toContain(ids[9]);
    expect(game.getTodaysExpedition(groupA.id).getHeroIds()).toContain(ids[9]);
  });

  it('eine bewusst ausgesetzte Gruppe bleibt heute ausgesetzt', () => {
    const game = gameWithHeroes(5);
    const ids = startTeamIds(game);
    game.createStandingGroup('bearCave', ids, 'never');
    const group = game.guild.standingGroups[0];
    game.skipStandingGroupToday(group.id);
    expect(game.updateStandingGroup(group.id, { dungeonId: 'bearCave', heroIds: ids, retreatRuleId: 'afterTwo', supplies: [] })).toBe('ok');
    expect(game.getTodaysExpedition(group.id)).toBeNull();
  });
});

describe('Ein Held gehört zu einer Gruppe', () => {
  it('eine neue Gruppe holt Helden aus einer bestehenden Gruppe heraus', () => {
    const game = gameWithHeroes(7);
    const ids = game.guild.heroes.map((hero) => hero.id);
    game.createStandingGroup('bearCave', ids.slice(0, 5), 'never');
    const groupA = game.guild.standingGroups[0];
    expect(game.createStandingGroup('bearCave', [ids[4], ids[5], ids[6]], 'never')).toBe('ok');
    expect(groupA.heroIds).not.toContain(ids[4]);
    expect(game.getTodaysExpedition(groupA.id).getHeroIds()).not.toContain(ids[4]);
    const groupB = game.guild.standingGroups[1];
    expect(game.getTodaysExpedition(groupB.id).getHeroIds()).toContain(ids[4]);
  });
});

describe('Entlassen', () => {
  it('geht auch für Helden einer Gruppe, die heute loszieht; der Held verlässt Gruppe und Run', () => {
    const game = gameWithHeroes(5);
    const ids = startTeamIds(game);
    game.createStandingGroup('bearCave', ids, 'never');
    const group = game.guild.standingGroups[0];
    expect(game.getGroupNameOfHero(ids[2])).toBe(group.name);
    expect(game.dismissHero(ids[2])).toBe(true);
    expect(game.guild.findHero(ids[2])).toBeNull();
    expect(group.heroIds).not.toContain(ids[2]);
    expect(game.getTodaysExpedition(group.id).getHeroIds()).not.toContain(ids[2]);
  });

  it('der letzte Held einer Gruppe: Gruppe und Run fallen weg', () => {
    const game = gameWithHeroes(5);
    const ids = startTeamIds(game);
    game.createStandingGroup('bearCave', [ids[0]], 'never');
    game.dismissHero(ids[0]);
    expect(game.guild.standingGroups.length).toBe(0);
    expect(game.guild.expeditions.length).toBe(0);
  });
});
