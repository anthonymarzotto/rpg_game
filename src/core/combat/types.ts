import { Unit, Faction } from '../types/unit';
import { Archetype } from '../types/class';
import { AbilityEffect, Ability, ConditionType } from '../types/ability';
import { AbilityModifier } from '../types/modifier';
import { PassiveTrait } from '../types/passive';
import { HexCoord, HexDirection } from '../grid/hex';
import { Arena, KnockbackResult, HexTile } from '../grid/arena';
import { TerrainBiome } from '../grid/terrain';
import type { AIDecisionTrace } from '../ai/types';

export type HitOutcome = 'CRITICAL_HIT' | 'SOLID_HIT' | 'GRAZE' | 'MISS';

export type CombatDamageReason =
  | 'ATTACK'
  | 'COLLISION'
  | 'COLLATERAL'
  | 'SPLASH'
  | 'STATUS_TICK'
  | 'ENVIRONMENT'
  | 'FALL'
  | 'PASSIVE';

export type DisplacementKind = 'KNOCKBACK' | 'RETREAT' | 'PULL' | 'TELEPORT' | 'CHARGE' | 'SWAP' | 'STEP';

export type CollisionKind = 'WALL' | 'UNIT' | 'CLIFF' | 'VOID';

/**
 * Atomic combat events produced during action resolution.
 */
export type CombatEvent =
  | {
      readonly type: 'DAMAGE';
      readonly targetUnitId: string;
      readonly amount: number;
      readonly damageType: 'PHYSICAL' | 'MAGICAL' | 'TRUE';
      readonly reason: CombatDamageReason;
      readonly sourceUnitId?: string;
      readonly sourceConditionType?: ConditionType;
      readonly isCrit?: boolean;
      readonly label?: string;
      readonly logged?: boolean;
      readonly coord?: HexCoord;
    }
  | {
      readonly type: 'DISPLACEMENT';
      readonly unitId: string;
      readonly fromCoord: HexCoord;
      readonly toCoord: HexCoord;
      readonly kind: DisplacementKind;
      readonly label?: string | null;
    }
  | {
      readonly type: 'COLLISION';
      readonly unitId: string;
      readonly collisionType: CollisionKind;
      readonly collidingUnitId?: string;
    }
  | {
      readonly type: 'STATUS_APPLIED';
      readonly targetUnitId: string;
      readonly modifier?: ActiveModifier;
      readonly condition?: ActiveCondition;
      readonly sourceFaction?: Faction;
    }
  | {
      readonly type: 'CONDITION_APPLIED';
      readonly targetUnitId: string;
      readonly condition: ActiveCondition;
      readonly sourceFaction?: Faction;
    }
  | {
      readonly type: 'CONDITION_REMOVED';
      readonly targetUnitId: string;
      readonly conditionType: ConditionType;
    }
  | {
      readonly type: 'FACING_CHANGED';
      readonly targetUnitId: string;
      readonly facing: HexDirection;
    }
  | {
      readonly type: 'AP_DELTA';
      readonly targetUnitId: string;
      readonly delta: number;
    }
  | {
      readonly type: 'INITIATIVE_DELTA';
      readonly targetUnitId: string;
      readonly delta: number;
      readonly label?: string | null;
    }
  | {
      readonly type: 'ABILITY_MODIFIER_APPLIED';
      readonly targetUnitId: string;
      readonly modifier: AbilityModifier;
    }
  | {
      readonly type: 'CTB_DELAY';
      readonly targetUnitId: string;
      readonly amount: number;
      readonly label?: string | null;
    }
  | {
      readonly type: 'MISS';
      readonly targetUnitId: string;
      readonly reason?: string;
      readonly coord?: HexCoord;
    };

import { RollAdvantage } from './dice';

/**
 * Individual damage die outcome.
 */
export interface DamageDieRoll {
  readonly sides: number;
  readonly roll: number;
}

/**
 * Individual additive component contributing to an attack roll's net modifier.
 */
export interface AttackModifierComponent {
  readonly label: string;
  readonly value: number;
  readonly source: 'ATTRIBUTE' | 'ELEVATION' | 'AURA' | 'CONDITION' | 'MODIFIER';
}

export type DamageComponentSource =
  | 'DICE'
  | 'CRIT_MAX'
  | 'BONUS_DICE'
  | 'ATTRIBUTE'
  | 'ABILITY_FLAT'
  | 'PASSIVE'
  | 'MITIGATION'
  | 'MULTIPLIER'
  | 'MIN_FLOOR';

/**
 * Individual component contributing to an attack's damage calculation.
 */
export interface DamageBreakdownComponent {
  readonly label: string;
  readonly value: number;
  readonly displayValue?: string;
  readonly source: DamageComponentSource;
}

/**
 * Structured breakdown of an attack check and damage roll sequence for visual presentation.
 */
export interface DiceRollBreakdown {
  readonly d20Rolls: readonly number[];
  readonly keptD20: number;
  readonly advantage: RollAdvantage;
  readonly netModifier: number;
  readonly totalScore: number;
  readonly targetDefense: number;
  readonly defenseType: 'Evasion' | 'Resolve';
  readonly hitOutcome: HitOutcome;
  readonly damageDice: readonly DamageDieRoll[];
  readonly damageModifier: number;
  readonly totalDamage: number;
  readonly mitigation?: number;
  readonly mitigationType?: 'Armor' | 'Ward';
  readonly critMaxBonus?: number;
  readonly modifierBreakdown?: readonly AttackModifierComponent[];
  readonly damageBreakdownComponents?: readonly DamageBreakdownComponent[];
}

/**
 * Per-strike resolution breakdown for multi-strike abilities (e.g. Flurry of Blows).
 */
export interface StrikeBreakdownEntry {
  /** 1-based strike index (1..strikeCount). */
  readonly strikeIndex: number;
  readonly diceBreakdown: DiceRollBreakdown;
  readonly targetHpBefore: number;
  readonly targetHpAfter: number;
  readonly cadenceStacksAfter?: number;
  readonly triggeredStagger?: boolean;
}

/**
 * Detailed result of an attack roll and damage resolution.
 */
export interface AttackResolution {
  readonly hitOutcome: HitOutcome;
  readonly d20Roll: number;
  readonly modifier: number;
  readonly totalAttackScore: number;
  readonly defenseTargetScore: number;
  readonly rawDamage: number;
  readonly mitigation: number;
  readonly damageDealt: number;
  readonly damageBreakdown?: string;
  readonly effectsApplied: readonly AbilityEffect[];
  readonly knockbackResult?: KnockbackResult;
  readonly wallSlamDamage?: number;
  readonly fallDamage?: number;
  readonly events: readonly CombatEvent[];
  readonly diceBreakdown?: DiceRollBreakdown;
  readonly strikeBreakdowns?: readonly StrikeBreakdownEntry[];
}

/**
 * Archetype XP accumulated by a unit during the current battle.
 */
export interface InBattleXp {
  fighter: number;
  rogue: number;
  mage: number;
}

export type ModifiableCombatStat =
  | 'armor'
  | 'ward'
  | 'speed'
  | 'move'
  | 'evasion'
  | 'resolve'
  | 'attackRoll'
  | 'bastionStance'
  | 'displacementImmunity';

/**
 * Active stat modifier (positive for buffs, negative for penalties)
 * tracking its remaining duration in turns.
 */
export interface ActiveModifier {
  readonly stat: ModifiableCombatStat;
  readonly value: number;
  durationTurns: number;
  /** When true, explicitly locks effective Move to 0 regardless of base Move */
  readonly locksMovement?: boolean;
}

/**
 * Active status condition tracking state, duration, and mandatory source unit attribution.
 */
export interface ActiveCondition {
  readonly type: ConditionType;
  durationTurns: number;
  sourceUnitId: string;
  damagePerTurn?: number;
}

import type { ValidationResult } from '../types/validation';
export type { ValidationResult };

/**
 * Immutable visual snapshot of a combat unit before an action resolves,
 * allowing UI animations (e.g. Clash Tray) to render pre-action state without
 * mutating or rolling back live CombatState.
 */
export interface CombatUnitVisualSnapshot {
  readonly unitId: string;
  readonly currentHp: number;
  readonly isDefeated: boolean;
  readonly coord?: HexCoord;
  readonly initiativeGauge: number;
}

/**
 * Immutable presentation metadata returned alongside an AbilityResolution.
 */
export interface AbilityPresentationSnapshot {
  readonly actorId: string;
  readonly targetUnitId?: string;
  readonly preActionUnits: Readonly<Record<string, CombatUnitVisualSnapshot>>;
  readonly preActionOutcome: CombatOutcome;
  readonly awardedXp?: {
    readonly archetype: Archetype;
    readonly amount: number;
    readonly isPlayer: boolean;
  };
}

/**
 * Immutable summary of end-of-turn passive triggers and CTB refund
 * emitted by core turn resolution for UI feedback without duplicating domain rules.
 */
export interface TurnEndPresentation {
  readonly actorUnitId: string;
  readonly unspentAp: number;
  readonly initiativeRefund: number;
  readonly armedCoiledApex: boolean;
  readonly zeroedInStacksGained: boolean;
  readonly nextZeroedInStacks: number;
  readonly maxZeroedInStacks: number;
}

/**
 * Tagged union representing the outcome of an executed ability.
 */
export type AbilityResolution =
  | {
      readonly type: 'ATTACK';
      readonly details: AttackResolution;
      readonly presentation?: AbilityPresentationSnapshot;
    }
  | {
      readonly type: 'BUFF';
      readonly targetUnitId: string;
      readonly modifierApplied: ActiveModifier;
      readonly events?: readonly CombatEvent[];
      readonly presentation?: AbilityPresentationSnapshot;
    }
  | {
      readonly type: 'SUPPORT';
      readonly targetUnitIds: readonly string[];
      readonly events: readonly CombatEvent[];
      readonly presentation?: AbilityPresentationSnapshot;
    };

/**
 * Combat wrapper managing a unit's dynamic in-battle state.
 */
export interface CombatUnit {
  readonly unit: Unit;
  faction?: Faction;
  /** Original pre-charm faction preserved when CHARMED temporarily switches active faction */
  originalFaction?: Faction;
  currentHp: number;
  currentAp: number;
  initiativeGauge: number;
  /** Initial 1d20 initiative roll at battle start */
  initialInitiativeRoll?: number;
  isDefeated: boolean;
  inBattleXp: InBattleXp;
  activeModifiers: ActiveModifier[];
  activeConditions: ActiveCondition[];
  abilityModifiers: AbilityModifier[];
  /** Active combat abilities (Core + Wildcards) resolved from unit loadout */
  readonly abilities: readonly Ability[];
  /** Active passives (Innate + Wildcards) resolved from unit loadout */
  readonly passives: readonly PassiveTrait[];
  /** Current directional facing on the hex grid (0 to 5) */
  facing: HexDirection;
  /** Distance in hexes moved during the current turn (used by Momentum) */
  hexesMovedThisTurn?: number;
  /** IDs of abilities executed during the current turn (used by oncePerTurn) */
  abilitiesUsedThisTurn?: string[];
  /** Virtual elevation bonus (e.g. from Coiled Apex / unspent AP) acting as vantage in combat checks */
  virtualElevation?: number;
  /** Zeroed In stationary calibration stacks (0..3): +1 Range, +1 Attack Roll, -1 Evasion per stack, +1 AoE Radius at 3 stacks */
  zeroedInStacks?: number;
  /** Whether the unit moved, teleported, or was displaced during the current turn */
  movedThisTurn?: boolean;
  /** Per-turn landed qualifying hits keyed by target unit ID (used by consecutiveHitCombo passives) */
  consecutiveHitsByTargetThisTurn?: Record<string, number>;
  /** Cross-turn distinct ability IDs recorded in the current abilityCycle passive rotation */
  abilityCycleIds?: string[];
}


/**
 * Structured semantic outcome emitted by effect handlers, passives, and splash/context resolution.
 */
export type EffectOutcome =
  | {
      readonly kind: 'CONDITION';
      readonly condition: ConditionType;
      readonly durationTurns: number;
      readonly damagePerTurn?: number;
      readonly sourceName?: string;
      readonly targetName?: string;
    }
  | {
      readonly kind: 'FORCED_FACING';
      readonly direction: 'TOWARDS' | 'AWAY';
      readonly originName: string;
    }
  | {
      readonly kind: 'DISPLACEMENT';
      readonly displacement: 'KNOCKBACK' | 'PULL' | 'RETREAT' | 'CHARGE' | 'SWAP' | 'TELEPORT' | 'STEP';
      readonly toCoord?: { readonly q: number; readonly r: number };
      readonly targetName?: string;
      readonly resisted?: boolean;
      readonly label?: string;
    }
  | {
      readonly kind: 'COLLISION';
      readonly collisionType: 'WALL' | 'CLIFF' | 'BOUNDARY' | 'UNIT';
      readonly damage: number;
      readonly negated?: boolean;
      readonly bystanderName?: string;
      readonly collateralDamage?: number;
      readonly bystanderHp?: number;
      readonly bystanderMaxHp?: number;
    }
  | {
      readonly kind: 'FALL';
      readonly damage: number;
      readonly negated?: boolean;
    }
  | {
      readonly kind: 'MODIFIER';
      readonly label: string;
      readonly entries: readonly { readonly stat: string; readonly value: number | string }[];
      readonly durationTurns?: number;
      readonly note?: string;
    }
  | {
      readonly kind: 'INITIATIVE';
      readonly direction: 'BOOST' | 'DELAY';
      readonly amount: number;
    }
  | {
      readonly kind: 'COLLATERAL_HIT';
      readonly sourceLabel: string;
      readonly targetName: string;
      readonly damage: number;
      readonly damageType?: 'PHYSICAL' | 'MAGICAL';
      readonly hitOutcome?: HitOutcome;
      readonly defenseTarget?: number;
      readonly targetHp?: number;
      readonly targetMaxHp?: number;
      readonly conditions?: readonly {
        readonly condition: ConditionType;
        readonly durationTurns: number;
        readonly damagePerTurn?: number;
      }[];
    }
  | {
      readonly kind: 'CONTEXT';
      readonly context: 'ELEVATION' | 'AURA_PENALTY' | 'GRAZE_NEGATED' | 'CLEANSED';
      readonly label: string;
      readonly detail?: string;
    };

/**
 * Optional structured metadata for a combat log entry, avoiding UI string regex parsing.
 */
export type CombatLogMetadata =
  | {
      readonly type: 'ATTACK';
      readonly actor: string;
      readonly ability: string;
      readonly target?: string;
      readonly d20?: string;
      readonly defenseTarget?: number;
      readonly hitOutcome: string;
      readonly damageTotal: string;
      readonly damageBreakdown?: string;
      readonly targetHp?: number;
      readonly targetMaxHp?: number;
      readonly effects?: readonly EffectOutcome[];
      readonly isAreaTarget?: boolean;
      readonly totalScore?: number;
      readonly attackRollBreakdown?: readonly AttackModifierComponent[];
      readonly damageBreakdownComponents?: readonly DamageBreakdownComponent[];
      readonly strikeBreakdowns?: readonly StrikeBreakdownEntry[];
    }
  | {
      readonly type: 'MOVE';
      readonly actor: string;
      readonly coord: { readonly q: number; readonly r: number };
      readonly remainingAp: number;
      readonly concealed?: boolean;
    }
  | {
      readonly type: 'BUFF';
      readonly actor: string;
      readonly ability: string;
      readonly target?: string;
      readonly effects?: readonly EffectOutcome[];
    }
  | {
      readonly type: 'UTILITY';
      readonly actor: string;
      readonly ability: string;
      readonly target?: string;
      readonly damageTotal?: string;
      readonly targetHp?: number;
      readonly targetMaxHp?: number;
      readonly effects?: readonly EffectOutcome[];
    }
  | {
      readonly type: 'INITIATIVE';
      readonly rolls: readonly {
        readonly unitName: string;
        readonly roll: number;
        readonly isPlayer: boolean;
      }[];
    }
  | {
      readonly type: 'PASSIVE';
      readonly actor: string;
      readonly passiveName: string;
      readonly effects?: readonly EffectOutcome[];
    }
  | {
      readonly type: 'DETECTION';
      readonly actor: string;
      readonly target: string;
      readonly targetUnitId?: string;
      readonly isTurnStart?: boolean;
    }
  | {
      readonly type: 'CONDITION_BROKEN';
      readonly actor?: string;
      readonly condition?: string;
      readonly reason?: string;
      readonly text?: string;
    }
  | {
      readonly type: 'DOT_DAMAGE';
      readonly actor?: string;
      readonly condition?: string;
      readonly damage?: number;
      readonly targetHp?: number;
      readonly targetMaxHp?: number;
      readonly text?: string;
    }
  | {
      readonly type: 'ENVIRONMENT';
      readonly actor: string;
      readonly hazardName: string;
      readonly detail?: string;
      readonly damage?: number;
      readonly targetHp?: number;
      readonly targetMaxHp?: number;
      readonly text?: string;
    }
  | {
      readonly type: 'DEFEATED';
      readonly actor: string;
      readonly condition?: string;
      readonly cause: string;
    }
  | {
      readonly type: 'ZONE_OF_CONTROL';
      readonly actor: string;
      readonly guardian: string;
      readonly ability: string;
    }
  | {
      readonly type: 'GENERIC';
      readonly actor?: string;
      readonly text?: string;
    };

/**
 * Structured entry in the transparent combat log.
 */
export interface CombatLogEntry {
  readonly turnNumber: number;
  readonly actorUnitId: string;
  readonly actionId: string;
  readonly message: string;
  readonly metadata: CombatLogMetadata;
  readonly faction?: Faction;
  readonly affectedUnitIds?: readonly string[];
}

/**
 * Atomic conditions evaluated against a combat state.
 */
export type AtomicObjective =
  | { readonly kind: 'FACTION_DEFEATED'; readonly faction: Faction };

/**
 * Composable condition tree supporting allOf and anyOf boolean logic.
 */
export type ObjectiveCondition =
  | AtomicObjective
  | { readonly allOf: readonly ObjectiveCondition[] }
  | { readonly anyOf: readonly ObjectiveCondition[] };

/**
 * Declarative encounter victory objective.
 */
export interface EncounterObjective {
  readonly id: string;
  readonly description: string;
  readonly condition: ObjectiveCondition;
}

/**
 * High-level lifecycle status of a combat encounter.
 */
export type CombatOutcome = 'IN_PROGRESS' | 'VICTORY' | 'DEFEAT';

/**
 * Temporary terrain hazard occupying a set of arena hexes (e.g. Shrapnel Rubble).
 */
export interface HexHazard {
  readonly id: string;
  readonly type: 'SHRAPNEL_RUBBLE';
  readonly sourceUnitId: string;
  readonly sourceFaction?: Faction;
  readonly hexCoords: readonly HexCoord[];
  durationTurns: number;
  readonly extraMoveCost: number;
}

/**
 * Airborne delayed area bombardment waiting to detonate at the launcher's next turn start.
 */
export interface PendingBombardment {
  readonly id: string;
  readonly sourceUnitId: string;
  readonly sourceUnitName: string;
  readonly sourceFaction?: Faction;
  readonly abilityId: string;
  readonly abilityName: string;
  readonly centerCoord: HexCoord;
  readonly hexCoords: readonly HexCoord[];
  /** Launcher's hex coordinate snapshotted at launch time for deterministic detonation displacements */
  readonly snapshotOriginCoord?: HexCoord;
  readonly damageProfile: {
    readonly count: number;
    readonly sides: number;
    readonly modifierAttribute?: 'force' | 'finesse' | 'focus';
  };
  readonly flatDamage?: number;
  readonly damageType?: 'PHYSICAL' | 'MAGICAL';
  readonly defenseTarget?: 'EVASION' | 'RESOLVE' | 'LOWER_DEFENSE';
  readonly attackRollBonus?: number;
  readonly onHitEffects?: readonly AbilityEffect[];
  readonly attackModifierAttribute: 'force' | 'finesse' | 'focus';
  readonly snapshotFinesse: number;
  readonly snapshotForce: number;
  readonly snapshotFocus: number;
  readonly snapshotZeroedInStacks: number;
  /** Fallback countdown used if sourceUnitId is defeated while the shells are airborne */
  defeatedFallbackTurns?: number;
}

/**
 * Complete state container for an active combat encounter.
 */
export interface CombatState {
  readonly arena: Arena;
  readonly units: Map<string, CombatUnit>;
  activeUnitId: string;
  turnNumber: number;
  readonly combatLog: CombatLogEntry[];
  outcome: CombatOutcome;
  readonly objectives?: readonly EncounterObjective[];
  aiDecisionLog?: AIDecisionTrace[];
  partyXpPool: InBattleXp;
  readonly seed?: number;
  /** Active delayed area bombardments (e.g. Siege Barrage) */
  pendingBombardments?: PendingBombardment[];
  /** Active temporary terrain hazards (e.g. Shrapnel Rubble) */
  hexHazards?: HexHazard[];
  /** Turn-start combat events (e.g. delayed bombardment impacts) awaiting UI floating text dispatch */
  lastTurnStartEvents?: CombatEvent[];
}

/**
 * Unpacked plain-object serialization format for the Hex Arena.
 */
export interface SerializedArena {
  readonly biome?: TerrainBiome;
  readonly tiles: readonly HexTile[];
  readonly unitPositions: readonly (readonly [string, HexCoord])[];
}

/**
 * Portable, JSON-serializable snapshot of an active or concluded combat trial.
 */
export interface SerializedCombatState {
  readonly version: number;
  readonly arena: SerializedArena;
  readonly units: Record<string, CombatUnit>;
  readonly activeUnitId: string;
  readonly turnNumber: number;
  readonly combatLog: readonly CombatLogEntry[];
  readonly outcome: CombatOutcome;
  readonly objectives?: readonly EncounterObjective[];
  readonly aiDecisionLog?: readonly AIDecisionTrace[];
  readonly partyXpPool?: InBattleXp;
  readonly seed?: number;
  readonly pendingBombardments?: readonly PendingBombardment[];
  readonly hexHazards?: readonly HexHazard[];
  readonly exportedAt?: number;
}


