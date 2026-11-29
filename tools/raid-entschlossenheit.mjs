// ============================================================
// RAID-ENTSCHLOSSENHEIT – Wie schnell kommt ein Raid voran, mit und ohne Raid-Entschlossenheit?
//
// Aufruf:  node tools/raid-entschlossenheit.mjs [Raid] [Set-Teile] [Raid-Tage] [Durchläufe] [Seltenheit]
//   Raid       = 'nightThrone' (Standard) oder 'ashHalls'
//   Set-Teile  = so viele Teile des eigenen Klassen-Sets trägt jeder Held (0 bis 3, Standard 1;
//                "1.5" = abwechselnd 1 und 2 Teile)
//   Raid-Tage  = so viele Raid-Tage werden gespielt (2 pro Woche, Standard 14 = etwa Tag 42 bis 90)
//   Durchläufe = so viele Durchläufe mit verschiedenen Seeds (Standard 20)
//   Seltenheit = Ausrüstung aller Helden (Standard 'epic', Item-Level 30)
// Beispiel: node tools/raid-entschlossenheit.mjs nightThrone 1.5 14 20
//
// Gespielt wird wie im Spiel: Wochen-Sperre (besiegte Bosse bleiben bis Wochenende besiegt, jede Woche
// von vorn), Kampf bis zum ersten Wipe. Gezählt wird, an welchem Raid-Tag der letzte Boss zum ersten Mal fällt
// und wie viele Bosse pro Raid-Tag fallen. Verglichen wird ohne und mit Entschlossenheit (gleiche Seeds).
// ============================================================

import { simulateRaidRun } from '../src/systems/combat/CombatSimulator.js';
import { getRaid, RAID_RULES } from '../src/data/raids.js';
import { SETS, SET_SLOTS } from '../src/data/sets.js';
import { STANDARD_TEST_RAID } from '../src/systems/combat/TestGroup.js';
import { createGroup } from './messhilfen.mjs';

const RAID_ID = process.argv[2] || 'nightThrone';
const SET_PIECES = Number(process.argv[3] === undefined ? 1 : process.argv[3]);
const RAID_DAYS = Number(process.argv[4] || 14);
const RUNS = Number(process.argv[5] || 20);
const RARITY = process.argv[6] || 'epic';

const raid = getRaid(RAID_ID);
const bossIds = raid.encounters.filter((encounter) => encounter.type === 'boss').map((encounter) => encounter.bossId);

// Der Standard-Raid (4 Gruppen à 5) mit Ausrüstung und Set-Teilen
function createRaid() {
  let heroNumber = 0;
  return STANDARD_TEST_RAID.map((classIds, groupIndex) => {
    const group = createGroup(classIds, 30, 30, null, RARITY);
    group.forEach((hero, index) => {
      hero.id = -(groupIndex * 10 + index + 1); // verschiedene ids für alle 20 Helden
      // Halbe Zahlen: abwechselnd ab- und aufrunden (1.5 = 1, 2, 1, 2 …)
      const pieces = heroNumber % 2 === 0 ? Math.floor(SET_PIECES) : Math.ceil(SET_PIECES);
      heroNumber++;
      const ownSet = SETS.find((set) => set.classId === hero.classId);
      for (const slot of SET_SLOTS.slice(0, pieces)) {
        hero.equipment[slot].setId = ownSet.id;
      }
    });
    return group;
  });
}

// Ein Durchlauf: RAID_DAYS Raid-Tage. Gibt { clearDay, killsPerDay, firstKillDays } zurück
// (clearDay = null: nie geschafft; firstKillDays = Boss-id → Raid-Tag des ersten Siegs)
function playCampaign(seedBase, useDetermination) {
  const groups = createRaid();
  const determination = {};
  let defeated = [];
  let clearDay = null;
  const killsPerDay = [];
  const firstKillDays = {};
  for (let raidDay = 1; raidDay <= RAID_DAYS; raidDay++) {
    // Neue Woche (alle 2 Raid-Tage): Wochen-Sperre vorbei, der Raid beginnt von vorn
    if (raidDay % RAID_RULES.raidDays.length === 1) {
      defeated = [];
    }
    if (defeated.length === bossIds.length) {
      killsPerDay.push(0);
      continue;
    }
    // Erste Begegnung: gleich nach dem letzten besiegten Boss
    let startIndex = 0;
    raid.encounters.forEach((encounter, index) => {
      if (encounter.type === 'boss' && defeated.includes(encounter.bossId)) {
        startIndex = index + 1;
      }
    });
    const result = simulateRaidRun({
      groups, raidId: RAID_ID, startIndex, seed: seedBase + raidDay * 7919,
      determination: useDetermination ? determination : null,
    });
    let kills = 0;
    result.encounters.forEach((encounterResult, offset) => {
      const encounter = raid.encounters[startIndex + offset];
      if (encounter.type !== 'boss') {
        return;
      }
      if (encounterResult.outcome === 'victory') {
        defeated.push(encounter.bossId);
        delete determination[encounter.bossId];
        kills++;
        if (firstKillDays[encounter.bossId] === undefined) {
          firstKillDays[encounter.bossId] = raidDay;
        }
      } else {
        determination[encounter.bossId] = Math.min((determination[encounter.bossId] || 0) + 1, RAID_RULES.determination.maxStacks);
      }
    });
    killsPerDay.push(kills);
    if (result.outcome === 'success' && clearDay === null) {
      clearDay = raidDay;
    }
  }
  return { clearDay, killsPerDay, firstKillDays };
}

function summarize(label, useDetermination) {
  const clearDays = [];
  const kills = new Array(RAID_DAYS).fill(0);
  let zeroDays = 0;
  const firstKills = {}; // Boss-id → Liste der Raid-Tage des ersten Siegs
  for (const bossId of bossIds) {
    firstKills[bossId] = [];
  }
  for (let run = 0; run < RUNS; run++) {
    const campaign = playCampaign(1 + run * 104729, useDetermination);
    if (campaign.clearDay !== null) {
      clearDays.push(campaign.clearDay);
    }
    campaign.killsPerDay.forEach((count, index) => {
      kills[index] += count;
    });
    for (const bossId in campaign.firstKillDays) {
      firstKills[bossId].push(campaign.firstKillDays[bossId]);
    }
    // Raid-Tage ohne einen einzigen Boss (bevor der Raid einmal ganz geschafft ist)
    const until = campaign.clearDay === null ? RAID_DAYS : campaign.clearDay;
    zeroDays += campaign.killsPerDay.slice(0, until).filter((count) => count === 0).length;
  }
  const average = clearDays.length > 0 ? (clearDays.reduce((sum, day) => sum + day, 0) / clearDays.length).toFixed(1) : '-';
  console.log(label.padEnd(22), '· Endboss geschafft in', clearDays.length + '/' + RUNS,
    '· Ø Raid-Tag des ersten Clears', average, '· Raid-Tage ohne Boss (vor dem Clear) Ø', (zeroDays / RUNS).toFixed(1));
  console.log(''.padEnd(22), '  Ø Bosse pro Raid-Tag:', kills.map((count) => (count / RUNS).toFixed(1)).join(' '));
  // Erster Sieg je Boss: in wie vielen Durchläufen, Ø an welchem Raid-Tag
  const firstKillText = bossIds.map((bossId) => {
    const days = firstKills[bossId];
    const averageDay = days.length > 0 ? (days.reduce((sum, day) => sum + day, 0) / days.length).toFixed(1) : '-';
    return bossId + ' ' + days.length + '/' + RUNS + ' (Ø ' + averageDay + ')';
  });
  console.log(''.padEnd(22), '  Erster Sieg je Boss:', firstKillText.join(' · '));
}

console.log('Raid', RAID_ID, '· Set-Teile pro Held', SET_PIECES, '·', RARITY, '·', RAID_DAYS, 'Raid-Tage ·', RUNS, 'Durchläufe');
summarize('ohne Entschlossenheit', false);
summarize('mit Entschlossenheit', true);
