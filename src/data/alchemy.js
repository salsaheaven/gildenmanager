// ============================================================
// ALCHEMIE – welche Tränke die Alchemisten im Alchemielabor brauen können
// Die Alchemisten arbeiten jeden Tag (siehe data/workshops.js und systems/WorkshopSystem.js).
// Seit 2026-11-30 ohne Kräuter: Es zählt nur die Arbeitszeit der Alchemisten.
//
// id           = interner Name des Rezepts
// consumableId = welche Ware herauskommt (siehe data/consumables.js), sie landet in der Vorratskammer
// tier         = welche Stufe des Alchemielabors nötig ist (brewTier in data/buildings.js);
//                bestimmt auch, wie lange ein Trank dauert (workPerPotionByTier in data/workshops.js)
// ============================================================

export const BREW_RECIPES = [
  // Stufe 1: Grundware
  { id: 'brewHealing', consumableId: 'healingPotions', tier: 1 },
  { id: 'brewMana', consumableId: 'manaPotions', tier: 1 },
  { id: 'brewBandages', consumableId: 'bandages', tier: 1 },
  // Stufe 2: Schutztränke gegen eine Schadensart
  { id: 'brewShadowWard', consumableId: 'shadowWard', tier: 2 },
  { id: 'brewAcidWard', consumableId: 'acidWard', tier: 2 },
  { id: 'brewFrostWard', consumableId: 'frostWard', tier: 2 },
  { id: 'brewFireWard', consumableId: 'fireWard', tier: 2 },
  { id: 'brewLightWard', consumableId: 'lightWard', tier: 2 },
  // Stufe 3: starke Elixiere
  { id: 'brewFury', consumableId: 'furyElixir', tier: 3 },
  { id: 'brewStoneskin', consumableId: 'stoneskin', tier: 3 },
];

export function getBrewRecipe(recipeId) {
  const recipe = BREW_RECIPES.find((entry) => entry.id === recipeId);
  if (!recipe) {
    throw new Error('Unbekanntes Rezept: ' + recipeId);
  }
  return recipe;
}
