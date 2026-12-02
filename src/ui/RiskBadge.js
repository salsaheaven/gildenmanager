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
import { EQUIPMENT_SLOTS } from '../entities/Hero.js';

// Zwischenspeicher für Einschätzungen: Jede Einschätzung simuliert den Dungeon viele Male (RISK_SIMULATION_COUNT).
// Das Ergebnis hängt nur von den Helden (Level, Ausrüstung, Talente …), dem Dungeon und den Vorräten ab
// und ist mit festem Zufall immer gleich. Deshalb wird es gemerkt, bis sich eins davon ändert.
// Ohne Zwischenspeicher rechnete jedes Neuzeichnen alle Gruppen neu (im Endgame mehrere Sekunden).
const chanceCache = new Map();
const CHANCE_CACHE_LIMIT = 300; // danach wird der Speicher geleert, damit er nicht endlos wächst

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
  const chances = estimateChancesFor(game, heroes, dungeonId, supplies);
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
  return getRiskLevel(estimateChancesFor(game, heroes, dungeonId, supplies).winRate).id;
}

// Schlüssel für den Zwischenspeicher: Dungeon, Vorräte und alle Helden (ohne Forschung, die hängt estimateChancesFor an)
function getCacheKey(heroes, dungeonId, supplies) {
  return dungeonId + '|' + supplies.join(',') + '|' + heroes.map(describeHeroForCache).join('|');
}

// Vollständiger Schlüssel mit der Forschung der Gilde
function getFullCacheKey(game, heroes, dungeonId, supplies) {
  const researchBonus = game.getDungeonResearchBonus();
  return getCacheKey(heroes, dungeonId, supplies) + '|' + researchBonus.damageDone + ',' + researchBonus.damageTaken;
}

// Ist die ganze Einschätzung (samt Tränke-Ratgeber) schon ausgerechnet? Dann kann sie sofort angezeigt werden.
function isSummaryCached(game, heroes, dungeonId, supplies) {
  if (heroes.length === 0) {
    return true;
  }
  const key = getFullCacheKey(game, heroes, dungeonId, supplies);
  if (!chanceCache.has(key)) {
    return false;
  }
  if (supplies.length > 0) {
    return true;
  }
  // Ohne Vorräte rechnet der Tränke-Ratgeber noch eine zweite Einschätzung aus
  const likelyCause = chanceCache.get(key).likelyCause;
  const suggestion = suggestSupplies(game.guild, dungeonId, likelyCause ? [likelyCause.type] : []);
  return suggestion.length === 0 || chanceCache.has(getFullCacheKey(game, heroes, dungeonId, suggestion));
}

// Siegchance der Gruppe mit diesen Vorräten (aus dem Zwischenspeicher, wenn schon einmal ausgerechnet).
// Die Forschung im Gildenarchiv zählt mit (wie beim echten Run).
function estimateChancesFor(game, heroes, dungeonId, supplies) {
  const researchBonus = game.getDungeonResearchBonus();
  const key = getFullCacheKey(game, heroes, dungeonId, supplies);
  if (!chanceCache.has(key)) {
    if (chanceCache.size >= CHANCE_CACHE_LIMIT) {
      chanceCache.clear();
    }
    chanceCache.set(key, estimateRunChances({ heroes, dungeonId, supplies, researchBonus, count: RISK_SIMULATION_COUNT }));
  }
  return chanceCache.get(key);
}

// Alles an einem Helden, was den Kampf verändert, als kurzer Text:
// id, Level, unzufrieden?, Talente und jedes getragene Item mit Verbesserungsstufe
function describeHeroForCache(hero) {
  const gear = EQUIPMENT_SLOTS.map((slot) => {
    const item = hero.equipment[slot];
    return item ? item.id + '+' + item.upgradeLevel : '-';
  });
  return hero.id + ':' + hero.level + ':' + hero.isUnhappy() + ':' + hero.talentIds.join(',') + ':' + gear.join(',');
}

// "Mit Wutelixier + Steinhaut: Machbar" – nur wenn die Tränke die Siegchance deutlich heben, sonst null
function getSupplyUpgrade(game, heroes, dungeonId, chances) {
  const suggestion = suggestSupplies(game.guild, dungeonId, chances.likelyCause ? [chances.likelyCause.type] : []);
  if (suggestion.length === 0) {
    return null;
  }
  const better = estimateChancesFor(game, heroes, dungeonId, suggestion);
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

// ---------- Einschätzung im Hintergrund ----------
// Auf dem Gruppen-Brett und im Tagesplan stehen viele Einschätzungen auf einmal. Was noch nicht ausgerechnet ist,
// zeigt erst "…" und wird danach Gruppe für Gruppe nachgerechnet (je eine pro Durchlauf, damit die Seite
// dazwischen reagiert). Ist die Seite inzwischen neu gezeichnet, wird die alte Einschätzung übersprungen.
const pendingBadges = [];
let isWorking = false;

// Wie createCompactRiskBadge, aber ohne zu warten: gibt sofort einen Platzhalter zurück, wenn gerechnet werden muss
export function createDeferredRiskBadge(game, heroes, dungeonId, supplies = []) {
  const holder = document.createElement('span');
  holder.className = 'risk-holder';
  if (isSummaryCached(game, heroes, dungeonId, supplies)) {
    holder.appendChild(createCompactRiskBadge(game, heroes, dungeonId, supplies));
    return holder;
  }
  holder.textContent = t('parts.riskCalculating');
  pendingBadges.push({ holder, game, heroes, dungeonId, supplies });
  if (!isWorking) {
    isWorking = true;
    setTimeout(workOnNextBadge, 0);
  }
  return holder;
}

// Rechnet die nächste wartende Einschätzung aus und setzt sie an ihren Platz
function workOnNextBadge() {
  const job = pendingBadges.shift();
  if (!job) {
    isWorking = false;
    return;
  }
  if (job.holder.isConnected) {
    job.holder.textContent = '';
    job.holder.appendChild(createCompactRiskBadge(job.game, job.heroes, job.dungeonId, job.supplies));
  }
  setTimeout(workOnNextBadge, 0);
}
