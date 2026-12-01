// ============================================================
// RECRUITMENTSYSTEM – erzeugt Bewerber für die Taverne
// Würfelt Seltenheit, Klasse, Eigenschaften, Name und Aussehen aus.
// Das Gebäude Taverne bringt mehr Bewerber und macht seltene häufiger (extraCandidates, candidateRarityFactor).
// Garantie: Fehlt dem Kader für die nächste Gruppe ein Heiler, ist mindestens einer im Angebot
// (BALANCING.candidateGuarantee). Vornamen gibt es in der Gilde (Helden und Bewerber) nur einmal.
// ============================================================

import { Hero } from '../entities/Hero.js';
import { HERO_CLASSES } from '../data/heroClasses.js';
import { HERO_RARITIES } from '../data/heroRarities.js';
import { TRAITS } from '../data/traits.js';
import { FIRST_NAMES, LAST_NAMES, SKIN_TONES, HAIR_COLORS } from '../data/heroNames.js';
import { BALANCING } from '../data/balancing.js';
import { getPositionId } from '../data/groupRules.js';
import { countRosterGroups } from './GroupCounter.js';

export class RecruitmentSystem {
  constructor(random) {
    this.random = random;
  }

  // Ersetzt alle Bewerber der Gilde durch neue
  refreshCandidates(guild) {
    guild.candidates = [];
    const rarityFactor = guild.hall.getEffect('candidateRarityFactor', 1);
    for (let i = 0; i < getCandidateCount(guild); i++) {
      // Vornamen, die es schon gibt (Helden der Gilde und die anderen Bewerber), werden nicht noch einmal vergeben
      const takenNames = guild.heroes.concat(guild.candidates).map((hero) => getFirstName(hero.name));
      guild.candidates.push(this.createCandidate(guild.createHeroId(), null, takenNames, rarityFactor));
    }
    this.applyGuarantee(guild);
    return guild.candidates;
  }

  // Garantie (BALANCING.candidateGuarantee): Fehlt dem Kader für die nächste Gruppe z.B. ein Heiler und ist
  // keiner unter den Bewerbern, wird der letzte Bewerber durch einen Heiler gleicher Seltenheit ersetzt.
  applyGuarantee(guild) {
    const missing = countRosterGroups(guild).missing;
    for (const positionId in BALANCING.candidateGuarantee) {
      if (!missing[positionId]) {
        continue;
      }
      const wanted = BALANCING.candidateGuarantee[positionId];
      let have = guild.candidates.filter((candidate) => getPositionId(candidate.getClass()) === positionId).length;
      // Von hinten ersetzen, aber keinen Bewerber, der selbst schon diese Position hat
      for (let i = guild.candidates.length - 1; i >= 0 && have < wanted; i--) {
        const old = guild.candidates[i];
        if (getPositionId(old.getClass()) === positionId) {
          continue;
        }
        guild.candidates[i] = this.createCandidateForPosition(guild, old, positionId);
        have++;
      }
    }
  }

  // Ein neuer Bewerber mit derselben id und Seltenheit wie old, aber einer Klasse dieser Position
  createCandidateForPosition(guild, old, positionId) {
    const classes = HERO_CLASSES.filter((heroClass) => getPositionId(heroClass) === positionId);
    const others = guild.heroes.concat(guild.candidates).filter((hero) => hero !== old);
    const takenNames = others.map((hero) => getFirstName(hero.name));
    return this.createHero(old.id, this.random.pick(classes).id, old.rarityId, takenNames);
  }

  // forcedRarityId = optional eine feste Seltenheit (für das Test-Menü)
  // takenNames     = Vornamen, die nicht noch einmal vorkommen sollen
  // rarityFactor   = Faktor auf die Chancen seltener Bewerber (Gebäude Taverne, 1 = normal)
  createCandidate(heroId, forcedRarityId = null, takenNames = [], rarityFactor = 1) {
    const rarityId = forcedRarityId || this.rollRarity(rarityFactor);
    const heroClass = this.random.pick(HERO_CLASSES);
    return this.createHero(heroId, heroClass.id, rarityId, takenNames);
  }

  // Ein Held mit fester Klasse und Seltenheit; Eigenschaften, Name und Aussehen werden gewürfelt
  // (für Bewerber und für die Starttruppe)
  // takenNames = Vornamen, die schon vergeben sind (sind alle vergeben, darf sich einer wiederholen)
  createHero(heroId, classId, rarityId, takenNames = []) {
    const traitIds = this.rollTraits(HERO_RARITIES[rarityId].traitCount);
    const freeNames = FIRST_NAMES.filter((firstName) => !takenNames.includes(firstName));
    const name = this.random.pick(freeNames.length > 0 ? freeNames : FIRST_NAMES) + ' ' + this.random.pick(LAST_NAMES);
    const looks = {
      skin: this.random.pick(SKIN_TONES),
      hair: this.random.pick(HAIR_COLORS),
    };
    return new Hero(heroId, name, classId, rarityId, traitIds, looks);
  }

  // Würfelt die Seltenheit eines Bewerbers. rarityFactor = Faktor für alle Seltenheiten außer der häufigsten
  // (der ersten in HERO_RARITIES): Mit Faktor 2 kommen seltene, epische und legendäre Bewerber doppelt so oft.
  rollRarity(rarityFactor = 1) {
    return this.random.pickWeighted(getCandidateChances(rarityFactor));
  }

  // Wählt verschiedene Eigenschaften aus (keine doppelt)
  rollTraits(count) {
    const available = TRAITS.map((trait) => trait.id);
    const chosen = [];
    while (chosen.length < count && available.length > 0) {
      const index = Math.floor(this.random.next() * available.length);
      chosen.push(available[index]);
      available.splice(index, 1);
    }
    return chosen;
  }
}

// Wie viele Bewerber warten in der Taverne? (Grundzahl + Gebäude Taverne)
export function getCandidateCount(guild) {
  return BALANCING.candidateCount + guild.hall.getEffect('extraCandidates', 0);
}

// Gewichte für die Seltenheit eines Bewerbers: { uncommon: 80, rare: 24, … } (siehe rollRarity)
export function getCandidateChances(rarityFactor = 1) {
  const chances = {};
  let isFirst = true;
  for (const rarityId in HERO_RARITIES) {
    chances[rarityId] = HERO_RARITIES[rarityId].recruitChance * (isFirst ? 1 : rarityFactor);
    isFirst = false;
  }
  return chances;
}

// Wie viele Helden dieser Klasse hat die Gilde schon, nach Seltenheit? (für die Bewerber-Karten der Taverne)
// Gibt eine Liste in der Reihenfolge von HERO_RARITIES zurück, nur Seltenheiten mit mindestens einem Helden:
// z.B. [{ rarityId: 'uncommon', count: 2 }, { rarityId: 'epic', count: 1 }]. Leer = noch keiner.
export function countOwnedByRarity(guild, classId) {
  const owned = [];
  for (const rarityId in HERO_RARITIES) {
    const count = guild.heroes.filter((hero) => hero.classId === classId && hero.rarityId === rarityId).length;
    if (count > 0) {
      owned.push({ rarityId: rarityId, count: count });
    }
  }
  return owned;
}

// Der Vorname eines Helden ("Rurik Kupferkessel" → "Rurik")
function getFirstName(fullName) {
  return fullName.split(' ')[0];
}
