// ============================================================
// TODOBOX – Kasten "Was gibt es heute zu tun?" ganz oben im Tagesplan
// Zeigt nur Dinge, die eine Entscheidung brauchen (siehe systems/DailyTodo.js).
// Jede Zeile ist eine Karte wie im Gildenbuch: Symbol links, Text, rechts ein runder Knopf ("Öffnen", "Ersatz" …).
// Die ganze Zeile und der Knopf springen direkt an die richtige Stelle.
// Ist nichts zu tun, steht dort "Alles erledigt", und man kann den Tag beenden.
// Neu freigeschaltete Teile des Spiels stehen ganz oben mit kurzer Erklärung (das Tutorial).
// Der Eintrag "X Helden haben neue Ausrüstung" hat zusätzlich den Knopf "Alle ausrüsten" (Game.equipAllHeroes).
// ============================================================

import { getRiskLevelId } from './RiskBadge.js';
import { getRiskLevelById } from '../data/riskLevels.js';
import { t } from '../core/Language.js';
import { Sound } from './Sound.js';
import { getUnlock } from '../data/unlocks.js';
import { getDungeon } from '../data/dungeons.js';
import { getPositionName } from '../data/groupRules.js';
import { showToast } from './Toast.js';
import { createSpriteCanvas, createChestCanvas } from './PixelArt.js';
import { getLootBoxType } from '../data/lootBoxes.js';

// Text pro Eintrag, abhängig von der Anzahl
// (die Sätze stehen in data/texts unter "todo", z.B. t('todo.boxes', { count: 3 }))
function getTodoText(todo) {
  if (todo.id === 'newDungeon') {
    return t('todo.newDungeon', { name: getDungeon(todo.dungeonId).name });
  }
  if (todo.id === 'groupSkipped') {
    return t('todo.groupSkipped', { group: todo.groupName, reason: describeSkipReason(todo.reason) });
  }
  return t('todo.' + todo.id, { count: todo.count });
}

// Einschätzungen, bei denen ein neuer Dungeon für die Gruppe noch zu schwer ist (Ids aus data/riskLevels.js)
const TOO_HARD_RISKS = ['hopeless', 'risky'];

// Wichtige Einträge (rot statt gold)
const WARNING_IDS = ['groupSkipped', 'groupMissing', 'raidNotReady', 'upkeep', 'unhappy'];

// Symbol (Pixel-Bild aus data/sprites.js) und Knopf-Text (todo.action… in data/texts) pro Eintrag
const TODO_LOOKS = {
  groupSkipped: { sprite: 'iconShield', action: 'substitute' },
  groupMissing: { sprite: 'iconHero', action: 'substitute' },
  raidNotReady: { sprite: 'iconSkull', action: 'setUp' },
  newDungeon: { sprite: 'iconSkull', action: 'look' },
  talents: { sprite: 'iconStar', action: 'choose' },
  raidLoot: { sprite: 'iconStar', action: 'distribute' },
  boxes: { sprite: 'chestClosed', action: 'open' },
  newGear: { sprite: 'iconArmor', action: 'look' },
  building: { sprite: 'iconHammer', action: 'build' },
  upkeep: { sprite: 'coin', action: 'look' },
  unhappy: { sprite: 'coin', action: 'look' },
  groups: { sprite: 'iconSword', action: 'plan' },
  candidate: { sprite: 'iconHero', action: 'look' },
};
const DEFAULT_LOOK = { sprite: 'iconNote', action: 'go' };

// onGoTo(screenId) = zu einem Bildschirm springen
export function createTodoBox(game, onGoTo) {
  const todos = game.getDailyTodos();
  const box = document.createElement('section');
  box.className = 'panel todo-box';
  box.innerHTML = '<h2></h2><div class="todo-list"></div>';
  box.querySelector('h2').textContent = t('todo.title');
  const list = box.querySelector('.todo-list');

  if (todos.length === 0) {
    list.innerHTML = '<p class="todo-done"></p>';
    list.querySelector('.todo-done').textContent = t('todo.allDone');
    return box;
  }
  for (const todo of todos) {
    if (todo.id === 'unlock') {
      list.appendChild(createUnlockEntry(game, todo, onGoTo));
      continue;
    }
    const card = createTodoCard(todo, () => {
      Sound.click();
      onGoTo(todo.screenId, todo);
    });
    if (todo.id === 'newDungeon') {
      addNewDungeonRisk(game, todo, card);
    }
    if (todo.id === 'newGear') {
      card.querySelector('.todo-actions').appendChild(createEquipAllButton(game));
    }
    list.appendChild(card);
  }
  return box;
}

// Eine Zeile: Symbol, Text und Knopf. onGo = springt an die richtige Stelle.
function createTodoCard(todo, onGo) {
  const look = TODO_LOOKS[todo.id] || DEFAULT_LOOK;
  const card = document.createElement('div');
  card.className = 'todo-card' + (WARNING_IDS.includes(todo.id) ? ' warning' : '');
  card.innerHTML = '<span class="todo-icon"></span><span class="todo-text"></span><span class="todo-actions"><button class="todo-action"></button></span>';
  // Kisten in den Farben der Holzkiste, sonst ein Symbol
  const icon = todo.id === 'boxes' ? createChestCanvas(getLootBoxType('wood'), 2) : createSpriteCanvas(look.sprite, 2);
  card.querySelector('.todo-icon').appendChild(icon);
  card.querySelector('.todo-text').textContent = getTodoText(todo);
  card.querySelector('.todo-action').textContent = t('todo.action.' + look.action);
  // Antippen der Zeile wirkt wie der Knopf (außer auf einem anderen Knopf, z.B. "Alle ausrüsten")
  card.addEventListener('click', (event) => {
    const clickedButton = event.target.closest('button');
    if (clickedButton && !clickedButton.classList.contains('todo-action')) {
      return;
    }
    onGo();
  });
  return card;
}

// "Neuer Dungeon offen": Wie stünde die erste Gruppe dort? Ist es noch zu schwer ("Riskant" oder "Aussichtslos"),
// wird die Zeile rot und sagt, dass die Gruppe erst stärker werden sollte (damit Neulinge nicht in eine
// Niederlagen-Serie laufen). Die Einschätzung kommt aus RiskBadge.js (zwischengespeichert).
function addNewDungeonRisk(game, todo, card) {
  const group = game.guild.standingGroups[0];
  if (!group) {
    return;
  }
  const heroes = group.heroIds.map((heroId) => game.guild.findHero(heroId)).filter((hero) => hero);
  const level = getRiskLevelById(getRiskLevelId(game, heroes, todo.dungeonId));
  if (!level || level.id === 'unknown') {
    return;
  }
  const note = document.createElement('span');
  note.className = 'todo-note';
  if (TOO_HARD_RISKS.includes(level.id)) {
    card.classList.add('warning');
    note.textContent = t('todo.newDungeonTooHard', { group: group.name, risk: level.name });
  } else {
    note.textContent = t('todo.newDungeonRisk', { group: group.name, risk: level.name });
  }
  card.querySelector('.todo-text').appendChild(note);
}

// Grund, warum eine Gruppe heute aussetzt, in Worten: "Tank verletzt", "nur 2 Helden einsatzbereit"
// (reason kommt aus systems/StandingGroups.js getSafetyProblem)
export function describeSkipReason(reason) {
  if (reason.id === 'tooFew') {
    return t('todo.skipTooFew', { count: reason.count });
  }
  const key = reason.id === 'injured' ? 'todo.skipInjured' : 'todo.skipMissing';
  return t(key, { position: getPositionName(reason.positionId) });
}

// Knopf "Alle ausrüsten" für den Eintrag "X Helden haben neue Ausrüstung".
// Die Rückmeldung zeigt, wie viele Upgrades angelegt wurden, und hat "Rückgängig".
function createEquipAllButton(game) {
  const equipButton = document.createElement('button');
  equipButton.className = 'todo-equip-all';
  equipButton.textContent = t('todo.equipAll');
  equipButton.title = t('todo.equipAllInfo');
  equipButton.addEventListener('click', () => {
    const snapshot = game.getEquipmentSnapshot(game.guild.heroes.map((hero) => hero.id));
    const count = game.equipAllHeroes();
    if (count > 0) {
      Sound.itemReveal(2);
      showToast(t('todo.equipAllDone', { count }), '#1eff00', {
        label: t('heroes.undo'),
        onClick: () => {
          Sound.click();
          game.restoreEquipment(snapshot);
        },
      });
    } else {
      Sound.click();
      showToast(t('todo.equipAllNothing'), '#9d9d9d');
    }
    game.emit('changed'); // auch ohne Tausch: die "neu"-Markierungen sind weg
  });
  return equipButton;
}

// Neu freigeschaltet (Tutorial): Name, kurze Erklärung und "Ansehen ›".
// Antippen springt hin, danach verschwindet der Hinweis.
function createUnlockEntry(game, todo, onGoTo) {
  const unlock = getUnlock(todo.unlockId);
  const entry = document.createElement('div');
  entry.className = 'todo-unlock';
  entry.innerHTML = '<b class="todo-unlock-name"></b><span class="todo-unlock-text"></span><button class="todo-unlock-button"></button>';
  entry.querySelector('.todo-unlock-button').textContent = t('todo.look');
  entry.querySelector('.todo-unlock-name').textContent = t('todo.unlockNew', { name: unlock.name });
  entry.querySelector('.todo-unlock-text').textContent = unlock.text;
  entry.querySelector('.todo-unlock-button').addEventListener('click', () => {
    Sound.click();
    game.acknowledgeUnlock(unlock.id);
    if (unlock.screenId) {
      onGoTo(unlock.screenId);
    }
  });
  return entry;
}

// Kurzer Text für einen Eintrag (auch für die "Weiter"-Leiste, siehe NextTodoBar.js)
export function describeTodo(todo) {
  if (todo.id === 'unlock') {
    return t('todo.unlockNew', { name: getUnlock(todo.unlockId).name });
  }
  return getTodoText(todo);
}
