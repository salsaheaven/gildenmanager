// ============================================================
// GROUPCARD – eine stehende Gruppe als Karte auf dem Gruppen-Brett (Dungeon-Reiter)
// Auf einen Blick: Name, Status ("zieht heute los" / "setzt aus: Tank verletzt"), Ziel-Dungeon mit Stufe,
// Einschätzung und die Porträts. Darunter höchstens drei Knöpfe: Bearbeiten, Heute aussetzen bzw. Wieder einplanen,
// Ausrüsten. Fehlt heute jemand und gibt es Ersatz, steht dort "Ersatz einsetzen".
// Ein Tipp auf die Karte (außerhalb der Knöpfe) öffnet ebenfalls den Gruppen-Editor (GroupEditor.js).
// ============================================================

import { t } from '../core/Language.js';
import { getDungeon } from '../data/dungeons.js';
import { getPositionName } from '../data/groupRules.js';
import { createHeroCanvas } from './PixelArt.js';
import { createCompactRiskBadge } from './RiskBadge.js';
import { describeSkipReason } from './TodoBox.js';
import { announceEquipBest } from './HeroDetailPanel.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';

// group = stehende Gruppe, onEdit(groupId) = Gruppen-Editor öffnen
export function createGroupCard(game, group, onEdit) {
  const expedition = game.getTodaysExpedition(group.id);
  const dungeon = getDungeon(group.dungeonId);
  const status = getGroupStatus(game, group, expedition);

  const card = document.createElement('div');
  card.className = 'group-card status-' + status.kind;
  card.innerHTML = `
    <div class="group-card-head">
      <b class="group-card-name"></b>
      <span class="group-card-status"></span>
    </div>
    <div class="group-card-target"><span class="group-card-dungeon"></span><span class="group-card-risk"></span></div>
    <div class="group-card-heroes"></div>
    <div class="group-card-note"></div>
    <div class="group-card-actions"></div>
  `;
  card.querySelector('.group-card-name').textContent = group.name;
  card.querySelector('.group-card-status').textContent = status.text;
  card.querySelector('.group-card-dungeon').textContent = '→ ' + dungeon.name + ' · ' + t('groups.level', { level: dungeon.level });

  // Porträts: wer heute mitgeht (mit Ersatz), sonst die Mitglieder (verletzte blass)
  const heroIds = expedition ? expedition.getHeroIds() : group.heroIds;
  const heroes = heroIds.map((heroId) => game.guild.findHero(heroId)).filter((hero) => hero);
  const heroRow = card.querySelector('.group-card-heroes');
  for (const hero of heroes) {
    heroRow.appendChild(createPortrait(hero, !group.heroIds.includes(hero.id)));
  }
  if (expedition) {
    card.querySelector('.group-card-risk').appendChild(
      createCompactRiskBadge(game, heroes, group.dungeonId, expedition.retreatRuleId, expedition.supplies));
  }

  // Wer fehlt heute? (verletzte Mitglieder) und ggf. "Ersatz einsetzen"
  const note = card.querySelector('.group-card-note');
  const actions = card.querySelector('.group-card-actions');
  const missing = expedition ? game.getMissingMembers(group.id) : [];
  if (missing.length > 0) {
    note.textContent = t('parts.missingToday', { list: missing.map((entry) =>
      t('parts.injuredMember', { name: entry.hero.name.split(' ')[0], position: getPositionName(entry.positionId) })).join(', ') });
    if (game.findNextSubstitute(group.id)) {
      actions.appendChild(createButton(t('parts.substitute'), 'group-substitute', () => {
        const substitute = game.addSubstitute(group.id);
        showToast(substitute ? t('parts.substituteIn', { name: substitute.name, group: group.name }) : t('parts.noSubstitute'),
          substitute ? '#1eff00' : '#ff6b6b');
      }));
    }
  }

  actions.appendChild(createButton(t('groups.edit'), 'group-edit primary', () => onEdit(group.id)));
  if (expedition) {
    const skip = createButton(t('parts.skip'), 'group-skip', () => game.skipStandingGroupToday(group.id));
    skip.title = t('parts.skipInfo');
    actions.appendChild(skip);
  } else if (status.kind === 'paused') {
    actions.appendChild(createButton(t('parts.replan'), 'group-replan', () => {
      if (!game.planStandingGroup(group.id)) {
        showToast(t('parts.nobodyCanGo', { group: group.name }), '#ff6b6b');
      }
      game.emit('changed');
    }));
  }
  actions.appendChild(createButton(t('common.equip'), 'group-equip', () => {
    const snapshot = game.getEquipmentSnapshot(heroIds);
    const count = game.equipBestForGroup(heroIds);
    announceEquipBest(game, count, group.name, snapshot);
  }));

  // Tipp auf die Karte selbst (nicht auf einen Knopf): Editor öffnen
  card.addEventListener('click', (event) => {
    if (event.target.closest('button')) {
      return;
    }
    Sound.click();
    onEdit(group.id);
  });
  return card;
}

// Status in Worten und als Art (für die Farbe): going = zieht heute los, paused = setzt aus,
// injured = alle verletzt, raid = Raid-Tag (keine Dungeons)
function getGroupStatus(game, group, expedition) {
  if (expedition) {
    return { kind: 'going', text: t('dungeon.goesToday') };
  }
  if (game.areDungeonsClosedToday()) {
    return { kind: 'raid', text: t('dungeon.raidWaits') };
  }
  const allInjured = group.heroIds.every((heroId) => {
    const hero = game.guild.findHero(heroId);
    return !hero || hero.isInjured();
  });
  if (allInjured) {
    return { kind: 'injured', text: t('parts.allInjured') };
  }
  if (group.skipReason) {
    return { kind: 'paused', text: t('parts.sittingOutBecause', { reason: describeSkipReason(group.skipReason) }) };
  }
  return { kind: 'paused', text: t('parts.sittingOut') };
}

// Kleines Porträt (verletzte blass, Ersatz mit kleinem "+")
function createPortrait(hero, isSubstitute) {
  const wrap = document.createElement('span');
  wrap.className = 'group-card-hero';
  wrap.classList.toggle('injured', hero.isInjured());
  wrap.classList.toggle('substitute', isSubstitute);
  wrap.appendChild(createHeroCanvas(hero, 2));
  wrap.title = hero.name + ' · ' + hero.getClass().name + ' · ' + t('common.lv') + ' ' + hero.level +
    (hero.isInjured() ? t('heroes.injuredShort') : '') + (isSubstitute ? ' · ' + t('groups.substitute') : '');
  return wrap;
}

function createButton(label, className, onClick) {
  const button = document.createElement('button');
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', () => {
    Sound.click();
    onClick();
  });
  return button;
}
