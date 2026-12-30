import { CombatEvent, CombatState, TurnEndPresentation } from './types';
import { getEffectiveSpeed } from './effectiveVitals';
import { ACTION_ECONOMY_CONFIG } from '../config/balance';
import { evaluateEncounterOutcome } from './objectives';
import { onTurnStartPassives } from './passives';
import {
  getConditionDefinition,
  getConditionTurnStartApDelta,
  evaluateFrontArcDetection,
  tickUnitConditions,
  purgeConditionsFromDefeatedSource
} from './conditions';
import { Faction } from '../types/unit';
import { combatLogger } from './combatLogger';
import {
  accumulateZeroedInOnTurnEnd,
  hasZeroedInPassive,
  MAX_ZEROED_IN_STACKS
} from './zeroedIn';
import { tickHexHazardsOnTurnStart, resolvePendingBombardmentsOnTurnStart } from './battlefieldZones';
import { applyCombatEvents } from './eventApplication';

/**
 * Minimal interface required to participate in CTB clock ticking.
 */
export interface ClockParticipant {
  readonly id: string;
  gauge: number;
  readonly speed: number;
}

/**
 * Projected entry in the CTB initiative timeline queue.
 */
export interface TurnOrderEntry {
  readonly unitId: string;
  readonly name: string;
  readonly faction: Faction;
  readonly projectedGauge: number;
  readonly isCurrentActive: boolean;
}

/**
 * Calculates the new initiative gauge value when a unit ends their turn,
 * applying the gauge recovery refund per unspent AP.
 */
export function calculateTurnResetGauge(unspentAp: number, overflow = 0): number {
  const safeUnspent = Math.max(
    0,
    Math.min(unspentAp, ACTION_ECONOMY_CONFIG.standardApPerTurn)
  );
  return Math.max(
    0,
    overflow + safeUnspent * ACTION_ECONOMY_CONFIG.gaugeRecoveryPerUnspentAp
  );
}

/**
 * Pure engine function: Ticks participant gauges by their speed until at least one
 * crosses the threshold (default 100), then resolves ties by:
 * 1. Highest Gauge
 * 2. Highest Speed
 * 3. Stable Unit ID
 */
export function stepClockUntilReady<T extends ClockParticipant>(
  participants: T[],
  threshold = ACTION_ECONOMY_CONFIG.gaugeTurnThreshold
): { winner: T; ticks: number } {
  if (participants.length === 0) {
    throw new Error('No living participants in clock stepping.');
  }

  const getReady = (): T[] =>
    participants.filter((p) => p.gauge >= threshold);

  let ticks = 0;
  while (getReady().length === 0) {
    ticks++;
    for (const p of participants) {
      p.gauge += p.speed;
    }
  }

  const ready = getReady();

  // Authoritative 3-tier tie-breaker:
  ready.sort((a, b) => {
    if (b.gauge !== a.gauge) {
      return b.gauge - a.gauge;
    }
    if (b.speed !== a.speed) {
      return b.speed - a.speed;
    }
    return a.id.localeCompare(b.id);
  });

  return { winner: ready[0], ticks };
}

/**
 * Advances the CTB clock using stepClockUntilReady, applies 3 AP, fires turn-start passives,
 * and decrements/purges active modifiers on the newly active unit.
 */
export function advanceTurnClock(state: CombatState): string {
  const turnStartEvents: CombatEvent[] = [];
  state.lastTurnStartEvents = turnStartEvents;
  while (true) {
    const activeUnits = Array.from(state.units.values()).filter(
      (cu) => !cu.isDefeated
    );

    if (activeUnits.length === 0) {
      throw new Error('No living units remaining in combat encounter.');
    }

    const participants = activeUnits.map((cu) => ({
      id: cu.unit.id,
      gauge: cu.initiativeGauge,
      speed: getEffectiveSpeed(cu),
      cu
    }));

    const { winner } = stepClockUntilReady(participants);

    // Sync simulated gauges back to real combat units
    for (const p of participants) {
      p.cu.initiativeGauge = p.gauge;
    }

    const nextActive = winner.cu;
    state.activeUnitId = nextActive.unit.id;
    state.turnNumber += 1;

    // Tick temporary hex hazards (e.g. Shrapnel Rubble) and detonate scheduled delayed bombardments
    tickHexHazardsOnTurnStart(state, nextActive.unit.id);
    turnStartEvents.push(...resolvePendingBombardmentsOnTurnStart(state, nextActive.unit.id));
    if (state.outcome !== 'IN_PROGRESS') {
      return nextActive.unit.id;
    }
    if (nextActive.isDefeated || nextActive.currentHp <= 0) {
      nextActive.currentAp = 0;
      nextActive.initiativeGauge = 0;
      continue;
    }

    // Resolve turn-start damage-over-time via declarative condition lifecycle hooks before AP grant
    let lethalCondition: string | undefined;
    for (const cond of [...nextActive.activeConditions]) {
      if (nextActive.isDefeated || nextActive.currentHp <= 0) {
        break;
      }
      const def = getConditionDefinition(cond.type);
      const turnStartResult = def?.onTurnStart?.(cond, nextActive, state);
      if (turnStartResult?.damage) {
        const dmg = turnStartResult.damage;
        const updatedHp = Math.max(0, nextActive.currentHp - dmg);
        if (updatedHp <= 0 && !lethalCondition) {
          lethalCondition = cond.type;
        }
        combatLogger.logDot(state, {
          cu: nextActive,
          condition: cond.type,
          damage: dmg,
          targetHp: updatedHp,
          text: `Suffered ${dmg} ${cond.type} status damage`,
          message: `${nextActive.unit.name} suffered ${dmg} ${cond.type} damage! (HP: ${updatedHp}/${nextActive.unit.effectiveVitals.maxHp})`
        });
        applyCombatEvents(
          state,
          [
            {
              type: 'DAMAGE',
              targetUnitId: nextActive.unit.id,
              amount: dmg,
              damageType:
                turnStartResult.damageType && turnStartResult.damageType !== 'NONE'
                  ? turnStartResult.damageType
                  : 'TRUE',
              reason: 'STATUS_TICK',
              sourceUnitId: cond.sourceUnitId,
              sourceConditionType: cond.type,
              logged: true
            }
          ],
          { claimed: true }
        );
      }
    }

    // Snapshot any turn-start AP deltas (e.g. STAGGERED -1 AP) before TURN_START conditions tick and expire
    const turnStartApDelta = getConditionTurnStartApDelta(nextActive.activeConditions);

    // Decrement durations on active unit's TURN_START conditions and purge expired ones generically
    tickUnitConditions(nextActive, 'TURN_START', state);

    // If unit died from DoT, terminate their turn immediately
    if (nextActive.currentHp <= 0) {
      nextActive.isDefeated = true;
      nextActive.currentAp = 0;
      state.arena.removeUnit(nextActive.unit.id);
      combatLogger.logDefeat(state, {
        cu: nextActive,
        condition: lethalCondition
      });
      purgeConditionsFromDefeatedSource(state, nextActive.unit.id);
      state.outcome = evaluateEncounterOutcome(state.objectives, state);

      if (state.outcome !== 'IN_PROGRESS') {
        return nextActive.unit.id;
      }

      nextActive.initiativeGauge = 0;
      continue;
    }

    // Grant standard 3 AP, then apply any declarative turn-start condition AP delta (e.g. STAGGERED -1 AP)
    nextActive.currentAp = ACTION_ECONOMY_CONFIG.standardApPerTurn;
    if (turnStartApDelta !== 0) {
      const apEvent: CombatEvent = {
        type: 'AP_DELTA',
        targetUnitId: nextActive.unit.id,
        delta: turnStartApDelta
      };
      applyCombatEvents(state, [apEvent], { claimed: true });
      turnStartEvents.push(apEvent);
    }
    onTurnStartPassives(nextActive);

    // Evaluate front-arc detection for any opposing stealthed units in direct field of view
    const nextActivePos = state.arena.getUnitPosition(nextActive.unit.id);
    if (nextActivePos) {
      evaluateFrontArcDetection(state, nextActive.unit.id, nextActivePos, nextActive.facing, 'TURN_START');
    }

    // Decrement durations on active unit's modifiers and purge expired ones
    nextActive.activeModifiers.forEach((m) => {
      m.durationTurns -= 1;
    });
    nextActive.activeModifiers = nextActive.activeModifiers.filter(
      (m) => m.durationTurns > 0
    );

    return nextActive.unit.id;
  }
}

/**
 * Non-mutating lookahead projection for the UI initiative queue ribbon.
 * Returns the upcoming sequence of turns along the CTB timeline.
 */
export function predictTurnOrder(
  state: CombatState,
  count = 8
): readonly TurnOrderEntry[] {
  const livingUnits = Array.from(state.units.values()).filter(
    (cu) => !cu.isDefeated
  );
  if (livingUnits.length === 0 || count <= 0) {
    return [];
  }

  const entries: TurnOrderEntry[] = [];
  const currentActive = state.units.get(state.activeUnitId);

  // Slot 0: If an active living unit exists, they occupy the currently acting slot
  if (currentActive && !currentActive.isDefeated) {
    entries.push({
      unitId: currentActive.unit.id,
      name: currentActive.unit.name,
      faction: currentActive.faction ?? currentActive.unit.faction ?? 'PLAYER',
      projectedGauge: currentActive.initiativeGauge,
      isCurrentActive: true
    });
  }

  // Clone lightweight participants for simulation
  const simParticipants = livingUnits.map((cu) => {
    let initialGauge = cu.initiativeGauge;
    // For currently active unit, project their gauge resetting after their turn
    if (cu.unit.id === state.activeUnitId) {
      const overflow = Math.max(
        0,
        initialGauge - ACTION_ECONOMY_CONFIG.gaugeTurnThreshold
      );
      initialGauge = calculateTurnResetGauge(0, overflow);
    }
    return {
      id: cu.unit.id,
      name: cu.unit.name,
      faction: cu.faction ?? cu.unit.faction ?? 'PLAYER',
      gauge: initialGauge,
      speed: getEffectiveSpeed(cu)
    };
  });

  // Project future turns
  const targetCount = count;
  while (entries.length < targetCount) {
    const { winner } = stepClockUntilReady(simParticipants);

    entries.push({
      unitId: winner.id,
      name: winner.name,
      faction: winner.faction,
      projectedGauge: winner.gauge,
      isCurrentActive: false
    });

    const overflow = Math.max(
      0,
      winner.gauge - ACTION_ECONOMY_CONFIG.gaugeTurnThreshold
    );
    winner.gauge = calculateTurnResetGauge(0, overflow);
  }

  return entries;
}

/**
 * Computes the immutable end-of-turn presentation summary (AP refund, Coiled Apex,
 * Zeroed In stack accumulation) for the active unit before mutating state.
 */
export function previewTurnEndPresentation(
  state: CombatState,
  unspentApOverride?: number
): TurnEndPresentation {
  const activeCombatUnit = state.units.get(state.activeUnitId);
  if (!activeCombatUnit) {
    throw new Error(`Active unit ${state.activeUnitId} not found in combat state.`);
  }

  const unspentAp =
    unspentApOverride !== undefined
      ? unspentApOverride
      : activeCombatUnit.currentAp;
  const initiativeRefund = unspentAp * ACTION_ECONOMY_CONFIG.gaugeRecoveryPerUnspentAp;
  const armedCoiledApex =
    unspentAp > 0 &&
    (activeCombatUnit.virtualElevation ?? 0) < 1 &&
    Boolean(activeCombatUnit.passives?.some((p) => p.unspentApVirtualHeight));

  const currentZeroedIn = activeCombatUnit.zeroedInStacks ?? 0;
  const zeroedInStacksGained =
    hasZeroedInPassive(activeCombatUnit) &&
    !activeCombatUnit.movedThisTurn &&
    (activeCombatUnit.hexesMovedThisTurn ?? 0) === 0 &&
    currentZeroedIn < MAX_ZEROED_IN_STACKS;

  return {
    actorUnitId: activeCombatUnit.unit.id,
    unspentAp,
    initiativeRefund,
    armedCoiledApex,
    zeroedInStacksGained,
    nextZeroedInStacks: zeroedInStacksGained ? currentZeroedIn + 1 : currentZeroedIn,
    maxZeroedInStacks: MAX_ZEROED_IN_STACKS
  };
}

/**
 * Concludes the active unit's turn, applies the unspent AP recovery refund,
 * advances the CTB clock, and returns both the next active unit ID and
 * the immutable TurnEndPresentation summary.
 */
export function endActiveTurnWithSummary(
  state: CombatState,
  unspentApOverride?: number
): { readonly nextActiveUnitId: string; readonly presentation: TurnEndPresentation } {
  const activeCombatUnit = state.units.get(state.activeUnitId);
  if (!activeCombatUnit) {
    throw new Error(`Active unit ${state.activeUnitId} not found in combat state.`);
  }

  const presentation = previewTurnEndPresentation(state, unspentApOverride);
  const unspent = presentation.unspentAp;

  const overflow = Math.max(
    0,
    activeCombatUnit.initiativeGauge - ACTION_ECONOMY_CONFIG.gaugeTurnThreshold
  );

  activeCombatUnit.initiativeGauge = calculateTurnResetGauge(unspent, overflow);
  activeCombatUnit.currentAp = 0;
  activeCombatUnit.abilityModifiers = (activeCombatUnit.abilityModifiers ?? []).flatMap((m) => {
    if (m.expiresAtTurnEnd) return [];
    if (m.durationTurns !== undefined) {
      const remaining = m.durationTurns - 1;
      return remaining > 0 ? [{ ...m, durationTurns: remaining }] : [];
    }
    return [m];
  });
  activeCombatUnit.abilitiesUsedThisTurn = undefined;
  activeCombatUnit.consecutiveHitsByTargetThisTurn = undefined;
  accumulateZeroedInOnTurnEnd(activeCombatUnit);
  activeCombatUnit.hexesMovedThisTurn = 0;

  // Decrement TURN_END conditions (e.g. CHARMED, BLINDED, HENOSIS, MORTAL_EBB) and resolve onRemoved / onExpireApplyCondition generically
  tickUnitConditions(activeCombatUnit, 'TURN_END', state);

  if (activeCombatUnit.passives?.some((p) => p.unspentApVirtualHeight) && unspent > 0) {
    activeCombatUnit.virtualElevation = Math.min(1, Math.max(activeCombatUnit.virtualElevation ?? 0, unspent));
  }

  const nextActiveUnitId = advanceTurnClock(state);
  state.outcome = evaluateEncounterOutcome(state.objectives, state);
  return { nextActiveUnitId, presentation };
}

/**
 * Concludes the active unit's turn, applies the unspent AP recovery refund,
 * and advances the CTB clock to hand off the next turn.
 */
export function endActiveTurn(
  state: CombatState,
  unspentApOverride?: number
): string {
  return endActiveTurnWithSummary(state, unspentApOverride).nextActiveUnitId;
}

/**
 * Computes pure preview initiative gauges after `elapsedTicks` of CTB clock advancement
 * so UI animations can render gauge progression without mutating live CombatState.
 */
export function computeClockAdvancePreviewGauges(
  state: CombatState,
  elapsedTicks: number
): Readonly<Record<string, number>> {
  const gauges: Record<string, number> = {};
  const threshold = ACTION_ECONOMY_CONFIG.gaugeTurnThreshold;
  for (const cu of state.units.values()) {
    if (cu.isDefeated) {
      gauges[cu.unit.id] = cu.initiativeGauge;
    } else {
      gauges[cu.unit.id] = Math.min(
        threshold,
        cu.initiativeGauge + getEffectiveSpeed(cu) * elapsedTicks
      );
    }
  }
  return gauges;
}

/**
 * Calculates the number of CTB clock ticks required to advance to the next ready unit
 * after the currently acting unit concludes their turn with unspent AP.
 * Returns 0 if another unit is already ready (>= 100) or if the actor's banked AP puts them >= 100.
 */
export function calculateTurnTransitionTicks(
  state: CombatState,
  actingUnitId: string,
  unspentAp: number
): number {
  const livingUnits = Array.from(state.units.values()).filter((cu) => !cu.isDefeated);
  if (livingUnits.length === 0) return 0;

  const participants = livingUnits.map((cu) => {
    let gauge = cu.initiativeGauge;
    if (cu.unit.id === actingUnitId) {
      const overflow = Math.max(0, gauge - ACTION_ECONOMY_CONFIG.gaugeTurnThreshold);
      gauge = calculateTurnResetGauge(unspentAp, overflow);
    }
    return {
      id: cu.unit.id,
      gauge,
      speed: getEffectiveSpeed(cu)
    };
  });

  if (participants.some((p) => p.gauge >= ACTION_ECONOMY_CONFIG.gaugeTurnThreshold)) {
    return 0;
  }

  const { ticks } = stepClockUntilReady(participants);
  return ticks;
}

