import { Archetype } from './class';

/**
 * Core Triad Attributes: Force (Fighter), Finesse (Rogue), Focus (Mage).
 */
export interface TriadAttributes {
  readonly force: number;
  readonly finesse: number;
  readonly focus: number;
}

/**
 * Canonical bijective mapping between Class Archetypes and primary Triad Attributes.
 */
export const ARCHETYPE_TO_ATTRIBUTE: Record<Archetype, keyof TriadAttributes> = {
  FIGHTER: 'force',
  ROGUE: 'finesse',
  MAGE: 'focus'
} as const;

/**
 * Derived combat vitals computed from Triad Attributes, level, and gear.
 */
export interface DerivedCombatVitals {
  /** Maximum damage capacity before defeat */
  readonly maxHp: number;
  /** Action Points granted at turn start (standard 3) */
  readonly maxAp: number;
  /** CTB tick accumulation speed */
  readonly speed: number;
  /** Hex distance traversed per 1 AP of movement */
  readonly move: number;
  /** Target DC for physical / kinetic attack rolls */
  readonly evasion: number;
  /** Target DC for magical / mental spell rolls */
  readonly resolve: number;
  /** Flat physical damage mitigation */
  readonly armor: number;
  /** Flat magical / elemental damage mitigation */
  readonly ward: number;
}

/**
 * Uniform starting attributes for a Level-0 recruit.
 */
export const BLANK_SLATE_ATTRIBUTES: TriadAttributes = {
  force: 0,
  finesse: 0,
  focus: 0
};

export interface StatMetadataEntry {
  readonly key: keyof DerivedCombatVitals;
  readonly abbr: string;
  readonly label: string;
  readonly description: string;
}

/**
 * Single-source presentation metadata for derived combat vitals.
 */
export const STAT_METADATA: Readonly<Record<keyof DerivedCombatVitals, StatMetadataEntry>> = {
  maxHp: {
    key: 'maxHp',
    abbr: 'HP',
    label: 'Max HP',
    description: 'Stamina capacity before yielding on the trial grounds.'
  },
  maxAp: {
    key: 'maxAp',
    abbr: 'AP',
    label: 'Action Points',
    description: 'Action budget granted at the start of each turn.'
  },
  evasion: {
    key: 'evasion',
    abbr: 'EVA',
    label: 'Evasion',
    description: 'Target DC for incoming physical attacks.'
  },
  resolve: {
    key: 'resolve',
    abbr: 'RES',
    label: 'Resolve',
    description: 'Target DC for incoming magical spells and curses.'
  },
  armor: {
    key: 'armor',
    abbr: 'ARM',
    label: 'Armor',
    description: 'Flat physical damage mitigation.'
  },
  ward: {
    key: 'ward',
    abbr: 'WRD',
    label: 'Ward',
    description: 'Flat magical damage mitigation.'
  },
  move: {
    key: 'move',
    abbr: 'MOV',
    label: 'Move',
    description: 'Hex movement range per 1 AP.'
  },
  speed: {
    key: 'speed',
    abbr: 'SPD',
    label: 'Speed',
    description: 'Initiative clock rate determining turn frequency.'
  }
};

