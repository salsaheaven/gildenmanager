// Tests für das Handbuch: Kapitel vollständig, englische Fassung passt (gleiche Absätze)

import { describe, it, expect } from 'vitest';
import { MANUAL_CHAPTERS } from '../src/data/manual.js';
import { MANUAL_CHAPTERS_EN } from '../src/data/en/manual.js';

describe('Handbuch', () => {
  it('jedes Kapitel hat Titel und Absätze, auf Englisch genauso viele', () => {
    for (const chapter of MANUAL_CHAPTERS) {
      expect(chapter.title).toBeTruthy();
      expect(chapter.paragraphs.length).toBeGreaterThan(0);
      const english = MANUAL_CHAPTERS_EN[chapter.id];
      expect(english).toBeTruthy();
      expect(Object.keys(english.paragraphs).length).toBe(chapter.paragraphs.length);
    }
  });

  it('erwähnt keine gestrichenen Mechaniken mehr', () => {
    const all = JSON.stringify(MANUAL_CHAPTERS);
    expect(all).not.toMatch(/Erkund|Anweisung|Rückzug|Kräuter|Kartenraum/);
  });
});
