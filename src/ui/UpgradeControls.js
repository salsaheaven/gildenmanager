// ============================================================
// UPGRADECONTROLS – Verbessern in der Oberfläche
// Benutzt im Inventar (InventoryOverlay) und in der Ausrüstungsliste des Helden (EquipPanel).
//   - createUpgradeButton: Knopf "Verbessern auf +4 (60 Gold)" mit Chance ab +6
//   - playUpgradeEffect: Funken (geklappt) oder Riss (fehlgeschlagen) über einem Bereich
//   - applyUpgradeGlow: verbesserte Items leuchten stärker und zeigen "+3"
// Die Regeln stehen in systems/CraftingSystem.js, die Zahlen in data/crafting.js.
// ============================================================

import { t } from '../core/Language.js';
import { UPGRADE_RULES } from '../data/crafting.js';
import { getUpgradeCost, canAffordUpgrade } from '../systems/CraftingSystem.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';

// Wie lange Funken oder Riss zu sehen sind (Millisekunden, passend zur Animation in main.css)
const EFFECT_DURATION = 900;

// Text für den Knopf, z.B. "Verbessern auf +7 (121 Gold · 65 %)"
function describeUpgradeCost(cost) {
  const parts = [cost.gold + ' ' + t('common.gold')];
  if (cost.chance < 1) {
    parts.push(Math.round(cost.chance * 100) + ' %');
  }
  return t('parts.upgradeTo', { level: cost.targetLevel, cost: parts.join(' · ') });
}

// Baut den Verbessern-Knopf für ein Item.
// effectTarget = Bereich, über dem Funken oder Riss erscheinen (muss beim Neuzeichnen erhalten bleiben)
export function createUpgradeButton(game, item, effectTarget) {
  const button = document.createElement('button');
  button.className = 'upgrade-button';
  const cost = getUpgradeCost(item, game.guild.hall.getEffect('upgradeChanceBonus', 0));

  if (cost === null) {
    button.textContent = t('parts.upgradeMax', { level: UPGRADE_RULES.maxLevel });
    button.disabled = true;
    return button;
  }

  button.textContent = describeUpgradeCost(cost);
  const affordable = canAffordUpgrade(game.guild, cost);
  button.disabled = !affordable;
  if (!affordable) {
    button.title = t('parts.upgradeMissing');
  }
  if (cost.chance < 1) {
    button.classList.add('risky');
  }

  button.addEventListener('click', () => {
    const result = game.upgradeItem(item.id);
    if (result === 'success') {
      Sound.upgradeSuccess(item.upgradeLevel);
      showToast(item.getDisplayName() + '!', item.getRarity().color);
      playUpgradeEffect(effectTarget, 'success');
    } else if (result === 'failed') {
      Sound.upgradeFail();
      showToast(t('parts.upgradeFailed', { name: item.getDisplayName() }), '#ff5a5a');
      playUpgradeEffect(effectTarget, 'failed');
    }
  });
  return button;
}

// Funken (result = 'success') oder Riss (result = 'failed') über dem Bereich.
// Die Animation steckt in main.css (Klassen upgrade-sparks und upgrade-crack).
export function playUpgradeEffect(element, result) {
  const className = result === 'success' ? 'upgrade-sparks' : 'upgrade-crack';
  element.classList.remove('upgrade-sparks', 'upgrade-crack');
  void element.offsetWidth; // erzwingt einen Neustart der Animation, wenn man schnell hintereinander klickt
  element.classList.add(className);
  setTimeout(() => element.classList.remove(className), EFFECT_DURATION);
}

// Verbesserte Items leuchten stärker (je höher die Stufe, desto mehr) und zeigen ihre Stufe als "+3".
export function applyUpgradeGlow(element, item) {
  if (item.upgradeLevel <= 0) {
    return;
  }
  element.classList.add('upgraded');
  element.style.setProperty('--upgrade-glow', String(item.upgradeLevel));
  const badge = document.createElement('span');
  badge.className = 'upgrade-badge';
  badge.textContent = '+' + item.upgradeLevel;
  element.appendChild(badge);
}
