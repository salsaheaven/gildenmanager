// ============================================================
// ENDDAYCHECK – kurze Nachfrage bei "Tag beenden", wenn noch etwas offen ist, das etwas kostet
// (Helden ohne Aufgabe, Gruppen, denen jemand fehlt, Runs mit Einschätzung "Aussichtslos" oder in unerkundete Dungeons).
// Blockiert nie: "Trotzdem beenden" geht immer.
// Ist nichts offen, endet der Tag sofort ohne Nachfrage.
// Die offenen Punkte kommen aus systems/DailyTodo.js (getEndDayWarnings).
// ============================================================

import { t } from '../core/Language.js';
import { Sound } from './Sound.js';
import { getRiskLevelId } from './RiskBadge.js';
import { getDungeon } from '../data/dungeons.js';
import { RISK_LEVELS } from '../data/riskLevels.js';

// onGoTo(screenId) = zu einem Bildschirm springen
export function requestEndDay(game, onGoTo) {
  const warnings = game.getEndDayWarnings(getRiskNotes(game));
  if (warnings.length === 0) {
    game.endDay();
    return;
  }
  const overlay = document.createElement('div');
  overlay.className = 'end-day-check';
  overlay.innerHTML = `
    <div class="panel end-day-check-box">
      <h2>${t('endDayCheck.title')}</h2>
      <div class="end-day-check-list"></div>
      <div class="end-day-check-actions">
        <button class="end-day-check-cancel">${t('endDayCheck.back')}</button>
        <button class="big-button end-day-check-confirm">${t('endDayCheck.confirm')}</button>
      </div>
    </div>
  `;
  const list = overlay.querySelector('.end-day-check-list');
  for (const warning of warnings) {
    const button = document.createElement('button');
    button.className = 'todo-entry warning';
    button.textContent = getWarningText(warning) + ' ›';
    button.addEventListener('click', () => {
      Sound.click();
      overlay.remove();
      onGoTo(warning.screenId);
    });
    list.appendChild(button);
  }
  overlay.querySelector('.end-day-check-cancel').addEventListener('click', () => {
    Sound.click();
    overlay.remove();
  });
  overlay.querySelector('.end-day-check-confirm').addEventListener('click', () => {
    Sound.click();
    overlay.remove();
    game.endDay();
  });
  // Tippen neben den Kasten = zurück
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) {
      overlay.remove();
    }
  });
  document.body.appendChild(overlay);
}

// Einschätzung jedes geplanten Runs (die Logik rechnet selbst keine Simulation): [{ groupName, dungeonId, riskId }]
// Einmalige Runs haben keinen Gruppennamen, dort steht "Run".
function getRiskNotes(game) {
  const notes = [];
  for (const expedition of game.guild.expeditions) {
    const heroes = expedition.getHeroIds().map((heroId) => game.guild.findHero(heroId)).filter((hero) => hero);
    const group = game.findStandingGroup(expedition.standingGroupId);
    notes.push({
      groupName: group ? group.name : t('endDayCheck.oneOffRun'),
      dungeonId: expedition.dungeonId,
      riskId: getRiskLevelId(game, heroes, expedition.dungeonId, expedition.retreatRuleId, expedition.supplies),
    });
  }
  return notes;
}

// Text einer Zeile, z.B. "Gruppe A: Aussichtslos in Die Brutnester"
function getWarningText(warning) {
  if (warning.id === 'riskyRun') {
    const key = warning.riskId === 'unknown' ? 'endDayCheck.riskUnknown' : 'endDayCheck.riskHopeless';
    const risk = RISK_LEVELS.find((level) => level.id === 'hopeless').name;
    return t(key, { group: warning.groupName, risk, dungeon: getDungeon(warning.dungeonId).name });
  }
  return t('endDayCheck.' + warning.id, { count: warning.count });
}
