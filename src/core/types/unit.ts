import { UnitProgression } from './class';
import { TriadAttributes, DerivedCombatVitals } from './stats';
import { UnitLoadout } from './loadout';

export type Faction = 'PLAYER' | 'ENEMY' | 'NEUTRAL';
export type UnitGender = 'male' | 'female';
export type UnitRace = 'human';

export type WishSource = 'corpus' | 'legacy' | 'byok';

/**
 * Purely narrative personal wish carried by a Wayfarer.
 * Structured to stay compatible with future multi-stage reveals, World Chronicle entries,
 * Legacy Wishes, and optional BYOK generation without schema churn.
 */
export interface WayfarerWish {
  readonly id: string;
  readonly source: WishSource;
  readonly regionId: string;
  readonly title: string;
  readonly summary: string;
  readonly worldMark: string;
}

/**
 * Everyday mortal craft origin and personal wish attached to player Wayfarers.
 * Omitted on Trial Guardians and Rival roster units to keep save payloads lean.
 */
export interface WayfarerBackground {
  readonly origin: string;
  readonly wish: WayfarerWish;
}

/**
 * Complete character entity comprising progression, permanent attributes,
 * derived vitals, active loadout configuration, starter abilities, and optional narrative background.
 */
export interface Unit {
  /** Unique unit identifier */
  readonly id: string;
  /** Display name */
  readonly name: string;
  /** Biological/aesthetic presentation gender */
  readonly gender: UnitGender;
  /** Character race */
  readonly race: UnitRace;
  /** Faction or combat allegiance (defaults to 'PLAYER' if omitted) */
  readonly faction?: Faction;
  /** Progression record along the 100-class pyramid */
  readonly progression: UnitProgression;
  /** Permanent Triad attributes */
  readonly baseAttributes: TriadAttributes;
  /** Computed combat vitals derived from attributes, level, and gear */
  readonly effectiveVitals: DerivedCombatVitals;
  /** Single source of truth for equipped class and wildcard configuration */
  readonly loadout: UnitLoadout;
  /** The 3 Novice starter ability IDs rolled for this unit on recruitment */
  readonly starterAbilityIds: readonly string[];
  /** Optional everyday origin and personal wish (assigned to player Wayfarers) */
  readonly background?: WayfarerBackground;
}
