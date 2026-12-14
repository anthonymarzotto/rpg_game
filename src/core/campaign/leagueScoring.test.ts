import { describe, it, expect } from 'vitest';
import {
  createInitialPyramidBoard,
  recordStarClaim
} from './pyramidBoard';
import {
  LeagueParticipant,
  computeCampaignStandings,
  computeCompanyClaimsWon,
  computeCompanyTerritoryCounts,
  computeLeagueStandings,
  computeStarlightLotRoll,
  createEmptyHeadToHeadLedger,
  extractStandingsRankMap,
  getFirstPlaceLotContenders,
  getHeadToHeadRecord,
  getStarRankLeaguePoints,
  getTotalHeadToHeadWins,
  recordHeadToHeadResult
} from './leagueScoring';
import { createCampaign } from './campaignFactory';

function makeParticipant(
  id: string,
  name: string,
  leaguePoints: number,
  victories = 0,
  defeats = 0,
  isPlayer = false
): LeagueParticipant {
  return {
    id,
    name,
    isPlayer,
    accentHex: isPlayer ? '#f59e0b' : '#ef4444',
    leaguePoints,
    victories,
    defeats
  };
}

describe('Territory League Scoring, Claims Won, H2H & Standings', () => {
  it('awards strictly additive 1★ = 1, 2★ = 2, 3★ = 3 League Points with zero Face-Off bonus', () => {
    expect(getStarRankLeaguePoints(1)).toBe(1);
    expect(getStarRankLeaguePoints(2)).toBe(2);
    expect(getStarRankLeaguePoints(3)).toBe(3);
  });

  it('tracks Claims Won separately from currently controlled tiles when tiles are flipped', () => {
    let board = createInitialPyramidBoard();
    // Company A kindles warrior (1★ -> 1 LP), then Company B flips warrior (2★ -> 2 LP)
    // and sweeps thief (1★ + 2★ + 3★ -> 6 LP, permanently locked)
    board = recordStarClaim(board, 'warrior', 'rival-1', 1);
    board = recordStarClaim(board, 'warrior', 'rival-2', 2);
    board = recordStarClaim(board, 'thief', 'rival-2', 3);
    board = recordStarClaim(board, 'thief', 'rival-2', 4);
    board = recordStarClaim(board, 'thief', 'rival-2', 5);

    const claimsA = computeCompanyClaimsWon(board, 'rival-1');
    expect(claimsA).toEqual({ star1: 1, star2: 0, star3: 0, totalLp: 1 });
    expect(claimsA.star1 * 1 + claimsA.star2 * 2 + claimsA.star3 * 3).toBe(claimsA.totalLp);

    const territoryA = computeCompanyTerritoryCounts(board, 'rival-1');
    expect(territoryA).toEqual({ ownedTiles: 0, sanctuariesLocked: 0 });

    const claimsB = computeCompanyClaimsWon(board, 'rival-2');
    expect(claimsB).toEqual({ star1: 1, star2: 2, star3: 1, totalLp: 8 });
    expect(claimsB.star1 * 1 + claimsB.star2 * 2 + claimsB.star3 * 3).toBe(claimsB.totalLp);

    const territoryB = computeCompanyTerritoryCounts(board, 'rival-2');
    expect(territoryB).toEqual({ ownedTiles: 2, sanctuariesLocked: 1 });
  });

  it('records symmetric Head-to-Head wins and losses immutably', () => {
    const empty = createEmptyHeadToHeadLedger();
    expect(getHeadToHeadRecord(empty, 'player', 'rival-1')).toEqual({ wins: 0, losses: 0 });

    const after1 = recordHeadToHeadResult(empty, 'rival-1', 'rival-2');
    expect(getHeadToHeadRecord(after1, 'rival-1', 'rival-2')).toEqual({ wins: 1, losses: 0 });
    expect(getHeadToHeadRecord(after1, 'rival-2', 'rival-1')).toEqual({ wins: 0, losses: 1 });
    // Original ledger untouched
    expect(getHeadToHeadRecord(empty, 'rival-1', 'rival-2')).toEqual({ wins: 0, losses: 0 });

    const after2 = recordHeadToHeadResult(after1, 'rival-1', 'player');
    expect(getTotalHeadToHeadWins(after2, 'rival-1')).toBe(2);
    expect(getTotalHeadToHeadWins(after2, 'rival-1', ['rival-2'])).toBe(1);

    // Self-matchup is a safe no-op
    expect(recordHeadToHeadResult(after2, 'rival-1', 'rival-1')).toBe(after2);
  });

  it('sorts standings by LP, then tied-group H2H, total H2H, 3★ Sanctuaries, Owned Tiles, and stable order', () => {
    let board = createInitialPyramidBoard();
    // Give rival-2 a locked 3★ sanctuary on warrior (1 tile, 1 sanctuary)
    board = recordStarClaim(board, 'warrior', 'rival-2', 1);
    board = recordStarClaim(board, 'warrior', 'rival-2', 2);
    board = recordStarClaim(board, 'warrior', 'rival-2', 3);
    // Give rival-3 two 1★ tiles (2 tiles, 0 sanctuaries)
    board = recordStarClaim(board, 'thief', 'rival-3', 1);
    board = recordStarClaim(board, 'wizard', 'rival-3', 2);

    // Tied at 6 LP between player and rival-1: player beat rival-1 head-to-head
    let h2h = createEmptyHeadToHeadLedger();
    h2h = recordHeadToHeadResult(h2h, 'player', 'rival-1');
    // rival-1 has 2 total H2H wins vs others, while player only beat rival-1 -> tied-group H2H still puts player first
    h2h = recordHeadToHeadResult(h2h, 'rival-1', 'rival-2');
    h2h = recordHeadToHeadResult(h2h, 'rival-1', 'rival-3');

    // Tied at 3 LP between rival-2 and rival-3 with 0 H2H between them -> rival-2 wins on 3★ Sanctuaries (1 vs 0)
    const participants: LeagueParticipant[] = [
      makeParticipant('rival-1', 'Crimson Banner', 6, 4, 1),
      makeParticipant('player', 'Your Company', 6, 4, 1, true),
      makeParticipant('rival-3', 'Violet Crown', 3, 2, 3),
      makeParticipant('rival-2', 'Teal Veil', 3, 2, 3)
    ];

    const standings = computeLeagueStandings(participants, board, h2h, 1001);
    expect(standings.map((s) => s.companyId)).toEqual([
      'player',
      'rival-1',
      'rival-2',
      'rival-3'
    ]);
    expect(standings.map((s) => s.rank)).toEqual([1, 2, 3, 4]);
    expect(standings.every((s) => s.previousRank === null && s.movement === 'same')).toBe(true);
  });

  it('breaks ties by Owned Tiles when LP, H2H, and 3★ Sanctuaries are equal', () => {
    let board = createInitialPyramidBoard();
    board = recordStarClaim(board, 'warrior', 'rival-1', 1);
    board = recordStarClaim(board, 'thief', 'rival-2', 1);
    board = recordStarClaim(board, 'wizard', 'rival-2', 2);

    const standings = computeLeagueStandings(
      [
        makeParticipant('rival-1', 'Crimson Banner', 2),
        makeParticipant('rival-2', 'Teal Veil', 2)
      ],
      board,
      createEmptyHeadToHeadLedger(),
      1002
    );

    expect(standings[0].companyId).toBe('rival-2');
    expect(standings[1].companyId).toBe('rival-1');
  });

  it('computes up, down, and same rank movement arrows against prior-round ranks', () => {
    const board = createInitialPyramidBoard();
    const h2h = createEmptyHeadToHeadLedger();

    const round3Standings = computeLeagueStandings(
      [
        makeParticipant('player', 'Your Company', 5, 3, 0, true),
        makeParticipant('rival-1', 'Crimson Banner', 4, 3, 0),
        makeParticipant('rival-2', 'Teal Veil', 3, 2, 1),
        makeParticipant('rival-3', 'Violet Crown', 1, 1, 2)
      ],
      board,
      h2h,
      1003
    );
    const prevRanks = extractStandingsRankMap(round3Standings);
    expect(prevRanks).toEqual({
      player: 1,
      'rival-1': 2,
      'rival-2': 3,
      'rival-3': 4
    });

    const round4Standings = computeLeagueStandings(
      [
        makeParticipant('player', 'Your Company', 5, 3, 1, true),
        makeParticipant('rival-1', 'Crimson Banner', 7, 4, 0),
        makeParticipant('rival-2', 'Teal Veil', 3, 2, 2),
        makeParticipant('rival-3', 'Violet Crown', 6, 2, 2)
      ],
      board,
      h2h,
      1004,
      prevRanks
    );

    expect(round4Standings.map((s) => ({
      id: s.companyId,
      rank: s.rank,
      prev: s.previousRank,
      delta: s.rankDelta,
      move: s.movement
    }))).toEqual([
      { id: 'rival-1', rank: 1, prev: 2, delta: 1, move: 'up' },
      { id: 'rival-3', rank: 2, prev: 4, delta: 2, move: 'up' },
      { id: 'player', rank: 3, prev: 1, delta: -2, move: 'down' },
      { id: 'rival-2', rank: 4, prev: 3, delta: -1, move: 'down' }
    ]);
  });

  it('projects 4-company CampaignState standings with persisted rank movement arrows', () => {
    const base = createCampaign({ seed: 2026, name: 'Silver Lantern' });
    const rival1 = base.rivalCompanies[0];
    const rival2 = base.rivalCompanies[1];
    const rival3 = base.rivalCompanies[2];

    let board = base.pyramidBoard;
    board = recordStarClaim(board, 'warrior', 'player', 1);
    board = recordStarClaim(board, 'warrior', 'player', 2);
    board = recordStarClaim(board, 'thief', rival1.id, 1);

    const h2h = recordHeadToHeadResult(createEmptyHeadToHeadLedger(), 'player', rival1.id);

    const state = {
      ...base,
      leaguePoints: 3,
      h2hLedger: h2h,
      pyramidBoard: board,
      history: { victories: 2, defeats: 0, records: [] },
      rivalCompanies: [
        { ...rival1, leaguePoints: 3, record: { victories: 2, defeats: 1 } },
        { ...rival2, leaguePoints: 1, record: { victories: 1, defeats: 1 } },
        { ...rival3, leaguePoints: 0, record: { victories: 0, defeats: 2 } }
      ],
      previousRankByCompanyId: {
        player: 3,
        [rival1.id]: 1,
        [rival2.id]: 2,
        [rival3.id]: 4
      }
    };

    const standings = computeCampaignStandings(state);
    expect(standings).toHaveLength(4);
    // Player and rival1 are tied at 3 LP; player wins tiebreaker via H2H win over rival1
    expect(standings[0].companyId).toBe('player');
    expect(standings[0].companyName).toBe('Silver Lantern');
    expect(standings[0].isPlayer).toBe(true);
    expect(standings[0].rank).toBe(1);
    expect(standings[0].movement).toBe('up');
    expect(standings[0].rankDelta).toBe(2);
    expect(standings[0].claimsWon).toEqual({ star1: 1, star2: 1, star3: 0, totalLp: 3 });

    expect(standings[1].companyId).toBe(rival1.id);
    expect(standings[1].rank).toBe(2);
    expect(standings[1].movement).toBe('down');
    expect(standings[1].rankDelta).toBe(-1);

    expect(standings[3].companyId).toBe(rival3.id);
    expect(standings[3].movement).toBe('same');
  });

  it('resolves 2-, 3-, and 4-way full ties deterministically via Starlight Lot without index-0 player bias', () => {
    const board = createInitialPyramidBoard();
    const h2h = createEmptyHeadToHeadLedger();
    const participants: LeagueParticipant[] = [
      makeParticipant('player', 'Your Company', 45, 15, 5, true),
      makeParticipant('rival-1', 'Crimson Banner', 45, 15, 5),
      makeParticipant('rival-2', 'Teal Veil', 45, 15, 5),
      makeParticipant('rival-3', 'Violet Crown', 45, 15, 5)
    ];

    // Reproducible for the same seed and independent of input ordering
    const orderA = computeLeagueStandings(participants, board, h2h, 777);
    const orderB = computeLeagueStandings([...participants].reverse(), board, h2h, 777);
    expect(orderA.map((s) => s.companyId)).toEqual(orderB.map((s) => s.companyId));
    expect(computeStarlightLotRoll(777, 'player')).toBe(computeStarlightLotRoll(777, 'player'));

    // All 4 companies are flagged as first-place Starlight Lot contenders
    const fourWayContenders = getFirstPlaceLotContenders(orderA, h2h);
    expect(fourWayContenders).toHaveLength(4);

    // Across seeds, every tied company can win #1 (zero index-0 bias)
    const winnersSeen = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      const result = computeLeagueStandings(participants, board, h2h, seed);
      winnersSeen.add(result[0].companyId);
    }
    expect(winnersSeen.size).toBe(4);
  });

  it('detects 2-way and 3-way Starlight Lot contenders accurately and excludes non-tied companies', () => {
    let board = createInitialPyramidBoard();
    // Cyclic H2H between player, rival-1, rival-2 (each 1-1 in tied group, 1 total H2H win)
    let h2h = createEmptyHeadToHeadLedger();
    h2h = recordHeadToHeadResult(h2h, 'player', 'rival-1');
    h2h = recordHeadToHeadResult(h2h, 'rival-1', 'rival-2');
    h2h = recordHeadToHeadResult(h2h, 'rival-2', 'player');

    // Equal 1 owned tile, 0 sanctuaries for player, rival-1, rival-2; rival-3 has 0 tiles
    board = recordStarClaim(board, 'warrior', 'player', 1);
    board = recordStarClaim(board, 'thief', 'rival-1', 1);
    board = recordStarClaim(board, 'wizard', 'rival-2', 1);

    const standings3Way = computeLeagueStandings(
      [
        makeParticipant('player', 'Your Company', 45, 10, 2, true),
        makeParticipant('rival-1', 'Crimson Banner', 45, 10, 2),
        makeParticipant('rival-2', 'Teal Veil', 45, 10, 2),
        makeParticipant('rival-3', 'Violet Crown', 45, 10, 2)
      ],
      board,
      h2h,
      42
    );

    const contenders3 = getFirstPlaceLotContenders(standings3Way, h2h);
    expect(contenders3).toHaveLength(3);
    expect(contenders3.map((c) => c.companyId).sort()).toEqual(['player', 'rival-1', 'rival-2']);

    // If rival-1 loses its H2H tie, only player stays #1 (not a Starlight Lot)
    const clearH2h = recordHeadToHeadResult(createEmptyHeadToHeadLedger(), 'player', 'rival-1');
    const clearStandings = computeLeagueStandings(
      [
        makeParticipant('player', 'Your Company', 45, 10, 2, true),
        makeParticipant('rival-1', 'Crimson Banner', 45, 10, 2)
      ],
      board,
      clearH2h,
      42
    );
    expect(getFirstPlaceLotContenders(clearStandings, clearH2h)).toHaveLength(1);
    expect(clearStandings[0].companyId).toBe('player');
  });
});
