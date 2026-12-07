// ============================================================
// ENGLISCH: Handbuch (siehe data/manual.js), nach Kapitel-id und Absatz-Nummer
// ============================================================

export const MANUAL_CHAPTERS_EN = {
  goal: { title: 'What is it about?', paragraphs: {
    0: 'You are the guild master of an MMORPG guild. You don\'t fight yourself: you hire heroes, gear them up, form groups and send them into dungeons and raids.',
    1: 'Goal: defeat Vaelor, the World Devourer, in the raid "The Night Throne" – ideally faster than the four other guilds on the server. Afterwards the final evaluation shows your rank. You may keep playing.',
  } },
  day: { title: 'A day', paragraphs: {
    0: 'The game runs in days. During the day you plan at your leisure; nothing runs away. Only "End day" fights, works and pays.',
    1: 'At the top, the day plan shows "What needs doing today?": open chests, pick talents, a substitute for a group and more. Every line takes you to the right place with one tap.',
    2: 'Heroes without a group get a task: training (XP for gold), earn gold (brings about their own wage) or rest. Every evening the guild pays wages. Whoever gets none is unhappy and fights worse.',
  } },
  heroes: { title: 'Heroes and classes', paragraphs: {
    0: 'Every hero has a position: tank, healer, melee, ranged or support. A complete group needs 5 heroes, including a tank and a healer.',
    1: 'Specialists can counter a boss mechanic (interrupt, cleanse curse, intercept, break shell, calm frenzy). Power classes can\'t do any of that, but are the strongest in their role. The icons in the hero list show who can do what.',
    2: 'Rarer heroes (green, blue, purple, orange) have better stats and more traits, but cost more to hire and more wages. At levels 5, 15 and 25 every hero picks one of two talents. Respeccing costs gold.',
    3: 'New applicants wait in the tavern every morning. Each card shows how many heroes of that class you already have.',
  } },
  groups: { title: 'Groups and dungeons', paragraphs: {
    0: 'A group is formed once and then goes into its dungeon every day until you change it. In the group editor you choose target, lineup and supplies. "Auto" fills free slots, "Equip" puts on the best gear.',
    1: 'The estimate ("Safe", "Doable", "Risky", "Hopeless") is based on many simulated fights with exactly this group. The dungeon guide shows all bosses, their mechanics and tips.',
    2: 'Whoever falls in a dungeon is injured for a few days afterwards. If a group therefore lacks its tank or healer, it sits out until you put in a substitute.',
    3: 'Potions (2 slots per group) often make hard bosses doable. After a defeat, "What went wrong" explains the biggest causes and which classes would help.',
  } },
  loot: { title: 'Loot and gear', paragraphs: {
    0: 'Defeated bosses give chests. The rarities: grey, white, green, blue, purple, orange (legendary). After many chests without purple, a pity system helps out.',
    1: 'Every boss has its own boss items. They go into the collection. A full page gives a title, and that dungeon\'s boss items then drop at least in purple.',
    2: 'Set pieces are turquoise and carry the badge "SET". Every set belongs to exactly one class (shown in the name); only that class can wear it. 2 and 3 pieces give bonuses. In the Night Throne the Veil of Night weakens every hero without a full set.',
    3: 'Items can be upgraded for gold up to +10; from +6 it can fail. Locked items (lock) are not swapped by "Equip best" and can\'t be sold.',
  } },
  hall: { title: 'Guild hall and workshops', paragraphs: {
    0: 'In the guild hall you expand buildings (barracks, tavern, infirmary, forge, alchemy lab, trading post, training hall). There is only one construction site at a time. Every building costs daily upkeep; if gold runs short, no building works the next day.',
    1: 'In the forge and alchemy lab you hire workers. They make gear or potions every day and get wages. In the trading post, traders slowly bring in gold.',
  } },
  raid: { title: 'Raids', paragraphs: {
    0: 'From level 30 the raids open. On days 6 and 7 of every week the raid sets out with up to 20 heroes in 4 groups; there are no dungeons on those days.',
    1: 'The raid fights its way forward until the first wipe. Defeated bosses stay defeated until the end of the week, then the raid starts over. Every wipe at a boss makes the raid more determined against it.',
    2: 'You distribute the best raid items (purple and up) yourself. Whoever gets something fights motivated on the next raid day. Whoever is often passed over despite needing it becomes impatient and fights worse.',
  } },
  research: { title: 'Guild archive', paragraphs: {
    0: 'In the guild archive you research permanent advantages for gold. Three branches with two tiers each; on every tier you pick one of two projects. Only one research runs at a time and takes a few days.',
    1: 'At the end of every branch a mastery awaits that you can repeat endlessly. Every level costs more than the last.',
  } },
  rivals: { title: 'Other guilds', paragraphs: {
    0: 'Four AI guilds compete for the same dungeons and raid bosses. Whoever clears a dungeon first gets the server first. Ticker and leaderboard are in the day plan.',
  } },
};
