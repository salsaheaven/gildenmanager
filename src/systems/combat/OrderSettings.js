// ============================================================
// ORDERSETTINGS – fasst Talente, Set-Boni, Vorräte und Unzufriedenheit eines Helden zu einem Paket für den Kampf zusammen
// (Kampf-Anweisungen gibt es seit 2026-12-01 nicht mehr; der Name ist geblieben.)
// Das Paket hat immer alle Felder, auch wenn nichts gewählt ist. So muss der Kampf-Code
// nie prüfen, ob ein Feld fehlt. Was die Felder bedeuten, steht oben in data/talents.js.
// ============================================================

// Ein leeres Paket: nichts verändert (gilt auch für Gegner und Begleiter)
export function createEmptyOrderSettings() {
  return {
    damageDone: 0,
    damageTaken: 0,
    healingDone: 0,
    manaCost: 0,
    threat: 0,
    dodge: 0,
    targetPriority: null,
    abilityPower: {},
    abilityWhen: {},
    abilityTarget: {},
    statBonus: {},       // Wert → Anteil, z.B. { health: 0.2 }
    abilityDuration: {}, // Skill-id → zusätzliche Runden (negativ = kürzer, mindestens 1 Runde)
    cheatDeath: false,   // einmal pro Kampf einen tödlichen Treffer überleben
    // Encounter-Boni der 3er-Sets (siehe data/sets.js)
    tankStackReduction: 0,      // Tank-Stapel wirken um diesen Anteil schwächer
    healingAfterGroupHit: 0,    // mehr Heilung für 2 Runden nach einem Gruppenschlag auf die eigene Gruppe
    damageVsMinionsAndShell: 0, // mehr Schaden gegen Diener und gepanzerte Bosse
    curseDamageTaken: 0,        // weniger Schaden durch Flüche von Bossen (negativ)
    // Schleier der Nacht (Raid 2, siehe data/raids.js): wird beim Raid-Start eingetragen
    veilMissingPieces: 0,       // so viele Teile des eigenen Klassen-Sets fehlen (0 = Schleier wirkt nicht)
    groupAuras: [],      // Auren für die ganze Gruppe: [{ id, damageDone, damageTaken }] (siehe applyGroupAuras)
  };
}

// effectsList = die "effects" aller gewählten Optionen.
// Zahlen werden zusammengezählt (z.B. Talent +15 % und Set-Bonus +15 % Schaden = +30 %).
export function combineOrderEffects(effectsList) {
  const settings = createEmptyOrderSettings();
  for (const effects of effectsList) {
    for (const key in effects) {
      const value = effects[key];
      if (key === 'abilityPower' || key === 'statBonus' || key === 'abilityDuration') {
        // Zahlen pro Skill bzw. Wert zusammenzählen
        for (const name in value) {
          settings[key][name] = (settings[key][name] || 0) + value[name];
        }
      } else if (key === 'cheatDeath') {
        settings.cheatDeath = settings.cheatDeath || value;
      } else if (key === 'groupAura') {
        // Auren kommen mit ihrer Talent-id über Hero.getOrderSettings in groupAuras (siehe unten)
        continue;
      } else if (key === 'abilityWhen' || key === 'abilityTarget') {
        Object.assign(settings[key], value);
      } else if (key === 'targetPriority') {
        settings.targetPriority = value;
      } else {
        settings[key] += value;
      }
    }
  }
  return settings;
}

// Zu Beginn eines Kampfes: Auren (Talente wie "Kriegsherr") wirken auf alle Helden der Gruppe.
// Dieselbe Aura (gleiche Talent-id) zählt nur einmal, auch wenn zwei Helden sie haben.
// Im Raid wirkt eine Aura nur in der eigenen Gruppe (groupIndex, siehe Combatant.js).
export function applyGroupAuras(heroCombatants) {
  const groupIndexes = [];
  for (const hero of heroCombatants) {
    if (!groupIndexes.includes(hero.groupIndex)) {
      groupIndexes.push(hero.groupIndex);
    }
  }
  for (const groupIndex of groupIndexes) {
    const group = heroCombatants.filter((hero) => hero.groupIndex === groupIndex);
    const seen = {};
    for (const hero of group) {
      for (const aura of hero.orderSettings.groupAuras) {
        seen[aura.id] = aura;
      }
    }
    for (const id in seen) {
      const aura = seen[id];
      for (const hero of group) {
        hero.orderSettings.damageDone += aura.damageDone || 0;
        hero.orderSettings.damageTaken += aura.damageTaken || 0;
      }
    }
  }
}
