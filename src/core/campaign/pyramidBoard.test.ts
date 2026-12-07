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
  getTileOwner,
  hasCompanyClearedTile,
  getCompanyUnlockedClasses,
  getCompanyFrontier,
  getReachableTriangles,
  isTriangleReachable,
  derivePyramidEncounterSeed,
  recordFirstStarClaim,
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
    expect(getTileOwner(lockedTile)).toBe('player');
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
        cavalier: { claims: makeClaims(['player', 'rival-1']) } // 2★ — still open!
      }
    };

    const unlocked = new Set(['warrior', 'knight']);
    const frontier = getCompanyFrontier(unlocked);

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
});

describe('pyramidBoard — deterministic encounter seeding & basic 1★ victory claims', () => {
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

  it('appends a 1★ claim on a 0★ Dormant triangle and clears stagedTriangleId', () => {
    const initial: PyramidBoardState = {
      ...createInitialPyramidBoard(),
      stagedTriangleId: 'warrior'
    };

    const updated = recordFirstStarClaim(initial, 'warrior', 'player', 1);

    expect(updated.stagedTriangleId).toBeNull();
    expect(updated.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 }
    ]);
    expect(getTileStarRank(updated.tiles['warrior'])).toBe(1);
    expect(getTileOwner(updated.tiles['warrior'])).toBe('player');
    // Original board remains untouched (immutability)
    expect(initial.tiles['warrior'].claims).toEqual([]);
    expect(initial.stagedTriangleId).toBe('warrior');
  });

  it('preserves existing 1★+ claims unchanged while clearing stagedTriangleId', () => {
    const initial = createInitialPyramidBoard();
    const withExistingClaim: PyramidBoardState = {
      tiles: {
        ...initial.tiles,
        warrior: { claims: [{ starRank: 1, ownerId: 'player', round: 1 }] }
      },
      stagedTriangleId: 'warrior'
    };

    const updated = recordFirstStarClaim(withExistingClaim, 'warrior', 'player', 3);

    expect(updated.stagedTriangleId).toBeNull();
    expect(updated.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 }
    ]);

    // Safely clears stagedTriangleId when triangleId is null
    const clearedNull = recordFirstStarClaim(withExistingClaim, null, 'player', 3);
    expect(clearedNull.stagedTriangleId).toBeNull();
    expect(clearedNull.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 }
    ]);
  });
});
