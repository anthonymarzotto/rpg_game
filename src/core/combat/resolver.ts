import { Unit, Faction } from '../types/unit';
import {
  HexCoord,
  HexDirection,
  HEX_DIRECTIONS,
  getHexesInRange,
  getHexNeighbors,
  hexEquals,
  hexDistance,
  getDirectionBetween,
  getHexLine,
  getForwardConeHexes
} from '../grid/hex';
import { Arena, calculateRawFallDamage } from '../grid/arena';
import { Ability, AbilityEffect, ConditionType, resolveEffectShout } from '../types/ability';
import {
  CombatState,
  CombatUnit,
  ActiveCondition,
  AbilityResolution,
  CombatEvent,
  EncounterObjective,
  HitOutcome,
  DiceRollBreakdown,
  EffectOutcome,
  InBattleXp,
  AbilityPresentationSnapshot,
  CombatUnitVisualSnapshot,
  StrikeBreakdownEntry,
  ModifiableCombatStat
} from './types';
import { canMove, canExecuteAbility } from './validator';
import {
  getEffectiveMove,
  getEffectiveSpeed,
  hasFriendlyAoEExclusion,
  isFriendlyUnit
} from './effectiveVitals';
import { clearZeroedInStacks } from './zeroedIn';
import { getRoughTerrainHexKeys } from './battlefieldZones';
import { getEffectiveAbility } from './modifiers';
import { isFlankOrRear } from './flanking';
import { EffectiveAbility } from '../types/modifier';
import { DiceRoller, SeededDiceRoller, RollAdvantage } from './dice';
import { ACTION_ECONOMY_CONFIG } from '../config/balance';
import { advanceTurnClock, predictTurnOrder } from './turnClock';
import {
  resolveAttackRoll,
  resolveGroundAttackRoll,
  resolveTargetDefense,
  calculateElevationAttackModifier,
  AttackRollResult,
  ElevationAttackModifierResult
} from './attackRoll';
import { classifySecondaryHitOutcome } from './hitOutcome';
import { resolveDamage, resolveFallDamage, DamageResult } from './damageEngine';
import {
  executeAbilityEffects,
  defaultEffectRegistry,
  EffectContext,
  getEffectMetadata,
  getEffectTiming,
  isSelfScopedEffect,
  isPrimaryTargetOnlyEffect,
  isDispatchableEffect,
  resolveApplyOn
} from './effects';
import { applyCombatEvents, ApplyCombatEventsOptions, pickBestHitOutcome } from './eventApplication';
import {
  evaluateRollPassives,
  onTurnStartPassives,
  recordConsecutiveHitAndEvaluateThreshold,
  applyAbilityCyclePostAction
} from './passives';
import { evaluateEncounterOutcome } from './objectives';
import { resolveUnitLoadout, LoadoutLookupProviders } from '../units/loadout';
import { getClassPackage, getAbilityById, getPassiveById } from '../../data/packages';
import { PassiveTriggerHook } from '../types/passive';
import { evaluateTargetAuras } from './auras';
import {
  getConditionDefinition,
  evaluateFrontArcDetection,
  purgeConditionsFromDefeatedSource,
  getConcealedOpposingUnitIds,
  revealStealthedUnitByBump,
  isUnitConcealedFromPlayer
} from './conditions';
import { getBastionZocHexKeys, evaluateZoneOfControl, hasBastionRangedCover } from './bastionStance';
import { resolveAerialVaultLandingHex } from './aerialVault';
import { combatLogger, formatEffectOutcomes } from './combatLogger';

const defaultDiceRoller = new SeededDiceRoller();

const defaultLoadoutProviders: LoadoutLookupProviders = {
  getPackage: getClassPackage,
  getAbility: getAbilityById,
  getPassive: getPassiveById
};

/**
 * Retrieves a CombatUnit by ID or throws a descriptive error.
 */
export function requireCombatUnit(state: CombatState, unitId: string): CombatUnit {
  const cu = state.units.get(unitId);
  if (!cu) {
    throw new Error(`Unit ${unitId} not found in combat state.`);
  }
  return cu;
}

/**
 * Retrieves a unit's position in the arena or throws a descriptive error.
 */
export function requireUnitPosition(arena: Arena, unitId: string): HexCoord {
  const pos = arena.getUnitPosition(unitId);
  if (!pos) {
    throw new Error(`Unit ${unitId} is not placed on the arena.`);
  }
  return pos;
}

export interface PassiveTriggerContext {
  targetCu?: CombatUnit;
  targetCoord?: HexCoord;
  ability?: Ability;
  diceRoller?: DiceRoller;
  hitOutcome?: HitOutcome;
}

/**
 * Triggers passives registered to a specific hook lifecycle event.
 * Executes their effects generically via the effect registry without inspecting passive IDs.
 */
export function triggerPassiveHook(
  state: CombatState,
  actorCu: CombatUnit,
  hook: PassiveTriggerHook,
  extra?: PassiveTriggerContext
): CombatEvent[] {
  const events: CombatEvent[] = [];
  const diceRoller = extra?.diceRoller ?? defaultDiceRoller;

  for (const passive of actorCu.passives ?? []) {
    if (passive.hook !== hook) continue;

    // Check trigger filters if present (e.g. magic spell crits or solid hit/crit requirement)
    if (passive.triggerFilter) {
      if (passive.triggerFilter.damageType && extra?.ability?.damageType !== passive.triggerFilter.damageType) {
        continue;
      }
      if (
        passive.triggerFilter.requireSolidHitOrCrit &&
        extra?.hitOutcome !== 'SOLID_HIT' &&
        extra?.hitOutcome !== 'CRITICAL_HIT'
      ) {
        continue;
      }
    }

    // Execute conduit-projected AoE damage pulse if defined (e.g. Theurgic Synergy)
    if (passive.conduitPulse) {
      const pulse = passive.conduitPulse;
      let conduitCu: CombatUnit | undefined;
      for (const u of state.units.values()) {
        if (u.isDefeated || u.currentHp <= 0) continue;
        if (!state.arena.getUnitPosition(u.unit.id)) continue;
        if (u.activeConditions?.some((c) => c.type === pulse.linkedCondition && c.sourceUnitId === actorCu.unit.id)) {
          conduitCu = u;
          break;
        }
      }
      if (!conduitCu && pulse.fallbackToSelf && !actorCu.isDefeated && actorCu.currentHp > 0) {
        conduitCu = actorCu;
      }

      const conduitPos = conduitCu ? state.arena.getUnitPosition(conduitCu.unit.id) : undefined;
      if (conduitCu && conduitPos) {
        const pulseOutcomes: EffectOutcome[] = [];
        const affectedEnemyIds: string[] = [];
        for (const enemyCu of state.units.values()) {
          if (enemyCu.isDefeated || enemyCu.currentHp <= 0) continue;
          if (!enemyCu.faction || !actorCu.faction || enemyCu.faction === actorCu.faction) continue;
          const enemyPos = state.arena.getUnitPosition(enemyCu.unit.id);
          if (!enemyPos) continue;
          const dist = hexDistance(conduitPos, enemyPos);
          if (dist >= 1 && dist <= pulse.radius) {
            events.push({
              type: 'DAMAGE',
              targetUnitId: enemyCu.unit.id,
              amount: pulse.damage,
              damageType: pulse.damageType,
              reason: 'PASSIVE',
              label: pulse.label,
              sourceUnitId: actorCu.unit.id,
              isCrit: false
            });
            affectedEnemyIds.push(enemyCu.unit.id);
            pulseOutcomes.push({
              kind: 'COLLATERAL_HIT',
              sourceLabel: passive.name,
              targetName: enemyCu.unit.name,
              damage: pulse.damage,
              damageType: pulse.damageType,
              targetHp: Math.max(0, enemyCu.currentHp - pulse.damage),
              targetMaxHp: enemyCu.unit.effectiveVitals.maxHp
            });
          }
        }
        if (pulseOutcomes.length > 0) {
          combatLogger.logPassive(state, {
            cu: actorCu,
            passiveName: passive.name,
            passiveId: passive.id,
            effects: pulseOutcomes,
            affectedUnitIds: [conduitCu.unit.id, ...affectedEnemyIds]
          });
        }
      }
    }

    // Execute effect if defined
    if (passive.effect) {
      const handler = defaultEffectRegistry.get(passive.effect.type);
      if (handler) {
        let effectTargetCu = extra?.targetCu ?? actorCu;
        if (passive.effect.targetScope === 'SELF') {
          effectTargetCu = actorCu;
        }

        const ctx: EffectContext = {
          state,
          actorCu,
          targetCu: effectTargetCu,
          targetCoord: extra?.targetCoord,
          ability: extra?.ability ?? ({
            id: passive.id,
            name: passive.name,
            description: passive.description,
            archetypeTag: 'FIGHTER',
            apCost: 0,
            range: 0,
            targetType: 'SELF',
            defenseTarget: 'NONE',
            damageType: 'NONE'
          } as Ability),
          hitOutcome: extra?.hitOutcome ?? 'SOLID_HIT',
          diceRoller
        };

        const result = handler.apply(passive.effect, ctx);
        if (result.events && result.events.length > 0) {
          events.push(...result.events);
        }
        if (result.effects && result.effects.length > 0) {
          combatLogger.logPassive(state, {
            cu: actorCu,
            passiveName: passive.name,
            passiveId: passive.id,
            effects: result.effects
          });
        }
      }
    }
  }

  return events;
}

/**
 * Pre-encounter initialization pass evaluated across all units before the battle starts.
 * Triggers BATTLE_START passives generically (e.g. Tactical Vanguard).
 */
export function applyPreEncounterSetup(state: CombatState): void {
  for (const cu of state.units.values()) {
    if (cu.isDefeated) continue;
    const events = triggerPassiveHook(state, cu, 'BATTLE_START');
    if (events.length > 0) {
      applyCombatEvents(state, events);
    }
  }
}

const MAX_INITIATIVE_ROLL = 20;

/**
 * Applies a best-effort anti-alpha-strike guardrail limiting consecutive opening turns
 * to Math.ceil(squadSize / 2) by boosting the opposing unit needing the smallest
 * roll increase (accounting for effective Speed), capped so initialInitiativeRoll <= 20.
 */
export function applyInitiativeGuardrail(state: CombatState, maxConsecutive?: number): void {
  const livingUnits = Array.from(state.units.values()).filter((cu) => !cu.isDefeated);
  const playerUnits = livingUnits.filter((cu) => cu.faction === 'PLAYER');
  const enemyUnits = livingUnits.filter((cu) => cu.faction === 'ENEMY');

  if (playerUnits.length === 0 || enemyUnits.length === 0) {
    return;
  }

  const squadSize = Math.max(playerUnits.length, enemyUnits.length);
  const limit = maxConsecutive ?? Math.ceil(squadSize / 2);

  const checkCount = limit + 1;
  const opening = predictTurnOrder(state, checkCount);
  if (opening.length < checkCount) {
    return;
  }

  const streakFaction = opening[0].faction;
  const isStreak = opening.slice(0, checkCount).every((entry) => entry.faction === streakFaction);

  if (isStreak) {
    const opposingFaction: Faction = streakFaction === 'PLAYER' ? 'ENEMY' : 'PLAYER';
    const streakingUnitId = opening[limit].unitId;
    const streakingCu = state.units.get(streakingUnitId);
    if (!streakingCu) return;

    const speedStreak = getEffectiveSpeed(streakingCu);
    const ticks = Math.max(
      1,
      Math.ceil((ACTION_ECONOMY_CONFIG.gaugeTurnThreshold - streakingCu.initiativeGauge) / speedStreak)
    );
    const streakFinalGauge = streakingCu.initiativeGauge + ticks * speedStreak;

    const scoredCandidates = (opposingFaction === 'PLAYER' ? playerUnits : enemyUnits)
      .map((cu) => {
        const speedOpp = getEffectiveSpeed(cu);
        const currentRoll = cu.initialInitiativeRoll ?? cu.initiativeGauge;
        const neededGauge = streakFinalGauge + 1 - ticks * speedOpp;
        const neededDelta = Math.max(0, neededGauge - cu.initiativeGauge);
        const maxAllowedDelta = Math.max(0, MAX_INITIATIVE_ROLL - currentRoll);
        const appliedDelta = Math.min(neededDelta, maxAllowedDelta);
        const shortfall = Math.max(0, neededDelta - maxAllowedDelta);
        return { cu, neededDelta, appliedDelta, shortfall };
      })
      .sort((a, b) => {
        if (a.shortfall !== b.shortfall) return a.shortfall - b.shortfall;
        if (a.neededDelta !== b.neededDelta) return a.neededDelta - b.neededDelta;
        return b.cu.initiativeGauge - a.cu.initiativeGauge;
      });

    if (scoredCandidates.length > 0) {
      const { cu: bestOpposing, appliedDelta } = scoredCandidates[0];
      if (appliedDelta > 0) {
        bestOpposing.initiativeGauge += appliedDelta;
        if (bestOpposing.initialInitiativeRoll !== undefined) {
          bestOpposing.initialInitiativeRoll += appliedDelta;
        }
      }
    }
  }
}

/**
 * Initializes a new combat state container with living units placed in the arena.
 */
export function createCombatState(
  arena: Arena,
  units: readonly Unit[],
  initialActiveUnitId?: string,
  loadoutProviders: LoadoutLookupProviders = defaultLoadoutProviders,
  objectives?: readonly EncounterObjective[],
  diceRoller: DiceRoller = defaultDiceRoller
): CombatState {
  const combatUnits = new Map<string, CombatUnit>();
  const shouldRollInitiative = !initialActiveUnitId;

  for (const unit of units) {
    const resolved = unit.loadout
      ? resolveUnitLoadout(unit, loadoutProviders)
      : undefined;

    const initialRoll = shouldRollInitiative ? diceRoller.rollD20() : undefined;
    const initialGauge = initialRoll ?? 0;

    combatUnits.set(unit.id, {
      unit,
      faction: unit.faction,
      currentHp: unit.effectiveVitals.maxHp,
      currentAp: 0,
      initiativeGauge: initialGauge,
      initialInitiativeRoll: initialRoll,
      isDefeated: false,
      inBattleXp: { fighter: 0, rogue: 0, mage: 0 },
      activeModifiers: [],
      activeConditions: [],
      abilityModifiers: unit.loadout?.abilityModifiers ? [...unit.loadout.abilityModifiers] : [],
      abilities: resolved?.combatAbilities ?? [],
      passives: resolved?.activePassives ?? [],
      facing: unit.faction === 'PLAYER' ? HEX_DIRECTIONS.EAST : HEX_DIRECTIONS.WEST
    });
  }

  const state: CombatState = {
    arena,
    units: combatUnits,
    activeUnitId: '',
    turnNumber: 0,
    combatLog: [],
    outcome: 'IN_PROGRESS',
    objectives,
    aiDecisionLog: [],
    partyXpPool: { fighter: 0, rogue: 0, mage: 0 },
    seed: diceRoller instanceof SeededDiceRoller ? diceRoller.seed : undefined
  };

  // Pre-encounter setup pass: seed initial state (e.g. +25 initiative for Tactical Vanguard)
  applyPreEncounterSetup(state);

  // Apply anti-alpha-strike guardrail if rolling initiative naturally
  if (shouldRollInitiative) {
    applyInitiativeGuardrail(state);
  }

  if (shouldRollInitiative) {
    const rollDetails: Array<{ unitName: string; unitId: string; roll: number; isPlayer: boolean; faction: Faction }> = [];
    for (const cu of combatUnits.values()) {
      if (cu.initialInitiativeRoll !== undefined) {
        const faction = cu.faction ?? cu.unit.faction ?? 'PLAYER';
        rollDetails.push({
          unitName: cu.unit.name,
          unitId: cu.unit.id,
          roll: cu.initialInitiativeRoll,
          isPlayer: faction === 'PLAYER',
          faction
        });
      }
    }
    // Sort descending so highest initiative (acting first) is listed first
    rollDetails.sort((a, b) => b.roll - a.roll);

    if (rollDetails.length > 0) {
      const rollSummaries = rollDetails.map((r) => `${r.unitName} (${r.roll})`);
      combatLogger.logInitiative(state, {
        rolls: rollDetails,
        message: `Combat begins! Initiative rolled: ${rollSummaries.join(', ')}`
      });
    }
  }

  if (initialActiveUnitId && combatUnits.has(initialActiveUnitId)) {
    state.activeUnitId = initialActiveUnitId;
    state.turnNumber = 1;
    const activeCu = combatUnits.get(initialActiveUnitId)!;
    activeCu.initiativeGauge = ACTION_ECONOMY_CONFIG.gaugeTurnThreshold;
    activeCu.currentAp = ACTION_ECONOMY_CONFIG.standardApPerTurn;
    onTurnStartPassives(activeCu);
  } else {
    advanceTurnClock(state);
  }

  state.outcome = evaluateEncounterOutcome(objectives, state);

  return state;
}


/**
 * Executes a move action (costs 1 AP).
 */
export function executeMove(
  state: CombatState,
  actorUnitId: string,
  destination: HexCoord
): void {
  const validation = canMove(state, actorUnitId, destination);
  if (!validation.valid) {
    throw new Error(`Illegal move action to (${destination.q}, ${destination.r}) for unit ${actorUnitId}: ${validation.reason}`);
  }

  const cu = requireCombatUnit(state, actorUnitId);
  const prevPos = state.arena.getUnitPosition(actorUnitId);
  const effectiveMove = getEffectiveMove(cu);
  const zocKeys = getBastionZocHexKeys(state, actorUnitId);
  const roughKeys = getRoughTerrainHexKeys(state);
  const concealedIds = getConcealedOpposingUnitIds(state, actorUnitId);
  const pathInfo = prevPos
    ? state.arena.findPath(prevPos, destination, effectiveMove, {
        terminalHexKeys: zocKeys,
        roughTerrainHexKeys: roughKeys,
        passableOccupiedUnitIds: concealedIds
      })
    : undefined;

  const fullPath = pathInfo && pathInfo.path.length > 0
    ? pathInfo.path
    : (prevPos ? [prevPos, destination] : [destination]);

  let currentCoord = prevPos ?? destination;
  let stepsTaken = 0;
  let accumulatedFallDamage = 0;
  let interrupted = false;

  for (let i = 1; i < fullPath.length; i++) {
    const prevStep = fullPath[i - 1];
    const nextStep = fullPath[i];

    // Pre-step occupancy guard: bumping directly into a secretly occupied STEALTH hex
    // pivots to face them, breaks their STEALTH ("Spotted!"), and halts without overlapping.
    const nextOccupantId = state.arena.getUnitAt(nextStep);
    if (nextOccupantId && nextOccupantId !== actorUnitId) {
      cu.facing = getDirectionBetween(prevStep, nextStep);
      revealStealthedUnitByBump(state, actorUnitId, nextOccupantId);
      interrupted = true;
      break;
    }

    cu.facing = getDirectionBetween(prevStep, nextStep);
    const dh = state.arena.getElevation(nextStep) - state.arena.getElevation(prevStep);
    accumulatedFallDamage += calculateRawFallDamage(dh);
    currentCoord = nextStep;
    stepsTaken++;

    const zocInterrupt = evaluateZoneOfControl(state, actorUnitId, currentCoord);
    if (zocInterrupt) {
      interrupted = true;
      combatLogger.logZoneOfControl(state, {
        haltedCu: cu,
        guardianCu: zocInterrupt
      });
      break;
    }

    const detected = evaluateFrontArcDetection(state, actorUnitId, currentCoord, cu.facing, 'MOVE');
    if (detected.length > 0) {
      interrupted = true;
      break;
    }
  }

  cu.hexesMovedThisTurn = (cu.hexesMovedThisTurn ?? 0) + stepsTaken;
  cu.currentAp -= 1;
  state.arena.setUnitPosition(actorUnitId, currentCoord);
  if (stepsTaken > 0) {
    clearZeroedInStacks(cu, true);
  }

  // If the path included a plunging ledge drop, apply direct unmitigated fall damage
  if (accumulatedFallDamage > 0) {
    const actualFallDamage = resolveFallDamage(cu, accumulatedFallDamage);
    if (actualFallDamage > 0) {
      const fallEvent: CombatEvent = {
        type: 'DAMAGE',
        targetUnitId: actorUnitId,
        amount: actualFallDamage,
        damageType: 'PHYSICAL',
        reason: 'FALL'
      };
      applyCombatEvents(state, [fallEvent], { claimed: true });

      combatLogger.logEnvironment(state, {
        cu,
        hazardName: 'Ledge Plunge',
        damage: actualFallDamage,
        detail: 'Direct Fall Impact Damage',
        message: `💥 ${cu.unit.name} plunged from a ledge and suffered ${actualFallDamage} direct Fall Impact Damage! (HP: ${cu.currentHp}/${cu.unit.effectiveVitals.maxHp})`
      });
    } else {
      const immunityPassive = cu.passives?.find((p) => p.immuneToFallDamage);
      const passiveName = immunityPassive?.name ?? 'Feline Grace';
      combatLogger.logPassive(state, {
        cu,
        passiveName,
        passiveId: immunityPassive?.id ?? 'feline_grace',
        effects: [{ kind: 'FALL', damage: 0, negated: true }],
        message: `🐾 ${cu.unit.name} plunged from a ledge safely with Fall Damage Immunity!`
      });
    }
  }

  // Trigger ON_MOVE passives (e.g. Elusive Stride) generically
  const moveEvents = triggerPassiveHook(state, cu, 'ON_MOVE');
  if (moveEvents.length > 0) {
    applyCombatEvents(state, moveEvents);
  }

  const isConcealedMove = isUnitConcealedFromPlayer(cu);
  if (interrupted) {
    combatLogger.logMove(state, {
      cu,
      destination: currentCoord,
      remainingAp: cu.currentAp,
      actionId: 'move_interrupted',
      concealed: isConcealedMove,
      message: isConcealedMove
        ? `${cu.unit.name} shifted unseen and halted. [Remaining AP: ${cu.currentAp}]`
        : `${cu.unit.name} moved to (${currentCoord.q}, ${currentCoord.r}) and was interrupted by spotting a hidden enemy! [Remaining AP: ${cu.currentAp}]`
    });
  } else {
    combatLogger.logMove(state, {
      cu,
      destination: currentCoord,
      remainingAp: cu.currentAp,
      concealed: isConcealedMove
    });
  }
}

/**
 * Sets the active unit's directional facing orientation (costs 0 AP).
 * Must be executed during the actor's active turn.
 */
export function executeSetFacing(
  state: CombatState,
  actorUnitId: string,
  facing: HexDirection
): void {
  if (state.activeUnitId !== actorUnitId) {
    throw new Error(
      `Cannot set facing for unit ${actorUnitId}: not active unit (active: ${state.activeUnitId})`
    );
  }
  if (facing < 0 || facing > 5 || !Number.isInteger(facing)) {
    throw new Error(`Invalid hex facing direction: ${facing}. Must be integer between 0 and 5.`);
  }

  const cu = requireCombatUnit(state, actorUnitId);
  cu.facing = facing;
}


export { applyCombatEvents };
export type { ApplyCombatEventsOptions };

export { isFlankOrRear } from './flanking';

/**
 * Executes and commits the POST_ACTION lifecycle phase once for an action.
 */
function runPostActionPhase(
  state: CombatState,
  ctx: EffectContext
): { readonly events: readonly CombatEvent[]; readonly effects: readonly EffectOutcome[] } {
  const res = executeAbilityEffects(
    ctx.ability,
    ctx,
    defaultEffectRegistry,
    (e) => getEffectTiming(e) === 'POST_ACTION' && isDispatchableEffect(e)
  );
  if (res.events.length > 0) {
    applyCombatEvents(state, res.events, { claimed: true });
  }
  return {
    events: res.events,
    effects: res.effects ?? []
  };
}

/**
 * Executes launch-turn self-scoped phases on battlefield zone abilities
 * (unconditional ON_RESOLVE self-buffs strictly before POST_ACTION effects).
 */
function runLaunchSelfPhases(
  state: CombatState,
  actorCu: CombatUnit,
  effectiveAbility: Ability,
  targetCoord: HexCoord,
  diceRoller: DiceRoller
): { readonly events: readonly CombatEvent[]; readonly effects: readonly EffectOutcome[] } {
  const baseCtx: EffectContext = {
    state,
    actorCu,
    targetCu: actorCu,
    targetCoord,
    ability: effectiveAbility,
    hitOutcome: 'SOLID_HIT',
    diceRoller
  };

  const onResolveRes = executeAbilityEffects(
    effectiveAbility,
    baseCtx,
    defaultEffectRegistry,
    (e) =>
      getEffectTiming(e) === 'ON_RESOLVE' &&
      isDispatchableEffect(e) &&
      isSelfScopedEffect(e) &&
      resolveApplyOn(e) === 'ALWAYS'
  );
  if (onResolveRes.events.length > 0) {
    applyCombatEvents(state, onResolveRes.events, { claimed: true });
  }

  const postRes = runPostActionPhase(state, baseCtx);

  return {
    events: [...onResolveRes.events, ...postRes.events],
    effects: [...(onResolveRes.effects ?? []), ...postRes.effects]
  };
}

interface SplashHitEntry {
  readonly cu: CombatUnit;
  readonly outcome: HitOutcome;
  readonly coord: HexCoord;
  readonly damageDealt: number;
  readonly damageType: 'PHYSICAL' | 'MAGICAL';
  readonly defenseTarget: number;
  outcomeIndex?: number;
}

interface ActionTargetInput {
  readonly coord?: HexCoord;
  readonly targetUnitId?: string;
}

/**
 * Applies ability AP/HP costs, cooldowns, ephemeral modifier consumption,
 * actor facing update, and in-battle archetype XP awards.
 */
function applyAbilityActionCostsAndXp(
  state: CombatState,
  actorUnitId: string,
  actorCu: CombatUnit,
  effectiveAbility: EffectiveAbility,
  actorCoord: HexCoord | undefined,
  targetCoord: HexCoord | undefined
): AbilityPresentationSnapshot['awardedXp'] {
  actorCu.currentAp -= effectiveAbility.apCost;

  // Deduct HP cost if specified (e.g. Blood Frenzy self-sacrifice); defeat unit if HP reaches 0
  if (effectiveAbility.hpCost && effectiveAbility.hpCost > 0) {
    actorCu.currentHp = Math.max(0, actorCu.currentHp - effectiveAbility.hpCost);
    if (actorCu.currentHp === 0) {
      actorCu.isDefeated = true;
      state.arena.removeUnit(actorUnitId);
      purgeConditionsFromDefeatedSource(state, actorUnitId);
    }
  }

  // Track oncePerTurn
  if (effectiveAbility.oncePerTurn) {
    (actorCu.abilitiesUsedThisTurn ??= []).push(effectiveAbility.id);
  }

  // Consume ephemeral modifiers that applied to this ability
  if (effectiveAbility.appliedModifierIds.length > 0) {
    actorCu.abilityModifiers = (actorCu.abilityModifiers ?? []).filter(
      (m) => !(m.consumesOnUse && effectiveAbility.appliedModifierIds.includes(m.id))
    );
  }

  // Turn actor to face target
  if (actorCoord && targetCoord && !hexEquals(actorCoord, targetCoord)) {
    actorCu.facing = getDirectionBetween(actorCoord, targetCoord);
  }

  // Award In-Battle Archetype XP to every actor's inBattleXp, and aggregate PLAYER actions into partyXpPool
  const trueFaction: Faction = actorCu.originalFaction ?? actorCu.unit.faction ?? actorCu.faction ?? 'PLAYER';
  const isPlayer = trueFaction === 'PLAYER';
  const xpEarned = Math.max(1, effectiveAbility.apCost ?? 1);
  if (effectiveAbility.archetypeTag === 'FIGHTER') {
    actorCu.inBattleXp.fighter += xpEarned;
    if (isPlayer) {
      state.partyXpPool = {
        ...state.partyXpPool,
        fighter: state.partyXpPool.fighter + xpEarned
      };
    }
    return { archetype: 'FIGHTER', amount: xpEarned, isPlayer };
  } else if (effectiveAbility.archetypeTag === 'ROGUE') {
    actorCu.inBattleXp.rogue += xpEarned;
    if (isPlayer) {
      state.partyXpPool = {
        ...state.partyXpPool,
        rogue: state.partyXpPool.rogue + xpEarned
      };
    }
    return { archetype: 'ROGUE', amount: xpEarned, isPlayer };
  } else if (effectiveAbility.archetypeTag === 'MAGE') {
    actorCu.inBattleXp.mage += xpEarned;
    if (isPlayer) {
      state.partyXpPool = {
        ...state.partyXpPool,
        mage: state.partyXpPool.mage + xpEarned
      };
    }
    return { archetype: 'MAGE', amount: xpEarned, isPlayer };
  }
  return undefined;
}

/**
 * ZONE_DEPLOY phase: resolves battlefield zone deployments (Delayed Bombardment & Shrapnel Rubble).
 */
function resolveZoneDeployPhase(
  state: CombatState,
  actorUnitId: string,
  actorCu: CombatUnit,
  effectiveAbility: EffectiveAbility,
  actorCoord: HexCoord | undefined,
  targetCoord: HexCoord | undefined,
  diceRoller: DiceRoller
): AbilityResolution | null {
  const delayedBombardmentEffect = effectiveAbility.effects?.find((e) => e.type === 'DELAYED_BOMBARDMENT');
  if (delayedBombardmentEffect && targetCoord) {
    const blastRadius = effectiveAbility.aoeRadius ?? 1;
    const affectedHexes = getHexesInRange(targetCoord, blastRadius).filter((c) => state.arena.hasTile(c));
    const damageProfile = delayedBombardmentEffect.damageProfile ?? { count: 2, sides: 8, modifierAttribute: 'force' };
    const bombardmentId = `bombard_${actorUnitId}_${state.turnNumber}_${(state.pendingBombardments?.length ?? 0) + 1}`;
    const onHitEffects = (effectiveAbility.effects ?? []).filter((e) => {
      const meta = getEffectMetadata(e.type);
      if (getEffectTiming(e) !== 'ON_RESOLVE') return false;
      if (meta.role !== 'RESOLUTION' && meta.role !== 'ROLL_MODIFIER') return false;
      return !(isSelfScopedEffect(e) && resolveApplyOn(e) === 'ALWAYS');
    });

    state.pendingBombardments = [
      ...(state.pendingBombardments ?? []),
      {
        id: bombardmentId,
        sourceUnitId: actorUnitId,
        sourceUnitName: actorCu.unit.name,
        sourceFaction: actorCu.faction,
        abilityId: effectiveAbility.id,
        abilityName: effectiveAbility.name,
        centerCoord: { q: targetCoord.q, r: targetCoord.r },
        hexCoords: affectedHexes.map((c) => ({ q: c.q, r: c.r })),
        ...(actorCoord ? { snapshotOriginCoord: { q: actorCoord.q, r: actorCoord.r } } : {}),
        damageProfile,
        ...(delayedBombardmentEffect.flatDamage !== undefined ? { flatDamage: delayedBombardmentEffect.flatDamage } : {}),
        damageType: effectiveAbility.damageType === 'MAGICAL' ? 'MAGICAL' : 'PHYSICAL',
        defenseTarget: effectiveAbility.defenseTarget !== 'NONE' ? effectiveAbility.defenseTarget : 'EVASION',
        ...(effectiveAbility.attackRollBonus !== undefined ? { attackRollBonus: effectiveAbility.attackRollBonus } : {}),
        ...(onHitEffects.length > 0 ? { onHitEffects } : {}),
        attackModifierAttribute: effectiveAbility.attackModifierAttribute ?? 'finesse',
        snapshotFinesse: actorCu.unit.baseAttributes.finesse,
        snapshotForce: actorCu.unit.baseAttributes.force,
        snapshotFocus: actorCu.unit.baseAttributes.focus,
        snapshotZeroedInStacks: actorCu.zeroedInStacks ?? 0
      }
    ];

    // Execute launch-turn unconditional SELF ON_RESOLVE buffs strictly before POST_ACTION effects
    const launchSelfRes = runLaunchSelfPhases(state, actorCu, effectiveAbility, targetCoord, diceRoller);
    const launchExtraText = formatEffectOutcomes(launchSelfRes.effects);

    combatLogger.logUtility(state, {
      actorCu,
      ability: effectiveAbility,
      targetName: `hex (${targetCoord.q}, ${targetCoord.r})`,
      effects: [
        {
          kind: 'CONTEXT',
          context: 'ELEVATION',
          label: 'Barrage Marked',
          detail: `${affectedHexes.length} hexes targeted for detonation next turn`
        },
        ...(launchSelfRes.effects ?? [])
      ],
      message: `${actorCu.unit.name} launched ${effectiveAbility.name} at (${targetCoord.q}, ${targetCoord.r}) — ${affectedHexes.length} hexes marked for detonation next turn!${launchExtraText ? ` ${launchExtraText}` : ''}`
    });

    return {
      type: 'SUPPORT',
      targetUnitIds: [],
      events: launchSelfRes.events
    };
  }

  const shrapnelRubbleEffect = effectiveAbility.effects?.find((e) => e.type === 'SHRAPNEL_RUBBLE');
  if (shrapnelRubbleEffect && targetCoord) {
    const blastRadius = effectiveAbility.aoeRadius ?? 1;
    const affectedHexes = getHexesInRange(targetCoord, blastRadius).filter((c) => state.arena.hasTile(c));
    const revealedUnitIds: string[] = [];
    const revealedNames: string[] = [];

    for (const hex of affectedHexes) {
      const occId = state.arena.getUnitAt(hex);
      if (!occId) continue;
      const occCu = state.units.get(occId);
      if (occCu && !occCu.isDefeated && occCu.activeConditions?.some((c) => c.type === 'STEALTH')) {
        occCu.activeConditions = occCu.activeConditions.filter((c) => c.type !== 'STEALTH');
        revealedUnitIds.push(occCu.unit.id);
        revealedNames.push(occCu.unit.name);
      }
    }

    const hazardId = `rubble_${actorUnitId}_${state.turnNumber}_${(state.hexHazards?.length ?? 0) + 1}`;
    const durationTurns = shrapnelRubbleEffect.durationTurns ?? 2;
    const extraMoveCost = shrapnelRubbleEffect.magnitude ?? 2;

    state.hexHazards = [
      ...(state.hexHazards ?? []),
      {
        id: hazardId,
        type: 'SHRAPNEL_RUBBLE',
        sourceUnitId: actorUnitId,
        sourceFaction: actorCu.faction,
        hexCoords: affectedHexes.map((c) => ({ q: c.q, r: c.r })),
        durationTurns,
        extraMoveCost
      }
    ];

    // Execute launch-turn unconditional SELF ON_RESOLVE buffs strictly before POST_ACTION effects
    const launchSelfRes = runLaunchSelfPhases(state, actorCu, effectiveAbility, targetCoord, diceRoller);
    const launchExtraText = formatEffectOutcomes(launchSelfRes.effects);

    const revealClause =
      revealedNames.length > 0 ? ` Revealed ${revealedNames.join(', ')} from Stealth!` : '';

    combatLogger.logUtility(state, {
      actorCu,
      ability: effectiveAbility,
      targetName: `hex (${targetCoord.q}, ${targetCoord.r})`,
      affectedUnitIds: revealedUnitIds.length > 0 ? revealedUnitIds : undefined,
      effects: [
        {
          kind: 'MODIFIER',
          label: 'Shrapnel Rubble',
          entries: [{ stat: 'Move Cost', value: `+${extraMoveCost} MP` }],
          durationTurns,
          ...(revealedNames.length > 0 ? { note: `Revealed: ${revealedNames.join(', ')}` } : {})
        },
        ...(launchSelfRes.effects ?? [])
      ],
      message: `${actorCu.unit.name} deployed ${effectiveAbility.name} at (${targetCoord.q}, ${targetCoord.r}), blanketing ${affectedHexes.length} hexes in rough terrain (+${extraMoveCost} MP, ${durationTurns} turns).${revealClause}${launchExtraText ? ` ${launchExtraText}` : ''}`
    });

    return {
      type: 'SUPPORT',
      targetUnitIds: revealedUnitIds,
      events: launchSelfRes.events
    };
  }

  return null;
}

/**
 * Resolves uncontested non-damaging support / buff / utility abilities (AoE aura or single target).
 */
function resolveSupportAbilityPhase(
  state: CombatState,
  actorUnitId: string,
  actorCu: CombatUnit,
  effectiveAbility: EffectiveAbility,
  actorCoord: HexCoord | undefined,
  target: ActionTargetInput | undefined,
  diceRoller: DiceRoller
): AbilityResolution | null {
  if (
    effectiveAbility.damageType !== 'NONE' ||
    (effectiveAbility.defenseTarget !== 'NONE' && Boolean(effectiveAbility.defenseTarget))
  ) {
    return null;
  }

  // AoE aura / blast resolution (friendly buffs or hostile utility/displacement)
  if (effectiveAbility.aoeRadius && effectiveAbility.aoeRadius > 0) {
    const centerCoord =
      target?.coord ??
      (target?.targetUnitId
        ? state.arena.getUnitPosition(target.targetUnitId)
        : actorCoord);

    const affectedHexes = centerCoord
      ? getHexesInRange(centerCoord, effectiveAbility.aoeRadius)
      : [];

    const primaryTargetId = target?.targetUnitId;
    const primaryTargetCu = primaryTargetId ? state.units.get(primaryTargetId) : undefined;
    const isFriendlyTargeting =
      effectiveAbility.targetType === 'SELF' ||
      effectiveAbility.targetType === 'ALLY' ||
      (primaryTargetCu ? primaryTargetCu.faction === actorCu.faction : false);

    const targetCus: CombatUnit[] = [];

    // If friendly AoE aura centered on self (e.g. Lead the Charge), include actor
    if (effectiveAbility.targetType === 'SELF' && actorCoord) {
      targetCus.push(actorCu);
    }

    for (const hex of affectedHexes) {
      const unitIdAtHex = state.arena.getUnitAt(hex);
      if (unitIdAtHex && (unitIdAtHex !== actorUnitId || isFriendlyTargeting)) {
        const cu = state.units.get(unitIdAtHex);
        if (cu && !cu.isDefeated) {
          const matchesAlignment = isFriendlyTargeting
            ? (!actorCu.faction || !cu.faction || actorCu.faction === cu.faction)
            : (!actorCu.faction || !cu.faction || actorCu.faction !== cu.faction);

          if (matchesAlignment && !targetCus.some((t) => t.unit.id === cu.unit.id)) {
            targetCus.push(cu);
          }
        }
      }
    }

    const allEvents: CombatEvent[] = [];
    const combinedEffects: EffectOutcome[] = [];
    const seenEffectKeys = new Set<string>();
    const pushUniqueEffects = (outcomes?: readonly EffectOutcome[]) => {
      for (const outcome of outcomes ?? []) {
        const key = JSON.stringify(outcome);
        if (!seenEffectKeys.has(key)) {
          seenEffectKeys.add(key);
          combinedEffects.push(outcome);
        }
      }
    };

    // Target-scoped ON_RESOLVE effects per affected unit
    for (const tCu of targetCus) {
      const effResult = executeAbilityEffects(
        effectiveAbility,
        {
          state,
          actorCu,
          targetCu: tCu,
          targetCoord: centerCoord,
          ability: effectiveAbility,
          hitOutcome: 'SOLID_HIT',
          diceRoller
        },
        defaultEffectRegistry,
        (e) =>
          getEffectTiming(e) === 'ON_RESOLVE' &&
          isDispatchableEffect(e) &&
          !isSelfScopedEffect(e) &&
          !isPrimaryTargetOnlyEffect(e)
      );
      if (effResult.events.length > 0) {
        allEvents.push(...effResult.events);
        applyCombatEvents(state, effResult.events, { claimed: true });
      }
      pushUniqueEffects(effResult.effects);
    }

    // Self-scoped ON_RESOLVE effects once per action
    const selfOnResolve = executeAbilityEffects(
      effectiveAbility,
      {
        state,
        actorCu,
        targetCu: actorCu,
        targetCoord: centerCoord,
        ability: effectiveAbility,
        hitOutcome: 'SOLID_HIT',
        diceRoller
      },
      defaultEffectRegistry,
      (e) =>
        getEffectTiming(e) === 'ON_RESOLVE' &&
        isDispatchableEffect(e) &&
        isSelfScopedEffect(e)
    );
    if (selfOnResolve.events.length > 0) {
      allEvents.push(...selfOnResolve.events);
      applyCombatEvents(state, selfOnResolve.events, { claimed: true });
    }
    pushUniqueEffects(selfOnResolve.effects);

    // POST_ACTION effects once after resolution
    const postRes = runPostActionPhase(state, {
      state,
      actorCu,
      targetCu: actorCu,
      targetCoord: centerCoord,
      ability: effectiveAbility,
      hitOutcome: 'SOLID_HIT',
      diceRoller
    });
    allEvents.push(...postRes.events);
    pushUniqueEffects(postRes.effects);

    state.outcome = evaluateEncounterOutcome(state.objectives, state);

    const externalTargets = targetCus.filter((c) => c.unit.id !== actorCu.unit.id);
    const targetClause =
      externalTargets.length > 0
        ? ` on ${externalTargets.map((c) => c.unit.name).join(', ')}`
        : '';

    const aoeDamageEvents = allEvents.filter(
      (e): e is Extract<CombatEvent, { type: 'DAMAGE' }> => e.type === 'DAMAGE'
    );
    const totalAoeDamage = aoeDamageEvents.reduce((acc, d) => acc + d.amount, 0);
    const isAoeHostile = !isFriendlyTargeting || totalAoeDamage > 0;
    const combinedEffectsText = formatEffectOutcomes(combinedEffects);

    if (isAoeHostile) {
      combatLogger.logUtility(state, {
        actorCu,
        ability: effectiveAbility,
        damageTotal: totalAoeDamage > 0 ? String(totalAoeDamage) : undefined,
        effects: combinedEffects.length > 0 ? combinedEffects : undefined,
        affectedUnitIds: targetCus.map((c) => c.unit.id),
        message: `${actorCu.unit.name} used ${effectiveAbility.name}${targetClause}.${combinedEffectsText ? ` ${combinedEffectsText}` : ''}`
      });
    } else {
      combatLogger.logBuff(state, {
        actorCu,
        ability: effectiveAbility,
        effects: combinedEffects.length > 0 ? combinedEffects : undefined,
        message: `${actorCu.unit.name} used ${effectiveAbility.name}${targetClause}.${combinedEffectsText ? ` ${combinedEffectsText}` : ''}`
      });
    }

    return {
      type: 'SUPPORT',
      targetUnitIds: targetCus.map((c) => c.unit.id),
      events: allEvents
    };
  }

  // Single-target Buff / Support
  const targetId = target?.targetUnitId ?? actorUnitId;
  const targetCu = requireCombatUnit(state, targetId);

  const effectResult = executeAbilityEffects(
    effectiveAbility,
    {
      state,
      actorCu,
      targetCu,
      targetCoord: target?.coord,
      ability: effectiveAbility,
      hitOutcome: 'SOLID_HIT',
      diceRoller
    },
    defaultEffectRegistry,
    (e) => getEffectTiming(e) === 'ON_RESOLVE' && isDispatchableEffect(e)
  );

  applyCombatEvents(state, effectResult.events, { claimed: true });

  const postActionResult = runPostActionPhase(state, {
    state,
    actorCu,
    targetCu,
    targetCoord: target?.coord,
    ability: effectiveAbility,
    hitOutcome: 'SOLID_HIT',
    diceRoller
  });

  const combinedSingleEvents = [...effectResult.events, ...postActionResult.events];
  const combinedSingleEffects: EffectOutcome[] = [
    ...(effectResult.effects ?? []),
    ...(postActionResult.effects ?? [])
  ];

  state.outcome = evaluateEncounterOutcome(state.objectives, state);

  const statusEvent = combinedSingleEvents.find(
    (e): e is Extract<CombatEvent, { type: 'STATUS_APPLIED' }> => e.type === 'STATUS_APPLIED'
  );
  const appliedModifier = statusEvent?.modifier ?? {
    stat: 'armor',
    value: 0,
    durationTurns: 0
  };

  const isSelfTarget = targetCu.unit.id === actorCu.unit.id;
  const isFriendlyTargeting =
    effectiveAbility.targetType === 'SELF' ||
    effectiveAbility.targetType === 'ALLY' ||
    (isSelfTarget ? true : (actorCu.faction && targetCu.faction ? actorCu.faction === targetCu.faction : false));

  const damageEvents = combinedSingleEvents.filter(
    (e): e is Extract<CombatEvent, { type: 'DAMAGE' }> => e.type === 'DAMAGE'
  );
  const totalDamage = damageEvents.reduce((acc, d) => acc + d.amount, 0);
  const isHostile = !isFriendlyTargeting || totalDamage > 0;
  const effectSummaryText = formatEffectOutcomes(combinedSingleEffects);

  const targetClause = isSelfTarget ? '' : ` on ${targetCu.unit.name}`;
  if (isHostile) {
    combatLogger.logUtility(state, {
      actorCu,
      ability: effectiveAbility,
      targetCu: isSelfTarget ? undefined : targetCu,
      damageTotal: totalDamage > 0 ? String(totalDamage) : undefined,
      targetHp: totalDamage > 0 ? targetCu.currentHp : undefined,
      targetMaxHp: totalDamage > 0 ? targetCu.unit.effectiveVitals.maxHp : undefined,
      effects: combinedSingleEffects.length > 0 ? combinedSingleEffects : undefined,
      affectedUnitIds: isSelfTarget ? [actorCu.unit.id] : [actorCu.unit.id, targetCu.unit.id],
      message: `${actorCu.unit.name} used ${effectiveAbility.name}${targetClause}.${effectSummaryText ? ` ${effectSummaryText}` : ''}`
    });
  } else {
    combatLogger.logBuff(state, {
      actorCu,
      ability: effectiveAbility,
      targetCu: isSelfTarget ? undefined : targetCu,
      effects: combinedSingleEffects.length > 0 ? combinedSingleEffects : undefined,
      message: `${actorCu.unit.name} used ${effectiveAbility.name}${targetClause}.${effectSummaryText ? ` ${effectSummaryText}` : ''}`
    });
  }

  return {
    type: 'BUFF',
    targetUnitId: targetId,
    modifierApplied: appliedModifier,
    events: combinedSingleEvents
  };
}

interface PreActionPhaseResult {
  readonly attackOriginCoord: HexCoord | undefined;
  readonly events: CombatEvent[];
  readonly hasAerialVault: boolean;
}

/**
 * PRE_ACTION phase: resolves pre-roll positioning effects (RUSH_CHARGE, AERIAL_VAULT).
 */
function resolvePreActionPhase(
  state: CombatState,
  actorUnitId: string,
  actorCu: CombatUnit,
  effectiveAbility: EffectiveAbility,
  actorCoord: HexCoord | undefined,
  targetCu: CombatUnit | undefined
): PreActionPhaseResult {
  const events: CombatEvent[] = [];
  let attackOriginCoord = actorCoord;

  // PRE_ACTION: RUSH_CHARGE straight-line dash into contact
  const rushEffect = effectiveAbility.effects?.find(
    (e) => getEffectTiming(e) === 'PRE_ACTION' && e.type === 'RUSH_CHARGE'
  );
  if (rushEffect && targetCu) {
    const actorPos = state.arena.getUnitPosition(actorUnitId);
    const targetPos = state.arena.getUnitPosition(targetCu.unit.id);
    if (actorPos && targetPos) {
      const line = getHexLine(actorPos, targetPos);
      if (line.length >= 3) {
        const destHex = line[line.length - 2];
        state.arena.setUnitPosition(actorUnitId, destHex);
        clearZeroedInStacks(actorCu, true);
        attackOriginCoord = destHex;
        const chargeDist = hexDistance(actorPos, destHex);
        actorCu.hexesMovedThisTurn = (actorCu.hexesMovedThisTurn ?? 0) + chargeDist;
        actorCu.facing = getDirectionBetween(destHex, targetPos);
        const rushLabel = resolveEffectShout(rushEffect.shout, 'actor');
        events.push({
          type: 'DISPLACEMENT',
          unitId: actorUnitId,
          fromCoord: actorPos,
          toCoord: destHex,
          kind: 'CHARGE',
          ...(rushLabel !== undefined ? { label: rushLabel } : {})
        });
      }
    }
  }

  // PRE_ACTION: AERIAL_VAULT leap to rear arc (Far Hex) or Near Hex fallback
  const vaultEffect = effectiveAbility.effects?.find(
    (e) => getEffectTiming(e) === 'PRE_ACTION' && e.type === 'AERIAL_VAULT'
  );
  if (vaultEffect && targetCu) {
    const actorPos = state.arena.getUnitPosition(actorUnitId);
    const targetPos = state.arena.getUnitPosition(targetCu.unit.id);
    if (actorPos && targetPos) {
      const landingHex = resolveAerialVaultLandingHex(state, actorPos, targetPos);
      if (landingHex) {
        state.arena.setUnitPosition(actorUnitId, landingHex);
        clearZeroedInStacks(actorCu, true);
        attackOriginCoord = landingHex;
        const vaultDist = hexDistance(actorPos, landingHex);
        actorCu.hexesMovedThisTurn = (actorCu.hexesMovedThisTurn ?? 0) + vaultDist;
        actorCu.facing = getDirectionBetween(landingHex, targetPos);
        const vaultLabel = resolveEffectShout(vaultEffect.shout, 'actor');
        events.push({
          type: 'DISPLACEMENT',
          unitId: actorUnitId,
          fromCoord: actorPos,
          toCoord: landingHex,
          kind: 'CHARGE',
          ...(vaultLabel !== undefined ? { label: vaultLabel } : {})
        });
      }
    }
  }

  return {
    attackOriginCoord,
    events,
    hasAerialVault: Boolean(vaultEffect)
  };
}

interface PrimaryAttackPhaseResult {
  readonly rollResult: AttackRollResult;
  readonly damageResult: DamageResult;
  readonly elevMod: ElevationAttackModifierResult;
  readonly auraEval: { readonly attackRollPenalty: number; readonly sourceAuraNames: readonly string[] };
  readonly distributiveEffect: AbilityEffect | undefined;
  readonly distributiveMode: 'ISOLATED' | 'CLUSTERED' | undefined;
  readonly strikeBreakdowns?: readonly StrikeBreakdownEntry[];
  readonly comboOutcomes?: readonly EffectOutcome[];
  readonly appliedEventsCursor?: number;
}

function buildMultiStrikeDamageOverride(
  baseDmgEff: AbilityEffect | undefined,
  includeOnceShardBonus: boolean,
  isolatedFlatDamage?: number
): AbilityEffect | undefined {
  if (!baseDmgEff) return undefined;
  const stripFlat = !includeOnceShardBonus ? (baseDmgEff.shardFlatDamage ?? 0) : 0;
  const stripDice = !includeOnceShardBonus ? (baseDmgEff.shardExtraDiceCount ?? 0) : 0;
  const extraIsolated = isolatedFlatDamage ?? 0;

  if (stripFlat === 0 && stripDice === 0 && extraIsolated === 0) {
    return undefined;
  }

  return {
    ...baseDmgEff,
    ...(baseDmgEff.damageProfile && stripDice > 0
      ? {
          damageProfile: {
            ...baseDmgEff.damageProfile,
            count: Math.max(1, baseDmgEff.damageProfile.count - stripDice)
          }
        }
      : {}),
    flatDamage: (baseDmgEff.flatDamage ?? 0) - stripFlat + extraIsolated
  };
}

function applyComboHitRecording(
  state: CombatState,
  actorCu: CombatUnit,
  targetCu: CombatUnit,
  effectiveAbility: EffectiveAbility,
  hitOutcome: HitOutcome,
  events: CombatEvent[],
  comboOutcomes: EffectOutcome[]
): { readonly stacks: number; readonly triggeredStagger: boolean } {
  const record = recordConsecutiveHitAndEvaluateThreshold(
    actorCu,
    targetCu,
    effectiveAbility,
    hitOutcome
  );
  let triggeredStagger = false;

  for (const trig of record.triggeredConditions) {
    const condEvent: CombatEvent = {
      type: 'CONDITION_APPLIED',
      targetUnitId: targetCu.unit.id,
      condition: {
        type: trig.conditionType,
        durationTurns: trig.durationTurns,
        sourceUnitId: actorCu.unit.id
      },
      sourceFaction: actorCu.faction
    };
    applyCombatEvents(state, [condEvent], { claimed: true });
    events.push(condEvent);
    comboOutcomes.push({
      kind: 'CONDITION',
      condition: trig.conditionType,
      durationTurns: trig.durationTurns,
      sourceName: actorCu.unit.name,
      targetName: targetCu.unit.name
    });
    if (trig.conditionType === 'STAGGERED') {
      triggeredStagger = true;
    }
  }

  return { stacks: record.stacks, triggeredStagger };
}

/**
 * Updates declarative `abilityCycle` passive state once per resolved action and applies
 * any triggered climax reward (Initiative boost, temporary stat modifiers, and structured log outcomes).
 */
function applyAbilityCycleRecording(
  state: CombatState,
  actorCu: CombatUnit,
  effectiveAbility: EffectiveAbility,
  hitOutcome: HitOutcome,
  anyTargetConnected: boolean,
  events: CombatEvent[],
  outcomes: EffectOutcome[]
): void {
  const result = applyAbilityCyclePostAction(
    actorCu,
    effectiveAbility,
    hitOutcome,
    anyTargetConnected
  );
  if (!result.triggeredClimax || !result.climax || actorCu.isDefeated || actorCu.currentHp <= 0) {
    return;
  }

  const climax = result.climax;
  const climaxEvents: CombatEvent[] = [];
  const label = climax.name ?? result.passive?.name ?? 'Cycle Climax';

  if (climax.initiativeBoost && climax.initiativeBoost !== 0) {
    climaxEvents.push({
      type: 'INITIATIVE_DELTA',
      targetUnitId: actorCu.unit.id,
      delta: climax.initiativeBoost,
      label: climax.shout ?? `${label.toUpperCase()}!`
    });
    outcomes.push({
      kind: 'INITIATIVE',
      direction: climax.initiativeBoost > 0 ? 'BOOST' : 'DELAY',
      amount: Math.abs(climax.initiativeBoost)
    });
  }

  if (climax.statModifiers) {
    const durationTurns = climax.durationTurns ?? 1;
    const entries: { stat: string; value: number }[] = [];
    for (const [statKey, value] of Object.entries(climax.statModifiers)) {
      if (typeof value !== 'number' || value === 0) continue;
      climaxEvents.push({
        type: 'STATUS_APPLIED',
        targetUnitId: actorCu.unit.id,
        modifier: {
          stat: statKey as ModifiableCombatStat,
          value,
          durationTurns
        }
      });
      const statLabel = statKey.charAt(0).toUpperCase() + statKey.slice(1);
      entries.push({ stat: statLabel, value });
    }
    if (entries.length > 0) {
      outcomes.push({
        kind: 'MODIFIER',
        label,
        entries,
        durationTurns
      });
    }
  }

  if (climaxEvents.length > 0) {
    applyCombatEvents(state, climaxEvents, { claimed: true });
    events.push(...climaxEvents);
  }
}

/**
 * PRIMARY_ATTACK phase: evaluates conditional/passive/aura/elevation modifiers,
 * resolves the primary or ground attack roll (supporting multi-strike `strikeCount > 1`),
 * consumes EXPOSED, and rolls primary damage.
 */
function resolvePrimaryAttackPhase(
  state: CombatState,
  actorUnitId: string,
  actorCu: CombatUnit,
  targetCu: CombatUnit | undefined,
  effectiveAbility: EffectiveAbility,
  attackOriginCoord: HexCoord | undefined,
  targetCoord: HexCoord | undefined,
  diceRoller: DiceRoller,
  events: CombatEvent[]
): PrimaryAttackPhaseResult {
  // Tactical condition evaluation (e.g. Sneak Attack)
  let baseConditionalAdvantage: RollAdvantage = 'NORMAL';
  let bonusDamageProfile = undefined;
  let conditionalRollBonus = 0;

  const flankEffect = effectiveAbility.effects?.find((e) => e.condition === 'FLANK_OR_REAR');
  if (flankEffect && targetCu) {
    const isFlanked = isFlankOrRear(state, actorUnitId, targetCu.unit.id);
    if (isFlanked) {
      if (Boolean(flankEffect.grantsAdvantage)) {
        baseConditionalAdvantage = 'ADVANTAGE';
      }
      if (flankEffect.attackRollBonus) {
        conditionalRollBonus += flankEffect.attackRollBonus;
      }
      bonusDamageProfile = flankEffect.bonusDamage;
    }
  }

  const challengedEffect = effectiveAbility.effects?.find((e) => e.condition === 'TARGET_CHALLENGED');
  if (challengedEffect && targetCu) {
    const isTargetChallenged = targetCu.activeConditions?.some((c) => c.type === 'CHALLENGED');
    if (isTargetChallenged) {
      if (Boolean(challengedEffect.grantsAdvantage)) {
        baseConditionalAdvantage = 'ADVANTAGE';
      }
      if (challengedEffect.attackRollBonus) {
        conditionalRollBonus += challengedEffect.attackRollBonus;
      }
      bonusDamageProfile = challengedEffect.bonusDamage;
    }
  }

  const distributiveEffect = effectiveAbility.effects?.find((e) => e.type === 'DISTRIBUTIVE_PROOF');
  let distributiveMode: 'ISOLATED' | 'CLUSTERED' | undefined;
  if (distributiveEffect && targetCu && targetCoord) {
    let adjacentTargetAllies = 0;
    for (const neighbor of getHexNeighbors(targetCoord)) {
      const occId = state.arena.getUnitAt(neighbor);
      if (!occId || occId === targetCu.unit.id) continue;
      const occCu = state.units.get(occId);
      if (occCu && !occCu.isDefeated && occCu.currentHp > 0 && isFriendlyUnit(targetCu, occCu)) {
        adjacentTargetAllies++;
      }
    }
    distributiveMode = adjacentTargetAllies === 0 ? 'ISOLATED' : 'CLUSTERED';
    if (distributiveMode === 'ISOLATED' && distributiveEffect.bonusDamage) {
      bonusDamageProfile = distributiveEffect.bonusDamage;
    }
  }

  // Evaluate target-centric protective auras (e.g. Misfortune Ward)
  const auraEval = targetCu
    ? evaluateTargetAuras(targetCu, actorCu, state)
    : { attackRollPenalty: 0, sourceAuraNames: [] };

  // Evaluate elevation difference between attack origin and target position
  const targetPos = targetCu
    ? state.arena.getUnitPosition(targetCu.unit.id)
    : targetCoord;
  const physicalActorElevation = attackOriginCoord ? state.arena.getElevation(attackOriginCoord) : 0;
  const physicalTargetElevation = targetPos ? state.arena.getElevation(targetPos) : 0;
  const physicalElevationDelta = physicalActorElevation - physicalTargetElevation;
  const elevationDelta =
    physicalElevationDelta + (actorCu.virtualElevation ?? 0) - (targetCu?.virtualElevation ?? 0);
  const elevMod = calculateElevationAttackModifier(
    actorCu,
    elevationDelta,
    effectiveAbility
  );

  const strikeCount = Math.max(1, effectiveAbility.strikeCount ?? 1);

  // Multi-strike sequential resolution (e.g. Flurry of Blows)
  if (strikeCount > 1 && targetCu) {
    const hasRangedCover = hasBastionRangedCover(state, targetCu, attackOriginCoord, effectiveAbility);
    const baseDmgEff = effectiveAbility.effects?.find((e) => e.type === 'DAMAGE');
    const isolatedBonus = distributiveMode === 'ISOLATED' ? distributiveEffect?.isolatedFlatDamage : undefined;

    const strikeBreakdowns: StrikeBreakdownEntry[] = [];
    const strikeOutcomes: HitOutcome[] = [];
    const comboOutcomes: EffectOutcome[] = [];
    const perStrikeSummaries: string[] = [];

    let appliedOnceShardBonus = false;
    let totalRawDamage = 0;
    let totalMitigation = 0;
    let totalDamageDealt = 0;
    let lastRollResult: AttackRollResult | undefined;
    let lastDamageResult: DamageResult | undefined;
    let representativeRollResult: AttackRollResult | undefined;

    const outcomeRank: Record<HitOutcome, number> = {
      MISS: 0,
      GRAZE: 1,
      SOLID_HIT: 2,
      CRITICAL_HIT: 3
    };

    for (let strikeIndex = 0; strikeIndex < strikeCount; strikeIndex++) {
      if (targetCu.isDefeated || targetCu.currentHp <= 0) {
        break;
      }

      let strikeAdvantage: RollAdvantage = baseConditionalAdvantage;
      if (strikeIndex === 0) {
        const passiveRoll = evaluateRollPassives(actorCu);
        if (passiveRoll.grantsAdvantage) {
          strikeAdvantage = 'ADVANTAGE';
        }
      }

      const strikeRoll = resolveAttackRoll(actorCu, targetCu, effectiveAbility, diceRoller, {
        advantage: strikeAdvantage,
        rollBonus: conditionalRollBonus,
        rollPenalty: auraEval.attackRollPenalty,
        elevationDelta: physicalElevationDelta
      });

      // Single-attack consumption of EXPOSED on first strike
      if (targetCu.activeConditions?.some((c) => c.type === 'EXPOSED')) {
        targetCu.activeConditions = targetCu.activeConditions.filter((c) => c.type !== 'EXPOSED');
        combatLogger.logConditionBroken(state, {
          cu: targetCu,
          condition: 'EXPOSED',
          reason: 'consumed',
          actionId: 'condition_removed',
          text: 'EXPOSED consumed',
          message: `${targetCu.unit.name}'s EXPOSED condition was consumed!`
        });
      }

      const primaryDamageOverride = buildMultiStrikeDamageOverride(
        baseDmgEff,
        !appliedOnceShardBonus,
        strikeIndex === 0 ? isolatedBonus : undefined
      );

      const strikeDmg = resolveDamage(
        strikeRoll.hitOutcome,
        effectiveAbility,
        actorCu,
        targetCu,
        diceRoller,
        bonusDamageProfile,
        primaryDamageOverride,
        { hasRangedCover, elevationDelta }
      );

      if (strikeRoll.hitOutcome !== 'MISS' && !appliedOnceShardBonus) {
        appliedOnceShardBonus = true;
      }

      const targetHpBefore = targetCu.currentHp;
      if (strikeDmg.damageDealt > 0) {
        const dmgEvent: CombatEvent = {
          type: 'DAMAGE',
          targetUnitId: targetCu.unit.id,
          amount: strikeDmg.damageDealt,
          damageType: effectiveAbility.damageType === 'PHYSICAL' ? 'PHYSICAL' : 'MAGICAL',
          reason: 'ATTACK',
          sourceUnitId: actorCu.unit.id,
          isCrit: strikeRoll.hitOutcome === 'CRITICAL_HIT'
        };
        applyCombatEvents(state, [dmgEvent], { claimed: true });
        events.push(dmgEvent);
      }
      const targetHpAfter = targetCu.currentHp;

      const comboRes = applyComboHitRecording(
        state,
        actorCu,
        targetCu,
        effectiveAbility,
        strikeRoll.hitOutcome,
        events,
        comboOutcomes
      );

      strikeOutcomes.push(strikeRoll.hitOutcome);
      totalRawDamage += strikeDmg.rawDamage;
      totalMitigation += strikeDmg.mitigation;
      totalDamageDealt += strikeDmg.damageDealt;
      perStrikeSummaries.push(
        strikeRoll.hitOutcome === 'MISS' ? 'Miss' : String(strikeDmg.damageDealt)
      );

      lastRollResult = strikeRoll;
      lastDamageResult = strikeDmg;
      if (
        !representativeRollResult ||
        outcomeRank[strikeRoll.hitOutcome] > outcomeRank[representativeRollResult.hitOutcome]
      ) {
        representativeRollResult = strikeRoll;
      }

      const strikeDiceBreakdown: DiceRollBreakdown = {
        d20Rolls: strikeRoll.rawD20Rolls ?? [strikeRoll.d20],
        keptD20: strikeRoll.d20,
        advantage: strikeRoll.advantage ?? 'NORMAL',
        netModifier: strikeRoll.modifier,
        totalScore: strikeRoll.totalScore,
        targetDefense: strikeRoll.targetDefense,
        defenseType:
          strikeRoll.defenseType ??
          (effectiveAbility.defenseTarget === 'RESOLVE' ? 'Resolve' : 'Evasion'),
        hitOutcome: strikeRoll.hitOutcome,
        damageDice: strikeDmg.damageDice ?? [],
        damageModifier: strikeDmg.damageModifier ?? 0,
        totalDamage: strikeDmg.damageDealt,
        mitigation: strikeDmg.mitigation,
        mitigationType:
          strikeDmg.mitigationType ??
          (effectiveAbility.damageType === 'MAGICAL' ? 'Ward' : 'Armor'),
        critMaxBonus: strikeDmg.critMaxBonus,
        modifierBreakdown: strikeRoll.modifierBreakdown,
        damageBreakdownComponents: strikeDmg.damageBreakdownComponents
      };

      strikeBreakdowns.push({
        strikeIndex: strikeIndex + 1,
        diceBreakdown: strikeDiceBreakdown,
        targetHpBefore,
        targetHpAfter,
        ...(comboRes.stacks > 0 ? { cadenceStacksAfter: comboRes.stacks } : {}),
        ...(comboRes.triggeredStagger ? { triggeredStagger: true } : {})
      });
    }

    const bestOutcome = pickBestHitOutcome(strikeOutcomes);
    const chosenRoll = representativeRollResult ?? lastRollResult!;
    const aggregateRollResult: AttackRollResult = {
      ...chosenRoll,
      hitOutcome: bestOutcome
    };

    const aggregateDamageResult: DamageResult = {
      rawDamage: totalRawDamage,
      mitigation: totalMitigation,
      mitigationType:
        lastDamageResult?.mitigationType ??
        (effectiveAbility.damageType === 'MAGICAL' ? 'Ward' : 'Armor'),
      damageDealt: totalDamageDealt,
      damageBreakdown: `${strikeBreakdowns.length} Strikes (${perStrikeSummaries.join(' + ')}) = ${totalDamageDealt}`,
      damageDice: lastDamageResult?.damageDice ?? [],
      damageModifier: lastDamageResult?.damageModifier ?? 0,
      damageBreakdownComponents: lastDamageResult?.damageBreakdownComponents
    };

    return {
      rollResult: aggregateRollResult,
      damageResult: aggregateDamageResult,
      elevMod,
      auraEval,
      distributiveEffect,
      distributiveMode,
      strikeBreakdowns,
      comboOutcomes,
      appliedEventsCursor: events.length
    };
  }

  // Standard single-strike resolution
  let rollAdvantage: RollAdvantage = baseConditionalAdvantage;
  const passiveRoll = evaluateRollPassives(actorCu);
  if (passiveRoll.grantsAdvantage) {
    rollAdvantage = 'ADVANTAGE';
  }

  let rollResult: AttackRollResult;
  if (targetCu) {
    rollResult = resolveAttackRoll(actorCu, targetCu, effectiveAbility, diceRoller, {
      advantage: rollAdvantage,
      rollBonus: conditionalRollBonus,
      rollPenalty: auraEval.attackRollPenalty,
      elevationDelta: physicalElevationDelta
    });

    // Single-attack consumption of EXPOSED: condition is consumed upon being attacked
    if (targetCu.activeConditions?.some((c) => c.type === 'EXPOSED')) {
      targetCu.activeConditions = targetCu.activeConditions.filter((c) => c.type !== 'EXPOSED');
      combatLogger.logConditionBroken(state, {
        cu: targetCu,
        condition: 'EXPOSED',
        reason: 'consumed',
        actionId: 'condition_removed',
        text: 'EXPOSED consumed',
        message: `${targetCu.unit.name}'s EXPOSED condition was consumed!`
      });
    }
  } else {
    // Ground targeting on an unoccupied hex: roll unified attack roll with modifier breakdown
    rollResult = resolveGroundAttackRoll(actorCu, effectiveAbility, diceRoller, {
      advantage: rollAdvantage,
      rollBonus: conditionalRollBonus,
      rollPenalty: auraEval.attackRollPenalty,
      elevationDelta
    });
  }

  // Primary Damage Event on center target (if targetCu exists)
  let damageResult: DamageResult = {
    rawDamage: 0,
    mitigation: 0,
    damageDealt: 0,
    damageBreakdown: '',
    damageDice: [],
    damageModifier: 0
  };

  if (targetCu) {
    const hasRangedCover = hasBastionRangedCover(state, targetCu, attackOriginCoord, effectiveAbility);
    let primaryDamageOverride: AbilityEffect | undefined;
    if (distributiveMode === 'ISOLATED' && distributiveEffect?.isolatedFlatDamage) {
      const baseDmgEff = effectiveAbility.effects?.find((e) => e.type === 'DAMAGE');
      if (baseDmgEff) {
        primaryDamageOverride = {
          ...baseDmgEff,
          flatDamage: (baseDmgEff.flatDamage ?? 0) + distributiveEffect.isolatedFlatDamage
        };
      }
    }
    damageResult = resolveDamage(
      rollResult.hitOutcome,
      effectiveAbility,
      actorCu,
      targetCu,
      diceRoller,
      bonusDamageProfile,
      primaryDamageOverride,
      { hasRangedCover, elevationDelta }
    );

    if (damageResult.damageDealt > 0) {
      events.push({
        type: 'DAMAGE',
        targetUnitId: targetCu.unit.id,
        amount: damageResult.damageDealt,
        damageType: effectiveAbility.damageType === 'PHYSICAL' ? 'PHYSICAL' : 'MAGICAL',
        reason: 'ATTACK',
        sourceUnitId: actorCu.unit.id,
        isCrit: rollResult.hitOutcome === 'CRITICAL_HIT'
      });
    }
  }

  return {
    rollResult,
    damageResult,
    elevMod,
    auraEval,
    distributiveEffect,
    distributiveMode
  };
}

interface SecondaryGeometryPhaseResult {
  readonly splashOutcomes: EffectOutcome[];
  readonly splashHitEntries: SplashHitEntry[];
  readonly splashTitle: string;
}

/**
 * SECONDARY_GEOMETRY phase: resolves AoE splash, forward cones, Ally Refraction,
 * and Distributive Proof collateral hits using shared secondary hit classification.
 */
function resolveSecondaryGeometryPhase(
  state: CombatState,
  actorCu: CombatUnit,
  targetCu: CombatUnit | undefined,
  effectiveAbility: EffectiveAbility,
  actorCoord: HexCoord | undefined,
  attackOriginCoord: HexCoord | undefined,
  targetCoord: HexCoord | undefined,
  hasAerialVault: boolean,
  excludeFriendlyAoE: boolean,
  rollResult: AttackRollResult,
  distributiveEffect: AbilityEffect | undefined,
  distributiveMode: 'ISOLATED' | 'CLUSTERED' | undefined,
  diceRoller: DiceRoller,
  events: CombatEvent[]
): SecondaryGeometryPhaseResult {
  const isCone = Boolean(effectiveAbility.coneTemplate);
  const splashOutcomes: EffectOutcome[] = [];
  const splashHitEntries: SplashHitEntry[] = [];
  const splashLabel = effectiveAbility.splashLabel ?? (isCone ? 'BREATH' : 'SPLASH');
  const splashTitle = splashLabel.charAt(0).toUpperCase() + splashLabel.slice(1).toLowerCase();
  const splashOrigin = hasAerialVault ? attackOriginCoord : targetCoord;
  const aoeHexes = isCone && actorCoord && actorCu.facing !== undefined
    ? getForwardConeHexes(actorCoord, actorCu.facing)
    : (effectiveAbility.aoeRadius && effectiveAbility.aoeRadius > 0 && splashOrigin
      ? getHexesInRange(splashOrigin, effectiveAbility.aoeRadius)
      : []);

  if (aoeHexes.length > 0) {
    for (const hex of aoeHexes) {
      if (targetCu && targetCoord && hexEquals(hex, targetCoord)) continue;
      if (attackOriginCoord && hexEquals(hex, attackOriginCoord)) continue;
      const secondaryUnitId = state.arena.getUnitAt(hex);
      if (secondaryUnitId && secondaryUnitId !== actorCu.unit.id) {
        const splashCu = state.units.get(secondaryUnitId);
        if (splashCu && !splashCu.isDefeated && splashCu.currentHp > 0) {
          if (excludeFriendlyAoE && isFriendlyUnit(actorCu, splashCu)) {
            continue;
          }
          const splashDefense = resolveTargetDefense(splashCu, effectiveAbility.defenseTarget).value;
          const splashOutcome = classifySecondaryHitOutcome(rollResult.totalScore, splashDefense);

          if (splashOutcome !== 'MISS') {
            const primaryDamageEffect = effectiveAbility.effects?.find((e) => e.type === 'DAMAGE');
            const defaultSplashProfile = primaryDamageEffect?.damageProfile
              ? {
                  count: primaryDamageEffect.damageProfile.count,
                  sides: primaryDamageEffect.damageProfile.sides,
                  modifierAttribute: primaryDamageEffect.damageProfile.modifierAttribute
                }
              : undefined;
            const splashProfile = effectiveAbility.splashDamageProfile ?? defaultSplashProfile;
            const splashEffect: AbilityEffect = {
              type: 'DAMAGE',
              damageProfile: splashProfile
            };
            const splashHasCover = hasBastionRangedCover(state, splashCu, attackOriginCoord, effectiveAbility);
            const splashDmg = resolveDamage(
              splashOutcome,
              effectiveAbility,
              actorCu,
              splashCu,
              diceRoller,
              undefined,
              splashEffect,
              { hasRangedCover: splashHasCover }
            );

            const damageType = effectiveAbility.damageType === 'PHYSICAL' ? 'PHYSICAL' : 'MAGICAL';
            if (splashDmg.damageDealt > 0) {
              events.push({
                type: 'DAMAGE',
                targetUnitId: splashCu.unit.id,
                amount: splashDmg.damageDealt,
                damageType,
                reason: 'SPLASH',
                label: splashLabel,
                sourceUnitId: actorCu.unit.id,
                isCrit: false
              });
            }
            let outcomeIndex: number | undefined;
            if (splashDmg.damageDealt > 0) {
              outcomeIndex = splashOutcomes.length;
              splashOutcomes.push({
                kind: 'COLLATERAL_HIT',
                sourceLabel: splashTitle,
                targetName: splashCu.unit.name,
                damage: splashDmg.damageDealt,
                damageType,
                hitOutcome: splashOutcome,
                defenseTarget: splashDefense,
                targetHp: Math.max(0, splashCu.currentHp - splashDmg.damageDealt),
                targetMaxHp: splashCu.unit.effectiveVitals.maxHp
              });
            }
            splashHitEntries.push({
              cu: splashCu,
              outcome: splashOutcome,
              coord: hex,
              damageDealt: splashDmg.damageDealt,
              damageType,
              defenseTarget: splashDefense,
              outcomeIndex
            });
          } else {
            splashOutcomes.push({
              kind: 'COLLATERAL_HIT',
              sourceLabel: splashTitle,
              targetName: splashCu.unit.name,
              damage: 0,
              hitOutcome: 'MISS',
              defenseTarget: splashDefense
            });
            events.push({
              type: 'MISS',
              targetUnitId: splashCu.unit.id,
              reason: 'SPLASH'
            });
          }
        }
      }
    }
  }

  // Ally Refraction Resolution (e.g. Arcanist Refractive Array)
  const refractionEffect = effectiveAbility.effects?.find((e) => e.type === 'ALLY_REFRACTION');
  if (refractionEffect && aoeHexes.length > 0) {
    const projectedHp = new Map<string, number>();
    const enemiesInBlast: CombatUnit[] = [];
    const sparedAllies: CombatUnit[] = [];
    const seenIds = new Set<string>();

    for (const hex of aoeHexes) {
      const occId = state.arena.getUnitAt(hex);
      if (!occId || seenIds.has(occId)) continue;
      seenIds.add(occId);
      const occCu = state.units.get(occId);
      if (!occCu || occCu.isDefeated || occCu.currentHp <= 0) continue;

      if (isFriendlyUnit(actorCu, occCu)) {
        if (occId !== actorCu.unit.id) {
          sparedAllies.push(occCu);
        }
      } else {
        enemiesInBlast.push(occCu);
        const priorDmg = events
          .filter((e): e is Extract<CombatEvent, { type: 'DAMAGE' }> => e.type === 'DAMAGE' && e.targetUnitId === occId)
          .reduce((sum, e) => sum + e.amount, 0);
        projectedHp.set(occId, Math.max(0, occCu.currentHp - priorDmg));
      }
    }

    const refractHitsReceived = new Map<string, number>();
    const refractProfile = refractionEffect.damageProfile ?? { count: 1, sides: 4, modifierAttribute: 'focus' as const };
    const refractDamageEffect: AbilityEffect = {
      type: 'DAMAGE',
      damageProfile: refractProfile
    };

    for (let i = 0; i < sparedAllies.length; i++) {
      const livingCandidates = enemiesInBlast.filter((e) => (projectedHp.get(e.unit.id) ?? 0) > 0);
      if (livingCandidates.length === 0) break;

      livingCandidates.sort((a, b) => {
        const hitsDiff = (refractHitsReceived.get(a.unit.id) ?? 0) - (refractHitsReceived.get(b.unit.id) ?? 0);
        if (hitsDiff !== 0) return hitsDiff;
        const hpDiff = (projectedHp.get(a.unit.id) ?? 0) - (projectedHp.get(b.unit.id) ?? 0);
        if (hpDiff !== 0) return hpDiff;
        return a.unit.id.localeCompare(b.unit.id);
      });

      const recipientCu = livingCandidates[0];
      refractHitsReceived.set(recipientCu.unit.id, (refractHitsReceived.get(recipientCu.unit.id) ?? 0) + 1);

      const refractDefense = resolveTargetDefense(recipientCu, effectiveAbility.defenseTarget).value;
      const refractOutcome = classifySecondaryHitOutcome(rollResult.totalScore, refractDefense);

      if (refractOutcome !== 'MISS') {
        const refractHasCover = hasBastionRangedCover(state, recipientCu, attackOriginCoord, effectiveAbility);
        const refractDmg = resolveDamage(
          refractOutcome,
          effectiveAbility,
          actorCu,
          recipientCu,
          diceRoller,
          undefined,
          refractDamageEffect,
          { hasRangedCover: refractHasCover }
        );
        const nextHp = Math.max(0, (projectedHp.get(recipientCu.unit.id) ?? recipientCu.currentHp) - refractDmg.damageDealt);
        projectedHp.set(recipientCu.unit.id, nextHp);
        const damageType = effectiveAbility.damageType === 'PHYSICAL' ? 'PHYSICAL' : 'MAGICAL';
        if (refractDmg.damageDealt > 0) {
          events.push({
            type: 'DAMAGE',
            targetUnitId: recipientCu.unit.id,
            amount: refractDmg.damageDealt,
            damageType,
            reason: 'SPLASH',
            label: 'REFRACT',
            sourceUnitId: actorCu.unit.id,
            isCrit: false
          });
        }
        splashOutcomes.push({
          kind: 'COLLATERAL_HIT',
          sourceLabel: 'Refract',
          targetName: recipientCu.unit.name,
          damage: refractDmg.damageDealt,
          damageType,
          hitOutcome: refractOutcome,
          defenseTarget: refractDefense,
          targetHp: nextHp,
          targetMaxHp: recipientCu.unit.effectiveVitals.maxHp
        });
      } else {
        splashOutcomes.push({
          kind: 'COLLATERAL_HIT',
          sourceLabel: 'Refract',
          targetName: recipientCu.unit.name,
          damage: 0,
          hitOutcome: 'MISS',
          defenseTarget: refractDefense
        });
        events.push({
          type: 'MISS',
          targetUnitId: recipientCu.unit.id,
          reason: 'SPLASH'
        });
      }
    }
  }

  // Distributive Proof Resolution (Isolated -> EXPOSED or flat bonus; Clustered -> 1d4 or flat adjacent splash)
  if (distributiveEffect && targetCu && targetCoord) {
    if (
      distributiveMode === 'ISOLATED' &&
      distributiveEffect.conditionType &&
      (rollResult.hitOutcome === 'SOLID_HIT' || rollResult.hitOutcome === 'CRITICAL_HIT')
    ) {
      const condType = distributiveEffect.conditionType;
      const dur = distributiveEffect.durationTurns ?? 1;
      events.push({
        type: 'STATUS_APPLIED',
        targetUnitId: targetCu.unit.id,
        condition: {
          type: condType,
          durationTurns: dur,
          sourceUnitId: actorCu.unit.id
        },
        sourceFaction: actorCu.faction
      });
      splashOutcomes.push({
        kind: 'CONDITION',
        condition: condType,
        durationTurns: dur
      });
    } else if (distributiveMode === 'CLUSTERED') {
      const isFlatShardSplash = distributiveEffect.clusteredFlatDamage !== undefined;
      if (isFlatShardSplash) {
        if (rollResult.hitOutcome === 'SOLID_HIT' || rollResult.hitOutcome === 'CRITICAL_HIT') {
          const flatAmt = Math.max(1, distributiveEffect.clusteredFlatDamage!);
          const damageType = effectiveAbility.damageType === 'PHYSICAL' ? 'PHYSICAL' : 'MAGICAL';
          const sourceLabel = distributiveEffect.sourceName ?? 'Fractal';
          for (const neighbor of getHexNeighbors(targetCoord)) {
            const adjId = state.arena.getUnitAt(neighbor);
            if (!adjId || adjId === actorCu.unit.id || adjId === targetCu.unit.id) continue;
            const adjCu = state.units.get(adjId);
            if (!adjCu || adjCu.isDefeated || adjCu.currentHp <= 0) continue;
            if (isFriendlyUnit(actorCu, adjCu)) continue;

            events.push({
              type: 'DAMAGE',
              targetUnitId: adjCu.unit.id,
              amount: flatAmt,
              damageType,
              reason: 'SPLASH',
              label: 'FRACTAL',
              sourceUnitId: actorCu.unit.id,
              isCrit: false
            });
            splashOutcomes.push({
              kind: 'COLLATERAL_HIT',
              sourceLabel,
              targetName: adjCu.unit.name,
              damage: flatAmt,
              damageType,
              hitOutcome: 'SOLID_HIT',
              targetHp: Math.max(0, adjCu.currentHp - flatAmt),
              targetMaxHp: adjCu.unit.effectiveVitals.maxHp
            });
          }
        }
      } else {
        const distProfile = distributiveEffect.damageProfile ?? { count: 1, sides: 4 };
        const distDamageEffect: AbilityEffect = {
          type: 'DAMAGE',
          damageProfile: distProfile
        };
        for (const neighbor of getHexNeighbors(targetCoord)) {
          const adjId = state.arena.getUnitAt(neighbor);
          if (!adjId || adjId === actorCu.unit.id || adjId === targetCu.unit.id) continue;
          const adjCu = state.units.get(adjId);
          if (!adjCu || adjCu.isDefeated || adjCu.currentHp <= 0) continue;
          if (excludeFriendlyAoE && isFriendlyUnit(actorCu, adjCu)) continue;

          const adjDefense = resolveTargetDefense(adjCu, effectiveAbility.defenseTarget).value;
          const adjOutcome = classifySecondaryHitOutcome(rollResult.totalScore, adjDefense);

          if (adjOutcome !== 'MISS') {
            const adjHasCover = hasBastionRangedCover(state, adjCu, attackOriginCoord, effectiveAbility);
            const adjDmg = resolveDamage(
              adjOutcome,
              effectiveAbility,
              actorCu,
              adjCu,
              diceRoller,
              undefined,
              distDamageEffect,
              { hasRangedCover: adjHasCover }
            );
            const damageType = effectiveAbility.damageType === 'PHYSICAL' ? 'PHYSICAL' : 'MAGICAL';
            if (adjDmg.damageDealt > 0) {
              events.push({
                type: 'DAMAGE',
                targetUnitId: adjCu.unit.id,
                amount: adjDmg.damageDealt,
                damageType,
                reason: 'SPLASH',
                label: 'DISTRIBUTE',
                sourceUnitId: actorCu.unit.id,
                isCrit: false
              });
            }
            splashOutcomes.push({
              kind: 'COLLATERAL_HIT',
              sourceLabel: 'Distribute',
              targetName: adjCu.unit.name,
              damage: adjDmg.damageDealt,
              damageType,
              hitOutcome: adjOutcome,
              defenseTarget: adjDefense,
              targetHp: Math.max(0, adjCu.currentHp - adjDmg.damageDealt),
              targetMaxHp: adjCu.unit.effectiveVitals.maxHp
            });
          } else {
            splashOutcomes.push({
              kind: 'COLLATERAL_HIT',
              sourceLabel: 'Distribute',
              targetName: adjCu.unit.name,
              damage: 0,
              hitOutcome: 'MISS',
              defenseTarget: adjDefense
            });
            events.push({
              type: 'MISS',
              targetUnitId: adjCu.unit.id,
              reason: 'SPLASH'
            });
          }
        }
      }
    }
  }

  return {
    splashOutcomes,
    splashHitEntries,
    splashTitle
  };
}

interface OnResolvePhaseResult {
  readonly primaryEffectOutcomes: EffectOutcome[];
  readonly bestHitOutcome: HitOutcome;
  readonly knockbackResult: any;
  readonly wallSlamDamage: number | undefined;
  readonly fallDamage: number | undefined;
}

/**
 * ON_RESOLVE phase: commits primary/secondary damage events, dispatches target-scoped
 * and self-scoped ON_RESOLVE effects via the effect registry, and triggers ON_HIT / ON_CRIT passives.
 */
function resolveOnResolvePhase(
  state: CombatState,
  actorCu: CombatUnit,
  targetCu: CombatUnit | undefined,
  effectiveAbility: EffectiveAbility,
  targetCoord: HexCoord | undefined,
  rollResult: AttackRollResult,
  secondary: SecondaryGeometryPhaseResult,
  diceRoller: DiceRoller,
  events: CombatEvent[],
  initialAppliedCursor: number,
  primaryComboOutcomes?: readonly EffectOutcome[],
  isMultiStrike = false,
  originCoord?: HexCoord
): OnResolvePhaseResult {
  let appliedEventsCursor = initialAppliedCursor;

  // Commit primary, splash, refraction, and distributive damage/status events once before ON_RESOLVE infusions
  // so units defeated by damage are removed from the arena before subsequent knockbacks calculate occupancy.
  if (events.length > appliedEventsCursor) {
    applyCombatEvents(state, events.slice(appliedEventsCursor), { claimed: true });
    appliedEventsCursor = events.length;
  }

  const commitEvents = (batch: readonly CombatEvent[]): void => {
    if (batch.length === 0) return;
    events.push(...batch);
    applyCombatEvents(state, batch, { claimed: true });
    appliedEventsCursor = events.length;
  };

  const isTargetOnResolveEffect = (e: AbilityEffect): boolean =>
    getEffectTiming(e) === 'ON_RESOLVE' &&
    isDispatchableEffect(e) &&
    !isSelfScopedEffect(e);

  const primaryEffectOutcomes: EffectOutcome[] = [...(primaryComboOutcomes ?? [])];
  if (!isMultiStrike && targetCu) {
    applyComboHitRecording(
      state,
      actorCu,
      targetCu,
      effectiveAbility,
      rollResult.hitOutcome,
      events,
      primaryEffectOutcomes
    );
    appliedEventsCursor = events.length;
  }
  let knockbackResult: any = undefined;
  let wallSlamDamage: number | undefined = undefined;
  let fallDamage: number | undefined = undefined;

  if (targetCu) {
    const primaryRes = executeAbilityEffects(
      effectiveAbility,
      {
        state,
        actorCu,
        targetCu,
        originCoord,
        targetCoord,
        ability: effectiveAbility,
        hitOutcome: rollResult.hitOutcome,
        diceRoller
      },
      defaultEffectRegistry,
      (e) =>
        isTargetOnResolveEffect(e) &&
        (!targetCu.isDefeated || isPrimaryTargetOnlyEffect(e))
    );
    commitEvents(primaryRes.events);
    knockbackResult = primaryRes.knockbackResult;
    wallSlamDamage = primaryRes.wallSlamDamage;
    fallDamage = primaryRes.fallDamage;
    if (primaryRes.effects) {
      primaryEffectOutcomes.push(...primaryRes.effects);
    }
  }

  for (const entry of secondary.splashHitEntries) {
    if (entry.cu.isDefeated) {
      continue;
    }
    const splashRes = executeAbilityEffects(
      effectiveAbility,
      {
        state,
        actorCu,
        targetCu: entry.cu,
        originCoord,
        targetCoord: entry.coord,
        ability: effectiveAbility,
        hitOutcome: entry.outcome,
        diceRoller
      },
      defaultEffectRegistry,
      (e) => isTargetOnResolveEffect(e) && !isPrimaryTargetOnlyEffect(e)
    );
    commitEvents(splashRes.events);

    const entryConditions: {
      readonly condition: ConditionType;
      readonly durationTurns: number;
      readonly damagePerTurn?: number;
    }[] = [];
    for (const outcome of splashRes.effects ?? []) {
      if (outcome.kind === 'CONDITION') {
        entryConditions.push({
          condition: outcome.condition,
          durationTurns: outcome.durationTurns,
          ...(outcome.damagePerTurn !== undefined ? { damagePerTurn: outcome.damagePerTurn } : {})
        });
      } else if (!(outcome.kind === 'CONTEXT' && outcome.context === 'GRAZE_NEGATED')) {
        primaryEffectOutcomes.push(outcome);
      }
    }

    if (entryConditions.length > 0) {
      if (entry.outcomeIndex !== undefined) {
        const existing = secondary.splashOutcomes[entry.outcomeIndex];
        if (existing && existing.kind === 'COLLATERAL_HIT') {
          secondary.splashOutcomes[entry.outcomeIndex] = {
            ...existing,
            conditions: [...(existing.conditions ?? []), ...entryConditions]
          };
        }
      } else {
        secondary.splashOutcomes.push({
          kind: 'COLLATERAL_HIT',
          sourceLabel: secondary.splashTitle,
          targetName: entry.cu.unit.name,
          damage: entry.damageDealt,
          damageType: entry.damageType,
          hitOutcome: entry.outcome,
          defenseTarget: entry.defenseTarget,
          targetHp: entry.cu.currentHp,
          targetMaxHp: entry.cu.unit.effectiveVitals.maxHp,
          conditions: entryConditions
        });
      }
    }
  }

  const allTargetOutcomes: HitOutcome[] = [
    ...(targetCu ? [rollResult.hitOutcome] : []),
    ...secondary.splashHitEntries.map((s) => s.outcome)
  ];
  const bestHitOutcome = pickBestHitOutcome(allTargetOutcomes);

  const selfOnResolveRes = executeAbilityEffects(
    effectiveAbility,
    {
      state,
      actorCu,
      targetCu: actorCu,
      targetCoord,
      ability: effectiveAbility,
      hitOutcome: bestHitOutcome,
      diceRoller
    },
    defaultEffectRegistry,
    (e) =>
      getEffectTiming(e) === 'ON_RESOLVE' &&
      isDispatchableEffect(e) &&
      isSelfScopedEffect(e)
  );
  commitEvents(selfOnResolveRes.events);
  if (selfOnResolveRes.effects) {
    primaryEffectOutcomes.push(...selfOnResolveRes.effects);
  }

  // Trigger ON_HIT passives (e.g. Soul Carapace) on successful hits
  if (targetCu && rollResult.hitOutcome !== 'MISS') {
    const hitEvents = triggerPassiveHook(state, actorCu, 'ON_HIT', {
      targetCu,
      ability: effectiveAbility,
      diceRoller,
      hitOutcome: rollResult.hitOutcome
    });
    commitEvents(hitEvents);
  }

  // Trigger ON_CRIT passives (e.g. Wild Surge) on critical hits
  if (targetCu && rollResult.hitOutcome === 'CRITICAL_HIT') {
    const critEvents = triggerPassiveHook(state, actorCu, 'ON_CRIT', {
      targetCu,
      ability: effectiveAbility,
      diceRoller,
      hitOutcome: rollResult.hitOutcome
    });
    commitEvents(critEvents);
  }

  return {
    primaryEffectOutcomes,
    bestHitOutcome,
    knockbackResult,
    wallSlamDamage,
    fallDamage
  };
}

/**
 * POST_ACTION phase: updates defender facing, resolves post-action condition hooks and
 * POST_ACTION registry effects, evaluates encounter outcome, logs combat output,
 * consumes virtual elevation, and assembles the final Attack AbilityResolution.
 */
function resolvePostActionPhase(
  state: CombatState,
  actorCu: CombatUnit,
  targetCu: CombatUnit | undefined,
  ability: Ability,
  effectiveAbility: EffectiveAbility,
  attackOriginCoord: HexCoord | undefined,
  targetCoord: HexCoord | undefined,
  primary: PrimaryAttackPhaseResult,
  secondary: SecondaryGeometryPhaseResult,
  onResolve: OnResolvePhaseResult,
  diceRoller: DiceRoller,
  events: CombatEvent[]
): AbilityResolution {
  const { rollResult, damageResult, elevMod, auraEval } = primary;

  // When a unit is hit with an attack, their facing direction updates to face the attack (or away if FORCE_FACING_AWAY)
  if (
    targetCu &&
    rollResult.hitOutcome !== 'MISS' &&
    !targetCu.isDefeated &&
    (effectiveAbility.damageType !== 'NONE' || rollResult.hitOutcome !== 'GRAZE')
  ) {
    const finalTargetPos = state.arena.getUnitPosition(targetCu.unit.id);
    if (finalTargetPos && attackOriginCoord && !hexEquals(finalTargetPos, attackOriginCoord)) {
      const dirToOrigin = getDirectionBetween(finalTargetPos, attackOriginCoord);
      const forcesFacingAway = effectiveAbility.effects?.some((e) => e.type === 'FORCE_FACING_AWAY');
      targetCu.facing = forcesFacingAway
        ? (((dirToOrigin + 3) % 6) as any)
        : dirToOrigin;
    }
  }

  // Also turn any living secondary splash damage targets to face the attack origin
  for (const event of events) {
    if (
      event.type === 'DAMAGE' &&
      event.reason !== 'PASSIVE' &&
      (!targetCu || event.targetUnitId !== targetCu.unit.id)
    ) {
      const secondaryCu = state.units.get(event.targetUnitId);
      if (secondaryCu && !secondaryCu.isDefeated) {
        const secPos = state.arena.getUnitPosition(secondaryCu.unit.id);
        if (secPos && attackOriginCoord && !hexEquals(secPos, attackOriginCoord)) {
          secondaryCu.facing = getDirectionBetween(secPos, attackOriginCoord);
        }
      }
    }
  }

  // Collect all unit IDs targeted or struck during this attack
  const targetedUnitIds: string[] = [];
  if (targetCu) {
    targetedUnitIds.push(targetCu.unit.id);
  }
  for (const event of events) {
    if (event.type === 'DAMAGE' && !targetedUnitIds.includes(event.targetUnitId)) {
      targetedUnitIds.push(event.targetUnitId);
    }
  }

  // Delegate post-action condition updates (e.g. attacking from stealth breaks stealth, defying challenge inflicts exposed)
  const conditionsToRemove = new Set<ActiveCondition>();
  const conditionsToApply: {
    targetUnitId: string;
    conditionType: ConditionType;
    durationTurns: number;
    sourceUnitId?: string;
  }[] = [];

  for (const c of actorCu.activeConditions) {
    const def = getConditionDefinition(c.type);
    if (def?.onAfterAction) {
      const outcome = def.onAfterAction(c, actorCu, {
        type: 'ATTACK',
        ability,
        target: targetCu,
        targetedUnitIds
      });
      if (outcome?.applyConditions) {
        conditionsToApply.push(...outcome.applyConditions);
      }
      if (outcome?.removeCondition) {
        conditionsToRemove.add(c);
      }
    }
  }

  if (conditionsToRemove.size > 0) {
    actorCu.activeConditions = actorCu.activeConditions.filter((c) => !conditionsToRemove.has(c));
  }

  // Execute POST_ACTION effects after onAfterAction cleanup (e.g. Shadow Shard grants Stealth after attack)
  const postActionRes = runPostActionPhase(state, {
    state,
    actorCu,
    targetCu,
    originCoord: attackOriginCoord,
    targetCoord,
    ability: effectiveAbility,
    hitOutcome: onResolve.bestHitOutcome,
    diceRoller
  });
  events.push(...postActionRes.events);
  onResolve.primaryEffectOutcomes.push(...postActionRes.effects);

  // Update declarative cross-turn abilityCycle passives (e.g. Fluid Arsenal) once per resolved attack
  const anyEnemySplashConnected = secondary.splashHitEntries.some(
    (entry) =>
      entry.outcome !== 'MISS' &&
      (!actorCu.faction || !entry.cu.faction || actorCu.faction !== entry.cu.faction)
  );
  applyAbilityCycleRecording(
    state,
    actorCu,
    effectiveAbility,
    onResolve.bestHitOutcome,
    anyEnemySplashConnected,
    events,
    onResolve.primaryEffectOutcomes
  );

  // Evaluate encounter outcome
  state.outcome = evaluateEncounterOutcome(state.objectives, state);

  // Combat Log
  const contextOutcomes: EffectOutcome[] = [];
  if (elevMod.description) {
    const netElev = elevMod.rollBonus - elevMod.rollPenalty;
    const isHighGround = netElev > 0 || elevMod.grantsAdvantage;
    contextOutcomes.push({
      kind: 'CONTEXT',
      context: 'ELEVATION',
      label: isHighGround
        ? `High Ground${elevMod.rollBonus > 0 ? ` +${elevMod.rollBonus}` : ''}`
        : `Low Ground${elevMod.rollPenalty > 0 ? ` -${elevMod.rollPenalty}` : ''}`,
      detail: elevMod.description
    });
  }
  if (auraEval.attackRollPenalty > 0) {
    contextOutcomes.push({
      kind: 'CONTEXT',
      context: 'AURA_PENALTY',
      label: `Aura -${auraEval.attackRollPenalty}`,
      detail: auraEval.sourceAuraNames.join(', ')
    });
  }

  const secondaryOutcomes: EffectOutcome[] = [
    ...onResolve.primaryEffectOutcomes,
    ...secondary.splashOutcomes
  ];
  const attackEffects: EffectOutcome[] = [...contextOutcomes, ...secondaryOutcomes];
  const secondaryText = formatEffectOutcomes(secondaryOutcomes);
  const auraDetail = auraEval.attackRollPenalty > 0 ? ` [Aura Penalty: -${auraEval.attackRollPenalty} (${auraEval.sourceAuraNames.join(', ')})]` : '';
  const elevDetail = elevMod.description ? ` [Elevation: ${elevMod.description}]` : '';
  const damageDetail = targetCu && effectiveAbility.damageType !== 'NONE' ? ` [Damage: ${damageResult.damageBreakdown}]` : '';

  const targetDesc = targetCu ? targetCu.unit.name : `hex (${targetCoord?.q ?? 0}, ${targetCoord?.r ?? 0})`;
  const dcClause = targetCu ? ` vs DC ${rollResult.targetDefense} -> ${rollResult.hitOutcome}` : ` -> score ${rollResult.totalScore}`;
  const hpClause = targetCu ? ` (HP: ${targetCu.currentHp}/${targetCu.unit.effectiveVitals.maxHp})` : '';

  const totalDamageEvents = events.filter(
    (e): e is Extract<CombatEvent, { type: 'DAMAGE' }> =>
      e.type === 'DAMAGE' && e.reason !== 'PASSIVE'
  );
  const totalDamageDealt = totalDamageEvents.reduce((acc, d) => acc + d.amount, 0);

  const d20ModFormatted = rollResult.modifier >= 0
    ? `+ ${rollResult.modifier}`
    : `- ${Math.abs(rollResult.modifier)}`;
  const d20Formatted = `${rollResult.d20} ${d20ModFormatted}`;

  const multiStrikeBreakdowns = primary.strikeBreakdowns;
  const isMultiStrike = Boolean(multiStrikeBreakdowns && multiStrikeBreakdowns.length > 0);
  const logMessage = isMultiStrike && targetCu
    ? `${actorCu.unit.name} used ${ability.name} on ${targetDesc} (${multiStrikeBreakdowns!.length} Strikes, ${totalDamageDealt} Total Dmg)${hpClause}${secondaryText ? ` ${secondaryText}` : ''}`
    : targetCu
    ? `${actorCu.unit.name} used ${ability.name} on ${targetDesc}: [d20: ${d20Formatted}${dcClause}]${elevDetail}${auraDetail}${damageDetail}${hpClause}${secondaryText ? ` ${secondaryText}` : ''}`
    : `${actorCu.unit.name} cast ${ability.name} at ${targetDesc}: [Spellcast roll: ${d20Formatted}${dcClause}]${elevDetail}${auraDetail}${secondaryText ? ` ${secondaryText}` : ''}`;

  combatLogger.logAttack(state, {
    actorCu,
    ability,
    targetCu,
    targetDesc,
    rollResult,
    damageTotal: String(totalDamageDealt),
    damageBreakdown: targetCu ? (damageResult.damageBreakdown || undefined) : undefined,
    damageBreakdownComponents: targetCu ? damageResult.damageBreakdownComponents : undefined,
    effects: attackEffects.length > 0 ? attackEffects : undefined,
    isAreaTarget: !targetCu,
    affectedUnitIds: targetedUnitIds,
    strikeBreakdowns: multiStrikeBreakdowns,
    message: logMessage
  });

  // Post-action condition triggers (logged after attack so cause precedes effect)
  for (const toApply of conditionsToApply) {
    const unitToApply = state.units.get(toApply.targetUnitId);
    if (unitToApply && !unitToApply.isDefeated) {
      const condEvent: CombatEvent = {
        type: 'STATUS_APPLIED',
        targetUnitId: unitToApply.unit.id,
        condition: {
          type: toApply.conditionType,
          durationTurns: toApply.durationTurns,
          sourceUnitId: toApply.sourceUnitId ?? actorCu.unit.id
        },
        sourceFaction: actorCu.faction
      };
      applyCombatEvents(state, [condEvent], { claimed: true });
      events.push(condEvent);
      combatLogger.logConditionBroken(state, {
        cu: unitToApply,
        condition: 'CHALLENGED',
        reason: 'defied',
        actionId: 'condition_applied',
        text: `${unitToApply.unit.name} defied the challenge and became EXPOSED!`,
        message: `${unitToApply.unit.name} defied the challenge and became EXPOSED!`
      });
    }
  }

  const finalHitOutcome = targetCu ? rollResult.hitOutcome : (totalDamageDealt > 0 ? 'SOLID_HIT' : 'MISS');
  const diceBreakdown: DiceRollBreakdown = {
    d20Rolls: rollResult.rawD20Rolls ?? [rollResult.d20],
    keptD20: rollResult.d20,
    advantage: rollResult.advantage ?? 'NORMAL',
    netModifier: rollResult.modifier,
    totalScore: rollResult.totalScore,
    targetDefense: rollResult.targetDefense,
    defenseType: rollResult.defenseType ?? (effectiveAbility.defenseTarget === 'RESOLVE' ? 'Resolve' : 'Evasion'),
    hitOutcome: finalHitOutcome,
    damageDice: damageResult.damageDice ?? [],
    damageModifier: damageResult.damageModifier ?? 0,
    totalDamage: totalDamageDealt,
    mitigation: damageResult.mitigation,
    mitigationType: damageResult.mitigationType ?? (effectiveAbility.damageType === 'MAGICAL' ? 'Ward' : 'Armor'),
    critMaxBonus: damageResult.critMaxBonus,
    modifierBreakdown: rollResult.modifierBreakdown,
    damageBreakdownComponents: damageResult.damageBreakdownComponents
  };

  // Consume actor's virtual elevation after completing attack resolution
  if (actorCu.virtualElevation) {
    actorCu.virtualElevation = undefined;
  }

  return {
    type: 'ATTACK',
    details: {
      hitOutcome: finalHitOutcome,
      d20Roll: rollResult.d20,
      modifier: rollResult.modifier,
      totalAttackScore: rollResult.totalScore,
      defenseTargetScore: rollResult.targetDefense,
      rawDamage: damageResult.rawDamage,
      mitigation: damageResult.mitigation,
      damageDealt: totalDamageDealt,
      damageBreakdown: damageResult.damageBreakdown,
      effectsApplied: effectiveAbility.effects,
      knockbackResult: onResolve.knockbackResult,
      wallSlamDamage: onResolve.wallSlamDamage,
      fallDamage: onResolve.fallDamage,
      events,
      diceBreakdown,
      ...(multiStrikeBreakdowns && multiStrikeBreakdowns.length > 0
        ? { strikeBreakdowns: multiStrikeBreakdowns }
        : {})
    }
  };
}

function capturePreActionUnits(state: CombatState): Readonly<Record<string, CombatUnitVisualSnapshot>> {
  const snapshots: Record<string, CombatUnitVisualSnapshot> = {};
  for (const cu of state.units.values()) {
    const pos = state.arena.getUnitPosition(cu.unit.id);
    snapshots[cu.unit.id] = {
      unitId: cu.unit.id,
      currentHp: cu.currentHp,
      isDefeated: cu.isDefeated,
      ...(pos ? { coord: { q: pos.q, r: pos.r } } : {}),
      initiativeGauge: cu.initiativeGauge
    };
  }
  return snapshots;
}

/**
 * Resolves an ability execution across explicit lifecycle phases:
 * action costs & XP -> ZONE_DEPLOY / SUPPORT -> PRE_ACTION -> PRIMARY_ATTACK
 * -> SECONDARY_GEOMETRY -> ON_RESOLVE -> POST_ACTION.
 */
export function executeAbility(
  state: CombatState,
  actorUnitId: string,
  ability: Ability,
  target?: { coord?: HexCoord; targetUnitId?: string },
  diceRoller: DiceRoller = defaultDiceRoller
): AbilityResolution {
  const validation = canExecuteAbility(state, actorUnitId, ability, target);
  if (!validation.valid) {
    throw new Error(`Cannot execute ability ${ability.name}: ${validation.reason}`);
  }

  const actorCu = requireCombatUnit(state, actorUnitId);
  const effectiveAbility = getEffectiveAbility(ability, actorCu.abilityModifiers);
  const actorCoord = state.arena.getUnitPosition(actorUnitId);
  const targetCoord =
    target?.coord ??
    (target?.targetUnitId ? state.arena.getUnitPosition(target.targetUnitId) : undefined);

  const preActionUnits = capturePreActionUnits(state);
  const preActionOutcome = state.outcome;
  const resolvedTargetId =
    target?.targetUnitId ??
    (targetCoord ? state.arena.getUnitAt(targetCoord) : undefined);

  const awardedXp = applyAbilityActionCostsAndXp(
    state,
    actorUnitId,
    actorCu,
    effectiveAbility,
    actorCoord,
    targetCoord
  );

  const presentation: AbilityPresentationSnapshot = {
    actorId: actorUnitId,
    ...(resolvedTargetId ? { targetUnitId: resolvedTargetId } : {}),
    preActionUnits,
    preActionOutcome,
    ...(awardedXp ? { awardedXp } : {})
  };

  // Phase 0: ZONE_DEPLOY (Delayed Bombardment, Shrapnel Rubble)
  const zoneResolution = resolveZoneDeployPhase(
    state,
    actorUnitId,
    actorCu,
    effectiveAbility,
    actorCoord,
    targetCoord,
    diceRoller
  );
  if (zoneResolution) {
    return { ...zoneResolution, presentation };
  }

  // Phase 1: Support / Buff abilities (uncontested non-damaging actions)
  const supportResolution = resolveSupportAbilityPhase(
    state,
    actorUnitId,
    actorCu,
    effectiveAbility,
    actorCoord,
    target,
    diceRoller
  );
  if (supportResolution) {
    return { ...supportResolution, presentation };
  }

  // Phase 2: Damaging / Contested Attack Resolution
  const rawTargetUnitId = effectiveAbility.targetType === 'HEX'
    ? (targetCoord ? state.arena.getUnitAt(targetCoord) : undefined)
    : target?.targetUnitId;
  const rawTargetCu = rawTargetUnitId ? state.units.get(rawTargetUnitId) : undefined;
  if (!rawTargetCu && effectiveAbility.targetType !== 'HEX') {
    throw new Error(`Target combat unit ${target?.targetUnitId} not found in state.`);
  }
  const excludeFriendlyAoE =
    hasFriendlyAoEExclusion(actorCu) ||
    Boolean(effectiveAbility.effects?.some((e) => e.type === 'ALLY_REFRACTION'));
  const isSparedCenterAlly =
    effectiveAbility.targetType === 'HEX' &&
    effectiveAbility.damageType !== 'NONE' &&
    Boolean(rawTargetCu) &&
    excludeFriendlyAoE &&
    isFriendlyUnit(actorCu, rawTargetCu);
  const targetCu = isSparedCenterAlly ? undefined : rawTargetCu;

  const preAction = resolvePreActionPhase(
    state,
    actorUnitId,
    actorCu,
    effectiveAbility,
    actorCoord,
    targetCu
  );
  const events: CombatEvent[] = [...preAction.events];
  const initialAppliedCursor = events.length;

  const primary = resolvePrimaryAttackPhase(
    state,
    actorUnitId,
    actorCu,
    targetCu,
    effectiveAbility,
    preAction.attackOriginCoord,
    targetCoord,
    diceRoller,
    events
  );

  const secondary = resolveSecondaryGeometryPhase(
    state,
    actorCu,
    targetCu,
    effectiveAbility,
    actorCoord,
    preAction.attackOriginCoord,
    targetCoord,
    preAction.hasAerialVault,
    excludeFriendlyAoE,
    primary.rollResult,
    primary.distributiveEffect,
    primary.distributiveMode,
    diceRoller,
    events
  );

  const onResolve = resolveOnResolvePhase(
    state,
    actorCu,
    targetCu,
    effectiveAbility,
    targetCoord,
    primary.rollResult,
    secondary,
    diceRoller,
    events,
    primary.appliedEventsCursor ?? initialAppliedCursor,
    primary.comboOutcomes,
    Boolean(primary.strikeBreakdowns && primary.strikeBreakdowns.length > 0),
    preAction.attackOriginCoord
  );

  const attackResolution = resolvePostActionPhase(
    state,
    actorCu,
    targetCu,
    ability,
    effectiveAbility,
    preAction.attackOriginCoord,
    targetCoord,
    primary,
    secondary,
    onResolve,
    diceRoller,
    events
  );

  return { ...attackResolution, presentation };
}

/**
 * Pure helper that aggregates authentic usage-based in-battle XP across all combatants
 * belonging to the requested combat faction (preserving originalFaction if temporarily charmed).
 */
export function aggregateFactionInBattleXp(
  state: CombatState,
  faction: Faction
): InBattleXp {
  let fighter = 0;
  let rogue = 0;
  let mage = 0;

  for (const cu of state.units.values()) {
    const unitFaction: Faction = cu.originalFaction ?? cu.unit.faction ?? cu.faction ?? 'PLAYER';
    if (unitFaction !== faction) {
      continue;
    }
    fighter += cu.inBattleXp?.fighter ?? 0;
    rogue += cu.inBattleXp?.rogue ?? 0;
    mage += cu.inBattleXp?.mage ?? 0;
  }

  return { fighter, rogue, mage };
}

