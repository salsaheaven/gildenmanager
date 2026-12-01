// ============================================================
// DUNGEONCHOOSER – Ziel einer Gruppe wählen (im Gruppen-Editor, Schritt "Ziel")
// Eine ruhige Liste, ein Dungeon pro Zeile:
//   Name, darunter in Worten "Stufe 10 · 3× geschafft · Bosse bekannt 1/2" (statt rätselhafter Symbole),
//   rechts die Einschätzung für die gerade gewählte Aufstellung (nur wenn Helden gewählt und der Dungeon erkundet ist).
// Gewählter Dungeon hervorgehoben, neue Dungeons mit "Neu", gesperrte blass mit "erst X schaffen".
// Ein Tipp wählt den Dungeon (onChoose).
// ============================================================

import { t } from '../core/Language.js';
import { DUNGEONS, getDungeon } from '../data/dungeons.js';
import { getRiskLevelId } from './RiskBadge.js';
import { getRiskLevelById } from '../data/riskLevels.js';
import { createSpriteCanvas } from './PixelArt.js';
import { Sound } from './Sound.js';

// options = { selectedId, heroes (gewählte Helden, für die Einschätzung), retreatRuleId, supplies, onChoose(dungeonId) }
export function renderDungeonChooser(container, game, options) {
  container.innerHTML = '';
  const list = document.createElement('div');
  list.className = 'dungeon-chooser';
  let lockedShown = false;
  for (const dungeon of DUNGEONS) {
    if (!game.isDungeonUnlocked(dungeon.id)) {
      // Nur der nächste gesperrte Dungeon, damit die Liste kurz bleibt
      if (!lockedShown) {
        list.appendChild(createLockedRow(dungeon));
        lockedShown = true;
      }
      continue;
    }
    list.appendChild(createRow(game, dungeon, options));
  }
  container.appendChild(list);
}

// Eine offene Dungeon-Zeile zum Antippen
function createRow(game, dungeon, options) {
  const row = document.createElement('button');
  row.className = 'chooser-row';
  row.classList.toggle('selected', dungeon.id === options.selectedId);
  row.innerHTML = `
    <span class="chooser-main">
      <span class="chooser-name"></span>
      <span class="chooser-facts"></span>
    </span>
    <span class="chooser-risk"></span>
  `;
  const clears = game.guild.getClears(dungeon.id);
  row.querySelector('.chooser-name').textContent = dungeon.name;
  if (clears === 0) {
    row.querySelector('.chooser-name').insertAdjacentHTML('beforeend', ' <span class="chooser-new">' + t('common.new') + '</span>');
  }
  const knowledge = game.getDungeonKnowledge(dungeon.id);
  const facts = [t('groups.level', { level: dungeon.level })];
  facts.push(clears > 0 ? t('groups.clears', { count: clears }) : t('groups.neverCleared'));
  facts.push(t('groups.knowledge', { known: knowledge.known, total: knowledge.total }));
  row.querySelector('.chooser-facts').textContent = facts.join(' · ');

  // Einschätzung für die gewählte Aufstellung (ohne Helden oder ohne Wissen: nichts)
  if (options.heroes.length > 0 && knowledge.level !== 'none') {
    const level = getRiskLevelById(getRiskLevelId(game, options.heroes, dungeon.id, options.retreatRuleId, options.supplies));
    const risk = row.querySelector('.chooser-risk');
    risk.textContent = level.name;
    risk.style.color = level.color;
  }
  row.addEventListener('click', () => {
    Sound.click();
    options.onChoose(dungeon.id);
  });
  return row;
}

// Der nächste gesperrte Dungeon: "🔒 Das Spukmoor · erst Die Frostzinne schaffen"
function createLockedRow(dungeon) {
  const row = document.createElement('div');
  row.className = 'chooser-row locked';
  row.appendChild(createSpriteCanvas('iconLock', 2));
  row.insertAdjacentHTML('beforeend', '<span class="chooser-main"><span class="chooser-name"></span><span class="chooser-facts"></span></span>');
  row.querySelector('.chooser-name').textContent = dungeon.name;
  row.querySelector('.chooser-facts').textContent = t('dungeon.lockedAfter', { name: getDungeon(dungeon.unlockAfter).name });
  return row;
}
