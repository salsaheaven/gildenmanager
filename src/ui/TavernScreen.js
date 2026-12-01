// ============================================================
// TAVERNSCREEN – die Taverne: hier warten Bewerber darauf, angeheuert zu werden.
// Neue Bewerber kommen jeden Morgen (nach "Tag beenden") oder sofort gegen Gold.
// Seltene Bewerber werden mit Sound und Leuchten angekündigt.
// Orientierung: oben, wie viele Gruppen der Kader ergibt und was für die nächste fehlt;
// Bewerber, deren Position für die nächste Gruppe fehlt, tragen das Abzeichen "fehlt dir".
// Jede Karte zeigt, wie viele Helden dieser Klasse man schon hat, nach Seltenheit ("Schon da: 2 Ungewöhnlich · 1 Selten").
// ============================================================

import { t } from '../core/Language.js';
import { HERO_RARITIES } from '../data/heroRarities.js';
import { getRarity } from '../data/rarities.js';
import { countOwnedByRarity } from '../systems/RecruitmentSystem.js';
import { getBuilding } from '../data/buildings.js';
import { BALANCING } from '../data/balancing.js';
import { ROLE_NAMES, ROW_NAMES } from '../data/heroClasses.js';
import { ABILITIES } from '../data/abilities.js';
import { createHeroCanvas, createSpriteCanvas } from './PixelArt.js';
import { formatStats } from './format.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';
import { createTraitChip } from './TraitChip.js';
import { countRosterGroups, getMissingRequiredPositions } from '../systems/GroupCounter.js';
import { GROUP_RULES, getPositionId, getPositionName } from '../data/groupRules.js';

export class TavernScreen {
  constructor(rootElement, game) {
    this.root = rootElement;
    this.game = game;

    this.root.innerHTML = `
      <div class="tavern-screen">
        <section class="panel tavern-header">
          <h2>${t('heroes.tavernTitle')}</h2>
          <div class="tavern-info">
            <span class="hero-count"></span>
            <div class="tavern-timer">${t('heroes.tavernTimer')}</div>
            <button class="reroll-button"></button>
          </div>
          <div class="tavern-needs"></div>
          <div class="tavern-bonus"></div>
        </section>
        <section class="candidate-list"></section>
      </div>
    `;

    const rerollButton = this.root.querySelector('.reroll-button');
    rerollButton.prepend(createSpriteCanvas('coin', 2));
    rerollButton.append(t('heroes.reroll', { cost: BALANCING.candidateRerollCost }));
    rerollButton.addEventListener('click', () => {
      if (this.game.rerollCandidates()) {
        Sound.coin();
      }
    });

    game.on('changed', () => this.render(false));
    game.on('candidatesRefreshed', (candidates) => this.announce(candidates));
    this.render(false);
  }

  // Neue Bewerber: Karten springen nacheinander herein, seltene mit Fanfare
  announce(candidates) {
    this.render(true);
    let bestCandidate = candidates[0];
    for (const candidate of candidates) {
      if (candidate.getRarityRank() > bestCandidate.getRarityRank()) {
        bestCandidate = candidate;
      }
    }
    if (bestCandidate.getRarityRank() >= 4) {
      Sound.itemReveal(bestCandidate.getRarityRank());
      showToast(t('heroes.rareApplicant', { rarity: bestCandidate.getRarity().name, name: bestCandidate.name }),
        bestCandidate.getRarity().color);
    }
  }

  render(animate) {
    const guild = this.game.guild;
    this.root.querySelector('.hero-count').textContent = t('heroes.heroCount', { count: guild.heroes.length, max: guild.getMaxHeroes() });
    this.root.querySelector('.reroll-button').disabled = !guild.canAfford(BALANCING.candidateRerollCost);

    this.renderNeeds();
    this.renderBuildingBonus();

    const missingPositions = getMissingRequiredPositions(guild);
    const list = this.root.querySelector('.candidate-list');
    list.innerHTML = '';
    for (let i = 0; i < guild.candidates.length; i++) {
      const card = this.createCandidateCard(guild.candidates[i], missingPositions);
      if (animate) {
        card.classList.add('card-enter');
        card.style.animationDelay = i * 0.15 + 's';
      }
      list.appendChild(card);
    }
    if (guild.candidates.length === 0) {
      list.innerHTML = '<p class="empty">' + t('heroes.nobodyThere') + '</p>';
    }
  }

  // Was ergibt der Kader? "Dein Kader: 1 Gruppe · für die nächste Gruppe: 1 Heiler, 3 weitere Helden"
  renderNeeds() {
    const result = countRosterGroups(this.game.guild);
    const parts = [];
    for (const positionId in GROUP_RULES.required) {
      if (result.missing[positionId]) {
        parts.push(result.missing[positionId] + ' ' + getPositionName(positionId));
      }
    }
    if (result.missing.any) {
      parts.push(t('heroes.moreHeroes', { count: result.missing.any }));
    }
    this.root.querySelector('.tavern-needs').textContent =
      t('heroes.tavernNeeds', { count: result.groups }) + t('heroes.forGroup', { missing: parts.join(', ') });
  }

  // Was das Gebäude Taverne bringt ("Taverne Stufe 2: +2 Bewerber, …"), oder ein Hinweis, dass man es bauen kann
  // (erst, wenn die Gildenhalle freigeschaltet ist)
  renderBuildingBonus() {
    const box = this.root.querySelector('.tavern-bonus');
    const level = this.game.guild.hall.getLevel('tavern');
    box.classList.remove('unpaid');
    if (level > 0 && this.game.guild.hall.getEffect('extraCandidates', 0) === 0) {
      // Unterhalt nicht bezahlt: Das Gebäude wirkt heute nicht
      box.classList.add('unpaid');
      box.textContent = t('heroes.tavernUnpaid');
    } else if (level > 0) {
      box.textContent = t('heroes.tavernBonus', { level, text: getBuilding('tavern').levels[level - 1].text });
    } else if (this.game.isFeatureUnlocked('guildHall')) {
      box.textContent = t('heroes.tavernUpgradeHint');
    } else {
      box.textContent = '';
    }
  }

  // missingPositions = Pflicht-Positionen, die dem Kader für die nächste Gruppe fehlen (Abzeichen "fehlt dir")
  createCandidateCard(candidate, missingPositions = []) {
    const heroClass = candidate.getClass();
    const rarity = candidate.getRarity();

    const card = document.createElement('div');
    card.className = 'panel hero-card candidate-card rarity-' + candidate.rarityId;
    card.style.setProperty('--rarity', rarity.color);
    card.innerHTML = `
      <div class="hero-card-portrait"></div>
      <div class="candidate-info">
        <div class="hero-card-name"></div>
        <div class="hero-card-rarity">${rarity.name}</div>
        <div class="hero-card-class">${heroClass.name} · ${ROLE_NAMES[heroClass.role]} · ${ROW_NAMES[heroClass.row]}</div>
        <div class="candidate-owned"></div>
        <div class="trait-list"></div>
      </div>
      <div class="hero-card-stats"></div>
      <div class="hero-card-skills"></div>
      <button class="hire-button"></button>
    `;
    if (missingPositions.includes(getPositionId(heroClass))) {
      const badge = document.createElement('span');
      badge.className = 'candidate-needed';
      badge.textContent = t('heroes.neededBadge');
      badge.title = t('heroes.neededInfo', { position: getPositionName(getPositionId(heroClass)) });
      card.querySelector('.candidate-info').prepend(badge);
      card.classList.add('needed');
    }
    this.renderOwned(card.querySelector('.candidate-owned'), heroClass);
    card.querySelector('.hero-card-portrait').appendChild(createHeroCanvas(candidate, 5));
    card.querySelector('.hero-card-name').textContent = candidate.name;
    card.querySelector('.hero-card-stats').textContent = formatStats(candidate.getStats());
    card.querySelector('.hero-card-skills').textContent =
      heroClass.abilities.map((abilityId) => ABILITIES[abilityId].name).join(' · ');

    const traitList = card.querySelector('.trait-list');
    for (const trait of candidate.getTraits()) {
      traitList.appendChild(createTraitChip(trait));
    }

    const hireButton = card.querySelector('.hire-button');
    hireButton.prepend(createSpriteCanvas('coin', 2));
    hireButton.append(t('heroes.hire', { cost: candidate.getHireCost() }));
    // Sold pro Tag, damit man die laufenden Kosten vor dem Anheuern kennt
    const wage = document.createElement('div');
    wage.className = 'hero-card-wage';
    wage.textContent = t('heroes.wage', { wage: HERO_RARITIES[candidate.rarityId].dailyWage });
    hireButton.before(wage);
    hireButton.disabled = !this.game.guild.canAfford(candidate.getHireCost()) || !this.game.guild.hasRoomForHero();
    hireButton.addEventListener('click', () => {
      const result = this.game.hireHero(candidate.id);
      if (result === 'ok') {
        Sound.itemReveal(candidate.getRarityRank());
        showToast(t('heroes.joins', { name: candidate.name }), rarity.color);
      }
    });
    return card;
  }

  // "Schon da: 2 Ungewöhnlich · 1 Selten" (in der Farbe der Seltenheit) oder "Noch kein Priester in der Gilde"
  renderOwned(box, heroClass) {
    const owned = countOwnedByRarity(this.game.guild, heroClass.id);
    if (owned.length === 0) {
      box.classList.add('none');
      box.textContent = t('heroes.ownedNone', { className: heroClass.name });
      return;
    }
    box.textContent = t('heroes.owned');
    owned.forEach((entry, index) => {
      if (index > 0) {
        box.append(' · ');
      }
      const part = document.createElement('span');
      part.className = 'candidate-owned-count rarity-text';
      part.style.setProperty('--rarity', getRarity(entry.rarityId).color);
      part.textContent = entry.count + ' ' + getRarity(entry.rarityId).name;
      box.appendChild(part);
    });
  }
}

