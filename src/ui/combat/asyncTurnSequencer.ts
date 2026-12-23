import { CombatState, CombatUnit } from '../../core/combat/types';
import { DiceRoller, SeededDiceRoller } from '../../core/combat/dice';
import {
  AIAction,
  AIActionResult,
  decideNextAction,
  executeAiAction,
  prepareAiTurnStep,
  commitAiTurnStep
} from '../../core/ai';
import { ACTION_ECONOMY_CONFIG } from '../../core/config/balance';
import { endActiveTurn, calculateTurnTransitionTicks } from '../../core/combat/turnClock';

export type AISpeedMode = 'NORMAL' | 'FAST' | 'INSTANT';

export interface TurnPacingConfig {
  readonly stepDelayMs: number;
  readonly turnTransitionDelayMs: number;
  readonly clockAdvancementTotalMs?: number;
}

export const PACING_PRESETS: Record<AISpeedMode, TurnPacingConfig> = {
  NORMAL: { stepDelayMs: 600, turnTransitionDelayMs: 400, clockAdvancementTotalMs: 1000 },
  FAST: { stepDelayMs: 200, turnTransitionDelayMs: 150, clockAdvancementTotalMs: 300 },
  INSTANT: { stepDelayMs: 0, turnTransitionDelayMs: 0, clockAdvancementTotalMs: 0 }
};

export interface ClockPacingResult {
  readonly totalDurationMs: number;
  readonly stepIntervalMs: number;
}

/**
 * Calculates the visual CTB clock advancement pacing.
 * When ticks > 0:
 * - NORMAL: ~1000ms duration, interval = Math.max(50, Math.floor(1000 / ticks))
 * - FAST: ~300ms duration, interval = Math.max(25, Math.floor(300 / ticks))
 * - INSTANT: 0ms duration, interval = 0
 * When ticks === 0: 0ms duration (immediate transition).
 */
export function calculateClockPacing(
  ticks: number,
  speed: AISpeedMode
): ClockPacingResult {
  if (ticks <= 0 || speed === 'INSTANT') {
    return { totalDurationMs: 0, stepIntervalMs: 0 };
  }

  const totalDurationMs = speed === 'FAST' ? 300 : 1000;
  const minInterval = speed === 'FAST' ? 25 : 50;
  const stepIntervalMs = Math.max(minInterval, Math.floor(totalDurationMs / ticks));

  return { totalDurationMs, stepIntervalMs };
}

export interface CombatExecutionObserver {
  readonly onTurnTransitionStart?: (actor: CombatUnit) => void;
  readonly onClockAdvancing?: (ticks: number, stepIntervalMs: number) => void;
  readonly onActionStart?: (
    actor: CombatUnit,
    action: AIAction,
    description: string
  ) => void;
  readonly onActionResolved?: (
    actor: CombatUnit,
    action: AIAction,
    result: AIActionResult
  ) => unknown | Promise<unknown>;
  readonly onActionFault?: (
    actor: CombatUnit,
    action: AIAction,
    reason: string
  ) => void;
  readonly onTurnCompleted?: (actor: CombatUnit, unspentAp: number) => void;
}

/**
 * Generates an intuitive, readable description of an AI action for UI feedback.
 */
export function formatActionDescription(
  state: CombatState,
  actor: CombatUnit,
  action: AIAction
): string {
  const actorName = actor.unit.name.split(' ')[0];

  if (action.type === 'MOVE') {
    return `${actorName} moves to (${action.destination.q}, ${action.destination.r})`;
  }

  if (action.type === 'ABILITY') {
    const targetUnitId = action.target.targetUnitId;
    if (targetUnitId) {
      const targetCu = state.units.get(targetUnitId);
      const targetName = targetCu?.unit.name ?? 'target';
      return `${actorName} uses ${action.ability.name} on ${targetName}`;
    }
    if (action.target.coord) {
      return `${actorName} casts ${action.ability.name} at (${action.target.coord.q}, ${action.target.coord.r})`;
    }
    return `${actorName} uses ${action.ability.name}`;
  }

  const unspent = actor.currentAp;
  const refund = unspent * ACTION_ECONOMY_CONFIG.gaugeRecoveryPerUnspentAp;
  return `${actorName} banks ${unspent} AP (+${refund} Initiative)`;
}

/**
 * Cancellable async delay helper using standard AbortSignal.
 */
export function delayWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0 || signal?.aborted) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onAbort = () => {
      if (timer !== undefined) clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      resolve();
    };

    timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

const defaultSequencerDiceRoller = new SeededDiceRoller();

/**
 * Interactive UI pacing wrapper around core AI turn sequencing (`prepareAiTurnStep` / `commitAiTurnStep`).
 * Owns only async animation delays, AbortSignal cancellation, and observer notifications.
 */
export async function executeHostileTurnAsync(
  state: CombatState,
  actorUnitId: string,
  pacing: TurnPacingConfig = PACING_PRESETS.NORMAL,
  observer?: CombatExecutionObserver,
  signal?: AbortSignal,
  diceRoller: DiceRoller = defaultSequencerDiceRoller
): Promise<void> {
  if (signal?.aborted) return;

  const actor = state.units.get(actorUnitId);
  if (
    !actor ||
    actor.isDefeated ||
    state.activeUnitId !== actorUnitId ||
    state.outcome !== 'IN_PROGRESS'
  ) {
    return;
  }

  try {
    // 1. Initial turn transition buffer
    observer?.onTurnTransitionStart?.(actor);
    if (pacing.turnTransitionDelayMs > 0) {
      await delayWithAbort(pacing.turnTransitionDelayMs, signal);
      if (signal?.aborted) return;
    }

    // 2. Paced action loop delegated to core AI turn sequencer
    let steps = 0;
    const maxSteps = 10;
    const hooks = { decideFn: decideNextAction, executeFn: executeAiAction };

    while (
      steps < maxSteps &&
      !signal?.aborted &&
      actor.currentAp > 0 &&
      state.activeUnitId === actorUnitId &&
      state.outcome === 'IN_PROGRESS' &&
      !actor.isDefeated
    ) {
      steps++;

      const prep = prepareAiTurnStep(state, actorUnitId, { diceRoller }, hooks);
      if (prep.status === 'TURN_ENDED' || !prep.action) {
        break;
      }
      if (prep.status === 'FAULT') {
        observer?.onActionFault?.(actor, prep.action, prep.faultReason ?? 'Invalid AI action');
        break;
      }

      const description = formatActionDescription(state, actor, prep.action);
      observer?.onActionStart?.(actor, prep.action, description);

      const outcome = commitAiTurnStep(state, actorUnitId, prep.action, diceRoller, hooks);
      if (outcome.status === 'FAULT' || !outcome.result) {
        observer?.onActionFault?.(actor, prep.action, outcome.faultReason ?? 'AI execution error');
        break;
      }

      await observer?.onActionResolved?.(actor, prep.action, outcome.result);
      if (signal?.aborted) return;

      if (outcome.status === 'CONSERVED' || state.outcome !== 'IN_PROGRESS') {
        break;
      }

      if (pacing.stepDelayMs > 0) {
        await delayWithAbort(pacing.stepDelayMs, signal);
        if (signal?.aborted) return;
      }
    }
  } catch (unexpectedErr: unknown) {
    console.error(`[AI Turn Sequencer] Unexpected error during turn for ${actor.unit.name}:`, unexpectedErr);
    state.combatLog.push({
      turnNumber: state.turnNumber,
      actorUnitId: actor.unit.id,
      actionId: 'ai_fault',
      message: `⚠️ [AI Fault] Turn halted due to unexpected error: ${unexpectedErr instanceof Error ? unexpectedErr.message : String(unexpectedErr)}. Conserving AP.`,
      metadata: {
        type: 'GENERIC',
        actor: actor.unit.name,
        text: `⚠️ [AI Fault] Unexpected turn error`
      }
    });
  } finally {
    // 3. Conclude turn and apply CTB recovery if turn is still active
    if (
      !signal?.aborted &&
      state.activeUnitId === actorUnitId &&
      state.outcome === 'IN_PROGRESS'
    ) {
      const unspent = actor.currentAp;
      const ticks = calculateTurnTransitionTicks(state, actorUnitId, unspent);
      const speedMode: AISpeedMode =
        pacing.clockAdvancementTotalMs !== undefined
          ? pacing.clockAdvancementTotalMs === 0
            ? 'INSTANT'
            : pacing.clockAdvancementTotalMs <= 300
            ? 'FAST'
            : 'NORMAL'
          : pacing.stepDelayMs === 0
          ? 'INSTANT'
          : pacing.stepDelayMs <= 200
          ? 'FAST'
          : 'NORMAL';

      const clockPacing = calculateClockPacing(ticks, speedMode);
      if (clockPacing.totalDurationMs > 0) {
        observer?.onClockAdvancing?.(ticks, clockPacing.stepIntervalMs);
        await delayWithAbort(clockPacing.totalDurationMs, signal);
      }
      endActiveTurn(state);
      observer?.onTurnCompleted?.(actor, unspent);
    }
  }
}
