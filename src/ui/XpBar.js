// ============================================================
// XPBAR – EP-Balken eines Helden im Tagesabschluss, der sich animiert füllt
//
// Der Balken startet beim alten EP-Stand und läuft bis zum neuen.
// Reicht es für ein Level-Up, läuft er voll, "Level Up!" leuchtet auf, und er beginnt von vorn
// (bei mehreren Level-Ups mehrmals). Die Abschnitte berechnet getXpBarSteps in ExperienceSystem.js.
//
// Benutzung:  const bar = createXpBar(heroResult);  zeile.appendChild(bar.element);  bar.play(verzögerungMs);
// play() gibt zurück, nach wie vielen Millisekunden der Balken fertig ist.
// ============================================================

import { t } from '../core/Language.js';
import { getXpBarSteps } from '../systems/ExperienceSystem.js';
import { Sound } from './Sound.js';

// So lange braucht ein voller Balken (0 → 100 %), in Millisekunden. Kürzere Strecken gehen schneller.
const FULL_BAR_MS = 900;
// Mindestdauer eines Abschnitts, damit auch kleine Gewinne sichtbar wachsen
const MIN_STEP_MS = 250;
// So lange bleibt "Level Up!" stehen, bevor der Balken neu anläuft
const LEVEL_UP_PAUSE_MS = 650;

export function createXpBar(heroResult) {
  const steps = getXpBarSteps(heroResult);
  const element = document.createElement('div');
  element.className = 'xp-bar';
  element.innerHTML = `
    <span class="xp-bar-level"></span>
    <div class="xp-bar-track"><div class="xp-bar-fill"></div><span class="xp-bar-flash"></span></div>
  `;
  const levelLabel = element.querySelector('.xp-bar-level');
  const fill = element.querySelector('.xp-bar-fill');
  const flash = element.querySelector('.xp-bar-flash');
  flash.textContent = t('dayEnd.xpLevelUp');

  // Einen Füllstand ohne Animation setzen
  const setFill = (fraction) => {
    fill.style.transition = 'none';
    fill.style.width = fraction * 100 + '%';
  };
  // Zu einem Füllstand animieren
  const animateFill = (fraction, milliseconds) => {
    fill.style.transition = 'width ' + milliseconds + 'ms ease-out';
    fill.style.width = fraction * 100 + '%';
  };

  // Startzustand: alter Stand auf dem alten Level
  levelLabel.textContent = t('dayEnd.xpLevel', { level: steps[0].level });
  setFill(steps[0].from);

  // Spielt die Abschnitte nacheinander ab. Gibt die Gesamtdauer zurück.
  const play = (delayMs = 0) => {
    let time = delayMs;
    for (const step of steps) {
      const stepMs = Math.max(MIN_STEP_MS, (step.to - step.from) * FULL_BAR_MS);
      const startAt = time;
      setTimeout(() => {
        levelLabel.textContent = t('dayEnd.xpLevel', { level: step.level });
        setFill(step.from);
        // erst im nächsten Bild animieren, sonst überspringt der Browser den Startwert
        void fill.offsetWidth;
        animateFill(step.to, stepMs);
      }, startAt);
      time += stepMs;
      if (step.levelUp) {
        setTimeout(() => {
          element.classList.remove('level-up');
          void element.offsetWidth;
          element.classList.add('level-up');
          levelLabel.textContent = t('dayEnd.xpLevel', { level: step.level + 1 });
          Sound.coin();
        }, time);
        time += LEVEL_UP_PAUSE_MS;
      }
    }
    return time;
  };

  return { element, play };
}
