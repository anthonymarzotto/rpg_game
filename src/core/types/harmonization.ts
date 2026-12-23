import { Archetype, WayfarerAttunementId } from './class';
import { DerivedCombatVitals } from './stats';
import { AbilityModifier } from './modifier';

export interface WayfarerAttunement {
  readonly id: WayfarerAttunementId;
  readonly name: string;
  readonly archetype: Archetype | 'TRI_HYBRID';
  readonly description: string;
  readonly icon: string;
  readonly statDeltas: Partial<DerivedCombatVitals>;
}

export type AstralShardCategory = 'POWER' | 'GEOMETRY' | 'AFFLICTION' | 'SUPPORT';

export type ShardCompatibilityPreset =
  | 'ANY'
  | 'DAMAGING_ATTACK'
  | 'CONTESTED_ATTACK'
  | 'RANGED_CONTESTED_ATTACK'
  | 'PHYSICAL_ATTACK'
  | 'RANGED_OR_MELEE_NON_CONE'
  | 'HOSTILE_AOE'
  | 'HOSTILE_TARGETING'
  | 'HOSTILE_RANGED'
  | 'MELEE_SINGLE_TARGET'
  | 'SINGLE_TARGET_ATTACK'
  | 'SINGLE_UNIT'
  | 'FRIENDLY_OR_SELF';

export interface ShardCompatibilityResult {
  readonly compatible: boolean;
  readonly reason?: string;
}

export interface AstralAugmentShard<TId extends string = string> {
  readonly id: TId;
  readonly name: string;
  readonly category: AstralShardCategory;
  readonly compatibility: ShardCompatibilityPreset;
  readonly description: string;
  readonly icon: string;
  readonly modifier: AbilityModifier;
}
