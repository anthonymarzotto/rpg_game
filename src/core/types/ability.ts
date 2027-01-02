import { Archetype } from './class';
import { TriadAttributes } from './stats';
import { AIProfile } from './ai';
import type { AbilityModifier } from './modifier';

export type AbilityTargetType = 'SINGLE_TARGET' | 'SELF' | 'ALLY' | 'HEX';
export type AbilityIntent = 'HOSTILE' | 'FRIENDLY' | 'SELF';
export type DefenseTarget = 'EVASION' | 'RESOLVE' | 'LOWER_DEFENSE' | 'NONE';
export type DamageType = 'PHYSICAL' | 'MAGICAL' | 'NONE';

/**
 * Dice profile for attacks (e.g. 1d6 + Force, 1d4 + Finesse).
 */
export interface DiceProfile {
  readonly count: number;
  readonly sides: number;
  readonly modifierAttribute?: keyof TriadAttributes;
}

export type ConditionType =
  | 'POISON'
  | 'BURN'
  | 'CHALLENGED'
  | 'STEALTH'
  | 'EXPOSED'
  | 'TELEMETRY'
  | 'CHARMED'
  | 'BLINDED'
  | 'HENOSIS'
  | 'MORTAL_EBB'
  | 'STAGGERED';

export type AbilityEffectType =
  | 'DAMAGE'           // Deals physical or magical damage via dice profile and/or flat damage
  | 'KNOCKBACK'        // Push target 1 hex
  | 'PULL'             // Pull target 1 hex toward actor
  | 'RETREAT_STEP'     // User steps back 1 hex freely
  | 'CRIT_BOOST'       // Lowers critical hit threshold (e.g., crits on 19-20)
  | 'TELEPORT'         // Shadow Step phase teleport to target hex
  | 'CLEAVE'           // Sweeps to adjacent frontal enemy
  | 'CTB_DELAY'        // Delays target CTB initiative gauge
  | 'INITIATIVE_BOOST' // Boosts target CTB initiative gauge (e.g. Tactical Vanguard)
  | 'FORCE_FACING'     // Forces target to face actor
  | 'FORCE_FACING_AWAY'// Forces target to face 180 degrees away from actor
  | 'CONDITION'        // Applies a status condition (Poison, Burn, Challenged, Stealth, Exposed, Charmed, Blinded, Henosis, Mortal Ebb)
  | 'CLEANSE'          // Purges active negative status conditions marked purgeableByCleanse
  | 'PRIME_MODIFIER'   // Primes a declarative pending AbilityModifier on the caster (e.g. Spell Sculpt, Blood Frenzy)
  | 'WILD_SURGE'       // Spontaneous arcane surges on critical hits
  | 'STAT_MODIFIER'    // Applies stat modifier (e.g. Armor/Ward/Move/Speed/Evasion/Resolve/AttackRoll buffs, debuffs, or movement lock)
  | 'RUSH_CHARGE'      // Rushes along straight line into melee contact with target
  | 'PENETRATE_STEP'   // Advances through target to the rear hex if open
  | 'POSITION_SWAP'   // Swaps coordinates between actor and target ally
  | 'BASTION_STANCE'  // Stance: Phalanx Front ZOC and rear cover
  | 'AERIAL_VAULT'    // Aerial jump over obstacles landing adjacent to target
  | 'LINE_PIERCE'     // Piercing thrust penetrating secondary rear target
  | 'DELAYED_BOMBARDMENT' // Marks a hex cluster for delayed artillery impact at next turn start
  | 'SHRAPNEL_RUBBLE' // Strips stealth and blankets hexes in rough terrain (+2 MP entry cost)
  | 'ALLY_REFRACTION' // Spared allies inside an AoE blast redirect extra strikes onto enemies in the blast
  | 'DISTRIBUTIVE_PROOF' // Isolated target takes bonus damage + EXPOSED; clustered target splashes adjacent units
  | 'WALKABLE_STEP'; // Walkable tactical movement along legal hex paths respecting terrain, ZOC, and stealth bumps

export type EffectTargetScope = 'TARGET' | 'SELF' | 'ALLIES';
export type EffectApplyCondition = 'ALWAYS' | 'HIT_OR_CRIT' | 'CRIT_ONLY' | 'HIT_ONLY' | 'GRAZE_ONLY';
export type EffectTiming = 'PRE_ACTION' | 'ON_RESOLVE' | 'POST_ACTION';
export type AbilityCondition = 'FLANK_OR_REAR' | 'TARGET_CHALLENGED';

/**
 * Per-unit floating shout overrides for multi-unit effects such as POSITION_SWAP.
 * Pass `null` to explicitly suppress the floater for that participant.
 */
export interface EffectShoutTargetConfig {
  readonly actor?: string | null;
  readonly target?: string | null;
}

/**
 * Declarative battlefield floating text ("shout") override for an AbilityEffect:
 * - `string`: custom shout text (e.g. `'INTERCEPT!'`, `'VAULT!'`)
 * - `null`: explicitly silent (suppresses any default floater for this effect)
 * - `{ actor?, target? }`: separate labels/suppressions for two-unit effects
 * - `undefined`: inherit the effect/displacement kind's default
 */
export type EffectShoutConfig = string | null | EffectShoutTargetConfig;

/**
 * Resolves the optional floating combat text label for an AbilityEffect and participant role.
 * Returns `undefined` when no override is configured, `null` when explicitly suppressed,
 * or the configured shout string.
 */
export function resolveEffectShout(
  shout: EffectShoutConfig | undefined,
  role: 'actor' | 'target' = 'actor'
): string | null | undefined {
  if (shout === undefined || shout === null || typeof shout === 'string') {
    return shout;
  }
  return role === 'actor' ? shout.actor : shout.target;
}

export interface AbilityEffect {
  readonly type: AbilityEffectType;
  /** Delivery target for this individual effect (defaults to TARGET) */
  readonly targetScope?: EffectTargetScope;
  /** Trigger condition determining when effect executes (defaults to HIT_OR_CRIT for attacks/secondary, ALWAYS for self-buffs) */
  readonly applyOn?: EffectApplyCondition;
  /** Execution lifecycle phase for this effect (defaults to ON_RESOLVE) */
  readonly timing?: EffectTiming;
  readonly magnitude?: number;
  /**
   * Optional floating combat text override (`string`), suppression (`null`), or `{ actor?, target? }` split.
   * Convention: keep visually obvious self-movement silent (`null`) and shout only for non-obvious extra effects.
   */
  readonly shout?: EffectShoutConfig;
  /** Optional dice profile for damage or variable effects */
  readonly damageProfile?: DiceProfile;
  /** Optional flat damage component added to attack rolls */
  readonly flatDamage?: number;
  /** When true on collateral/sweep effects (e.g. CLEAVE, LINE_PIERCE), omits actor attribute scaling from collateral dice */
  readonly unscaled?: boolean;
  /** Optional minimum hex distance from actor to target required for this effect to resolve */
  readonly minDistance?: number;
  /** Optional maximum hex distance from actor to target required for this effect to resolve */
  readonly maxDistance?: number;
  /** Optional flat bonus damage applied when a DISTRIBUTIVE_PROOF target is isolated (0 adjacent allies) */
  readonly isolatedFlatDamage?: number;
  /** Optional flat splash damage applied to adjacent foes when a DISTRIBUTIVE_PROOF target is clustered (1+ adjacent allies) */
  readonly clusteredFlatDamage?: number;
  readonly durationTurns?: number;
  readonly conditionType?: ConditionType;
  readonly statModifiers?: Partial<Record<'armor' | 'ward' | 'speed' | 'move' | 'evasion' | 'resolve' | 'attackRoll' | 'displacementImmunity', number>>;
  /** When true on a STAT_MODIFIER effect, explicitly locks the target's Move to 0 for its duration */
  readonly locksMovement?: boolean;
  /** Declarative pending AbilityModifier primed by a PRIME_MODIFIER effect */
  readonly primeModifier?: AbilityModifier;
  /** Optional concise target scope label for PRIME_MODIFIER combat logs (e.g. 'Next Focus spell') */
  readonly primeNote?: string;
  /** Tactical condition required for this effect to apply (e.g. FLANK_OR_REAR for Sneak Attack) */
  readonly condition?: AbilityCondition;
  /** Optional bonus damage dice applied when condition is satisfied */
  readonly bonusDamage?: DiceProfile;
  /** Whether satisfying condition grants advantage on attack roll */
  readonly grantsAdvantage?: boolean;
  /** Whether this effect imposes disadvantage on the attack roll */
  readonly grantsDisadvantage?: boolean;
  /** Flat bonus to the attack roll modifier from this effect */
  readonly attackRollBonus?: number;
  /** Flat penalty to the attack roll modifier from this effect */
  readonly attackRollPenalty?: number;
  /** Optional provenance tier when injected or patched by a modifier */
  readonly sourceTier?: 'SHARD' | 'TRIAL';
  /** Optional provenance source name when injected or patched by a modifier */
  readonly sourceName?: string;
  /** Flat damage portion added by Astral Augment Shards (applied once on first connecting strike for multi-strike abilities) */
  readonly shardFlatDamage?: number;
  /** Extra damage dice count added by Astral Augment Shards (applied once on first connecting strike for multi-strike abilities) */
  readonly shardExtraDiceCount?: number;
}

export type AIRole = 'PRIMER' | 'FINISHER' | 'DEFENSIVE' | 'DISRUPTION' | 'UTILITY' | 'MELEE_CONTINGENCY';

export type FollowUpCategory = 'PHYSICAL_ATTACK' | 'SPELL' | 'FLANK_ATTACK' | 'ANY_ATTACK';

export interface AIPrimerHint {
  /** Follow-up action required to justify casting this primer */
  readonly requiresFollowUp: FollowUpCategory;
  /** Minimum combined AP required (cost of primer + minimum cost of follow-up) */
  readonly minTotalAp: number;
  /** Tactical bonus score added when primer prerequisites are satisfied */
  readonly bonusScore: number;
  /** Whether the primer bonus scales with the projected expected damage of the follow-up attack */
  readonly scaleWithFollowUpDamage?: boolean;
  /** Tactical reason string emitted in decision explanation */
  readonly reason?: string;
  /** Profiles that specifically prioritize this primer */
  readonly preferredProfiles?: readonly AIProfile[];
}

export interface AIMeleeContingencyHint {
  /** Minimum target armor required to trigger the melee contingency */
  readonly minTargetArmor?: number;
  /** Tactical bonus score added when contingency conditions are met */
  readonly bonusScore: number;
  /** Profiles that specifically prioritize this contingency (e.g. SNIPER) */
  readonly preferredProfiles?: readonly AIProfile[];
  /** Tactical reason string emitted in decision explanation */
  readonly reason?: string;
}

export interface AbilityAIHint {
  readonly role?: AIRole;
  readonly primer?: AIPrimerHint;
  readonly meleeContingency?: AIMeleeContingencyHint;
}

/**
 * Combat action contract.
 */
export interface Ability {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Archetype tag earning XP upon execution */
  readonly archetypeTag?: Archetype;
  readonly apCost: number;
  /** Optional HP cost deducted from user upon execution (self-sacrifice) */
  readonly hpCost?: number;
  /** Minimum targeting distance in hexes (deadzone below this distance) */
  readonly minRange?: number;
  /** Maximum targeting distance in hexes */
  readonly range: number;
  readonly targetType: AbilityTargetType;
  /** Optional explicit tactical intent; required for non-damaging HEX abilities (defaults safely to non-hostile) */
  readonly intent?: AbilityIntent;
  readonly defenseTarget: DefenseTarget;
  /** Triad attribute contributing to the d20 attack roll (e.g. 'finesse' for physical, 'focus' for spells) */
  readonly attackModifierAttribute?: keyof TriadAttributes;
  readonly damageType: DamageType;
  /** Atomic effects array composed on the ability */
  readonly effects: readonly AbilityEffect[];
  /** Number of consecutive independent strikes resolved against the primary target (defaults to 1) */
  readonly strikeCount?: number;
  /** Blast AoE radius in hexes (undefined or 0 = single target hex, 1 = target + adjacent ring) */
  readonly aoeRadius?: number;
  /** Whether the ability projects a 4-hex directional forward cone (1 apex at dist 1, 3 fan hexes at dist 2) */
  readonly coneTemplate?: boolean;
  /** Optional custom floater label for AoE splash damage (e.g. 'BLAST', 'SPLASH'). Defaults to 'SPLASH'. */
  readonly splashLabel?: string;
  /** Optional secondary AoE splash damage profile on surrounding hexes */
  readonly splashDamageProfile?: DiceProfile;
  /** Whether the ability can only be executed at most once per turn */
  readonly oncePerTurn?: boolean;
  /** Whether the ability ignores upward low-ground attack roll penalties and disadvantage */
  readonly ignoresElevationPenalty?: boolean;
  /** Softens upward low-ground attack penalties by N tiers (1: -2 -> 0 at dh=-1, Disadvantage -> -2 at dh<=-2) */
  readonly lowGroundMitigation?: number;
  /** Maximum vertical elevation delta allowed for melee reach (defaults to 1) */
  readonly reachElevationDelta?: number;
  /** Whether the ability is strictly restricted to targets at the exact same elevation as the caster (delta h = 0) */
  readonly sameElevationOnly?: boolean;
  /** Optional declarative AI behavioral and combo sequencing hints */
  readonly aiHint?: AbilityAIHint;
}

/**
 * Resolves the tactical intent of an Ability.
 * Explicit `ability.intent` takes precedence; otherwise damaging abilities and
 * `SINGLE_TARGET` utilities resolve to `'HOSTILE'`, `'ALLY'` resolves to `'FRIENDLY'`,
 * and `'SELF'` or unannotated non-damaging `'HEX'` abilities default safely to `'SELF'`.
 */
export function resolveAbilityIntent(ability: Ability): AbilityIntent {
  if (ability.intent) {
    return ability.intent;
  }
  if (ability.damageType !== 'NONE' || ability.targetType === 'SINGLE_TARGET') {
    return 'HOSTILE';
  }
  if (ability.targetType === 'ALLY') {
    return 'FRIENDLY';
  }
  return 'SELF';
}
