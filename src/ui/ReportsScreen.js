// ============================================================
// REPORTSSCREEN – Unterreiter "Berichte" im Dungeon-Bereich
// Eine Zeile pro beendetem Run (neueste zuerst): Tag, Dungeon, Ergebnis, Gold, Gefallene, Erfahrung.
// Ein Tipp zeigt den ganzen Bericht darunter (RunViewer: Ergebnis, Schadensmesser, Kampfbericht).
// Früher standen die Berichte unten im Dungeon-Bildschirm; eigener Reiter = weniger auf einer Seite.
// ============================================================

import { t } from '../core/Language.js';
import { getDungeon } from '../data/dungeons.js';
import { getLootBoxType } from '../data/lootBoxes.js';
import { RunViewer } from './RunViewer.js';
import { Sound } from './Sound.js';

export class ReportsScreen {
  constructor(rootElement, game) {
    this.root = rootElement;
    this.game = game;
    this.root.innerHTML = `
      <div class="reports-screen">
        <section class="panel">
          <h2>${t('reports.title')}</h2>
          <div class="report-list"></div>
        </section>
        <section class="panel run-viewer-panel"><div class="run-viewer"></div></section>
      </div>
    `;
    this.viewer = new RunViewer(this.root.querySelector('.run-viewer'), game);
    game.on('changed', () => this.render());
    this.render();
  }

  render() {
    const reports = this.game.guild.reports;
    const list = this.root.querySelector('.report-list');
    list.innerHTML = '';
    if (reports.length === 0) {
      list.innerHTML = '<p class="empty">' + t('dungeon.noReports') + '</p>';
      return;
    }
    for (const report of reports) {
      list.appendChild(this.createReportRow(report));
    }
  }

  // "Tag 3 · Die Brutnester · Geschafft · +95 Gold, Kiste der Brutmutter · Gefallen: … · +120 EP"
  createReportRow(report) {
    const dungeon = getDungeon(report.dungeonId);
    const row = document.createElement('button');
    row.className = 'report-row outcome-' + report.outcome;
    let text = t('dungeon.reportLine', { day: report.day, name: dungeon.name, outcome: outcomeText(report.outcome) });
    if (report.outcome === 'success') {
      text += t('dungeon.reportGold', { gold: report.gold + report.trashGold, chest: getLootBoxType(report.chest).name });
    }
    if (report.fallenNames.length > 0) {
      text += t('dungeon.reportFallen', { names: report.fallenNames.join(', ') });
    }
    if (report.heroResults && report.heroResults.length > 0) {
      const xpValues = report.heroResults.map((heroResult) => heroResult.xp);
      const levelUps = report.heroResults.filter((heroResult) => heroResult.levelsGained > 0).length;
      text += t('dungeon.reportXp', { xp: Math.max(...xpValues) });
      if (levelUps > 0) {
        text += t('dungeon.reportLevelUps', { count: levelUps });
      }
    }
    row.textContent = text;
    row.title = t('dungeon.reportInfo');
    row.addEventListener('click', () => {
      Sound.click();
      this.viewer.showReport(report);
      this.root.querySelector('.run-viewer-panel').scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    return row;
  }
}

// Ergebnis in Worten (auch für andere Bildschirme)
export function outcomeText(outcome) {
  if (outcome === 'success') {
    return t('dungeon.success');
  }
  if (outcome === 'retreat') {
    return t('dungeon.retreat');
  }
  return t('dungeon.failed');
}
