// ============================================================
// RISKBADGE – zeigt die Einschätzung für einen Dungeon-Run in Worten (Dungeon-Bildschirm und Tagesplan)
// z.B. "Riskant · Gefallene: oft", dazu die größte Gefahr. Ohne Helden: "Unbekannt (erst Helden wählen)".
// (Dungeonwissen durch Erkunden gibt es seit 2026-12-01 nicht mehr: Die Einschätzung ist immer genau.)
// Die Stufen und Farben stehen in data/riskLevels.js.
// Nimmt die Gruppe keine Vorräte mit, zeigt sie zusätzlich, was die besten Tränke bringen würden (Tränke-Ratgeber).
// ============================================================

import { t } from '../core/Language.js';
import { estimateRunChances } from '../systems/combat/ChanceEstimator.js';
import { attachInfo } from './InfoTip.js';
import { getRiskLevel, getFallLevel, UNKNOWN_RISK, RISK_SIMULATION_COUNT, SUPPLY_ADVICE_MIN_GAIN } from '../data/riskLevels.js';
import { suggestSupplies } from '../systems/SupplyAdvice.js';
import { getConsumable } from '../data/consumables.js';

// Die Einschätzung als Daten (für den Kasten unten und für den Knopf "Auto-Gruppe"):
// { id, name, color, detail, title, likelyCause, withSupplies }. id = Kennung der Stufe ('hopeless', 'unknown', 'risky' …). detail = Zusatz wie "· Gefallene: oft".
// withSupplies = nur wenn die Gruppe keine Vorräte mitnimmt und Tränke die Einschätzung deutlich verbessern würden:
//                { names: "Wutelixier + Steinhaut", name: "Machbar", color } (Tränke-Ratgeber, siehe systems/SupplyAdvice.js)
export function getRiskSummary(game, heroes, dungeonId, supplies = []) {
  if (heroes.length === 0) {
    return {
      id: UNKNOWN_RISK.id, name: UNKNOWN_RISK.name, color: UNKNOWN_RISK.color, detail: '(' + UNKNOWN_RISK.hint + ')', likelyCause: null,
      title: t('parts.riskUnknownTitle'), withSupplies: null,
    };
  }
  const chances = estimateChancesFor(heroes, dungeonId, supplies);
  const level = getRiskLevel(chances.winRate);
  const summary = {
    id: level.id, name: level.name, color: level.color, withSupplies: null, title: '',
    detail: t('parts.riskFallen', { level: getFallLevel(chances.fallenRate).name }),
    likelyCause: chances.likelyCause,
  };
  // Ohne Vorräte: Was würden die besten Tränke bringen?
  if (supplies.length === 0) {
    summary.withSupplies = getSupplyUpgrade(game, heroes, dungeonId, chances);
  }
  return summary;
}

// Nur die Kennung der Einschätzung ('hopeless', 'unknown', 'risky' …), ohne Tränke-Ratgeber
// (spart Simulationen, z.B. für die Nachfrage bei "Tag beenden", siehe EndDayCheck.js).
// Ergibt dieselbe Stufe wie getRiskSummary (gleiche Simulation mit festem Zufall).
export function getRiskLevelId(game, heroes, dungeonId, supplies = []) {
  if (heroes.length === 0) {
    return UNKNOWN_RISK.id;
  }
  return getRiskLevel(estimateChancesFor(heroes, dungeonId, supplies).winRate).id;
}

// Siegchance der Gruppe mit diesen Vorräten
function estimateChancesFor(heroes, dungeonId, supplies) {
  return estimateRunChances({ heroes, dungeonId, supplies, count: RISK_SIMULATION_COUNT });
}

// "Mit Wutelixier + Steinhaut: Machbar" – nur wenn die Tränke die Siegchance deutlich heben, sonst null
function getSupplyUpgrade(game, heroes, dungeonId, chances) {
  const suggestion = suggestSupplies(game.guild, dungeonId, chances.likelyCause ? [chances.likelyCause.type] : []);
  if (suggestion.length === 0) {
    return null;
  }
  const better = estimateChancesFor(heroes, dungeonId, suggestion);
  if (better.winRate - chances.winRate < SUPPLY_ADVICE_MIN_GAIN) {
    return null;
  }
  const level = getRiskLevel(better.winRate);
  return { names: suggestion.map((id) => getConsumable(id).name).join(' + '), name: level.name, color: level.color };
}

// heroes = Hero-Objekte der Gruppe, supplies = mitgenommene Verbrauchsgüter.
export function createRiskBadge(game, heroes, dungeonId, supplies = []) {
  return createRiskBadgeFromSummary(game, getRiskSummary(game, heroes, dungeonId, supplies));
}

// Dasselbe Kästchen aus einer schon berechneten Einschätzung (spart die zweite Simulation)
export function createRiskBadgeFromSummary(game, summary) {
  const badge = document.createElement('div');
  badge.className = 'risk-badge';
  badge.innerHTML = '<span class="risk-label"></span> <b class="risk-name"></b> <span class="risk-fall"></span>';
  badge.querySelector('.risk-label').textContent = t('parts.riskLabel');
  badge.style.setProperty('--risk-color', summary.color);
  badge.querySelector('.risk-name').textContent = summary.name;
  badge.querySelector('.risk-fall').textContent = summary.detail;
  badge.title = summary.title;
  // Tränke-Ratgeber: "Mit Wutelixier + Steinhaut: Machbar"
  if (summary.withSupplies) {
    const supplyLine = document.createElement('div');
    supplyLine.className = 'risk-supplies';
    supplyLine.style.setProperty('--risk-color', summary.withSupplies.color);
    supplyLine.innerHTML = '<span class="risk-supplies-text"></span> <b class="risk-supplies-name"></b>';
    supplyLine.querySelector('.risk-supplies-text').textContent = t('parts.riskWithSupplies', { names: summary.withSupplies.names });
    supplyLine.querySelector('.risk-supplies-name').textContent = summary.withSupplies.name;
    badge.appendChild(supplyLine);
  }
  // Die größte Gefahr (häufigste Ursache in den simulierten Niederlagen)
  if (summary.likelyCause) {
    const forecastLine = document.createElement('div');
    forecastLine.className = 'risk-forecast';
    forecastLine.textContent = t('parts.riskForecast', { name: summary.likelyCause.name });
    badge.appendChild(forecastLine);
  }
  return badge;
}

// Kompakte Einschätzung: nur das Wort ("Riskant"), alle Einzelheiten in der Info-Blase (Antippen / Maus drüber)
export function createCompactRiskBadge(game, heroes, dungeonId, supplies = []) {
  const summary = getRiskSummary(game, heroes, dungeonId, supplies);
  const badge = createRiskBadgeFromSummary(game, summary);
  badge.classList.add('compact');
  const forecast = summary.likelyCause ? t('parts.riskBiggest', { name: summary.likelyCause.name }) : '';
  const supplyText = summary.withSupplies ? ' ' + t('parts.riskWithSupplies', { names: summary.withSupplies.names }) + ' ' + summary.withSupplies.name + '.' : '';
  attachInfo(badge, t('parts.riskInfo', { name: summary.name, detail: summary.detail, title: summary.title, forecast }) + supplyText);
  return badge;
}
