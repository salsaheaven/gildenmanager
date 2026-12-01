// Prüft, dass jeder Text-Schlüssel, der im Code fest steht (t('bereich.name')), in den Texten existiert.
// (So fällt auf, wenn ein Text im falschen Bereich gelandet ist oder vergessen wurde.)
// Zusammengesetzte Schlüssel wie t('workshop.order_' + art) werden übersprungen.

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { TEXTS_DE } from '../src/data/texts/de.js';

// Alle .js-Dateien unter src, außer den Daten (dort stehen die Texte selbst)
function collectSourceFiles(folder) {
  const files = [];
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      if (name !== 'data') {
        files.push(...collectSourceFiles(path));
      }
    } else if (name.endsWith('.js')) {
      files.push(path);
    }
  }
  return files;
}

describe('Text-Schlüssel', () => {
  it('jeder feste Schlüssel im Code steht in den deutschen Texten', () => {
    const missing = [];
    const pattern = /\bt\(\s*'([a-zA-Z]+)\.([a-zA-Z_]+)'(\s*[,)])/g;
    for (const file of collectSourceFiles('src')) {
      const source = readFileSync(file, 'utf8');
      let match;
      while ((match = pattern.exec(source)) !== null) {
        const [, section, key] = match;
        if (!TEXTS_DE[section] || !(key in TEXTS_DE[section])) {
          missing.push(file + ': ' + section + '.' + key);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
