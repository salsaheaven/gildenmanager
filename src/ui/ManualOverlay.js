// ============================================================
// MANUALOVERLAY – das Handbuch als Vollbild-Fenster (Zahnrad-Menü oben rechts → „Handbuch“)
// Oben die Kapitel als Knöpfe (Inhaltsverzeichnis), darunter das gewählte Kapitel auf Pergament.
// Inhalte: data/manual.js (Englisch: data/en/manual.js). Schließen mit dem X oder der Escape-Taste.
// ============================================================

import { t } from '../core/Language.js';
import { MANUAL_CHAPTERS } from '../data/manual.js';
import { Sound } from './Sound.js';

export class ManualOverlay {
  constructor() {
    this.isOpen = false;
    this.chapterId = MANUAL_CHAPTERS[0].id;

    this.root = document.createElement('div');
    this.root.className = 'inventory-overlay manual-overlay';
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="inventory-header">
        <h2>${t('manual.title')}</h2>
        <button class="close-button" title="${t('loot.closeEsc')}">✕</button>
      </div>
      <div class="manual-chapters"></div>
      <section class="panel manual-page"></section>
    `;
    document.body.appendChild(this.root);
    this.root.querySelector('.close-button').addEventListener('click', () => this.close());
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });
  }

  open() {
    Sound.click();
    this.isOpen = true;
    this.root.hidden = false;
    document.body.classList.add('overlay-open');
    this.render();
  }

  close() {
    Sound.click();
    this.isOpen = false;
    this.root.hidden = true;
    document.body.classList.remove('overlay-open');
  }

  render() {
    // Inhaltsverzeichnis: ein Knopf pro Kapitel, das gewählte ist hervorgehoben
    const chapters = this.root.querySelector('.manual-chapters');
    chapters.innerHTML = '';
    for (const chapter of MANUAL_CHAPTERS) {
      const button = document.createElement('button');
      button.className = 'filter-button manual-chapter-button';
      button.classList.toggle('active', chapter.id === this.chapterId);
      button.textContent = chapter.title;
      button.addEventListener('click', () => {
        Sound.click();
        this.chapterId = chapter.id;
        this.render();
      });
      chapters.appendChild(button);
    }
    // Das gewählte Kapitel
    const chapter = MANUAL_CHAPTERS.find((entry) => entry.id === this.chapterId);
    const page = this.root.querySelector('.manual-page');
    page.innerHTML = '<h2></h2>';
    page.querySelector('h2').textContent = chapter.title;
    for (const text of chapter.paragraphs) {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      page.appendChild(paragraph);
    }
  }
}
