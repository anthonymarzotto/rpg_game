import {
  PYRAMID_TILE_COUNT,
  PyramidBoardState,
  getPyramidBoardStats
} from './pyramidBoard';
import {
  HeadToHeadLedger,
  LeagueStandingEntry,
  getFirstPlaceLotContenders
} from './leagueScoring';

/**
 * Default League Points target required to fulfill a standard LP-threshold Conjunction Decree.
 */
export const DEFAULT_CONJUNCTION_TARGET_LP = 45;

/**
 * Discriminated union for Conjunction victory conditions, designed to extend cleanly
 * with future spatial/board decrees (e.g., Receding Starlight, Three Seals & The Heart).
 */
export type ConjunctionDecree = {
  readonly type: 'LP_TARGET';
  readonly targetLp: number;
};

/**
 * Canonical reason a Conjunction closed at end of round.
 */
export type ConjunctionEndReason = 'DECREE_FULFILLED' | 'BOARD_EXHAUSTED';

/**
 * Minimal canonical Conjunction closure record stored on CampaignState.
 * Derived presentation details (final standings, winner display name, player-winner check,
 * and Falling Star's Favor epilogue card) are computed deterministically from the frozen
 * CampaignState rather than duplicated here.
 */
export interface ConjunctionResult {
  readonly concludedAtRound: number;
  readonly concludedAt: number;
  readonly reason: ConjunctionEndReason;
  readonly winnerCompanyId: string;
  readonly decidedByLot: boolean;
  /** Chosen player roster unit ID once the player guides the Falling Star's Favor (unset until chosen; unused on Rival wins) */
  readonly grantedWishUnitId?: string;
}

export interface EvaluateConjunctionEndParams {
  readonly board: PyramidBoardState;
  readonly standings: readonly LeagueStandingEntry[];
  readonly h2hLedger: HeadToHeadLedger;
  readonly decree: ConjunctionDecree;
  readonly round: number;
  readonly timestamp?: number;
}

/**
 * Creates the default LP-threshold Conjunction Decree (`45 LP` unless overridden).
 */
export function createDefaultConjunctionDecree(
  targetLp: number = DEFAULT_CONJUNCTION_TARGET_LP
): ConjunctionDecree {
  const safeTarget =
    Number.isFinite(targetLp) && Math.floor(targetLp) >= 1
      ? Math.floor(targetLp)
      : DEFAULT_CONJUNCTION_TARGET_LP;
  return {
    type: 'LP_TARGET',
    targetLp: safeTarget
  };
}

/**
 * Formats a concise player-facing label describing the active Conjunction Decree goal.
 */
export function formatConjunctionDecreeGoal(decree: ConjunctionDecree): string {
  switch (decree.type) {
    case 'LP_TARGET':
      return `First to ${decree.targetLp} LP`;
  }
}

/**
 * Validates that an unknown runtime value conforms to a valid ConjunctionDecree.
 */
export function isValidConjunctionDecree(value: unknown): value is ConjunctionDecree {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const decree = value as Record<string, unknown>;
  return (
    decree.type === 'LP_TARGET' &&
    typeof decree.targetLp === 'number' &&
    Number.isInteger(decree.targetLp) &&
    decree.targetLp >= 1
  );
}

/**
 * Evaluates whether the Conjunction concludes at the end of `round` after all player
 * and off-screen rival bouts have resolved.
 *
 * Returns a minimal canonical `ConjunctionResult` when either:
 * 1. The `#1` company meets or exceeds `decree.targetLp` (`DECREE_FULFILLED`), or
 * 2. All 100 Living Pyramid triangles are permanently locked at 3★ (`BOARD_EXHAUSTED`).
 *
 * Returns `null` if the Conjunction remains active.
 */
export function evaluateConjunctionEnd(
  params: EvaluateConjunctionEndParams
): ConjunctionResult | null {
  const { board, standings, h2hLedger, decree, round } = params;
  if (standings.length === 0) {
    return null;
  }

  const leader = standings[0];
  let reason: ConjunctionEndReason | null = null;

  if (decree.type === 'LP_TARGET' && leader.leaguePoints >= decree.targetLp) {
    reason = 'DECREE_FULFILLED';
  } else {
    const stats = getPyramidBoardStats(board);
    if (stats.lockedCount >= PYRAMID_TILE_COUNT) {
      reason = 'BOARD_EXHAUSTED';
    }
  }

  if (!reason) {
    return null;
  }

  const lotContenders = getFirstPlaceLotContenders(standings, h2hLedger);

  return {
    concludedAtRound: round,
    concludedAt: params.timestamp ?? Date.now(),
    reason,
    winnerCompanyId: leader.companyId,
    decidedByLot: lotContenders.length > 1
  };
}
