// ============================================================
// RAID2-SETS – Siegchance im Nachtthron (Raid 2) je nach Lila-Anteil der Ausrüstung
//
// Aufruf:  node tools/raid2-sets.mjs [Kämpfe pro Boss]
// Beispiel: node tools/raid2-sets.mjs 40
//
// Alle 20 Helden (STANDARD_TEST_RAID, Level 30) tragen ihr volles Klassen-Set (3 Teile, Lila).
// Die übrigen Plätze (Waffe, Nebenhand, Ring) sind zu einem festen Anteil Lila, der Rest Blau.
// So sieht man, ob weniger Lila aus den Dungeon-Kisten (Arbeitspaket W3) Raid 2 kippen lässt.
// Die Raid-Kisten selbst bleiben unverändert, sie liefern weiter viel Lila.
// ============================================================

import { createTestGroup, STANDARD_TEST_RAID } from '../src/systems/combat/TestGroup.js';
import { simulateRaid } from '../src/systems/combat/CombatSimulator.js';
import { getRaid } from '../src/data/raids.js';
import { SETS, SET_SLOTS } from '../src/data/sets.js';
import { ITEM_TEMPLATES, getItemTemplate } from '../src/data/items.js';
import { getSuitableClasses } from '../src/data/heroClasses.js';
import { LootSystem } from '../src/systems/LootSystem.js';
import { Random } from '../src/core/Random.js';

const FIGHTS = Number(process.argv[2] || 40);
const EPIC_SHARES = [0, 0.5, 0.75, 1]; // Anteil Lila in den Plätzen ohne Set-Teil

// Baut den Raid: volle Klassen-Sets, die übrigen Plätze zum Anteil epicShare Lila, sonst Blau
function buildRaid(epicShare) {
  const lootSystem = new LootSystem(new Random(5));
  let itemId = 1;
  let slotCounter = 0;
  return STANDARD_TEST_RAID.map((classIds, groupIndex) => {
    const group = createTestGroup(30, 'uncommon', classIds, groupIndex * 10);
    for (const hero of group) {
      // Plätze ohne Set: die erste passende Vorlage je Platz
      for (const template of ITEM_TEMPLATES) {
        if (SET_SLOTS.includes(template.slot) || hero.equipment[template.slot]) {
          continue;
        }
        if (!getSuitableClasses(template).some((heroClass) => heroClass.id === hero.classId)) {
          continue;
        }
        // Gleichmäßig verteilt: jeder x-te Platz ist Lila
        slotCounter++;
        const isEpic = Math.floor(slotCounter * epicShare) > Math.floor((slotCounter - 1) * epicShare);
        const item = lootSystem.createItem(isEpic ? 'epic' : 'rare', itemId++, 30, template);
        item.resistances = {};
        hero.equip(item);
      }
      // Volles Klassen-Set
      const set = SETS.find((entry) => entry.classId === hero.classId);
      for (const slot of SET_SLOTS) {
        const item = lootSystem.createItem('epic', itemId++, 30, getItemTemplate(set.templates[slot]));
        item.resistances = {};
        item.setId = set.id;
        hero.equipment[slot] = item;
      }
    }
    return group;
  });
}

const bosses = getRaid('nightThrone').encounters.filter((encounter) => encounter.type === 'boss');
console.log('Nachtthron, Level 30, volle Klassen-Sets ·', FIGHTS, 'Kämpfe pro Boss');
for (const epicShare of EPIC_SHARES) {
  const parts = [];
  for (const boss of bosses) {
    let wins = 0;
    for (let i = 0; i < FIGHTS; i++) {
      const result = simulateRaid({ groups: buildRaid(epicShare), bossId: boss.bossId, raidId: 'nightThrone',
        seed: 1 + i * 7919, enemyLevel: 30 });
      if (result.outcome === 'victory') {
        wins++;
      }
    }
    parts.push(boss.bossId + ' ' + Math.round((wins / FIGHTS) * 100) + ' %');
  }
  console.log('Lila-Anteil ohne Set', String(Math.round(epicShare * 100)).padStart(3) + ' %:', parts.join(' · '));
}
