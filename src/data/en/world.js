// ============================================================
// ENGLISCH: Spielwelt – Aufgaben, Aufträge, Gebäude, Waren, Material, Freischaltungen, Konter,
// Sammelbuch-Titel, Raids, "Woran es lag", Sets und Dungeons (siehe core/DataLanguage.js)
// ============================================================

export const HERO_TASKS_EN = {
  dungeon: { name: 'Dungeon', description: 'Fights in the dungeon with their group today' },
  raid: { name: 'Raid', description: 'Fights in the raid today' },
  injured: { name: 'Recovering', description: 'Is injured and can\'t fight today' },
  rest: { name: 'Resting', description: 'Has no task today' },
  training: { name: 'Training', description: 'Gains experience without risk; the trainer costs gold' },
  goldJob: { name: 'Earn gold', description: 'Takes odd jobs in town and earns about their own wage' },
};

export const BUILDINGS_EN = {
  barracks: { name: 'Barracks', description: 'Beds for more heroes', levels: { 0: { text: '+5 hero slots' }, 1: { text: '+10 hero slots' }, 2: { text: '+15 hero slots' } } },
  infirmary: { name: 'Infirmary', description: 'Healers look after the fallen so they don\'t drop out',
    levels: { 0: { text: '25 % of the fallen are fit again right away' }, 1: { text: '50 % of the fallen are fit again right away' }, 2: { text: '75 % of the fallen are fit again right away' } } },
  forge: { name: 'Forge', description: 'Workers make gear, upgrading becomes safer',
    levels: { 0: { text: 'Up to 2 workers: random gear for your heroes, +5 % upgrade chance' }, 1: { text: 'Up to 4 workers, better items, choose slot and armor type, +10 % chance' }, 2: { text: 'Up to 6 workers, even better items, for one class, masterwork: set piece of your choice, +15 % chance' } } },
  alchemyLab: { name: 'Alchemy lab', description: 'Alchemists brew potions for the storeroom every day',
    levels: { 0: { text: 'Up to 2 alchemists: healing and mana potions and bandages' }, 1: { text: 'Up to 4 alchemists, also ward potions' }, 2: { text: 'Up to 6 alchemists, also fury elixir and stoneskin' } } },
  trainingHall: { name: 'Training hall', description: 'Better training for heroes who don\'t fight',
    levels: { 0: { text: 'Training +25 % XP, 20 % cheaper' }, 1: { text: 'Training +50 % XP, 40 % cheaper' }, 2: { text: 'Training +75 % XP, 60 % cheaper' } } },
  tavern: { name: 'Tavern', description: 'A better reputation attracts more and better applicants',
    levels: { 0: { text: '+1 applicant, rare applicants 1.5 times as often' }, 1: { text: '+2 applicants, rare applicants twice as often' }, 2: { text: '+3 applicants, rare applicants 3 times as often' } } },
  tradingPost: { name: 'Trading post', description: 'Traders do business every day and bring in gold',
    levels: { 0: { text: 'Up to 2 traders' }, 1: { text: 'Up to 4 traders, better deals' }, 2: { text: 'Up to 6 traders, the best deals' } } },
};

export const CONSUMABLES_EN = {
  healingPotions: { name: 'Healing potions', strongAt: 'groups that keep losing heroes', description: 'If a hero drops below 50 % health, they drink: +50 % health (once per encounter)' },
  manaPotions: { name: 'Mana potions', strongAt: 'long fights where healers run out of mana', description: 'If a healer or caster drops below 30 % mana, they drink: +60 % mana (once per encounter)' },
  bandages: { name: 'Bandages', strongAt: 'getting injured heroes back into the group faster', description: 'Shortens a hero\'s injury by 1 day right away' },
  shadowWard: { name: 'Shadow ward potion', strongAt: 'dungeons with shadow damage', description: 'All heroes +15 % shadow resistance' },
  acidWard: { name: 'Acid ward potion', strongAt: 'dungeons with acid damage', description: 'All heroes +15 % acid resistance' },
  frostWard: { name: 'Frost ward potion', strongAt: 'dungeons with ice damage', description: 'All heroes +15 % ice resistance' },
  fireWard: { name: 'Fire ward potion', strongAt: 'dungeons with fire damage', description: 'All heroes +15 % fire resistance' },
  lightWard: { name: 'Light ward potion', strongAt: 'dungeons with light damage', description: 'All heroes +15 % light resistance' },
  furyElixir: { name: 'Fury elixir', strongAt: 'bosses that enrage because the fight takes too long', description: 'All heroes deal +10 % damage' },
  stoneskin: { name: 'Stoneskin potion', strongAt: 'heavy hits on the tank and the group', description: 'All heroes take −10 % damage' },
};

export const UNLOCKS_EN = {
  tavern: { name: 'Tavern', text: 'New applicants wait in the tavern every day. More heroes mean more groups.' },
  talents: { name: 'Talents', text: 'From level 5, heroes pick talents. Every row offers two paths.' },
  shop: { name: 'Merchant', text: 'The merchant sells potions. Two fitting potions often make hard dungeons doable: each group takes up to 2 into the dungeon.' },
  rivals: { name: 'Other guilds', text: 'Four other guilds compete for the same dungeons. News ticker and leaderboard are in the day plan.' },
  crafting: { name: 'Upgrading', text: 'In the inventory you can upgrade items for gold (+1 to +10). From +6 it can fail.' },
  collection: { name: 'Collection', text: 'Every boss item goes into the collection. A full page gives a title, and from then on that dungeon\'s boss items drop at least in purple.' },
  raid: { name: 'Raid', text: 'The Ash Halls are open! On days 6 and 7 of every week your raid (10 to 20 heroes) sets out; there are no dungeons on those days. Put together the lineup in the Raid tab.' },
  guildHall: { name: 'Guild hall', text: 'Expand the guild hall: barracks, infirmary, forge and more. In the forge and alchemy lab, hired workers work for you every day.' },
  research: { name: 'Guild archive', text: 'In the guild archive you research permanent advantages for gold: art of war, raid tactics and crafting. On every tier you pick one of two projects; at the end endless masteries await.' },
};

export const RESEARCH_BRANCHES_EN = {
  combat: { name: 'Art of war', description: 'Experience, recovery and striking power in dungeons',
    tiers: { 0: { 0: { name: 'Field surgeon\'s manual', text: 'Injuries last 1 day shorter' }, 1: { name: 'Battle chronicles', text: '+15 % XP from dungeons and raids' } },
      1: { 0: { name: 'Assault drill', text: '+5 % damage in dungeons' }, 1: { name: 'Shield wall drill', text: '−5 % damage taken in dungeons' } } },
    mastery: { name: 'Weapon mastery', text: '+1 % damage in dungeons per level' } },
  raid: { name: 'Raid tactics', description: 'Endurance, loot and protection in raids',
    tiers: { 0: { 0: { name: 'Stubborn resolve', text: 'Raid determination is 50 % stronger' }, 1: { name: 'Loot glory', text: 'Motivated heroes deal +5 % more damage' } },
      1: { 0: { name: 'Veil lore', text: 'The Veil of Night is 25 % weaker' }, 1: { name: 'Raid formation', text: '−5 % damage taken in raids' } } },
    mastery: { name: 'Raid mastery', text: '+1 % damage in raids per level' } },
  craft: { name: 'Crafting', description: 'Workshops, merchant and upgrading',
    tiers: { 0: { 0: { name: 'Workshop order', text: 'Workers in forge and lab achieve 25 % more' }, 1: { name: 'Merchant network', text: 'Goods at the merchant 20 % cheaper' } },
      1: { 0: { name: 'Fine smithing', text: '+5 % chance when upgrading from +6' }, 1: { name: 'Thrifty smithing', text: 'Upgrading costs 20 % less gold' } } },
    mastery: { name: 'Master workshop', text: 'Workers achieve 5 % more per level' } },
};

export const COUNTERS_EN = {
  interrupt: { name: 'Interrupt' },
  cleanse: { name: 'Cleanse curse' },
  block: { name: 'Intercept' },
  breakShell: { name: 'Break shell' },
  calm: { name: 'Calm frenzy' },
};

// Titel der Sammelbuch-Seiten (Liste: nach Nummer)
export const COLLECTION_PAGES_EN = {
  0: { title: 'Bear Slayer' },
  1: { title: 'Shadow Breaker' },
  2: { title: 'Brood Hunter' },
  3: { title: 'Frost Giant Feller' },
  4: { title: 'Witch Banisher' },
  5: { title: 'Keeper of the Last Sun' },
  6: { title: 'Dragon Slayer' },
  7: { title: 'Iron Guard' },
  8: { title: 'Lords of the Wild' },
  9: { title: 'Keepers of the Archive' },
  10: { title: 'Conquerors of the Ash Halls' },
  11: { title: 'Saviors of the World' },
};

export const RAIDS_EN = {
  ashHalls: {
    name: 'The Ash Halls',
    description: 'Beneath the extinct volcano rules the Ash King. Four guardians stand between your guild and his throne.',
    encounters: { 0: { name: 'Ash Forecourt' }, 1: { name: 'Stone Watch' }, 3: { name: 'Plague Pits' }, 5: { name: 'Ember Chamber' }, 6: { name: 'Fire Choir' }, 8: { name: 'Throne Guard' } },
  },
  nightThrone: {
    name: 'The Night Throne',
    description: 'Behind the Ice Gate waits Vaelor, the World Devourer. Whoever defeats him saves the world – and wins the game.',
    veil: { name: 'Veil of Night', text: 'For each missing piece of the hero\'s own class set: +10 % damage taken, −10 % damage. With the full set the veil has no effect.' },
    encounters: { 0: { name: 'Ice Gate' }, 2: { name: 'Storm Gallery' }, 3: { name: 'Thunder Bridge' }, 5: { name: 'Bone Pit' }, 7: { name: 'Shadow Chapel' }, 8: { name: 'Path of Darkness' }, 10: { name: 'Throne Forecourt' } },
  },
};

export const CAUSE_NOTES_EN = {
  missedInterrupt: '{name} was not interrupted {count}×.',
  outOfMana: '{name} ran out of mana.',
  uncountered: '{name} was not countered {count}× ({counter}).',
};

export const CAUSE_TIPS_EN = {
  mechanic: 'This mechanic can be countered: check the dungeon guide for which class or resistance helps.',
  attack: 'The tank can\'t take enough: better armor, a second healer or a tougher tank help.',
  minion: 'The minions deal too much damage: area damage clears them faster, a strong tank keeps them on itself.',
  enrage: 'The fight takes too long and the boss enrages: bring more damage, e.g. better weapons or another damage dealer.',
};

export const CLASS_TIPS_EN = {
  minion: { text: 'area damage against the minions' },
  summon: { text: 'area damage against the minions' },
  enrage: { text: 'more damage' },
  attack: { text: 'more healing or protection for the tank' },
  frontWave: { text: 'ranged fighters instead of melee' },
  groupCast: { text: 'group healing and protection' },
  groupStrike: { text: 'group healing and protection' },
};

export const SETS_EN = {
  setWarrior: { name: 'Warlord\'s Defense', pieceNames: { chest: 'Warlord\'s Breastplate', head: 'Warlord\'s Helm', feet: 'Warlord\'s Boots' } },
  setPaladin: { name: 'Armor of the Light Oath', pieceNames: { chest: 'Breastplate of the Light Oath', head: 'Helm of the Light Oath', feet: 'Steps of the Light Oath' } },
  setSamurai: { name: 'Bladesmaster\'s Armor', pieceNames: { chest: 'Bladesmaster\'s Do', head: 'Bladesmaster\'s Kabuto', feet: 'Bladesmaster\'s Suneate' } },
  setShaman: { name: 'Stormcaller\'s Garb', pieceNames: { chest: 'Stormcaller\'s Breastplate', head: 'Stormcaller\'s Helm', feet: 'Stormcaller\'s Boots' } },
  setRogue: { name: 'Shadowrunner\'s Shroud', pieceNames: { chest: 'Shadowrunner\'s Jerkin', head: 'Shadowrunner\'s Mask', feet: 'Shadowrunner\'s Soles' } },
  setMonk: { name: 'Garments of the Silent Mountain', pieceNames: { chest: 'Tunic of the Silent Mountain', head: 'Headband of the Silent Mountain', feet: 'Sandals of the Silent Mountain' } },
  setBarbarian: { name: 'Pelts of the Blood Frenzy', pieceNames: { chest: 'Pelt of the Blood Frenzy', head: 'Skull of the Blood Frenzy', feet: 'Stompers of the Blood Frenzy' } },
  setHunter: { name: 'Tracker\'s Gear', pieceNames: { chest: 'Tracker\'s Vest', head: 'Tracker\'s Hood', feet: 'Tracker\'s Boots' } },
  setDruid: { name: 'Grovekeeper\'s Garb', pieceNames: { chest: 'Grovekeeper\'s Bark', head: 'Grovekeeper\'s Antlers', feet: 'Grovekeeper\'s Roots' } },
  setPriest: { name: 'Vestments of the Dawn', pieceNames: { chest: 'Robe of the Dawn', head: 'Coif of the Dawn', feet: 'Shoes of the Dawn' } },
  setRuneweaver: { name: 'Runemaster\'s Garb', pieceNames: { chest: 'Runemaster\'s Robe', head: 'Runemaster\'s Hood', feet: 'Runemaster\'s Shoes' } },
  setMage: { name: 'Robes of the Starfire', pieceNames: { chest: 'Robe of the Starfire', head: 'Hood of the Starfire', feet: 'Shoes of the Starfire' } },
  setWarlock: { name: 'Vestments of the Soul Harvest', pieceNames: { chest: 'Robe of the Soul Harvest', head: 'Hood of the Soul Harvest', feet: 'Shoes of the Soul Harvest' } },
  setBard: { name: 'Mastersinger\'s Attire', pieceNames: { chest: 'Mastersinger\'s Jerkin', head: 'Mastersinger\'s Hat', feet: 'Mastersinger\'s Shoes' } },
  setChronomancer: { name: 'Robes of the Timekeeper', pieceNames: { chest: 'Robe of the Timekeeper', head: 'Hood of the Timekeeper', feet: 'Shoes of the Timekeeper' } },
};

export const DUNGEONS_EN = {
  bearCave: { name: 'The Bear Cave', description: 'A pack of cave wolves guards the den of the mighty Grimfang.', encounters: { 0: { name: 'Wolf Pack' } } },
  ruinedChapel: { name: 'The Ruined Chapel', description: 'Cultists and ghouls serve Sister Morva in her dark rituals.', encounters: { 0: { name: 'Cultists at the Gate' } } },
  broodNests: { name: 'The Brood Nests', description: 'Deep underground, beetles swarm everywhere. In the middle lurks the brood mother Skarrix.', encounters: { 0: { name: 'Brood Chamber' }, 1: { name: 'Shell Guard' } } },
  frostPeak: { name: 'The Frost Peak', description: 'Kobolds swarm across the glacier. At the top waits Hrimgar, whose annihilating blow crushes any tank.', encounters: { 0: { name: 'Kobold Gang' }, 1: { name: 'Frost Wolves' } } },
  witchMoor: { name: 'The Haunted Moor', description: 'Will-o\'-wisps lure wanderers into the swamp. Mother Grezza curses everyone who reaches her hut.', encounters: { 0: { name: 'Bog Corpses' }, 1: { name: 'Will-o\'-Wisps' } } },
  sunTemple: { name: 'The Sunken Sun Temple', description: 'A stone guardian watches the gate. Behind it, High Priest Azhur summons the last sun.', encounters: { 0: { name: 'Temple Guard' }, 2: { name: 'Sun Choir' } } },
  emberKeep: { name: 'The Ember Keep', description: 'In the forge beneath the volcano, Vorrak hammers away. Deeper in the mountain broods Ignara, the dragon mother.', encounters: { 0: { name: 'Ember Imps' }, 2: { name: 'Dragon Brood' } } },
  ironCitadel: { name: 'The Iron Citadel', description: 'Set dungeon for plate: the Iron Warden guards the gate. Behind it, Commander Ferron keeps the armor of the warlords.', encounters: { 0: { name: 'Gate Guard' }, 1: { name: 'Armory' }, 3: { name: 'Battlements' } } },
  wildGrove: { name: 'The Wild Grove', description: 'Set dungeon for leather: the bark giant Gnarr blocks the way. Deep in the grove, the primal beast Skaar watches over the garb of hunters and keepers.', encounters: { 0: { name: 'Wild Wolf Pack' }, 1: { name: 'Thorn Thicket' }, 3: { name: 'Moor Path' } } },
  arcaneArchive: { name: 'The Arcane Archive', description: 'Set dungeon for cloth: the ink witch Selvra dwells between the shelves. In the innermost hall, the archivist Mythrel keeps the robes of the great mages.', encounters: { 0: { name: 'Flying Pages' }, 1: { name: 'Reading Room' }, 3: { name: 'Forbidden Section' } } },
};

// Set-Boni je Rolle (ab 2 und ab 3 getragenen Teilen)
export const ROLE_BONUSES_EN = {
  tank: { 2: { text: '+15 % health' }, 3: { text: '−10 % damage taken. Raid: tank stacks only half as strong' } },
  healer: { 2: { text: '+15 % healing' }, 3: { text: '−15 % mana costs. Raid: +30 % healing for 2 rounds after a group hit on own group' } },
  damage: { 2: { text: '+10 % damage' }, 3: { text: '+10 % damage, survives a deadly hit once per fight. +25 % damage against minions and shielded bosses' } },
  support: { 2: { text: '+8 % damage and healing' }, 3: { text: '−8 % damage taken, +10 % health. Curses deal 40 % less damage' } },
};
