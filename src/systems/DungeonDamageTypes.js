// ============================================================
// DUNGEONDAMAGETYPES – welche Schadensarten in einem Dungeon vorkommen
// (für den Dungeonführer und den Tränke-Ratgeber, z.B. "Schattenschutz-Trank hilft hier").
// Früher hing das vom Dungeonwissen durch Erkunden ab; seit 2026-12-01 ist jeder Dungeon von Anfang an bekannt.
// ============================================================

import { getDungeon } from '../data/dungeons.js';
import { getBoss, MINIONS } from '../data/enemies.js';

// Schadensarten aller Begegnungen (ohne 'physical'), z.B. ['shadow']
export function getDungeonDamageTypes(dungeonId) {
  const types = new Set();
  for (const encounter of getDungeon(dungeonId).encounters) {
    if (encounter.type === 'boss') {
      const boss = getBoss(encounter.bossId);
      types.add(boss.attackDamageType);
      for (const mechanic of boss.mechanics) {
        types.add(mechanic.damageType);
        if (mechanic.minion) {
          types.add(MINIONS[mechanic.minion].attackDamageType);
        }
      }
    } else {
      for (const enemyId of encounter.enemies) {
        types.add(MINIONS[enemyId].attackDamageType);
      }
    }
  }
  types.delete(undefined);
  types.delete('physical');
  return [...types];
}
