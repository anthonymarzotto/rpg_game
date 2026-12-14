import { describe, it, expect } from 'vitest';
import {
  PYRAMID_TILES,
  createInitialPyramidBoard,
  recordStarClaim
} from './pyramidBoard';
import {
  LeagueParticipant,
  computeLeagueStandings,
  createEmptyHeadToHeadLedger,
  recordHeadToHeadResult
} from './leagueScoring';
import {
  DEFAULT_CONJUNCTION_TARGET_LP,
  createDefaultConjunctionDecree,
  evaluateConjunctionEnd,
  formatConjunctionDecreeGoal,
  isValidConjunctionDecree
} from './conjunction';

function makeParticipant(
  id: string,
  name: string,
  leaguePoints: number,
  isPlayer = false
): LeagueParticipant {
  return {
    id,
    name,
    isPlayer,
    accentHex: isPlayer ? '#d97706' : '#ef4444',
    leaguePoints,
    victories: leaguePoints,
    defeats: 0
  };
}

describe('Conjunction Decree Model & End-of-Round Closure Evaluation', () => {
  it('creates default and custom LP_TARGET decrees and formats player-facing goals', () => {
    const def = createDefaultConjunctionDecree();
    expect(def).toEqual({ type: 'LP_TARGET', targetLp: DEFAULT_CONJUNCTION_TARGET_LP });
    expect(def.targetLp).toBe(45);
    expect(formatConjunctionDecreeGoal(def)).toBe('First to 45 LP');

    const custom = createDefaultConjunctionDecree(25);
    expect(custom).toEqual({ type: 'LP_TARGET', targetLp: 25 });
    expect(formatConjunctionDecreeGoal(custom)).toBe('First to 25 LP');

    expect(isValidConjunctionDecree(def)).toBe(true);
    expect(isValidConjunctionDecree({ type: 'LP_TARGET', targetLp: 0 })).toBe(false);
    expect(isValidConjunctionDecree({ type: 'UNKNOWN', targetLp: 45 })).toBe(false);
    expect(isValidConjunctionDecree(null)).toBe(false);
  });

  it('returns null while all companies remain below targetLp and board has open tiles', () => {
    const board = createInitialPyramidBoard();
    const h2h = createEmptyHeadToHeadLedger();
    const standings = computeLeagueStandings(
      [
        makeParticipant('player', 'Silver Lantern', 44, true),
        makeParticipant('rival-1', 'Crimson Banner', 42),
        makeParticipant('rival-2', 'Teal Veil', 30),
        makeParticipant('rival-3', 'Violet Crown', 20)
      ],
      board,
      h2h,
      500
    );

    const result = evaluateConjunctionEnd({
      board,
      standings,
      h2hLedger: h2h,
      decree: createDefaultConjunctionDecree(45),
      round: 26,
      timestamp: 123456
    });

    expect(result).toBeNull();
  });

  it('concludes with DECREE_FULFILLED when #1 meets or exceeds targetLp and crowns the highest scorer', () => {
    const board = createInitialPyramidBoard();
    const h2h = createEmptyHeadToHeadLedger();
    // Both player (45) and rival-1 (46) cross 45 LP in the same round -> rival-1 wins
    const standings = computeLeagueStandings(
      [
        makeParticipant('player', 'Silver Lantern', 45, true),
        makeParticipant('rival-1', 'Crimson Banner', 46),
        makeParticipant('rival-2', 'Teal Veil', 32),
        makeParticipant('rival-3', 'Violet Crown', 28)
      ],
      board,
      h2h,
      777
    );

    const result = evaluateConjunctionEnd({
      board,
      standings,
      h2hLedger: h2h,
      decree: createDefaultConjunctionDecree(45),
      round: 27,
      timestamp: 999999
    });

    expect(result).toEqual({
      concludedAtRound: 27,
      concludedAt: 999999,
      reason: 'DECREE_FULFILLED',
      winnerCompanyId: 'rival-1',
      decidedByLot: false
    });
  });

  it('flags decidedByLot when an N-way tie (2-, 3-, or 4-way) separates #1 via Starlight Lot', () => {
    const board = createInitialPyramidBoard();
    const h2h = createEmptyHeadToHeadLedger();
    const standings = computeLeagueStandings(
      [
        makeParticipant('player', 'Silver Lantern', 45, true),
        makeParticipant('rival-1', 'Crimson Banner', 45),
        makeParticipant('rival-2', 'Teal Veil', 45),
        makeParticipant('rival-3', 'Violet Crown', 45)
      ],
      board,
      h2h,
      9001
    );

    const result = evaluateConjunctionEnd({
      board,
      standings,
      h2hLedger: h2h,
      decree: createDefaultConjunctionDecree(45),
      round: 30,
      timestamp: 1000
    });

    expect(result).not.toBeNull();
    expect(result!.reason).toBe('DECREE_FULFILLED');
    expect(result!.winnerCompanyId).toBe(standings[0].companyId);
    expect(result!.decidedByLot).toBe(true);
  });

  it('does not flag decidedByLot when H2H cleanly breaks an LP tie for #1', () => {
    const board = createInitialPyramidBoard();
    const h2h = recordHeadToHeadResult(createEmptyHeadToHeadLedger(), 'player', 'rival-1');
    const standings = computeLeagueStandings(
      [
        makeParticipant('player', 'Silver Lantern', 45, true),
        makeParticipant('rival-1', 'Crimson Banner', 45),
        makeParticipant('rival-2', 'Teal Veil', 30),
        makeParticipant('rival-3', 'Violet Crown', 20)
      ],
      board,
      h2h,
      9001
    );

    const result = evaluateConjunctionEnd({
      board,
      standings,
      h2hLedger: h2h,
      decree: createDefaultConjunctionDecree(45),
      round: 28,
      timestamp: 2000
    });

    expect(result).toEqual({
      concludedAtRound: 28,
      concludedAt: 2000,
      reason: 'DECREE_FULFILLED',
      winnerCompanyId: 'player',
      decidedByLot: false
    });
  });

  it('concludes with BOARD_EXHAUSTED when all 100 triangles are locked at 3★ below targetLp', () => {
    let board = createInitialPyramidBoard();
    for (const tile of PYRAMID_TILES) {
      board = recordStarClaim(board, tile.classId, 'player', 1);
      board = recordStarClaim(board, tile.classId, 'rival-1', 2);
      board = recordStarClaim(board, tile.classId, 'rival-2', 3);
    }

    const h2h = createEmptyHeadToHeadLedger();
    const standings = computeLeagueStandings(
      [
        makeParticipant('player', 'Silver Lantern', 100, true),
        makeParticipant('rival-1', 'Crimson Banner', 200),
        makeParticipant('rival-2', 'Teal Veil', 300),
        makeParticipant('rival-3', 'Violet Crown', 0)
      ],
      board,
      h2h,
      404
    );

    const result = evaluateConjunctionEnd({
      board,
      standings,
      h2hLedger: h2h,
      decree: createDefaultConjunctionDecree(500),
      round: 95,
      timestamp: 3000
    });

    expect(result).toEqual({
      concludedAtRound: 95,
      concludedAt: 3000,
      reason: 'BOARD_EXHAUSTED',
      winnerCompanyId: 'rival-2',
      decidedByLot: false
    });
  });
});
