import { CombatState, CombatUnit } from '../combat/types';
import { endActiveTurn } from '../combat/turnClock';
import { canMove, canExecuteAbility } from '../combat/validator';
import { DiceRoller } from '../combat/dice';
import { AIAction, AIDecisionOptions } from './types';
import {
  AIActionResult,
  decideNextAction,
  executeAiAction
} from './decisionEngine';

export interface AiTurnStepPreparation {
  readonly status: 'READY' | 'TURN_ENDED' | 'FAULT';
  readonly action?: AIAction;
  readonly faultReason?: string;
}

export interface AiTurnStepOutcome {
  readonly status: 'EXECUTED' | 'CONSERVED' | 'TURN_ENDED' | 'FAULT';
  readonly action?: AIAction;
  readonly result?: AIActionResult;
  readonly faultReason?: string;
  readonly error?: unknown;
}

export interface AiStepExecutionHooks {
  readonly decideFn?: typeof decideNextAction;
  readonly executeFn?: typeof executeAiAction;
}

function formatFaultActionName(action: AIAction): string {
  if (action.type === 'MOVE') {
    return `Move to (${action.destination.q}, ${action.destination.r})`;
  }
  if (action.type === 'ABILITY') {
    return action.ability.name;
  }
  return 'Action';
}

function recordAiFault(
  state: CombatState,
  actor: CombatUnit,
  action: AIAction,
  reason: string,
  kind: 'validation' | 'error'
): void {
  if (state.aiDecisionLog && state.aiDecisionLog.length > 0) {
    const lastIdx = state.aiDecisionLog.length - 1;
    (state.aiDecisionLog as any[])[lastIdx] = {
      ...state.aiDecisionLog[lastIdx],
      faultReason: reason
    };
  }

  const actionName = formatFaultActionName(action);
  const verb = kind === 'validation' ? 'failed' : 'threw error on';
  console.warn(`[AI Fault] ${actor.unit.name} ${verb} ${actionName}: ${reason}`);

  const message =
    kind === 'validation'
      ? `⚠️ [AI Fault] ${actor.unit.name} could not execute ${actionName}: ${reason}. Conserving remaining AP.`
      : `⚠️ [AI Fault] ${actor.unit.name} error executing ${actionName}: ${reason}. Conserving remaining AP.`;

  state.combatLog.push({
    turnNumber: state.turnNumber,
    actorUnitId: actor.unit.id,
    actionId: 'ai_fault',
    message,
    metadata: {
      type: 'GENERIC',
      actor: actor.unit.name,
      text: `⚠️ [AI Fault] ${actionName}: ${reason}`
    }
  });
}

/**
 * Decides the next AI action, records its decision trace in `state.aiDecisionLog`,
 * and pre-validates it against authoritative combat rules (`canMove` / `canExecuteAbility`).
 */
export function prepareAiTurnStep(
  state: CombatState,
  actorUnitId: string,
  options?: AIDecisionOptions,
  hooks?: AiStepExecutionHooks
): AiTurnStepPreparation {
  const actor = state.units.get(actorUnitId);
  if (
    !actor ||
    actor.isDefeated ||
    actor.currentHp <= 0 ||
    actor.currentAp <= 0 ||
    state.activeUnitId !== actorUnitId ||
    state.outcome !== 'IN_PROGRESS'
  ) {
    return { status: 'TURN_ENDED' };
  }

  const decide = hooks?.decideFn ?? decideNextAction;
  const action = decide(state, actorUnitId, options);

  if (!state.aiDecisionLog) {
    state.aiDecisionLog = [];
  }
  const decisionLog = state.aiDecisionLog;
  const lastTrace = decisionLog[decisionLog.length - 1];
  if (!lastTrace || lastTrace.chosenAction !== action) {
    decisionLog.push({
      turnNumber: state.turnNumber,
      actorUnitId,
      actorName: actor.unit.name,
      profile: 'BRAWLER',
      weights: {
        killBonus: 20,
        expectedDamageWeight: 1.5,
        vulnerabilityWeight: 2,
        flankWeight: 3,
        standoffWeight: 2,
        preferredStandoffRange: 1,
        focusFireWeight: 4,
        apConservationThreshold: 5
      },
      currentAp: actor.currentAp,
      chosenAction: action,
      topCandidates: [{ type: action.type, action, score: action.score, reason: action.reason, rank: 1 }],
      totalCandidatesEvaluated: 1,
      apConservationThreshold: 5,
      timestamp: Date.now()
    });
  }

  let validationReason: string | undefined;
  if (action.type === 'MOVE') {
    const validation = canMove(state, actorUnitId, action.destination);
    if (!validation.valid) {
      validationReason = validation.reason ?? 'Invalid move destination';
    }
  } else if (action.type === 'ABILITY') {
    const validation = canExecuteAbility(state, actorUnitId, action.ability, {
      coord: action.target.coord,
      targetUnitId: action.target.targetUnitId
    });
    if (!validation.valid) {
      validationReason = validation.reason ?? 'Invalid ability execution';
    }
  }

  if (validationReason) {
    recordAiFault(state, actor, action, validationReason, 'validation');
    return { status: 'FAULT', action, faultReason: validationReason };
  }

  return { status: 'READY', action };
}

/**
 * Executes a validated AI action against `CombatState`, capturing runtime errors
 * and recording structured fault diagnostics without throwing.
 */
export function commitAiTurnStep(
  state: CombatState,
  actorUnitId: string,
  action: AIAction,
  diceRoller?: DiceRoller,
  hooks?: AiStepExecutionHooks
): AiTurnStepOutcome {
  const actor = state.units.get(actorUnitId);
  if (!actor) {
    return { status: 'TURN_ENDED' };
  }

  const execute = hooks?.executeFn ?? executeAiAction;
  let result: AIActionResult;
  try {
    result = execute(state, actorUnitId, action, diceRoller);
  } catch (error: unknown) {
    const faultReason = error instanceof Error ? error.message : String(error);
    recordAiFault(state, actor, action, faultReason, 'error');
    return { status: 'FAULT', action, faultReason, error };
  }

  if (result.type === 'CONSERVE_AP') {
    return { status: 'CONSERVED', action, result };
  }

  return { status: 'EXECUTED', action, result };
}

/**
 * Core single-step AI turn executor shared by headless simulations (`executeAiTurn`)
 * and interactive async UI sequencing (`asyncTurnSequencer.ts`).
 */
export function executeAiTurnStep(
  state: CombatState,
  actorUnitId: string,
  options?: AIDecisionOptions,
  hooks?: AiStepExecutionHooks
): AiTurnStepOutcome {
  const prep = prepareAiTurnStep(state, actorUnitId, options, hooks);
  if (prep.status !== 'READY' || !prep.action) {
    return {
      status: prep.status === 'FAULT' ? 'FAULT' : 'TURN_ENDED',
      action: prep.action,
      faultReason: prep.faultReason
    };
  }
  return commitAiTurnStep(state, actorUnitId, prep.action, options?.diceRoller, hooks);
}

/**
 * Headless turn runner that executes AI decisions iteratively until AP is exhausted
 * or conserved, concluding the turn cleanly with CTB gauge recovery.
 */
export function executeAiTurn(
  state: CombatState,
  actorUnitId: string,
  options?: AIDecisionOptions
): readonly AIAction[] {
  const executedActions: AIAction[] = [];
  let steps = 0;
  const maxSteps = 10;

  try {
    while (steps < maxSteps) {
      steps++;
      const stepOutcome = executeAiTurnStep(state, actorUnitId, options);
      if (stepOutcome.action) {
        executedActions.push(stepOutcome.action);
      }

      if (
        stepOutcome.status === 'FAULT' ||
        stepOutcome.status === 'TURN_ENDED' ||
        stepOutcome.status === 'CONSERVED' ||
        state.outcome !== 'IN_PROGRESS'
      ) {
        break;
      }
    }
  } finally {
    if (state.activeUnitId === actorUnitId && state.outcome === 'IN_PROGRESS') {
      endActiveTurn(state);
    }
  }
  return executedActions;
}
