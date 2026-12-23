import type { UnitGender } from '../core/types/unit';

/**
 * Centralized naming catalog for Astral Tactics.
 *
 * Grounded in The Firmament's hopeful twilight tournament setting: everyday mortal
 * Wayfarers with hometown/craft surnames, warm starlight epithets, and Rival Company
 * guild/town contender prefixes.
 *
 * To add names, surnames, or titles, simply append strings to the
 * exported arrays below. Procedural generators will automatically
 * include them.
 */

// ============================================================================
// 1. Player Wayfarer First Names (Male / Neutral Everyday & Fantasy)
// ============================================================================
export const MALE_FIRST_NAMES: readonly string[] = [
  'Alden', 'Alastair', 'Alistair', 'Arthur', 'Boran', 'Bram', 'Brant', 'Brennan',
  'Caelum', 'Callum', 'Caspian', 'Cassian', 'Castor', 'Cedric', 'Corin', 'Damian',
  'Darian', 'Darius', 'Davor', 'Dorian', 'Eldon', 'Evander', 'Finnian', 'Gareth',
  'Garrick', 'Gideon', 'Hadrian', 'Harlan', 'Hollis', 'Jocelyn', 'Julian', 'Kael',
  'Kaelen', 'Kieran', 'Leander', 'Leopold', 'Lorcan', 'Lucan', 'Lucien', 'Magnus',
  'Marcus', 'Matthew', 'Merrick', 'Milo', 'Nolan', 'Oberon', 'Orin', 'Orion',
  'Osric', 'Perrin', 'Roland', 'Ronan', 'Rowan', 'Rune', 'Silas', 'Soren',
  'Sterling', 'Thaddeus', 'Theron', 'Thomas', 'Tiberius', 'Torin', 'Tristan', 'Vael',
  'Valen', 'Varek', 'Varick', 'Vesper', 'Warren', 'Wesley', 'Zephyr'
];

// ============================================================================
// 1b. Player Wayfarer First Names (Female Everyday & Fantasy)
// ============================================================================
export const FEMALE_FIRST_NAMES: readonly string[] = [
  'Adeline', 'Aeliana', 'Alara', 'Alina', 'Amara', 'Anya', 'Aria', 'Astrid',
  'Aurelia', 'Beatrix', 'Brenna', 'Bridget', 'Caelia', 'Camille', 'Carys', 'Cassia',
  'Celeste', 'Clara', 'Colette', 'Cora', 'Dahlia', 'Delia', 'Elara', 'Elena',
  'Elinor', 'Elise', 'Elodie', 'Elowen', 'Emmeline', 'Esme', 'Evelyn', 'Faye',
  'Fiona', 'Flora', 'Freya', 'Genevieve', 'Gwen', 'Hazel', 'Helena', 'Iris',
  'Isolde', 'Ivy', 'Juliet', 'Kaelith', 'Kira', 'Lavinia', 'Leona', 'Lillian',
  'Linnea', 'Liora', 'Lorelei', 'Lucia', 'Lydia', 'Lyra', 'Maeve', 'Maren',
  'Margot', 'Marina', 'Mira', 'Nadia', 'Nora', 'Ophelia', 'Oriana', 'Rosalie',
  'Sabine', 'Selene', 'Seraphina', 'Sylvia', 'Talia', 'Thea', 'Valeria', 'Vera',
  'Vespera', 'Vivienne', 'Willa', 'Wren'
];

// ============================================================================
// 2. Player Wayfarer Surnames, Hometowns & Crafts
// ============================================================================
export const SURNAMES_AND_HOUSES: readonly string[] = [
  'Alder', 'Ash', 'Briar', 'Brook', 'Cedar', 'Cooper', 'Crag', 'Crest',
  'Cross', 'Finch', 'Flint', 'Fox', 'Frost', 'Gale', 'Grey', 'Harbor',
  'Hawke', 'Holt', 'Ironwood', 'Linden', 'Meadow', 'Miller', 'Millfield', 'Moor',
  'North', 'Oakhaven', 'Orchard', 'Riverbend', 'Rivers', 'Rook', 'Rowan', 'Spire',
  'Storm', 'Thatcher', 'Thorne', 'Vale', 'Vane', 'Warden', 'Weaver', 'Winter'
];

// ============================================================================
// 3. Player Wayfarer Trail & Starlight Epithets
// ============================================================================
export const ASTRAL_EPITHETS: readonly string[] = [
  'Aetherbound', 'Bellflower', 'Brightshield', 'Clearwater', 'Cloudrunner', 'Dawnseeker',
  'Daybreak', 'Deepstrider', 'Flamekeeper', 'Frostveil', 'Hearthlight', 'Highstep',
  'Ironheart', 'Lanternborn', 'Lightbringer', 'Moonbeam', 'Oathkeeper', 'Pathfinder',
  'Runechaser', 'Skywatcher', 'Spellweaver', 'Starfall', 'Starlight', 'Starweaver',
  'Stormborn', 'Sunseeker', 'Sunstrider', 'Trailblazer', 'Wayseeker', 'Windwalker'
];

// ============================================================================
// 4. Rival Company Contender Prefixes (Towns, Guilds, Academies & Celestial Banners)
// ============================================================================
export const ENEMY_ASTRAL_ADJECTIVES: readonly string[] = [
  'Academy', 'Aurora', 'Banner', 'Bellflower', 'Briarwood', 'Cedar', 'Cobalt', 'Copper',
  'Crestfall', 'Gale', 'Guild', 'Harbor', 'Hearth', 'Highland', 'Lantern', 'Lunar',
  'Meadow', 'Millfield', 'Moonlit', 'Oakhaven', 'Riverbend', 'Rowan', 'Saffron', 'Scholar',
  'Silverleaf', 'Solar', 'Solstice', 'Starlit', 'Suncrest', 'Tidewater', 'Vesper', 'Watch'
];

// ============================================================================
// 5. Traveling Company Names, Rival Companies & Trial Grounds Landmarks
// ============================================================================
export const COMPANY_NAMES: readonly string[] = [
  'Hearthlight Band',
  'Lanternwatch Company',
  'Oakhaven Wayfarers',
  'Starlit Rovers',
  'Riverbend Companions',
  'Bellflower Fellowship',
  'Rowan Trail Company',
  'Twilight Striders'
];

export type RivalBannerColorFamily = 'crimson' | 'teal' | 'violet';

export const RIVAL_BANNER_COLOR_FAMILIES: readonly RivalBannerColorFamily[] = Object.freeze([
  'crimson',
  'teal',
  'violet'
]);

export interface RivalBannerColor {
  readonly family: RivalBannerColorFamily;
  readonly label: string;
  readonly primaryHex: string;
  readonly lightHex: string;
  readonly darkHex: string;
}

export const RIVAL_BANNER_PALETTES: Readonly<Record<RivalBannerColorFamily, RivalBannerColor>> =
  Object.freeze({
    crimson: Object.freeze({
      family: 'crimson',
      label: 'Crimson',
      primaryHex: '#e11d48',
      lightHex: '#fda4af',
      darkHex: '#881337'
    }),
    teal: Object.freeze({
      family: 'teal',
      label: 'Teal',
      primaryHex: '#0d9488',
      lightHex: '#5eead4',
      darkHex: '#134e4a'
    }),
    violet: Object.freeze({
      family: 'violet',
      label: 'Violet',
      primaryHex: '#7c3aed',
      lightHex: '#c4b5fd',
      darkHex: '#4c1d95'
    })
  });

export const PLAYER_BANNER_PALETTE = Object.freeze({
  primaryHex: '#d97706',
  lightHex: '#fbbf24'
});

export interface RivalCompanyCatalogEntry {
  readonly catalogId: string;
  readonly name: string;
  readonly colorFamily: RivalBannerColorFamily;
  readonly bannerColor: RivalBannerColor;
  readonly regionId: string;
}

export const RIVAL_COMPANY_CATALOG: readonly RivalCompanyCatalogEntry[] = Object.freeze([
  // Crimson family (4)
  {
    catalogId: 'riverbend-watch',
    name: 'Riverbend Watch',
    colorFamily: 'crimson',
    bannerColor: RIVAL_BANNER_PALETTES.crimson,
    regionId: 'riverbend'
  },
  {
    catalogId: 'suncrest-patrol',
    name: 'Suncrest Patrol',
    colorFamily: 'crimson',
    bannerColor: RIVAL_BANNER_PALETTES.crimson,
    regionId: 'suncrest'
  },
  {
    catalogId: 'harbor-freeblades',
    name: 'Harbor Freeblades',
    colorFamily: 'crimson',
    bannerColor: RIVAL_BANNER_PALETTES.crimson,
    regionId: 'tidewater'
  },
  {
    catalogId: 'millfield-bannerguard',
    name: 'Millfield Bannerguard',
    colorFamily: 'crimson',
    bannerColor: RIVAL_BANNER_PALETTES.crimson,
    regionId: 'millfield'
  },
  // Teal family (4)
  {
    catalogId: 'lantern-guild',
    name: 'Lantern Guild',
    colorFamily: 'teal',
    bannerColor: RIVAL_BANNER_PALETTES.teal,
    regionId: 'riverbend'
  },
  {
    catalogId: 'silverleaf-wardens',
    name: 'Silverleaf Wardens',
    colorFamily: 'teal',
    bannerColor: RIVAL_BANNER_PALETTES.teal,
    regionId: 'silverleaf'
  },
  {
    catalogId: 'highland-artisans',
    name: 'Highland Artisans',
    colorFamily: 'teal',
    bannerColor: RIVAL_BANNER_PALETTES.teal,
    regionId: 'highland'
  },
  {
    catalogId: 'tidewater-voyagers',
    name: 'Tidewater Voyagers',
    colorFamily: 'teal',
    bannerColor: RIVAL_BANNER_PALETTES.teal,
    regionId: 'tidewater'
  },
  // Violet family (4)
  {
    catalogId: 'oakhaven-scholars',
    name: 'Oakhaven Scholars',
    colorFamily: 'violet',
    bannerColor: RIVAL_BANNER_PALETTES.violet,
    regionId: 'oakhaven'
  },
  {
    catalogId: 'bellflower-circle',
    name: 'Bellflower Circle',
    colorFamily: 'violet',
    bannerColor: RIVAL_BANNER_PALETTES.violet,
    regionId: 'millfield'
  },
  {
    catalogId: 'cedar-crest-academy',
    name: 'Cedar Crest Academy',
    colorFamily: 'violet',
    bannerColor: RIVAL_BANNER_PALETTES.violet,
    regionId: 'cedar-crest'
  },
  {
    catalogId: 'vesper-conclave',
    name: 'Vesper Conclave',
    colorFamily: 'violet',
    bannerColor: RIVAL_BANNER_PALETTES.violet,
    regionId: 'cedar-crest'
  }
]);

export const RIVAL_COMPANY_NAMES: readonly string[] = Object.freeze(
  RIVAL_COMPANY_CATALOG.map((entry) => entry.name)
);

export const ARENA_GROUNDS: readonly string[] = [
  'Slate Amphitheater',
  'Sun-Bleached Terrace',
  'Bellflower Plaza',
  'Colonnade Ring',
  'Starlight Dais',
  'Granite Overlook'
];

// ============================================================================
// Helper Utilities
// ============================================================================

/**
 * Extracts the primary first name from a full unit name for compact standee/chip display.
 * (e.g., "Alden Vale" -> "Alden")
 */
export function getPrimaryFirstName(fullName: string): string {
  if (!fullName) return '';
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

/**
 * Procedurally generates a traveling company name using the provided PRNG.
 */
export function generateCompanyName(rng: () => number): string {
  return COMPANY_NAMES[Math.floor(rng() * COMPANY_NAMES.length)] ?? 'Hearthlight Band';
}

/**
 * Procedurally generates a tournament bout title pairing a Rival Company with a Trial Grounds arena.
 */
export function generateBoutTitle(rng: () => number): string {
  const rival = RIVAL_COMPANY_NAMES[Math.floor(rng() * RIVAL_COMPANY_NAMES.length)] ?? 'Riverbend Watch';
  const ground = ARENA_GROUNDS[Math.floor(rng() * ARENA_GROUNDS.length)] ?? 'Slate Amphitheater';
  return `vs. ${rival} — ${ground}`;
}

/**
 * Procedurally generates a compound wayfarer name (First + Surname/Epithet)
 * using the provided PRNG, avoiding collision with existing company names.
 */
export function generateProceduralRecruitName(
  rng: () => number,
  existingNames?: ReadonlySet<string> | readonly string[],
  gender: UnitGender = 'male'
): string {
  const existingSet = existingNames
    ? existingNames instanceof Set
      ? existingNames
      : new Set(existingNames)
    : new Set<string>();

  const genderFirstPool = gender === 'female' ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES;

  // Filter first names to prioritize unused first names
  const availableFirstNames = genderFirstPool.filter(
    (name) => !Array.from(existingSet).some((existing) => getPrimaryFirstName(existing) === name)
  );
  const firstPool = availableFirstNames.length > 0 ? availableFirstNames : genderFirstPool;
  const firstName = firstPool[Math.floor(rng() * firstPool.length)];

  // 50% chance for hometown/craft surname, 50% for starlight/trail epithet
  const useEpithet = rng() < 0.5;
  const secondPool = useEpithet ? ASTRAL_EPITHETS : SURNAMES_AND_HOUSES;
  const secondPart = secondPool[Math.floor(rng() * secondPool.length)];

  const candidate = `${firstName} ${secondPart}`;
  return candidate;
}

/**
 * Assigns distinct Rival Company contender prefixes without replacement across an opposing band.
 */
export function assignEnemyTitles<T extends { readonly id: string; readonly className: string }>(
  enemies: readonly T[],
  rng: () => number
): (T & { readonly name: string })[] {
  // Shuffle prefix pool with PRNG (Fisher-Yates)
  const pool = [...ENEMY_ASTRAL_ADJECTIVES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = pool[i];
    pool[i] = pool[j];
    pool[j] = temp;
  }

  return enemies.map((enemy, index) => {
    let title: string;
    if (index < pool.length) {
      title = `${pool[index]} ${enemy.className}`;
    } else {
      // Suffix fallback if opposing band exceeds prefix pool size
      const fallbackAdj = pool[index % pool.length];
      const cycle = Math.floor(index / pool.length) + 1;
      title = `${fallbackAdj} ${enemy.className} ${cycle}`;
    }
    return {
      ...enemy,
      name: title
    };
  });
}
