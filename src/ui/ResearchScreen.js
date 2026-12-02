// ============================================================
// RESEARCHSCREEN – das Gildenarchiv: Forschung für Gold (Unterreiter "Archiv" im Abschnitt Gilde)
//   - oben: die laufende Forschung mit Fortschrittsbalken ("noch 2 Tage") bzw. "Keine Forschung"
//   - darunter eine Pergament-Karte pro Zweig (Kriegskunst, Raid-Taktik, Handwerk):
//       Stufe 1 und Stufe 2 mit je zwei Projekten nebeneinander. Erforschte Projekte leuchten,
//       sonst Kosten, Dauer und der Knopf "Erforschen" (beim anderen Projekt derselben Stufe: "Umforschen")
//       ganz unten die Meisterschaft mit Stufe, Wirkung bisher und Kosten der nächsten Stufe
// Es gibt immer nur eine Forschung gleichzeitig, fertig wird sie bei "Tag beenden".
// Inhalte und Zahlen: data/research.js, Regeln: systems/ResearchSystem.js.
// ============================================================

import { t } from '../core/Language.js';
import { RESEARCH_BRANCHES, getResearchBranch, findResearchProject } from '../data/research.js';
import { getMasteryCost, canStartProject, canStartMastery } from '../systems/ResearchSystem.js';
import { createSpriteCanvas } from './PixelArt.js';
import { Sound } from './Sound.js';
import { showToast } from './Toast.js';

export class ResearchScreen {
  constructor(rootElement, game) {
    this.root = rootElement;
    this.game = game;
    this.root.innerHTML = `
      <div class="research-screen">
        <section class="panel research-header">
          <h2>${t('research.title')}</h2>
          <p class="hint">${t('research.intro')}</p>
          <div class="research-current"></div>
        </section>
        <div class="research-branches"></div>
      </div>
    `;
    game.on('changed', () => this.render());
    this.render();
  }

  render() {
    this.renderCurrent();
    const list = this.root.querySelector('.research-branches');
    list.innerHTML = '';
    for (const branch of RESEARCH_BRANCHES) {
      list.appendChild(this.createBranchCard(branch));
    }
  }

  // Laufende Forschung: Name, Balken, verbleibende Tage
  renderCurrent() {
    const container = this.root.querySelector('.research-current');
    const current = this.game.guild.research.current;
    container.innerHTML = '';
    if (current === null) {
      container.textContent = t('research.idle');
      return;
    }
    const branch = getResearchBranch(current.branchId);
    const name = current.mastery
      ? t('research.masteryLevel', { name: branch.mastery.name, level: this.game.guild.research.getMasteryLevel(branch.id) + 1 })
      : findResearchProject(current.projectId).project.name;
    const totalDays = current.mastery ? branch.mastery.days : findResearchProject(current.projectId).project.days;
    container.innerHTML = '<div class="research-current-text"></div><div class="bar"><div class="bar-fill"></div></div>';
    container.querySelector('.research-current-text').textContent = t('research.running', { name, days: current.daysLeft });
    container.querySelector('.bar-fill').style.width = Math.round(((totalDays - current.daysLeft) / totalDays) * 100) + '%';
  }

  // Eine Karte pro Zweig: zwei Stufen mit je zwei Projekten, darunter die Meisterschaft
  createBranchCard(branch) {
    const card = document.createElement('section');
    card.className = 'panel research-branch';
    card.innerHTML = '<h2></h2><p class="hint research-branch-text"></p><div class="research-tiers"></div><div class="research-mastery"></div>';
    card.querySelector('h2').textContent = branch.name;
    card.querySelector('.research-branch-text').textContent = branch.description;
    const tiers = card.querySelector('.research-tiers');
    branch.tiers.forEach((tier, tierIndex) => {
      const row = document.createElement('div');
      row.className = 'research-tier';
      row.innerHTML = '<div class="research-tier-label"></div><div class="research-options"></div>';
      row.querySelector('.research-tier-label').textContent = t('research.tier', { number: tierIndex + 1 });
      for (const project of tier) {
        row.querySelector('.research-options').appendChild(this.createProject(branch, tierIndex, project));
      }
      tiers.appendChild(row);
    });
    card.querySelector('.research-mastery').appendChild(this.createMastery(branch));
    return card;
  }

  // Ein Projekt: Name, Wirkung, und je nach Stand "Erforscht", "In Arbeit" oder Kosten + Knopf
  createProject(branch, tierIndex, project) {
    const research = this.game.guild.research;
    const chosenId = research.getChosen(branch.id, tierIndex);
    const isChosen = chosenId === project.id;
    const isRunning = research.current !== null && research.current.projectId === project.id;
    const box = document.createElement('div');
    box.className = 'research-project';
    box.classList.toggle('chosen', isChosen);
    box.classList.toggle('running', isRunning);
    box.innerHTML = '<b class="research-project-name"></b><span class="research-project-text"></span><div class="research-project-action"></div>';
    box.querySelector('.research-project-name').textContent = project.name;
    box.querySelector('.research-project-text').textContent = project.text;
    const action = box.querySelector('.research-project-action');
    if (isChosen) {
      action.textContent = t('research.done');
      return box;
    }
    if (isRunning) {
      action.textContent = t('research.inProgress');
      return box;
    }
    const check = canStartProject(this.game.guild, project.id);
    if (check === 'locked') {
      action.textContent = t('research.needsTier');
      box.classList.add('locked');
      return box;
    }
    const button = document.createElement('button');
    button.className = 'research-button';
    button.appendChild(createSpriteCanvas('coin', 2));
    // Das andere Projekt der Stufe ist schon erforscht: Umforschen ersetzt es
    const label = chosenId ? t('research.switchTo', { cost: project.cost, days: project.days }) : t('research.start', { cost: project.cost, days: project.days });
    button.append(label);
    button.disabled = check !== 'ok';
    button.title = check === 'busy' ? t('research.busy') : '';
    button.addEventListener('click', () => {
      if (this.game.startResearchProject(project.id) === 'ok') {
        Sound.coin();
        showToast(t('research.started', { name: project.name, days: project.days }), '#e3b45a');
      }
    });
    action.appendChild(button);
    return box;
  }

  // Meisterschaft: Stufe, bisherige Wirkung, Kosten der nächsten Stufe
  createMastery(branch) {
    const research = this.game.guild.research;
    const mastery = branch.mastery;
    const level = research.getMasteryLevel(branch.id);
    const box = document.createElement('div');
    box.className = 'research-project research-mastery-box';
    box.innerHTML = '<b class="research-project-name"></b><span class="research-project-text"></span><div class="research-project-action"></div>';
    box.querySelector('.research-project-name').textContent = t('research.masteryTitle', { name: mastery.name, level });
    box.querySelector('.research-project-text').textContent = mastery.text;
    const action = box.querySelector('.research-project-action');
    const isRunning = research.current !== null && research.current.mastery && research.current.branchId === branch.id;
    if (isRunning) {
      action.textContent = t('research.inProgress');
      return box;
    }
    const check = canStartMastery(this.game.guild, branch.id);
    if (check === 'locked') {
      action.textContent = t('research.needsTier');
      box.classList.add('locked');
      return box;
    }
    const cost = getMasteryCost(this.game.guild, branch.id);
    const button = document.createElement('button');
    button.className = 'research-button';
    button.appendChild(createSpriteCanvas('coin', 2));
    button.append(t('research.start', { cost, days: mastery.days }));
    button.disabled = check !== 'ok';
    button.title = check === 'busy' ? t('research.busy') : '';
    button.addEventListener('click', () => {
      if (this.game.startResearchMastery(branch.id) === 'ok') {
        Sound.coin();
        showToast(t('research.started', { name: mastery.name, days: mastery.days }), '#e3b45a');
      }
    });
    action.appendChild(button);
    return box;
  }
}
