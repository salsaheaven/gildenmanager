// ============================================================
// AUSRÜST-MESSUNG – Wie lange dauert "Alle ausrüsten" bei vielen Helden und vollem Inventar?
//
// Aufruf:  node tools/ausruest-messung.mjs [Helden] [Items]
// Beispiel: node tools/ausruest-messung.mjs 30 500
//
// Baut eine Gilde mit vielen Helden und einem großen Inventar (zufällige Items aller Seltenheiten)
// und misst "Alle ausrüsten" zweimal:
//   - ohne Zuhörer (nur die Logik)
//   - mit einem Zuhörer auf 'changed', der so viel rechnet wie das Neuzeichnen der Oberfläche
//     (Markierung "neu" und Tagesliste für alle Helden). So sieht man, wie oft neu gezeichnet würde.
// ============================================================

import { Game } from '../src/core/Game.js';
import { HERO_CLASSES } from '../src/data/heroClasses.js';
import { DUNGEONS } from '../src/data/dungeons.js';

const HERO_COUNT = Number(process.argv[2] || 30);
const ITEM_COUNT = Number(process.argv[3] || 500);

function buildGame() {
  const game = new Game(7);
  game.foundGuild('', ['warrior', 'priest', 'runeweaver', 'mage', 'rogue']);
  game.guild.maxHeroesBonus = 999;
  for (let i = game.guild.heroes.length; i < HERO_COUNT; i++) {
    const heroClass = HERO_CLASSES[i % HERO_CLASSES.length];
    const hero = game.recruitmentSystem.createHero(game.guild.createHeroId(), heroClass.id, 'rare');
    hero.level = 20;
    game.guild.heroes.push(hero);
  }
  const rarities = ['common', 'uncommon', 'rare', 'epic'];
  for (let i = 0; i < ITEM_COUNT; i++) {
    const item = game.lootSystem.createItem(rarities[i % rarities.length], game.guild.createItemId(), 1 + (i % 30));
    game.guild.addItem(item);
  }
  return game;
}

function measure(withListener) {
  const game = buildGame();
  let renders = 0;
  if (withListener) {
    game.on('changed', () => {
      renders++;
      for (const hero of game.guild.heroes) {
        game.getSlotsWithNewGear(hero.id);
      }
      game.getDailyTodos();
    });
  }
  const start = performance.now();
  const count = game.equipAllHeroes();
  const ms = performance.now() - start;
  return { count, ms: Math.round(ms), renders };
}

console.log('Helden: ' + HERO_COUNT + ', Items: ' + ITEM_COUNT + ' (Dungeons: ' + DUNGEONS.length + ')');
const plain = measure(false);
console.log('Nur Logik:          ' + plain.ms + ' ms, ' + plain.count + ' Items angelegt');
const ui = measure(true);
console.log('Mit Neuzeichnen:    ' + ui.ms + ' ms, ' + ui.renders + '× neu gezeichnet');
