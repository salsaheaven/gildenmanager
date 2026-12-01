// ============================================================
// ROLEOVERVIEW – Heldenübersicht nach Rolle (Tank, Schaden, Unterstützer, Heiler),
// innerhalb jeder Rolle nach Nahkampf (vorne) und Fernkampf (hinten)
//   - oben der Gruppen-Zähler: "2 Gruppen möglich · Für Gruppe 3 fehlen: 1 Heiler, 2 weitere Helden"
//     (gezählt werden nur freie Helden: nicht verletzt, heute noch nicht eingeplant)
//   - darunter ein Block pro Rolle, darin eine Zeile pro Reihe mit kleinen Kacheln: Bild, Level und Zeichen
//     (neu = neue Ausrüstung, ★ = Talent frei, ✚ = verletzt, ☹ = unzufrieden; eingeplante Helden sind blasser)
//   - unten auf jeder Kachel die Stärke als kleine Symbole: die Konter eines Spezialisten oder ⚡ für ein Kraftpaket
//     (systems/HeroCounters.js, data/counters.js)
//   - ganz unten eine kleine Legende der Symbole
// Innerhalb einer Zeile stehen gleiche Klassen nebeneinander, die höchsten Level zuerst.
// Tippt man eine Kachel an, wird onSelect(heroId) aufgerufen.
// renderRoleTiles zeichnet nur die Blöcke mit den Kacheln (ohne Zähler), z.B. für die Gruppenwahl beim Dungeon.
// Reihenfolge der Rollen und Reihen: HERO_LIST_ROLES / HERO_LIST_ROWS in data/groupRules.js.
// ============================================================

import { t } from '../core/Language.js';
import { GROUP_RULES, HERO_LIST_ROLES, HERO_LIST_ROWS, getPositionId, getPositionName } from '../data/groupRules.js';
import { HERO_CLASSES, ROLE_NAMES } from '../data/heroClasses.js';
import { COUNTERS } from '../data/counters.js';
import { getHeroCounters, isPowerClass } from '../systems/HeroCounters.js';
import { createHeroCanvas, createSpriteCanvas } from './PixelArt.js';
import { createIconChip, POSITION_ICONS, COUNTER_ICONS, POWER_ICON } from './UiIcons.js';
import { attachInfo } from './InfoTip.js';
import { Sound } from './Sound.js';

// Symbol pro Rolle im Kopf eines Blocks (Schaden hat kein eigenes Positions-Symbol, er nimmt das Schwert)
const ROLE_ICONS = { tank: 'iconShield', damage: 'iconSword', support: 'iconStar', healer: 'iconHeal' };

// Alle Helden in der Reihenfolge der Liste: [{ role, rows: [{ row, positionId, heroes }] }]
// Rollen und Reihen ohne Helden sind trotzdem dabei (heroes = leer).
export function getHeroListGroups(heroes) {
  const groups = [];
  for (const role of HERO_LIST_ROLES) {
    const rows = [];
    for (const listRow of HERO_LIST_ROWS) {
      const rowHeroes = heroes.filter((hero) => hero.getClass().role === role && hero.getClass().row === listRow.row);
      rowHeroes.sort(compareInRow);
      rows.push({ row: listRow.row, positionId: listRow.positionId, heroes: rowHeroes });
    }
    groups.push({ role: role, rows: rows });
  }
  return groups;
}

// Alle Helden als eine Liste in der Reihenfolge der Übersicht (für das Blättern ‹ › im Heldenbildschirm)
export function getHeroesInListOrder(heroes) {
  const ordered = [];
  for (const group of getHeroListGroups(heroes)) {
    for (const row of group.rows) {
      ordered.push(...row.heroes);
    }
  }
  return ordered;
}

// Sortierung innerhalb einer Zeile: Klassen in der Reihenfolge von HERO_CLASSES, dann höchstes Level zuerst
function compareInRow(a, b) {
  const classA = HERO_CLASSES.findIndex((heroClass) => heroClass.id === a.classId);
  const classB = HERO_CLASSES.findIndex((heroClass) => heroClass.id === b.classId);
  if (classA !== classB) {
    return classA - classB;
  }
  return b.level - a.level;
}

// container = wohin die Übersicht gezeichnet wird, selectedHeroId = hervorgehobener Held
export function renderRoleOverview(container, game, selectedHeroId, onSelect) {
  container.innerHTML = '';
  container.appendChild(createGroupCounter(game));
  renderRoleTiles(container, game, {
    isSelected: (hero) => hero.id === selectedHeroId,
    isDisabled: () => false,
    onSelect: onSelect,
  });
  container.appendChild(createCounterLegend());
}

// Ein Block pro Rolle, darin eine Zeile pro Reihe (Nahkampf, Fernkampf) mit Kacheln, angehängt an container.
// options = { isSelected(hero), isDisabled(hero), onSelect(heroId),
//             onlyPosition (freiwillig: nur Helden dieser Position zeigen, z.B. 'healer' oder 'melee'),
//             getNote(hero) (freiwillig: kurzer Hinweis auf der Kachel, z.B. "Gr. B" für die Gruppe des Helden) }
// Leere Reihen werden weggelassen; eine Rolle ganz ohne Helden zeigt "niemand".
export function renderRoleTiles(container, game, options) {
  for (const group of getHeroListGroups(game.guild.heroes)) {
    // Nur eine Position zeigen: Helden anderer Positionen fallen heraus
    const rows = group.rows.map((row) => ({
      ...row,
      heroes: options.onlyPosition
        ? row.heroes.filter((hero) => getPositionId(hero.getClass()) === options.onlyPosition) : row.heroes,
    }));
    const roleHeroes = rows.flatMap((row) => row.heroes);
    if (options.onlyPosition && roleHeroes.length === 0) {
      continue;
    }

    const block = document.createElement('div');
    block.className = 'role-row role-' + group.role;
    block.innerHTML = '<div class="role-row-head"></div>';
    const freeCount = roleHeroes.filter((hero) => !hero.isInjured() && !game.guild.isHeroBusy(hero.id)).length;
    const head = block.querySelector('.role-row-head');
    head.appendChild(createSpriteCanvas(ROLE_ICONS[group.role], 2));
    head.insertAdjacentHTML('beforeend', '<span></span>');
    head.querySelector('span').textContent = ROLE_NAMES[group.role] + ' ' + roleHeroes.length +
      (freeCount < roleHeroes.length ? t('heroes.free', { count: freeCount }) : '');

    for (const row of rows) {
      if (row.heroes.length === 0) {
        continue;
      }
      const line = document.createElement('div');
      line.className = 'role-subrow';
      line.innerHTML = '<div class="role-subrow-head"></div><div class="role-tiles"></div>';
      const subHead = line.querySelector('.role-subrow-head');
      subHead.appendChild(createSpriteCanvas(POSITION_ICONS[row.positionId], 1));
      subHead.insertAdjacentHTML('beforeend', '<span></span>');
      subHead.querySelector('span').textContent = getPositionName(row.positionId);
      const tiles = line.querySelector('.role-tiles');
      for (const hero of row.heroes) {
        tiles.appendChild(createHeroTile(game, hero, options));
      }
      block.appendChild(line);
    }
    if (roleHeroes.length === 0) {
      block.insertAdjacentHTML('beforeend', '<span class="hint">' + t('heroes.nobody') + '</span>');
    }
    container.appendChild(block);
  }
}

// Kleine Legende: welches Symbol welcher Konter ist, dazu ⚡ = Kraftpaket (Erklärung in der Info-Blase)
function createCounterLegend() {
  const legend = document.createElement('div');
  legend.className = 'counter-legend';
  legend.insertAdjacentHTML('beforeend', '<span class="counter-legend-title"></span>');
  legend.querySelector('.counter-legend-title').textContent = t('heroes.counterLegend') + ':';
  const entries = COUNTERS.map((counter) => ({ sprite: COUNTER_ICONS[counter.id], name: counter.name }));
  entries.push({ sprite: POWER_ICON, name: t('heroes.powerClass') });
  for (const entry of entries) {
    const element = document.createElement('span');
    element.className = 'counter-legend-entry';
    element.appendChild(createSpriteCanvas(entry.sprite, 2));
    element.insertAdjacentHTML('beforeend', '<span></span>');
    element.querySelector('span').textContent = entry.name;
    legend.appendChild(element);
  }
  attachInfo(legend, t('heroes.counterLegendInfo'));
  return legend;
}

// Symbole unten auf der Kachel: die Konter eines Spezialisten bzw. ⚡ bei einem Kraftpaket
function createCounterIcons(hero) {
  const box = document.createElement('span');
  box.className = 'hero-tile-counters';
  for (const counterId of getHeroCounters(hero)) {
    box.appendChild(createSpriteCanvas(COUNTER_ICONS[counterId], 2));
  }
  if (isPowerClass(hero.classId)) {
    box.appendChild(createSpriteCanvas(POWER_ICON, 2));
  }
  return box;
}

// Text für den Tooltip der Kachel: "Fluch lösen, Abfangen" bzw. "Kraftpaket: Stärkste Heilung"
function describeCounters(hero) {
  if (isPowerClass(hero.classId)) {
    return t('heroes.powerClass') + ': ' + hero.getClass().strength;
  }
  return getHeroCounters(hero).map((counterId) => COUNTERS.find((counter) => counter.id === counterId).name).join(', ');
}

// Kasten oben, kurz: "2 Gruppen frei"; was für die nächste fehlt, steht in der Info-Blase
export function createGroupCounter(game) {
  const result = game.countPossibleGroups();
  const missingParts = [];
  for (const positionId in GROUP_RULES.required) {
    if (result.missing[positionId]) {
      missingParts.push(result.missing[positionId] + ' ' + getPositionName(positionId));
    }
  }
  if (result.missing.any) {
    missingParts.push(t('heroes.moreHeroes', { count: result.missing.any }));
  }
  const text = t('heroes.groupsFree', { count: result.groups });
  const chip = createIconChip('iconHero', text + t('heroes.forGroup', { number: result.groups + 1, missing: missingParts.join(', ') }),
    t('heroes.groupCountInfo'),
    result.groups > 0 ? 'ok' : 'missing');
  chip.classList.add('group-count-line');
  return chip;
}

// Eine Kachel: Bild, Vorname, Level und kleine Zeichen
function createHeroTile(game, hero, options) {
  const tile = document.createElement('button');
  tile.className = 'hero-tile';
  tile.style.setProperty('--rarity', hero.getRarity().color);
  tile.classList.toggle('selected', options.isSelected(hero));
  tile.disabled = options.isDisabled(hero);
  tile.classList.toggle('busy', game.guild.isHeroBusy(hero.id));
  tile.classList.toggle('injured', hero.isInjured());
  tile.title = hero.name + ' · ' + hero.getClass().name + ' · ' + t('common.lv') + ' ' + hero.level +
    (game.guild.isHeroBusy(hero.id) ? t('heroes.inDungeonToday') : '') + (hero.isInjured() ? t('heroes.injuredShort') : '');
  const counterText = describeCounters(hero);
  if (counterText) {
    tile.title += '\n' + counterText;
  }
  tile.appendChild(createHeroCanvas(hero, 3));
  tile.insertAdjacentHTML('beforeend', '<span class="hero-tile-name"></span><span class="hero-tile-level"></span><span class="hero-tile-marks"></span>');
  tile.querySelector('.hero-tile-name').textContent = hero.name.split(' ')[0];
  tile.querySelector('.hero-tile-level').textContent = 'Lv ' + hero.level;
  tile.appendChild(createCounterIcons(hero));
  const note = options.getNote ? options.getNote(hero) : '';
  if (note) {
    tile.insertAdjacentHTML('beforeend', '<span class="hero-tile-note"></span>');
    tile.querySelector('.hero-tile-note').textContent = note;
  }

  const marks = tile.querySelector('.hero-tile-marks');
  if (game.getSlotsWithNewGear(hero.id).length > 0) {
    marks.insertAdjacentHTML('beforeend', '<span class="new-gear-badge" title="' + t('heroes.newGearAvailable') + '">' + t('common.new') + '</span>');
  }
  if (hero.getFreeTalentPicks() > 0) {
    marks.insertAdjacentHTML('beforeend', '<span class="talent-free-chip" title="' + t('heroes.talentFreeShort') + '">★</span>');
  }
  if (hero.isInjured()) {
    marks.insertAdjacentHTML('beforeend', '<span class="mark-injured" title="' + t('heroes.injuredMark') + '">✚</span>');
  }
  if (hero.isUnhappy()) {
    marks.insertAdjacentHTML('beforeend', '<span class="unhappy-chip" title="' + t('heroes.unhappyMark') + '">☹</span>');
  }

  tile.addEventListener('click', () => {
    Sound.click();
    options.onSelect(hero.id);
  });
  return tile;
}
