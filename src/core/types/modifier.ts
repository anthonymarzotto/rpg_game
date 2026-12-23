import { Ability, AbilityEffect, AbilityTargetType, DamageType, DefenseTarget } from './ability';
import { Archetype } from './class';
import { TriadAttributes } from './stats';

export type ModifierProvenanceTier = 'NORMAL' | 'SHARD' | 'TRIAL';
export type ActiveModifierTier = 'SHARD' | 'TRIAL';

/**
 * Supported properties for attribution tracking when an ability is modified.
 */
export type ModifiableAbilityProperty =
  | 'apCost'
  | 'hpCost'
  | 'range'
  | 'aoeRadius'
  | 'coneTemplate'
  | 'lowGroundMitigation'
  | 'archetypeTag'
  | 'defenseTarget'
  | 'attackModifierAttribute'
  | 'targetType'
  | 'damageType'
  | 'damageProfile'
  | 'attackRoll'
  | 'effects';

/**
 * Provenance record documenting a single property change applied to an ability.
 */
export interface PropertyAttribution {
  readonly property: ModifiableAbilityProperty;
  readonly sourceName: string;
  readonly sourceId: string;
  readonly changeLabel: string;
  readonly tier?: ActiveModifierTier;
}

/**
 * Damage effect patch options (e.g. upgrading dice tier, adding flat damage).
 */
export interface EffectPatch {
  /** Steps up the die sides along standard polyhedral ladder (e.g. 1 step: 1d4 -> 1d6) */
  readonly diceStep?: number;
  /** Adds or subtracts dice count (e.g. +1 -> 1d6 becomes 2d6) */
  readonly diceCount?: number;
  /** Adds flat bonus damage to damage effects */
  readonly flatDamage?: number;
  /** Strips attribute scaling (modifierAttribute) from patched damage profiles so dice roll unscaled */
  readonly stripDamageModifierAttribute?: boolean;
}

/**
 * Declarative patch specification for modifying abilities.
 */
export interface AbilityModifierPatches {
  /** Explicit property overrides */
  readonly overrides?: Partial<{
    archetypeTag: Archetype;
    defenseTarget: DefenseTarget;
    attackModifierAttribute: keyof TriadAttributes;
    targetType: AbilityTargetType;
    damageType: DamageType;
    range: number;
    coneTemplate: boolean;
    lowGroundMitigation: number;
  }>;
  /** Additive/subtractive numeric deltas */
  readonly deltas?: {
    apCost?: number;
    hpCost?: number;
    range?: number;
    aoeRadius?: number;
    attackRoll?: number;
  };
  /** Additional atomic effects appended to the ability's effect list */
  readonly appendEffects?: readonly AbilityEffect[];
  /** Modifications applied to matching DAMAGE effects */
  readonly effectPatches?: EffectPatch;
}

/**
 * Applicability filter criteria for a modifier.
 */
export interface ModifierApplicabilityFilter {
  /** Specific ability IDs this modifier affects. If omitted/empty, matches any ability */
  readonly targetAbilityIds?: readonly string[];
  /** Archetypes this modifier affects. If omitted/empty, matches any archetype */
  readonly targetArchetypes?: readonly Archetype[];
  /** Damage types this modifier affects (e.g. MAGICAL for spell enhancements) */
  readonly targetDamageTypes?: readonly DamageType[];
  /** Minimum base ability range required for this modifier to apply (e.g. 2 for ranged-only buffs) */
  readonly minBaseRange?: number;
  /** Minimum base ability aoeRadius required for this modifier to apply (e.g. 1 for AoE-only buffs) */
  readonly minBaseAoeRadius?: number;
}

/**
 * Universal declarative modifier contract for abilities.
 * Can represent permanent overclocks, stance passes, or ephemeral combat primers.
 */
export interface AbilityModifier extends AbilityModifierPatches, ModifierApplicabilityFilter {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  /** Provenance tier for UI color precedence (defaults to 'SHARD' if isPermanent, else 'TRIAL') */
  readonly tier?: ActiveModifierTier;
  /** If true, this modifier is permanent (e.g. unlocked in progression) */
  readonly isPermanent?: boolean;
  /** If specified, duration in turns until expiration (for combat buffs) */
  readonly durationTurns?: number;
  /** If true, this modifier is consumed upon the first ability execution it affects */
  readonly consumesOnUse?: boolean;
  /** If true, expires at the end of the current turn even if not consumed */
  readonly expiresAtTurnEnd?: boolean;
}

/**
 * Hydrated ability containing active modifications and detailed provenance attributions.
 */
export interface EffectiveAbility extends Ability {
  readonly attributions: readonly PropertyAttribution[];
  readonly appliedModifierIds: readonly string[];
  readonly attackRollBonus?: number;
}
