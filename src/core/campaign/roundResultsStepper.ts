import { CampaignState } from './types';
import { PyramidBoardState } from './pyramidBoard';
import { RivalCompany } from './rivalCompany';
import { HeadToHeadLedger } from './leagueScoring';
import {
  OffscreenBoutOutcome,
  resolveSingleOffscreenBout
} from './rivalBoutResolver';
import {
  PendingRoundResolution,
  finalizeCampaignRound
} from './transitions';
import { InBattleXp } from '../combat/types';

export interface RoundResultsStepperState {
  readonly pending: PendingRoundResolution;
  readonly resolvedCount: number;
  readonly board: PyramidBoardState;
  readonly rivalCompanies: readonly RivalCompany[];
  readonly h2hLedger: HeadToHeadLedger;
  readonly earnedXpByRivalId: Readonly<Record<string, InBattleXp>>;
  readonly outcomes: readonly OffscreenBoutOutcome[];
  readonly finalizedCampaign: CampaignState | null;
}

/**
 * Initializes the frame-stepped Round Results state machine.
 * If no off-screen rival bouts are scheduled, finalizes immediately.
 */
export function createRoundResultsStepperState(
  pending: PendingRoundResolution
): RoundResultsStepperState {
  if (pending.offscreenDescriptors.length === 0) {
    const finalizedCampaign = finalizeCampaignRound(
      pending,
      pending.board,
      pending.rivalCompanies,
      pending.h2hLedger,
      pending.earnedXpByRivalId
    );
    return {
      pending,
      resolvedCount: 0,
      board: finalizedCampaign.pyramidBoard,
      rivalCompanies: finalizedCampaign.rivalCompanies,
      h2hLedger: finalizedCampaign.h2hLedger,
      earnedXpByRivalId: pending.earnedXpByRivalId,
      outcomes: [],
      finalizedCampaign
    };
  }

  return {
    pending,
    resolvedCount: 0,
    board: pending.board,
    rivalCompanies: pending.rivalCompanies,
    h2hLedger: pending.h2hLedger,
    earnedXpByRivalId: pending.earnedXpByRivalId,
    outcomes: [],
    finalizedCampaign: null
  };
}

/**
 * Advances the stepper by exactly 1 off-screen rival bout, finalizing the round
 * automatically once the final descriptor resolves.
 */
export function stepNextOffscreenBout(
  stepper: RoundResultsStepperState,
  options?: { readonly maxTurns?: number }
): RoundResultsStepperState {
  if (stepper.finalizedCampaign) {
    return stepper;
  }

  const descriptors = stepper.pending.offscreenDescriptors;
  if (stepper.resolvedCount >= descriptors.length) {
    const finalizedCampaign = finalizeCampaignRound(
      stepper.pending,
      stepper.board,
      stepper.rivalCompanies,
      stepper.h2hLedger,
      stepper.earnedXpByRivalId
    );
    return {
      ...stepper,
      board: finalizedCampaign.pyramidBoard,
      rivalCompanies: finalizedCampaign.rivalCompanies,
      h2hLedger: finalizedCampaign.h2hLedger,
      finalizedCampaign
    };
  }

  const descriptor = descriptors[stepper.resolvedCount];
  const stepResult = resolveSingleOffscreenBout({
    board: stepper.board,
    rivalCompanies: stepper.rivalCompanies,
    h2hLedger: stepper.h2hLedger,
    descriptor,
    stage: stepper.pending.round,
    seed: stepper.pending.roundSeed,
    maxTurns: options?.maxTurns
  });

  const nextEarnedXp: Record<string, InBattleXp> = {
    ...stepper.earnedXpByRivalId,
    ...stepResult.outcome.retainedXpByRivalId
  };
  const nextOutcomes = [...stepper.outcomes, stepResult.outcome];
  const nextResolvedCount = stepper.resolvedCount + 1;

  if (nextResolvedCount >= descriptors.length) {
    const finalizedCampaign = finalizeCampaignRound(
      stepper.pending,
      stepResult.board,
      stepResult.rivalCompanies,
      stepResult.h2hLedger,
      nextEarnedXp
    );
    return {
      pending: stepper.pending,
      resolvedCount: nextResolvedCount,
      board: finalizedCampaign.pyramidBoard,
      rivalCompanies: finalizedCampaign.rivalCompanies,
      h2hLedger: finalizedCampaign.h2hLedger,
      earnedXpByRivalId: nextEarnedXp,
      outcomes: nextOutcomes,
      finalizedCampaign
    };
  }

  return {
    pending: stepper.pending,
    resolvedCount: nextResolvedCount,
    board: stepResult.board,
    rivalCompanies: stepResult.rivalCompanies,
    h2hLedger: stepResult.h2hLedger,
    earnedXpByRivalId: nextEarnedXp,
    outcomes: nextOutcomes,
    finalizedCampaign: null
  };
}

/**
 * Synchronously resolves all remaining off-screen bouts and finalizes the round
 * (used by the instant-reveal skip control).
 */
export function revealAllRoundResults(
  stepper: RoundResultsStepperState,
  options?: { readonly maxTurns?: number }
): RoundResultsStepperState {
  let current = stepper;
  while (!current.finalizedCampaign) {
    const next = stepNextOffscreenBout(current, options);
    if (next === current) break;
    current = next;
  }
  return current;
}
