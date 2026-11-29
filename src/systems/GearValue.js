// ============================================================
// GEARVALUE – Was ist ein Item für die eigenen Helden wert?
// - findBestUpgrade: Für welchen Helden wäre das Item das größte Upgrade? (für das Band "▲ Upgrade für …" beim Kistenöffnen)
// - isOutdated: Ein Item im Inventar ist "veraltet", wenn es für keinen Helden ein Upgrade ist, nicht gesperrt ist
//   und kein Boss-Item oder Set-Teil ist (die zählen im Sammelbuch und lassen sich umschmieden).
// - getOutdatedItems: alle veralteten Items im Inventar (für den Knopf "Veraltetes zerlegen")
// "Upgrade" heißt: mehr nützliche Werte als das Teil, das der Held gerade im Platz trägt (Hero.getUpgradeValue).
// ============================================================

// Gibt { hero, value } für den Helden zurück, dem das Item am meisten bringt (value = wie viel stärker),
// oder null, wenn es für keinen Helden ein Upgrade ist.
export function findBestUpgrade(guild, item) {
  let best = null;
  for (const hero of guild.heroes) {
    if (!hero.canEquip(item)) {
      continue;
    }
    const value = hero.getUpgradeValue(item);
    if (value > 0 && (best === null || value > best.value)) {
      best = { hero, value };
    }
  }
  return best;
}

// Ist das Item veraltet? (siehe oben)
export function isOutdated(guild, item) {
  if (item.locked || item.bossItemId || item.setId) {
    return false;
  }
  return findBestUpgrade(guild, item) === null;
}

// Alle veralteten Items im Inventar
export function getOutdatedItems(guild) {
  return guild.inventory.filter((item) => isOutdated(guild, item));
}
