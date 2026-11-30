// ============================================================
// GRUPPEN – Positionen der Helden und was eine vollständige Dungeon-Gruppe braucht
// Benutzt von der Heldenübersicht (Kacheln nach Position) und vom Gruppen-Zähler (systems/GroupCounter.js).
//
// Positionen: Die Rolle einer Klasse (data/heroClasses.js) teilt "Schaden" noch in Nahkampf (steht vorne)
// und Fernkampf (steht hinten). So entstehen 5 Positionen mit deutschen Namen.
// ============================================================

// Reihenfolge der Positionen in der Anzeige
export const POSITIONS = [
  { id: 'tank', name: 'Tank' },
  { id: 'healer', name: 'Heiler' },
  { id: 'melee', name: 'Nahkampf' },
  { id: 'ranged', name: 'Fernkampf' },
  { id: 'support', name: 'Unterstützer' },
];

// Heldenliste im Heldenbildschirm (entschieden 2026-11-30): erst nach Rolle in dieser Reihenfolge,
// innerhalb einer Rolle nach Reihe: Nahkampf (vorne) vor Fernkampf (hinten).
// Die Namen kommen aus ROLE_NAMES (data/heroClasses.js) bzw. für die Reihen aus POSITIONS (melee, ranged).
export const HERO_LIST_ROLES = ['tank', 'damage', 'support', 'healer'];
export const HERO_LIST_ROWS = [
  { row: 'front', positionId: 'melee' },
  { row: 'back', positionId: 'ranged' },
];

// Eine vollständige Gruppe (entschieden 2026-10-30):
//   size     = so viele Helden insgesamt
//   required = so viele müssen diese Position haben; die übrigen Plätze darf jede Position füllen
export const GROUP_RULES = {
  size: 5,
  required: { tank: 1, healer: 1 },
};

// Sicherheits-Regel für stehende Gruppen beim morgendlichen Einplanen (entschieden 2026-11-28, Paket W1):
// Erst springt für jedes verletzte Mitglied ein freier Held derselben Position ein.
// Danach setzt die Gruppe heute von selbst aus (zieht nicht los), wenn
//   - weniger als minHeroes Helden mitgehen könnten, oder
//   - eine dieser Positionen fehlt (nur, wenn die Gruppe sie in ihrer festen Aufstellung hat;
//     wer bewusst ohne Heiler losschickt, soll nicht jeden Tag aussetzen).
// So zieht keine Gruppe mehr ohne Tank oder als einzelner Held los und verliert sinnlos.
export const GROUP_SAFETY = {
  minHeroes: 3,
  requiredPositions: ['tank', 'healer'],
};

// Namen für stehende Gruppen (siehe systems/StandingGroups.js), der erste freie wird genommen
export const GROUP_NAMES = ['Gruppe A', 'Gruppe B', 'Gruppe C', 'Gruppe D', 'Gruppe E', 'Gruppe F', 'Gruppe G', 'Gruppe H'];

// Position einer Klasse, z.B. 'melee' für den Schurken (Schaden, steht vorne)
export function getPositionId(heroClass) {
  if (heroClass.role === 'damage') {
    return heroClass.row === 'front' ? 'melee' : 'ranged';
  }
  return heroClass.role;
}

export function getPositionName(positionId) {
  return POSITIONS.find((position) => position.id === positionId).name;
}
