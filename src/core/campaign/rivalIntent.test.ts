import { describe, it, expect } from 'vitest';
import {
  MAX_RIVALS_PER_TRIANGLE,
  PYRAMID_CORNER_IDS,
  PYRAMID_TILES,
  PyramidBoardState,
  createInitialPyramidBoard,
  getReachableTriangles,
  getRivalLockedTriangleIds,
  getTileStarRank
} from './pyramidBoard';
import { draftRivalCompanies, RivalCompany } from './rivalCompany';
import {
  deriveRivalIntentSeed,
  planRivalRoundIntents,
  scoreRivalTriangleCandidate
} from './rivalIntent';

function makeLockedTile(ownerId = 'player') {
  return {
    claims: [
      { starRank: 1 as const, ownerId, round: 1 },
      { starRank: 2 as const, ownerId, round: 2 },
      { starRank: 3 as const, ownerId, round: 3 }
    ]
  };
}

describe('rivalIntent — deterministic per-round Rival Intent planning & 1v1 lockout cap', () => {
  it('plans deterministic, valid reachable intents (< 3★) for all 3 rivals', () => {
    const board = createInitialPyramidBoard();
    const rivals = draftRivalCompanies(42);

    const runA = planRivalRoundIntents(board, rivals, 1, 42);
    const runB = planRivalRoundIntents(board, rivals, 1, 42);

    expect(runA).toEqual(runB);
    expect(runA).toHaveLength(3);
    expect(runA.map((i) => i.rivalId)).toEqual(rivals.map((r) => r.id));

    for (const intent of runA) {
      const rival = rivals.find((r) => r.id === intent.rivalId)!;
      const reachable = getReachableTriangles(board, rival.roster, rival.id);
      expect(intent.triangleId).not.toBeNull();
      expect(reachable).toContain(intent.triangleId!);
      expect(getTileStarRank(board.tiles[intent.triangleId!])).toBeLessThan(3);
    }

    expect(deriveRivalIntentSeed(42, 1)).not.toBe(deriveRivalIntentSeed(42, 2));
  });

  it('scores each Round 1 corner highest for the matching discipline lean while allowing rare clashes', () => {
    const board = createInitialPyramidBoard();
    const rivals = draftRivalCompanies(100);

    const forceRival = rivals.find((r) => r.personality.disciplineLean === 'FORCE')!;
    const finesseRival = rivals.find((r) => r.personality.disciplineLean === 'FINESSE')!;
    const focusRival = rivals.find((r) => r.personality.disciplineLean === 'FOCUS')!;

    expect(scoreRivalTriangleCandidate(board, forceRival, 'warrior', 0)).toBeGreaterThan(
      scoreRivalTriangleCandidate(board, forceRival, 'thief', 0)
    );
    expect(scoreRivalTriangleCandidate(board, finesseRival, 'thief', 0)).toBeGreaterThan(
      scoreRivalTriangleCandidate(board, finesseRival, 'wizard', 0)
    );
    expect(scoreRivalTriangleCandidate(board, focusRival, 'wizard', 0)).toBeGreaterThan(
      scoreRivalTriangleCandidate(board, focusRival, 'warrior', 0)
    );

    let clashRounds = 0;
    const totalSeeds = 80;
    for (let seed = 1; seed <= totalSeeds; seed++) {
      const seededRivals = draftRivalCompanies(seed);
      const intents = planRivalRoundIntents(board, seededRivals, 1, seed);
      const locked = getRivalLockedTriangleIds({ ...board, rivalIntents: intents });
      if (locked.size > 0) {
        clashRounds += 1;
      }
      // Every round strictly respects the 2-rival cap
      const counts = new Map<string, number>();
      for (const intent of intents) {
        if (intent.triangleId) {
          counts.set(intent.triangleId, (counts.get(intent.triangleId) ?? 0) + 1);
        }
      }
      for (const count of counts.values()) {
        expect(count).toBeLessThanOrEqual(MAX_RIVALS_PER_TRIANGLE);
      }
    }

    // Round 1 clashes are possible yet uncommon (not 0%, not majority of rounds)
    expect(clashRounds).toBeGreaterThan(0);
    expect(clashRounds).toBeLessThan(totalSeeds * 0.5);
  });

  it('strictly caps overlapping intents at 2 rivals per triangle even under extreme clashBias', () => {
    const board = createInitialPyramidBoard();
    const rivals = draftRivalCompanies(77);

    for (let stage = 1; stage <= 30; stage++) {
      const intents = planRivalRoundIntents(board, rivals, stage, 77, {
        clashBias: 25
      });

      const counts = new Map<string, number>();
      for (const intent of intents) {
        expect(intent.triangleId).not.toBeNull();
        expect(PYRAMID_CORNER_IDS).toContain(intent.triangleId!);
        counts.set(intent.triangleId!, (counts.get(intent.triangleId!) ?? 0) + 1);
      }

      // With 3 rivals and 3 corners, at most 2 may share a triangle and the 3rd must pick another
      for (const count of counts.values()) {
        expect(count).toBeLessThanOrEqual(2);
      }
      expect(counts.size).toBeGreaterThanOrEqual(2);
    }
  });

  it('responds monotonically to positive vs neutral vs negative clashBias on overlapping frontiers', () => {
    const initial = createInitialPyramidBoard();
    // Open a shared mid-board cluster by giving all 3 rivals cleared footholds near knight/infiltrator/sorcerer
    const rivals = draftRivalCompanies(555).map((rival): RivalCompany => ({
      ...rival,
      roster: rival.roster.map((unit, idx) =>
        idx === 0
          ? {
              ...unit,
              progression: {
                ...unit.progression,
                currentLevel: 2,
                constellation: ['warrior', 'knight']
              }
            }
          : unit
      )
    }));

    const countClashes = (clashBias: number) => {
      let total = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const intents = planRivalRoundIntents(initial, rivals, 4, seed, { clashBias });
        const locked = getRivalLockedTriangleIds({ ...initial, rivalIntents: intents });
        if (locked.size > 0) total += 1;
      }
      return total;
    };

    const negativeClashes = countClashes(-6);
    const neutralClashes = countClashes(0);
    const positiveClashes = countClashes(6);

    expect(positiveClashes).toBeGreaterThan(neutralClashes);
    expect(neutralClashes).toBeGreaterThanOrEqual(negativeClashes);
    expect(positiveClashes).toBeGreaterThan(negativeClashes);
  });

  it('assigns null gracefully when all reachable triangles are 3★ locked or already 2-rival capped', () => {
    const initial = createInitialPyramidBoard();
    const rivals = draftRivalCompanies(88);

    // Case 1: Only 1 corner remains unlocked -> 2 rivals lock it, 3rd gets null
    const oneOpenBoard: PyramidBoardState = {
      ...initial,
      tiles: {
        ...initial.tiles,
        thief: makeLockedTile('player'),
        wizard: makeLockedTile('player')
      }
    };

    const oneOpenIntents = planRivalRoundIntents(oneOpenBoard, rivals, 5, 88);
    const warriorTargets = oneOpenIntents.filter((i) => i.triangleId === 'warrior');
    const nullTargets = oneOpenIntents.filter((i) => i.triangleId === null);
    expect(warriorTargets).toHaveLength(2);
    expect(nullTargets).toHaveLength(1);

    // Case 2: All 100 triangles locked at 3★ -> all 3 rivals get null without throwing
    const allLockedTiles: Record<string, { readonly claims: ReturnType<typeof makeLockedTile>['claims'] }> = {};
    for (const node of PYRAMID_TILES) {
      allLockedTiles[node.classId] = makeLockedTile('player');
    }
    const allLockedBoard: PyramidBoardState = {
      ...initial,
      tiles: allLockedTiles
    };

    const allNullIntents = planRivalRoundIntents(allLockedBoard, rivals, 10, 88);
    expect(allNullIntents.every((i) => i.triangleId === null)).toBe(true);
  });

  it('applies early-round 2★/3★ caution for Novice-heavy squads while veteran squads pursue 3★ locks', () => {
    const rivals = draftRivalCompanies(101);
    const noviceForceRival = rivals.find((r) => r.personality.disciplineLean === 'FORCE')!;

    // Same-discipline comparison: warrior at 2★ (next = 3★) vs warrior at 0★ (next = 1★)
    const dormantBoard = createInitialPyramidBoard();
    const radiantBoard: PyramidBoardState = {
      ...dormantBoard,
      tiles: {
        ...dormantBoard.tiles,
        warrior: {
          claims: [
            { starRank: 1, ownerId: 'player', round: 1 },
            { starRank: 2, ownerId: 'player', round: 2 }
          ]
        }
      }
    };

    // All-Novice active squad (avg level 0) prefers 0★ (1★ challenge) over 2★ (3★ challenge)
    const noviceDormantScore = scoreRivalTriangleCandidate(dormantBoard, noviceForceRival, 'warrior', 0);
    const noviceRadiantScore = scoreRivalTriangleCandidate(radiantBoard, noviceForceRival, 'warrior', 0);
    expect(noviceDormantScore).toBeGreaterThan(noviceRadiantScore);

    // Veteran active squad (avg level 3) prefers locking the 2★ -> 3★ Sanctuary over 0★
    const veteranForceRival: RivalCompany = {
      ...noviceForceRival,
      roster: noviceForceRival.roster.map((u) => ({
        ...u,
        progression: { ...u.progression, currentLevel: 3 }
      }))
    };
    const vetDormantScore = scoreRivalTriangleCandidate(dormantBoard, veteranForceRival, 'warrior', 0);
    const vetRadiantScore = scoreRivalTriangleCandidate(radiantBoard, veteranForceRival, 'warrior', 0);
    expect(vetRadiantScore).toBeGreaterThan(vetDormantScore);

    // Same veteran squad on a heavy losing record shifts back toward 0★ (1★ recovery) over 2★ (3★ challenge)
    const slumpingVeteran: RivalCompany = {
      ...veteranForceRival,
      record: { victories: 2, defeats: 7 }
    };
    const slumpDormantScore = scoreRivalTriangleCandidate(dormantBoard, slumpingVeteran, 'warrior', 0);
    const slumpRadiantScore = scoreRivalTriangleCandidate(radiantBoard, slumpingVeteran, 'warrior', 0);
    expect(slumpDormantScore).toBeGreaterThan(slumpRadiantScore);
  });
});
