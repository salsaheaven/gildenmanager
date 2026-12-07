// ============================================================
// HERODETAILPANEL – zeigt alles über einen Helden:
//   - oben: Bild, Name, Klasse, Eigenschaften (darunter der Knopf "Entlassen")
//   - direkt darunter die 6 Ausrüstungsplätze (Plätze mit neuer Ausrüstung sind markiert)
//   - dann aufklappbare Bereiche: Talente (gleich unter der Ausrüstung), Werte und Skills
//     (auf dem Handy anfangs zu, damit die Ausrüstung ohne Scrollen zu sehen ist)
// Klick auf einen Ausrüstungsplatz öffnet die Ausrüstungsliste für diesen Platz (EquipPanel).
// ============================================================

import { isLootImpatient } from '../systems/LootCouncil.js';
import { t } from '../core/Language.js';
import { getUnlock } from '../data/unlocks.js';
import { renderTalents } from './TalentPanel.js';
import { ROLE_NAMES, ROW_NAMES } from '../data/heroClasses.js';
import { ABILITIES } from '../data/abilities.js';
import { SLOT_NAMES, STAT_NAMES } from '../data/items.js';
import { EQUIPMENT_SLOTS } from '../entities/Hero.js';
import { DAMAGE_TYPES, MAX_RESISTANCE } from '../data/damageTypes.js';
import { createHeroCanvas, createItemCanvas } from './PixelArt.js';
import { createTraitChip } from './TraitChip.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';
import { applyUpgradeGlow } from './UpgradeControls.js';
import { createHeroSetView } from './SetInfo.js';
import { createLockBadge } from './LockButton.js';
import { createIconChip, POSITION_ICONS, COUNTER_ICONS, POWER_ICON } from './UiIcons.js';
import { getHeroCounters, isPowerClass } from '../systems/HeroCounters.js';
import { getCounter } from '../data/counters.js';
import { createInfoIcon } from './InfoTip.js';
import { getPositionId, getPositionName } from '../data/groupRules.js';
import { WAGE_RULES } from '../data/heroRarities.js';

export class HeroDetailPanel {
  // callbacks = { onSlotClicked(slot), onDismissed(), onGoToTavern() }
  constructor(rootElement, game, callbacks) {
    this.root = rootElement;
    this.game = game;
    this.callbacks = callbacks;
    this.hero = null;
    // Welche Bereiche aufgeklappt sind (bleibt beim Neuzeichnen erhalten). Auf dem Handy anfangs alle zu.
    const startOpen = window.innerWidth > 700;
    this.openSections = { stats: startOpen, talents: startOpen };
  }

  // selectedSlot = Platz, dessen Liste gerade rechts offen ist (wird hervorgehoben)
  showHero(hero, selectedSlot = null) {
    this.hero = hero;
    this.selectedSlot = selectedSlot;
    if (!hero) {
      this.root.innerHTML = `
        <p class="empty">${t('heroes.pickHero')}</p>
        <button class="go-tavern-button">${t('heroes.toTavern')}</button>
      `;
      this.root.querySelector('.go-tavern-button').addEventListener('click', () => this.callbacks.onGoToTavern());
      return;
    }

    const heroClass = hero.getClass();
    const rarity = hero.getRarity();
    this.root.style.setProperty('--rarity', rarity.color);
    this.root.innerHTML = `
      <div class="detail-top">
        <div class="detail-portrait"></div>
        <div class="detail-info">
          <div class="detail-hero-name"></div>
          <div class="detail-hero-rarity">${rarity.name}</div>
          <div class="detail-hero-class"></div>
          <div class="detail-hero-counters"></div>
          <div class="detail-level">
            <span>Level ${hero.level}</span>
            <div class="bar" title="Erfahrung gibt es für gewonnene Begegnungen in Dungeons"><div class="bar-fill xp-fill" style="width: ${Math.round(hero.getXpProgress() * 100)}%"></div></div>
          </div>
          <div class="detail-xp">${hero.isMaxLevel() ? t('heroes.maxLevel') : t('heroes.xp', { xp: hero.xp, needed: hero.getXpForNextLevel() })}</div>
          <div class="detail-injury"></div>
          <div class="detail-unhappy"></div>
          <div class="trait-list"></div>
          <button class="dismiss-button" title="${t('heroes.dismissInfo')}">${t('heroes.dismiss')}</button>
        </div>
      </div>

      <div class="equipment-head">
        <h3>${t('heroes.gear')}</h3>
        <button class="equip-best-button" title="${t('heroes.equipBestInfo')}">${t('heroes.equipBest')}</button>
      </div>
      <div class="equipment-grid"></div>
      <div class="hero-set-slot"></div>

      <details class="detail-section" data-section="talents">
        <summary>${t('heroes.talents')} <span class="talent-lock-hint">${t('heroes.fromLevel', { level: getUnlock('talents').condition.heroLevel })}</span>${hero.getFreeTalentPicks() > 0 ? ' <span class="talent-free-chip">' + t('heroes.talentFree') + '</span>' : ''}</summary>
        <div class="hero-talents"></div>
      </details>

      <details class="detail-section" data-section="stats">
        <summary>${t('heroes.statsSkills')} <span class="hint">· ${t('heroes.gs')} ${hero.getGearScore()}</span></summary>
        <div class="detail-columns">
          <div>
            <h3>${t('heroes.stats')}</h3>
            <table class="stat-table"></table>
            <div class="gear-score">${t('heroes.gearScore')} <b>${hero.getGearScore()}</b></div>
            <div class="hero-resistances"></div>
          </div>
          <div>
            <h3>${t('heroes.skills')}</h3>
            <ul class="skill-list"></ul>
          </div>
        </div>
      </details>
    `;
    this.setupSections();

    this.root.querySelector('.detail-portrait').appendChild(createHeroCanvas(hero, 9));
    this.root.querySelector('.detail-hero-name').textContent = hero.name;
    // Klasse mit Positions-Symbol; Rolle und Reihe stehen in der Info-Blase
    this.root.querySelector('.detail-hero-class').appendChild(createIconChip(POSITION_ICONS[getPositionId(heroClass)], heroClass.name,
      t('heroes.classInfo', { className: heroClass.name, role: ROLE_NAMES[heroClass.role], row: ROW_NAMES[heroClass.row], position: getPositionName(getPositionId(heroClass)) })));
    // Stärke der Klasse mit Namen: Konter eines Spezialisten bzw. ⚡ Kraftpaket (systems/HeroCounters.js)
    const strengthBox = this.root.querySelector('.detail-hero-counters');
    for (const counterId of getHeroCounters(hero)) {
      strengthBox.appendChild(createIconChip(COUNTER_ICONS[counterId], getCounter(counterId).name, t('heroes.counterInfo'), 'ok'));
    }
    if (isPowerClass(hero.classId)) {
      strengthBox.appendChild(createIconChip(POWER_ICON, heroClass.strength, t('heroes.powerClassInfo'), 'ok'));
    }
    this.root.querySelector('.equipment-head h3').appendChild(createInfoIcon(
      t('heroes.slotsInfo')));
    if (hero.isInjured()) {
      this.root.querySelector('.detail-injury').textContent = t('heroes.injured', { days: hero.injuryDays });
    }
    if (hero.isUnhappy()) {
      const percent = Math.round(-WAGE_RULES.unhappyEffects.damageDone * 100);
      this.root.querySelector('.detail-unhappy').textContent = t('heroes.unhappy', { percent });
    }
    // Beuteverteilung im Raid: ungeduldig (zu oft leer ausgegangen) oder motiviert (gerade ein Raid-Item bekommen)
    if (!hero.isUnhappy() && isLootImpatient(hero)) {
      this.root.querySelector('.detail-unhappy').textContent = t('heroes.lootImpatient', { count: hero.lootPassedOver });
    } else if (!hero.isUnhappy() && hero.lootMotivated) {
      const mood = this.root.querySelector('.detail-unhappy');
      mood.textContent = t('heroes.lootMotivated');
      mood.classList.add('motivated');
    }

    const traitList = this.root.querySelector('.trait-list');
    for (const trait of hero.getTraits()) {
      traitList.appendChild(createTraitChip(trait));
    }

    this.renderStats();
    this.renderResistances();
    this.renderSkills();
    this.renderEquipment();
    const setView = createHeroSetView(hero);
    if (setView) {
      this.root.querySelector('.hero-set-slot').appendChild(setView);
    }
    renderTalents(this.root.querySelector('.hero-talents'), hero, {
      onChoose: (changedHero, talentId) => {
        if (this.game.chooseHeroTalent(changedHero.id, talentId)) {
          Sound.levelUp();
        }
      },
      // Umskillen kostet Gold (siehe respec)
      onReset: (changedHero) => this.respec(changedHero),
      resetLabel: t('heroes.respec', { cost: hero.getRespecCost() }),
    });
    this.setupDismissButton();
    this.root.querySelector('.equip-best-button').addEventListener('click', () => {
      const snapshot = this.game.getEquipmentSnapshot([this.hero.id]);
      const count = this.game.equipBestItems(this.hero.id);
      announceEquipBest(this.game, count, this.hero.name, snapshot);
    });
  }

  // Aufklappbare Bereiche: Zustand wiederherstellen und Änderungen merken.
  // Ein freies Talent klappt die Talente immer auf, damit man es nicht übersieht.
  setupSections() {
    for (const section of this.root.querySelectorAll('.detail-section')) {
      const name = section.dataset.section;
      section.open = this.openSections[name] || (name === 'talents' && this.hero.getFreeTalentPicks() > 0);
      section.addEventListener('toggle', () => {
        this.openSections[name] = section.open;
      });
    }
  }

  // Umskillen: setzt alle Talente zurück und kostet Gold
  respec(hero) {
    const result = this.game.respecHero(hero.id);
    if (result === 'ok') {
      Sound.coin();
      showToast(t('heroes.respecDone', { name: hero.name }), '#ffd23f');
    } else if (result === 'noGold') {
      showToast(t('heroes.respecNoGold', { cost: hero.getRespecCost() }), '#ff6b6b');
    }
  }

  // Resistenzen aus der Ausrüstung, z.B. "Resistenzen: Säure 13 %, Schatten 5 %" (in der Farbe der Schadensart)
  renderResistances() {
    const container = this.root.querySelector('.hero-resistances');
    const resistances = this.hero.getResistances();
    if (Object.keys(resistances).length === 0) {
      container.innerHTML = '<span class="hint">' + t('heroes.noResistances') + '</span>';
      return;
    }
    container.innerHTML = '<span class="hint">' + t('heroes.resistances') + '</span> ';
    for (const damageTypeId in resistances) {
      const part = document.createElement('span');
      part.className = 'resistance-chip';
      part.style.color = DAMAGE_TYPES[damageTypeId].color;
      part.textContent = DAMAGE_TYPES[damageTypeId].name + ' ' + resistances[damageTypeId] + ' %' +
        (resistances[damageTypeId] >= MAX_RESISTANCE ? t('heroes.maximum') : '');
      container.appendChild(part);
    }
  }

  // Tabelle: fertiger Wert, dazu in Grün der Bonus durch Ausrüstung und Eigenschaften
  renderStats() {
    const table = this.root.querySelector('.stat-table');
    const baseStats = this.hero.getBaseStats();
    const stats = this.hero.getStats();
    for (const statName in stats) {
      const bonus = stats[statName] - Math.round(baseStats[statName]);
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${STAT_NAMES[statName]}</td>
        <td class="stat-value">${stats[statName]}</td>
        <td class="stat-bonus" title="${t('heroes.bonusInfo')}">${bonus > 0 ? '(+' + bonus + ')' : ''}</td>
      `;
      table.appendChild(row);
    }
  }

  renderSkills() {
    const list = this.root.querySelector('.skill-list');
    // Dauerhafte Fähigkeit der Klasse (z.B. Ausweichen beim Mönch) steht ganz oben
    const passive = this.hero.getClass().passive;
    if (passive) {
      const line = document.createElement('li');
      line.innerHTML = '<b></b><span></span>';
      line.querySelector('b').textContent = t('heroes.alwaysActive', { name: passive.name });
      line.querySelector('span').textContent = passive.description;
      list.appendChild(line);
    }
    for (const abilityId of this.hero.getClass().abilities) {
      const ability = ABILITIES[abilityId];
      const line = document.createElement('li');
      line.innerHTML = '<b></b><span></span>';
      line.querySelector('b').textContent = ability.name;
      line.querySelector('span').textContent = ability.description;
      list.appendChild(line);
    }
  }

  // Die 6 Plätze. Klick auf einen Platz (belegt oder leer) zeigt rechts die Ausrüstungsliste.
  // Klick auf das kleine x nimmt das Item ab.
  renderEquipment() {
    const grid = this.root.querySelector('.equipment-grid');
    const slotsWithNewGear = this.game.getSlotsWithNewGear(this.hero.id);
    for (const slot of EQUIPMENT_SLOTS) {
      const item = this.hero.equipment[slot];
      const slotElement = document.createElement('div');
      slotElement.className = 'equipment-slot';
      slotElement.classList.toggle('selected-slot', slot === this.selectedSlot);
      // slot-name = Name des Items (auf dem Handy steht die Ausrüstung als Liste: Platz, Item, ›)
      slotElement.innerHTML = `<div class="slot-icon"></div><div class="slot-label">${SLOT_NAMES[slot]}</div>` +
        `<div class="slot-name rarity-text"></div><div class="slot-arrow">›</div>`;
      slotElement.querySelector('.slot-name').textContent = item ? item.getDisplayName() : t('heroes.slotEmpty');
      // Neue, passende Ausrüstung im Inventar: grüne Markierung, bis man die Liste geöffnet hat
      if (slotsWithNewGear.includes(slot)) {
        slotElement.classList.add('has-new-gear');
        slotElement.insertAdjacentHTML('beforeend', '<span class="new-gear-badge" title="' + t('heroes.newGearSlot') + '">' + t('common.new') + '</span>');
      }

      if (item) {
        slotElement.style.setProperty('--rarity', item.getRarity().color);
        slotElement.classList.add('filled');
        slotElement.classList.toggle('set-piece', Boolean(item.setId));
        slotElement.title = item.getDisplayName();
        slotElement.querySelector('.slot-icon').appendChild(createItemCanvas(item, 3));
        applyUpgradeGlow(slotElement, item);
        const lockBadge = createLockBadge(item);
        if (lockBadge) {
          slotElement.appendChild(lockBadge);
        }

        const removeButton = document.createElement('button');
        removeButton.className = 'unequip-button';
        removeButton.textContent = 'x';
        removeButton.title = t('heroes.unequip');
        removeButton.addEventListener('click', (event) => {
          event.stopPropagation();
          Sound.click();
          this.game.unequipItem(this.hero.id, slot);
        });
        slotElement.appendChild(removeButton);
      }

      slotElement.addEventListener('click', () => {
        Sound.click();
        this.callbacks.onSlotClicked(slot);
      });
      grid.appendChild(slotElement);
    }
  }

  // Zweimal klicken, damit man nicht aus Versehen einen Helden verliert.
  // Ist er in einer Gruppe, sagt die Nachfrage dazu, dass er sie verlässt (auch den heutigen Run).
  setupDismissButton() {
    const button = this.root.querySelector('.dismiss-button');
    const groupName = this.game.getGroupNameOfHero(this.hero.id);
    button.addEventListener('click', () => {
      if (button.classList.contains('confirm')) {
        const name = this.hero.name;
        this.game.dismissHero(this.hero.id);
        showToast(t('heroes.dismissed', { name }), '#9d9d9d');
        this.callbacks.onDismissed();
        return;
      }
      button.classList.add('confirm');
      button.textContent = groupName ? t('heroes.dismissConfirmGroup', { group: groupName }) : t('heroes.dismissConfirm');
    });
  }
}

// Rückmeldung nach "Bestes anlegen" (auch für "Gruppe ausrüsten" im Dungeon-Bildschirm),
// mit "Rückgängig", das die vorher gemerkte Ausrüstung (snapshot) wiederherstellt
export function announceEquipBest(game, count, name, snapshot) {
  if (count > 0) {
    Sound.itemReveal(2);
    showToast(t('heroes.equipped', { name, count }), '#1eff00', {
      label: t('heroes.undo'),
      onClick: () => {
        Sound.click();
        game.restoreEquipment(snapshot);
      },
    });
  } else {
    Sound.click();
    showToast(t('heroes.nothingBetter', { name }), '#9d9d9d');
  }
}
