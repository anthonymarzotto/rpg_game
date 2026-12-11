import { describe, it, expect } from 'vitest';
import { CLASS_CATALOG } from '../../data/classes';
import { STAR_POINTS, POINTS_BY_ID } from '../../ui/pyramid/geometry';
import { createRecruit } from '../units/unitFactory';
import { Unit } from '../types/unit';
import {
  PYRAMID_ROWS,
  PYRAMID_TILE_COUNT,
  PYRAMID_CORNER_IDS,
  PYRAMID_TILES,
  PYRAMID_TILES_BY_ID,
  getPyramidGridPosition,
  getPyramidNeighbors,
  createInitialPyramidBoard,
  getTileStarRank,
  getNextChallengeStarRank,
  getPyramidBoardStats,
  getTileOwner,
  hasCompanyClearedTile,
  getCompanyUnlockedClasses,
  getCompanyFrontier,
  getReachableTriangles,
  isTriangleReachable,
  derivePyramidEncounterSeed,
  recordStarClaim,
  getTriangleRivalIntentIds,
  isTriangleRivalLocked,
  getRivalLockedTriangleIds,
  PyramidStarClaim,
  PyramidBoardState
} from './pyramidBoard';

function parseTriangleVertices(pointsStr: string): [number, number][] {
  return pointsStr.split(' ').map((pair) => {
    const [x, y] = pair.split(',').map(Number);
    return [x, y];
  });
}

function countSharedVertices(a: [number, number][], b: [number, number][]): number {
  let shared = 0;
  for (const [ax, ay] of a) {
    if (b.some(([bx, by]) => Math.abs(ax - bx) <= 0.25 && Math.abs(ay - by) <= 0.25)) {
      shared += 1;
    }
  }
  return shared;
}

function makeUnitWithConstellation(
  id: string,
  constellation: readonly string[],
  activeClassId = 'novice'
): Unit {
  const recruit = createRecruit(id, `Wayfarer-${id}`);
  return {
    ...recruit,
    progression: {
      ...recruit.progression,
      currentLevel: constellation.length,
      constellation: [...constellation]
    },
    loadout: {
      ...recruit.loadout,
      activeClassId
    }
  };
}

function makeClaims(owners: readonly string[]): readonly PyramidStarClaim[] {
  return owners.map((ownerId, idx) => ({
    starRank: (idx + 1) as 1 | 2 | 3,
    ownerId,
    round: idx + 1
  }));
}

describe('pyramidBoard — 100-triangle grid coordinates & physical adjacency graph', () => {
  it('maps apex, bottom corners, and centroid landmarks accurately', () => {
    expect(PYRAMID_ROWS).toBe(10);
    expect(PYRAMID_TILE_COUNT).toBe(100);
    expect(PYRAMID_TILES).toHaveLength(100);
    expect(CLASS_CATALOG).toHaveLength(100);

    expect(PYRAMID_TILES_BY_ID.get('warrior')).toMatchObject({
      index: 0,
      row: 0,
      col: 0,
      orientation: 'up'
    });
    expect(PYRAMID_TILES_BY_ID.get('thief')).toMatchObject({
      index: 81,
      row: 9,
      col: 0,
      orientation: 'up'
    });
    expect(PYRAMID_TILES_BY_ID.get('wizard')).toMatchObject({
      index: 99,
      row: 9,
      col: 18,
      orientation: 'up'
    });
    expect(PYRAMID_TILES_BY_ID.get('bard')).toMatchObject({
      index: 42,
      row: 6,
      col: 6,
      orientation: 'up'
    });

    expect(() => getPyramidGridPosition(-1)).toThrow(RangeError);
    expect(() => getPyramidGridPosition(100)).toThrow(RangeError);
    expect(() => getPyramidGridPosition(1.5)).toThrow(RangeError);
  });

  it('matches all 100 rendered STAR_POINTS coordinates and physical shared-vertex edges', () => {
    expect(STAR_POINTS).toHaveLength(100);

    // Exact (row, col, orientation) parity
    for (const tile of PYRAMID_TILES) {
      const star = POINTS_BY_ID.get(tile.classId);
      expect(star).toBeDefined();
      expect(star!.triangle.row).toBe(tile.row);
      expect(star!.triangle.col).toBe(tile.col);
      expect(star!.triangle.orientation).toBe(tile.orientation);
    }

    // Physical shared-edge parity: two triangles are graph neighbors iff they share 2 vertices
    const verticesById = new Map(
      STAR_POINTS.map((sp) => [sp.cls.id, parseTriangleVertices(sp.triangle.pointsStr)])
    );

    for (let i = 0; i < PYRAMID_TILES.length; i++) {
      const a = PYRAMID_TILES[i];
      const aVerts = verticesById.get(a.classId)!;
      const expectedNeighbors: string[] = [];

      for (let j = 0; j < PYRAMID_TILES.length; j++) {
        if (i === j) continue;
        const b = PYRAMID_TILES[j];
        const bVerts = verticesById.get(b.classId)!;
        if (countSharedVertices(aVerts, bVerts) === 2) {
          expectedNeighbors.push(b.classId);
        }
      }

      expect(getPyramidNeighbors(a.classId)).toEqual(expectedNeighbors);
    }
  });

  it('verifies corner opening chains across all three traditions', () => {
    // Warrior apex chain
    expect(getPyramidNeighbors('warrior')).toEqual(['knight']);
    expect(getPyramidNeighbors('knight')).toEqual(['warrior', 'cavalier', 'berserker']);

    // Thief bottom-left chain
    expect(getPyramidNeighbors('thief')).toEqual(['infiltrator']);
    expect(getPyramidNeighbors('infiltrator')).toEqual(['highwayman', 'thief', 'cat-burglar']);

    // Wizard bottom-right chain
    expect(getPyramidNeighbors('wizard')).toEqual(['sorcerer']);
    expect(getPyramidNeighbors('sorcerer')).toEqual(['warlock', 'witch', 'wizard']);

    // Unknown IDs safely return empty array
    expect(getPyramidNeighbors('nonexistent-class')).toEqual([]);
  });

  it('satisfies global graph invariants (135 edges, symmetry, bipartiteness, degree 3/24/73, connected)', () => {
    let directedEdgeCount = 0;
    const degreeCounts = new Map<number, number>();

    for (const node of PYRAMID_TILES) {
      const neighbors = getPyramidNeighbors(node.classId);
      directedEdgeCount += neighbors.length;
      degreeCounts.set(neighbors.length, (degreeCounts.get(neighbors.length) ?? 0) + 1);

      for (const neighborId of neighbors) {
        const neighborNode = PYRAMID_TILES_BY_ID.get(neighborId)!;
        // Symmetry
        expect(getPyramidNeighbors(neighborId)).toContain(node.classId);
        // Strictly bipartite (up <-> down)
        expect(neighborNode.orientation).not.toBe(node.orientation);
      }
    }

    expect(directedEdgeCount).toBe(270); // 135 undirected edges
    expect(degreeCounts.get(1)).toBe(3); // 3 corners
    expect(degreeCounts.get(2)).toBe(24); // 24 non-corner perimeter upright tiles
    expect(degreeCounts.get(3)).toBe(73); // 28 interior upright + 45 inverted

    // Connectivity via BFS from warrior
    const visited = new Set<string>(['warrior']);
    const queue = ['warrior'];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const next of getPyramidNeighbors(current)) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    expect(visited.size).toBe(100);
  });
});

describe('pyramidBoard — board state initialization & claim history derivation', () => {
  it('initializes all 100 tiles as Dormant (0★) with empty claims and null stagedTriangleId', () => {
    const board = createInitialPyramidBoard();

    expect(Object.keys(board.tiles)).toHaveLength(100);
    expect(board.stagedTriangleId).toBeNull();
    expect(board.rivalIntents).toEqual([]);

    for (const cls of CLASS_CATALOG) {
      const tile = board.tiles[cls.id];
      expect(tile).toEqual({ claims: [] });
      expect(getTileStarRank(tile)).toBe(0);
      expect(getTileOwner(tile)).toBeNull();
      expect(hasCompanyClearedTile(tile, 'player')).toBe(false);
    }
  });

  it('derives Star Rank, current owner, and prior clearers from ordered claim history', () => {
    const tile = {
      claims: [
        { starRank: 1 as const, ownerId: 'player', round: 1 },
        { starRank: 2 as const, ownerId: 'rival-1', round: 4 }
      ]
    };

    expect(getTileStarRank(tile)).toBe(2);
    expect(getNextChallengeStarRank(tile)).toBe(3);
    expect(getTileOwner(tile)).toBe('rival-1');
    expect(hasCompanyClearedTile(tile, 'player')).toBe(true);
    expect(hasCompanyClearedTile(tile, 'rival-1')).toBe(true);
    expect(hasCompanyClearedTile(tile, 'rival-2')).toBe(false);

    const lockedTile = {
      claims: [
        ...tile.claims,
        { starRank: 3 as const, ownerId: 'player', round: 9 }
      ]
    };
    expect(getTileStarRank(lockedTile)).toBe(3);
    expect(getNextChallengeStarRank(lockedTile)).toBeNull();
    expect(getTileOwner(lockedTile)).toBe('player');
  });

  it('computes board summary stats for kindled, 3★ locked, and total stars', () => {
    const initial = createInitialPyramidBoard();
    expect(getPyramidBoardStats(initial)).toEqual({
      kindledCount: 0,
      lockedCount: 0,
      totalStars: 0,
      totalTiles: 100
    });

    const board: PyramidBoardState = {
      ...initial,
      tiles: {
        ...initial.tiles,
        warrior: { claims: makeClaims(['player']) },
        thief: { claims: makeClaims(['player', 'rival-1']) },
        wizard: { claims: makeClaims(['player', 'player', 'player']) }
      }
    };
    expect(getPyramidBoardStats(board)).toEqual({
      kindledCount: 3,
      lockedCount: 1,
      totalStars: 6,
      totalTiles: 100
    });
  });
});

describe('pyramidBoard — additive company-wide reachability engine', () => {
  it('opens only the 3 Novice corners for an all-Novice company on a fresh board', () => {
    const board = createInitialPyramidBoard();
    const roster = [
      makeUnitWithConstellation('u1', []),
      makeUnitWithConstellation('u2', []),
      makeUnitWithConstellation('u3', [])
    ];

    expect(getCompanyUnlockedClasses(roster).size).toBe(0);
    expect(getReachableTriangles(board, roster)).toEqual(PYRAMID_CORNER_IDS);
    expect(isTriangleReachable(board, roster, 'warrior')).toBe(true);
    expect(isTriangleReachable(board, roster, 'thief')).toBe(true);
    expect(isTriangleReachable(board, roster, 'wizard')).toBe(true);
    expect(isTriangleReachable(board, roster, 'knight')).toBe(false);
  });

  it('keeps all 3 Novice corners open even after every Wayfarer has ascended', () => {
    const board = createInitialPyramidBoard();
    const roster = [
      makeUnitWithConstellation('u1', ['warrior'], 'warrior'),
      makeUnitWithConstellation('u2', ['warrior'], 'warrior'),
      makeUnitWithConstellation('u3', ['warrior'], 'warrior')
    ];

    expect(getReachableTriangles(board, roster)).toEqual([
      'warrior',
      'knight',
      'thief',
      'wizard'
    ]);
    expect(isTriangleReachable(board, roster, 'thief')).toBe(true);
    expect(isTriangleReachable(board, roster, 'wizard')).toBe(true);
  });

  it('uses company-wide constellation across rested and staged units and ignores activeClassId', () => {
    const board = createInitialPyramidBoard();
    const restedKnightEquippingWarrior = makeUnitWithConstellation(
      'rested-1',
      ['warrior', 'knight'],
      'warrior'
    );
    const stagedNovice = makeUnitWithConstellation('staged-1', []);
    const roster = [stagedNovice, restedKnightEquippingWarrior];

    const reachableWhenEquippingWarrior = getReachableTriangles(board, roster);
    expect(reachableWhenEquippingWarrior).toEqual([
      'warrior',
      'cavalier',
      'knight',
      'berserker',
      'thief',
      'wizard'
    ]);

    // Switching activeClassId does not alter frontier or reachability
    const restedKnightEquippingKnight = makeUnitWithConstellation(
      'rested-1',
      ['warrior', 'knight'],
      'knight'
    );
    const reachableWhenEquippingKnight = getReachableTriangles(board, [
      stagedNovice,
      restedKnightEquippingKnight
    ]);

    expect(reachableWhenEquippingKnight).toEqual(reachableWhenEquippingWarrior);
    expect(getCompanyFrontier(getCompanyUnlockedClasses(roster))).toEqual(
      new Set(['warrior', 'cavalier', 'knight', 'berserker', 'thief', 'wizard'])
    );
  });

  it('excludes 3★ Ascendant Sanctuary tiles from open reach while preserving them in frontier', () => {
    const initial = createInitialPyramidBoard();
    const board: PyramidBoardState = {
      ...initial,
      tiles: {
        ...initial.tiles,
        warrior: { claims: makeClaims(['player', 'rival-1', 'player']) },
        knight: { claims: makeClaims(['rival-1', 'player', 'rival-2']) },
        cavalier: { claims: makeClaims(['rival-1', 'rival-2']) } // 2★ rival-held — still open!
      }
    };

    const unlocked = new Set(['warrior', 'knight']);
    const frontier = getCompanyFrontier(unlocked, board, 'player');

    // Locked 3★ tiles remain in the underlying constellation frontier
    expect(frontier.has('warrior')).toBe(true);
    expect(frontier.has('knight')).toBe(true);

    // Locked 3★ tiles are excluded from open/challengeable triangles
    expect(getReachableTriangles(board, unlocked)).toEqual([
      'cavalier',
      'berserker',
      'thief',
      'wizard'
    ]);
    expect(isTriangleReachable(board, unlocked, 'warrior')).toBe(false);
    expect(isTriangleReachable(board, unlocked, 'knight')).toBe(false);
    expect(isTriangleReachable(board, unlocked, 'cavalier')).toBe(true);
    expect(isTriangleReachable(board, unlocked, 'berserker')).toBe(true);
    expect(isTriangleReachable(board, unlocked, 'unknown-id')).toBe(false);
  });

  it('opens touching edge-neighbors of triangles claimed by the company even without unlocking that class (B.25)', () => {
    const initial = createInitialPyramidBoard();
    // Company has unlocked Thief (opening Infiltrator), won Infiltrator at 1★, but has no Infiltrator hero yet
    const board: PyramidBoardState = {
      ...initial,
      tiles: {
        ...initial.tiles,
        thief: { claims: makeClaims(['player']) },
        infiltrator: { claims: makeClaims(['player']) }
      }
    };
    const roster = [makeUnitWithConstellation('u1', ['thief'], 'thief')];

    const reachable = getReachableTriangles(board, roster);
    expect(reachable).toContain('infiltrator');
    expect(reachable).toContain('highwayman');
    expect(reachable).toContain('cat-burglar');
    expect(isTriangleReachable(board, roster, 'highwayman')).toBe(true);
    expect(isTriangleReachable(board, roster, 'cat-burglar')).toBe(true);
  });

  it('keeps company-cleared reach strictly additive after rival flips and isolates other companies', () => {
    const initial = createInitialPyramidBoard();
    const board: PyramidBoardState = {
      ...initial,
      tiles: {
        ...initial.tiles,
        // Player cleared infiltrator at 1★, then rival-1 flipped it to 2★
        infiltrator: { claims: makeClaims(['player', 'rival-1']) }
      }
    };
    const noviceRoster = [makeUnitWithConstellation('u1', [])];

    // Player retains reach to infiltrator's neighbors because player previously cleared infiltrator
    expect(isTriangleReachable(board, noviceRoster, 'highwayman', 'player')).toBe(true);
    expect(isTriangleReachable(board, noviceRoster, 'cat-burglar', 'player')).toBe(true);

    // rival-1 also cleared infiltrator, so rival-1 gains its neighbors
    expect(isTriangleReachable(board, noviceRoster, 'highwayman', 'rival-1')).toBe(true);

    // rival-2 neither unlocked nor cleared infiltrator, so rival-2 stays restricted to Novice corners
    expect(getReachableTriangles(board, noviceRoster, 'rival-2')).toEqual(PYRAMID_CORNER_IDS);
    expect(isTriangleReachable(board, noviceRoster, 'highwayman', 'rival-2')).toBe(false);
  });
});

describe('pyramidBoard — deterministic encounter seeding & escalating 1★->2★->3★ claims', () => {
  it('derives deterministic, distinct seeds across (campaignSeed, stage, triangleId)', () => {
    const s1 = derivePyramidEncounterSeed(100, 1, 'warrior');
    const s1Repeat = derivePyramidEncounterSeed(100, 1, 'warrior');
    const s2 = derivePyramidEncounterSeed(100, 1, 'wizard');
    const s3 = derivePyramidEncounterSeed(100, 1, 'thief');
    const sStage2 = derivePyramidEncounterSeed(100, 2, 'warrior');
    const sOtherSeed = derivePyramidEncounterSeed(101, 1, 'warrior');

    expect(s1).toBe(s1Repeat);
    expect(s1).toBeGreaterThan(0);
    expect(new Set([s1, s2, s3, sStage2, sOtherSeed]).size).toBe(5);
    expect(() => derivePyramidEncounterSeed(100, 1, 'not-a-class')).toThrow(
      /Unknown Living Pyramid triangle ID/
    );
  });

  it('escalates a triangle from 0★ -> 1★ -> 2★ -> 3★ Ascendant Sanctuary and locks against 4th claims', () => {
    const initial: PyramidBoardState = {
      ...createInitialPyramidBoard(),
      stagedTriangleId: 'warrior'
    };

    const rank1 = recordStarClaim(initial, 'warrior', 'player', 1);
    expect(rank1.stagedTriangleId).toBeNull();
    expect(rank1.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 }
    ]);
    expect(getTileStarRank(rank1.tiles['warrior'])).toBe(1);
    expect(getNextChallengeStarRank(rank1.tiles['warrior'])).toBe(2);
    // Original board remains untouched (immutability)
    expect(initial.tiles['warrior'].claims).toEqual([]);
    expect(initial.stagedTriangleId).toBe('warrior');

    const rank2 = recordStarClaim({ ...rank1, stagedTriangleId: 'warrior' }, 'warrior', 'player', 4);
    expect(rank2.stagedTriangleId).toBeNull();
    expect(rank2.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 },
      { starRank: 2, ownerId: 'player', round: 4 }
    ]);
    expect(getTileStarRank(rank2.tiles['warrior'])).toBe(2);
    expect(getNextChallengeStarRank(rank2.tiles['warrior'])).toBe(3);

    const rank3 = recordStarClaim({ ...rank2, stagedTriangleId: 'warrior' }, 'warrior', 'player', 7);
    expect(rank3.stagedTriangleId).toBeNull();
    expect(rank3.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 },
      { starRank: 2, ownerId: 'player', round: 4 },
      { starRank: 3, ownerId: 'player', round: 7 }
    ]);
    expect(getTileStarRank(rank3.tiles['warrior'])).toBe(3);
    expect(getNextChallengeStarRank(rank3.tiles['warrior'])).toBeNull();
    expect(isTriangleReachable(rank3, [], 'warrior')).toBe(false);

    // Attempting a 4th claim on a 3★ Ascendant Sanctuary leaves claims locked and clears stagedTriangleId
    const afterLockAttempt = recordStarClaim(
      { ...rank3, stagedTriangleId: 'warrior' },
      'warrior',
      'rival-1',
      10
    );
    expect(afterLockAttempt.stagedTriangleId).toBeNull();
    expect(afterLockAttempt.tiles['warrior'].claims).toEqual(rank3.tiles['warrior'].claims);
    expect(getTileOwner(afterLockAttempt.tiles['warrior'])).toBe('player');
  });

  it('flips and upgrades a rival-held triangle atomically and handles null/unknown IDs safely', () => {
    const initial = createInitialPyramidBoard();
    const rivalHeld: PyramidBoardState = {
      ...initial,
      tiles: {
        ...initial.tiles,
        knight: { claims: [{ starRank: 1, ownerId: 'rival-1', round: 2 }] }
      },
      stagedTriangleId: 'knight'
    };

    const flipped = recordStarClaim(rivalHeld, 'knight', 'player', 5);
    expect(flipped.stagedTriangleId).toBeNull();
    expect(flipped.tiles['knight'].claims).toEqual([
      { starRank: 1, ownerId: 'rival-1', round: 2 },
      { starRank: 2, ownerId: 'player', round: 5 }
    ]);
    expect(getTileStarRank(flipped.tiles['knight'])).toBe(2);
    expect(getTileOwner(flipped.tiles['knight'])).toBe('player');
    expect(hasCompanyClearedTile(flipped.tiles['knight'], 'rival-1')).toBe(true);
    expect(hasCompanyClearedTile(flipped.tiles['knight'], 'player')).toBe(true);

    // Safely clears stagedTriangleId when triangleId is null or unknown
    const clearedNull = recordStarClaim(rivalHeld, null, 'player', 3);
    expect(clearedNull.stagedTriangleId).toBeNull();
    expect(clearedNull.tiles['knight'].claims).toEqual(rivalHeld.tiles['knight'].claims);

    const clearedUnknown = recordStarClaim(rivalHeld, 'nonexistent', 'player', 3);
    expect(clearedUnknown.stagedTriangleId).toBeNull();
  });
});

describe('pyramidBoard — rival intent & lockout query helpers', () => {
  it('identifies single-rival intents, 2-rival lockouts, uncontested tiles, and preserves intents on claim', () => {
    const initial = createInitialPyramidBoard();
    const board: PyramidBoardState = {
      ...initial,
      stagedTriangleId: 'wizard',
      rivalIntents: [
        { rivalId: 'rival-1', triangleId: 'warrior' },
        { rivalId: 'rival-2', triangleId: 'warrior' },
        { rivalId: 'rival-3', triangleId: 'wizard' }
      ]
    };

    expect(getTriangleRivalIntentIds(board, 'warrior')).toEqual(['rival-1', 'rival-2']);
    expect(isTriangleRivalLocked(board, 'warrior')).toBe(true);

    expect(getTriangleRivalIntentIds(board, 'wizard')).toEqual(['rival-3']);
    expect(isTriangleRivalLocked(board, 'wizard')).toBe(false);

    expect(getTriangleRivalIntentIds(board, 'thief')).toEqual([]);
    expect(isTriangleRivalLocked(board, 'thief')).toBe(false);

    expect(getRivalLockedTriangleIds(board)).toEqual(new Set(['warrior']));

    // recordStarClaim preserves existing rivalIntents immutably
    const claimed = recordStarClaim(board, 'wizard', 'player', 1);
    expect(claimed.rivalIntents).toEqual(board.rivalIntents);
  });

  it('ignores null rival intents when computing lockouts', () => {
    const board: PyramidBoardState = {
      ...createInitialPyramidBoard(),
      rivalIntents: [
        { rivalId: 'rival-1', triangleId: null },
        { rivalId: 'rival-2', triangleId: null },
        { rivalId: 'rival-3', triangleId: 'thief' }
      ]
    };

    expect(getRivalLockedTriangleIds(board).size).toBe(0);
    expect(isTriangleRivalLocked(board, 'thief')).toBe(false);
    expect(getTriangleRivalIntentIds(board, 'thief')).toEqual(['rival-3']);
  });
});
