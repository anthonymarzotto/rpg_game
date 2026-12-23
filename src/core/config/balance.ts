/**
 * Balance configuration constants for recruit baselines, stat scaling, and action economy.
 * Separated from type definitions for maintainability and tuning.
 */

/**
 * Baseline vitals for a standard recruit.
 */
export const RECRUIT_BASE_VITALS = {
  hp: 12,
  speed: 10,
  move: 3,
  evasion: 10,
  resolve: 10
} as const;

/**
 * Scaling rates governing how attributes and levels enhance derived vitals.
 */
export const STAT_SCALING_RATES = {
  hpPerForce: 0,
  hpPerLevel: 5,
  speedPerFinesse: 1,
  moveFinesseDivisor: 3
} as const;

/**
 * Archetype XP required to unlock each progressive class tier.
 * Index 0 corresponds to Level 1 unlock (5 XP), index 1 to Level 2 (10 XP), etc.
 */
export const LEVEL_XP_THRESHOLDS: readonly number[] = [
  5, 10, 15, 20, 25, 30, 35, 40, 45
] as const;

/**
 * Parameters governing the Action Point (AP) economy and CTB clock.
 */
export const ACTION_ECONOMY_CONFIG = {
  standardApPerTurn: 3,
  gaugeRecoveryPerUnspentAp: 20,
  gaugeTurnThreshold: 100
} as const;

/**
 * Parameters governing grid displacement, elevation thresholds, and collision damage.
 */
export const DISPLACEMENT_CONFIG = {
  /** Base damage added to Attacker Force upon colliding with an obstacle or unit */
  wallSlamBaseDamage: 1,
  /** Colliding unit secondary impact damage */
  unitCollisionSecondaryDamage: 1,
  /** Maximum elevation difference traversable without climbing skills */
  maxJumpElevation: 1,
  /** Maximum single-step elevation rise traversable for standard movement */
  maxClimbElevation: 2,
  /** Minimum elevation delta required to trigger a cliff-slam collision during displacement */
  minCliffSlamElevationDelta: 2,
  /** Elevation drop threshold at or below which fall damage applies (dh <= -2) */
  fallHazardElevationDelta: -2,
  /** Fall damage multiplier per level when plunging (dh <= -2) */
  fallDamagePerElevation: 4
} as const;

/**
 * Combat resolution thresholds, graze margin, elevation modifiers, and damage multipliers.
 */
export const COMBAT_RESOLUTION_CONFIG = {
  /** Missing target defense within 5 points lands as a Graze */
  grazeMargin: 5,
  /** Damage percentage dealt on a Graze */
  grazeDamageMultiplier: 0.5,
  /** Damage percentage dealt through Bastion Cover aura */
  bastionCoverDamageMultiplier: 0.5,
  /** Attack roll bonus for +1 elevation advantage */
  highGroundAttackBonus: 2,
  /** Attack roll penalty for -1 elevation disadvantage */
  lowGroundAttackPenalty: 2,
  /** Minimum damage dealt on any hit or graze that connects */
  minimumDamage: 1,
  /** In-battle archetype XP awarded per executed tagged action */
  xpPerAction: 1
} as const;

/**
 * Tuning constants for Sorcerer Wild Surge critical hit triggers.
 */
export const WILD_SURGE_CONFIG = {
  rollSides: 3,
  apRefund: 1,
  ctbBoost: 25,
  dischargeDamage: 2,
  dischargeRange: 3
} as const;

/**
 * Loadout capacity and augment socket constraints.
 */
export const LOADOUT_LIMITS = {
  maxWildcardAbilities: 2,
  maxWildcardPassives: 1,
  maxAbilitySlots: 5,
  maxShardsPerSlot: 2
} as const;

export const AP_REFUND_INITIATIVE = ACTION_ECONOMY_CONFIG.gaugeRecoveryPerUnspentAp;
export const CTB_THRESHOLD = ACTION_ECONOMY_CONFIG.gaugeTurnThreshold;
export const FALL_HAZARD_ELEVATION_DELTA = DISPLACEMENT_CONFIG.fallHazardElevationDelta;
export const HIGH_GROUND_HIT_BONUS = COMBAT_RESOLUTION_CONFIG.highGroundAttackBonus;
export const LOW_GROUND_HIT_PENALTY = COMBAT_RESOLUTION_CONFIG.lowGroundAttackPenalty;
export const BASTION_COVER_MULTIPLIER = COMBAT_RESOLUTION_CONFIG.bastionCoverDamageMultiplier;
