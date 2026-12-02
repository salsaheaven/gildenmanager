// ============================================================
// RESEARCH – Stand der Forschung im Gildenarchiv (Inhalte in data/research.js, Regeln in systems/ResearchSystem.js)
//   chosen        = pro Zweig und Stufe das erforschte Projekt: { 'combat-0': 'fieldSurgeon', … }
//   masteryLevels = erforschte Meisterschafts-Stufen pro Zweig: { combat: 3, … }
//   current       = laufende Forschung oder null:
//                   { branchId, tierIndex, projectId, daysLeft } für ein Projekt,
//                   { branchId, mastery: true, daysLeft } für die nächste Meisterschafts-Stufe
// ============================================================

export class Research {
  constructor() {
    this.chosen = {};
    this.masteryLevels = {};
    this.current = null;
  }

  // Schlüssel für eine Stufe eines Zweigs, z.B. 'combat-0'
  static slotKey(branchId, tierIndex) {
    return branchId + '-' + tierIndex;
  }

  // Erforschtes Projekt auf dieser Stufe (id) oder null
  getChosen(branchId, tierIndex) {
    return this.chosen[Research.slotKey(branchId, tierIndex)] || null;
  }

  getMasteryLevel(branchId) {
    return this.masteryLevels[branchId] || 0;
  }

  toSaveData() {
    return { chosen: this.chosen, masteryLevels: this.masteryLevels, current: this.current };
  }

  static fromSaveData(data) {
    const research = new Research();
    research.chosen = data.chosen;
    research.masteryLevels = data.masteryLevels;
    research.current = data.current;
    return research;
  }
}
