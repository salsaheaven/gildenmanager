// ============================================================
// BESTGEAR – "Bestes anlegen": Welche Items aus dem Inventar soll ein Held anlegen?
// Benutzt von Game.equipBestItems (ein Held), equipBestForGroup (eine Gruppe) und equipAllHeroes ("Alle ausrüsten").
//
// Regeln, Platz für Platz:
//   1. Gesperrte Items (Schloss) bleiben dran, der Spieler hat sie bewusst festgelegt.
//   2. Getragene Teile des eigenen Klassen-Sets bleiben dran (sonst gingen Set-Boni verloren).
//   3. Set-Vorrang: Kommen mit den Set-Teilen im Inventar mindestens so viele Teile des eigenen Sets zusammen,
//      dass ein Set-Bonus entsteht (2 oder 3 Teile, siehe SET_BONUS_COUNTS in data/sets.js), werden sie angelegt,
//      auch wenn ein anderes Item mehr Werte hätte. Der Bonus ist wichtiger.
//   4. Sonst das Item mit der höchsten Summe der Werte, die der Klasse nützen (Hero.getUpgradeValue),
//      und nur, wenn es besser ist als das getragene.
// Diese Datei ändert nichts, sie macht nur einen Vorschlag. Anlegen macht Game.
// ============================================================

import { EQUIPMENT_SLOTS } from '../entities/Hero.js';
import { SETS, SET_SLOTS, SET_BONUS_COUNTS } from '../data/sets.js';

// Vorschlag für einen Helden: Liste von { slot, item } (Items aus dem Inventar, leer = nichts Besseres)
export function chooseBestItems(guild, hero) {
  const setChoices = chooseSetPieces(guild, hero);
  const choices = [];
  for (const slot of EQUIPMENT_SLOTS) {
    const current = hero.equipment[slot];
    if (current && current.locked) {
      continue;
    }
    // Set-Vorrang (Regel 3)
    if (setChoices[slot]) {
      choices.push({ slot, item: setChoices[slot] });
      continue;
    }
    // Teil des eigenen Sets bleibt dran (Regel 2)
    if (current && isOwnSetPiece(hero, current)) {
      continue;
    }
    // Bestes nach Werten (Regel 4)
    let bestItem = null;
    let bestValue = 0;
    for (const item of guild.inventory) {
      if (item.getSlot() !== slot || !hero.canEquip(item)) {
        continue;
      }
      const value = hero.getUpgradeValue(item);
      if (value > bestValue) {
        bestValue = value;
        bestItem = item;
      }
    }
    if (bestItem) {
      choices.push({ slot, item: bestItem });
    }
  }
  return choices;
}

// Ist das Item ein Teil des Klassen-Sets dieses Helden?
export function isOwnSetPiece(hero, item) {
  const ownSet = SETS.find((set) => set.classId === hero.classId);
  return Boolean(ownSet && item.setId === ownSet.id);
}

// Set-Teile aus dem Inventar, die wegen eines Set-Bonus angelegt werden sollen: { platz: item }.
// Leer, wenn auch mit den Teilen im Inventar kein Bonus zusammenkommt.
function chooseSetPieces(guild, hero) {
  const fromInventory = {};
  let pieceCount = 0;
  for (const slot of SET_SLOTS) {
    const current = hero.equipment[slot];
    if (current && isOwnSetPiece(hero, current)) {
      pieceCount++; // trägt er schon
      continue;
    }
    if (current && current.locked) {
      continue; // Platz ist gesperrt
    }
    const piece = findBestSetPiece(guild, hero, slot);
    if (piece) {
      fromInventory[slot] = piece;
      pieceCount++;
    }
  }
  const smallestBonus = Math.min(...SET_BONUS_COUNTS);
  return pieceCount >= smallestBonus ? fromInventory : {};
}

// Das stärkste Teil des eigenen Sets für diesen Platz im Inventar (oder null)
function findBestSetPiece(guild, hero, slot) {
  let best = null;
  for (const item of guild.inventory) {
    if (item.getSlot() !== slot || !hero.canEquip(item) || !isOwnSetPiece(hero, item)) {
      continue;
    }
    if (!best || hero.getItemPower(item) > hero.getItemPower(best)) {
      best = item;
    }
  }
  return best;
}
