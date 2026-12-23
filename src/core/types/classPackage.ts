import { Ability } from './ability';
import { PassiveTrait } from './passive';
import { AIProfile } from './ai';

export interface ClassBadgePalette {
  readonly primary: string;
  readonly border: string;
}

export interface ResonantLoadoutConfig {
  readonly wildcardAbilityIds: readonly string[];
  readonly wildcardPassiveIds: readonly string[];
}

export type FormationRole =
  | 'frontline_anchor'
  | 'frontline_vanguard'
  | 'skirmisher'
  | 'backline';

export interface ClassPackage {
  readonly classId: string;
  readonly className: string;
  /** Unique signature mechanic exclusive to this class */
  readonly signatureAbility: Ability;
  /** Two archetype or domain pool abilities */
  readonly domainAbilities: readonly [Ability, Ability];
  /** Innate passive trait granted while this class is active */
  readonly passive: PassiveTrait;
  /** Default tactical archetype profile used by AI controllers */
  readonly aiProfile?: AIProfile;
  /** UI badge color palette (primary background + border accent) */
  readonly badgePalette: ClassBadgePalette;
  /** Short 3-letter uppercase code used in reports and compact badges */
  readonly shortCode: string;
  /** Optional tactical deployment formation override (e.g., center anchor or frontline vanguard) */
  readonly formationRole?: FormationRole;
  /** Default legal resonant wildcard abilities and passives for AI rivals and benchmarks */
  readonly defaultResonantLoadout?: ResonantLoadoutConfig;
  /** Whether gendered 8-directional pixel sprite sets exist on disk for this class */
  readonly hasPixelTokens?: boolean;
}
