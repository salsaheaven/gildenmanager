// ============================================================
// WORKSHOP – eine Werkstatt der Gildenhalle (Schmiede, Alchemielabor oder Handelskontor) mit ihren Arbeitern
// Merkt sich nur den Stand: wie viele Arbeiter, was bestellt ist und wie weit die Arbeit am nächsten Stück ist.
// Die Regeln (anheuern, Lohn, was herauskommt) stehen in systems/WorkshopSystem.js, die Zahlen in data/workshops.js.
// ============================================================

export class Workshop {
  // buildingId = 'forge', 'alchemyLab' oder 'tradingPost'
  constructor(buildingId) {
    this.buildingId = buildingId;
    this.workers = 0;   // angeheuerte Arbeiter
    this.progress = 0;  // gesammelte Arbeitstage für das nächste Stück
    // Bestellung. Schmiede: { type: 'random' | 'template' | 'class' | 'masterwork', templateId, classId, setId, slot }
    //             Labor:    { recipeId }
    //             Handelskontor: null (Händler brauchen keine Bestellung)
    this.order = null;
    if (buildingId === 'forge') {
      this.order = { type: 'random' };
    } else if (buildingId === 'alchemyLab') {
      this.order = { recipeId: 'brewHealing' };
    }
    // Schmiede: die Bestellung vor einem Meisterstück (danach geht es damit weiter), sonst null
    this.orderBeforeMasterwork = null;
  }

  toSaveData() {
    return {
      buildingId: this.buildingId,
      workers: this.workers,
      progress: this.progress,
      order: this.order,
      orderBeforeMasterwork: this.orderBeforeMasterwork,
    };
  }

  static fromSaveData(data) {
    const workshop = new Workshop(data.buildingId);
    workshop.workers = data.workers;
    workshop.progress = data.progress;
    workshop.order = data.order;
    workshop.orderBeforeMasterwork = data.orderBeforeMasterwork;
    return workshop;
  }
}
