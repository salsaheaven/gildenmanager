// ============================================================
// SAMMELBUCH – eine Seite pro Dungeon mit den Boss-Items, die dort fallen
// Welche Items auf eine Seite gehören, steht nicht hier, sondern in der Boss-Kiste des Dungeons
// ("bossLoot" in lootBoxes.js). So muss ein neues Boss-Item nur an einer Stelle eingetragen werden.
//
// dungeonId = zu welchem Dungeon die Seite gehört (oder raidId = zu welchem Raid: Items aus allen Raid-Kisten seiner Bosse)
// title     = Gildentitel, den man bekommt, wenn die Seite voll ist (alle Items mindestens einmal gefunden)
// minRarity = Beute-Wirkung der vollen Seite: Boss-Items dieses Dungeons (bzw. Raids) kommen ab dann
//             mindestens in dieser Seltenheit ('epic' = Lila). Ersetzt seit 2026-11-29 den Gold-Bonus.
// ============================================================

import { getDungeon } from './dungeons.js';
import { getLootBoxType } from './lootBoxes.js';
import { getRaid } from './raids.js';

export const COLLECTION_PAGES = [
  { dungeonId: 'bearCave', title: 'Bärenbezwinger', minRarity: 'epic' },
  { dungeonId: 'ruinedChapel', title: 'Schattenbrecher', minRarity: 'epic' },
  { dungeonId: 'broodNests', title: 'Brutjäger', minRarity: 'epic' },
  { dungeonId: 'frostPeak', title: 'Frostriesen-Fäller', minRarity: 'epic' },
  { dungeonId: 'witchMoor', title: 'Hexenbanner', minRarity: 'epic' },
  { dungeonId: 'sunTemple', title: 'Hüter der letzten Sonne', minRarity: 'epic' },
  { dungeonId: 'emberKeep', title: 'Drachentöter', minRarity: 'epic' },
  // Set-Dungeons: Die Seite füllt sich mit den Set-Teilen dieser Rüstungsart
  { dungeonId: 'ironCitadel', title: 'Eiserne Garde', minRarity: 'epic' },
  { dungeonId: 'wildGrove', title: 'Herren der Wildnis', minRarity: 'epic' },
  { dungeonId: 'arcaneArchive', title: 'Hüter des Archivs', minRarity: 'epic' },
  // Raid: Die Seite füllt sich mit den Boss-Items aller vier Raid-Kisten
  { raidId: 'ashHalls', title: 'Bezwinger der Aschenhallen', minRarity: 'epic' },
  { raidId: 'nightThrone', title: 'Retter der Welt', minRarity: 'epic' },
];

// Ab dieser Seltenheit gilt ein Item als "glänzend". Sind alle Items einer Seite so selten, glänzt die Seite.
export const SHINY_RARITY = 'epic';

// Die Seite eines Dungeons oder Raids (id = Dungeon-id oder Raid-id), sonst null
export function getCollectionPage(dungeonId) {
  return COLLECTION_PAGES.find((page) => page.dungeonId === dungeonId || page.raidId === dungeonId) || null;
}

// Name der Seite: Name des Dungeons bzw. des Raids
export function getPageName(page) {
  return page.raidId ? getRaid(page.raidId).name : getDungeon(page.dungeonId).name;
}

// Die Boss-Items einer Seite (Einträge aus "bossLoot" der Boss-Kiste des Dungeons)
// Raid-Seite: die Boss-Items aller Raid-Kisten der Raid-Bosse, in Reihenfolge der Bosse
export function getPageItems(page) {
  if (page.raidId) {
    let items = [];
    for (const encounter of getRaid(page.raidId).encounters) {
      if (encounter.type === 'boss') {
        items = items.concat(getLootBoxType(encounter.chest).bossLoot);
      }
    }
    return items;
  }
  const chest = getLootBoxType(getDungeon(page.dungeonId).rewards.chest);
  return chest.bossLoot || [];
}

// Alle Boss-Items des Buchs
export function getAllCollectionItems() {
  const all = [];
  for (const page of COLLECTION_PAGES) {
    all.push(...getPageItems(page));
  }
  return all;
}
