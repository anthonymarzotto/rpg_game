import { CLASS_CATALOG } from '../../data/classes';
import { Unit } from '../types/unit';

export type PyramidOrientation = 'up' | 'down';

export interface PyramidGridPosition {
  readonly row: number;
  readonly col: number;
  readonly orientation: PyramidOrientation;
}

export interface PyramidTileNode extends PyramidGridPosition {
  readonly classId: string;
  readonly index: number;
}

export type PyramidStarRank = 0 | 1 | 2 | 3;

export interface PyramidStarClaim {
  readonly starRank: 1 | 2 | 3;
  readonly ownerId: string;
  readonly round: number;
}

export interface PyramidTileState {
  readonly claims: readonly PyramidStarClaim[];
}

export interface PyramidBoardState {
  readonly tiles: Readonly<Record<string, PyramidTileState>>;
  readonly stagedTriangleId: string | null;
}

export const PYRAMID_ROWS = 10;
export const PYRAMID_TILE_COUNT = PYRAMID_ROWS * PYRAMID_ROWS;

/**
 * The three foundational corner triangles always opened by every Wayfarer's permanent Novice origin.
 */
export const PYRAMID_CORNER_IDS: readonly string[] = Object.freeze([
  'warrior',
  'thief',
  'wizard'
]);

/**
 * Maps a 0-based catalog index (0..99) to its 10-row equilateral triangle grid position.
 */
export function getPyramidGridPosition(index: number): PyramidGridPosition {
  if (!Number.isInteger(index) || index < 0 || index >= PYRAMID_TILE_COUNT) {
    throw new RangeError(`Pyramid tile index out of range: ${index}`);
  }
  const row = Math.floor(Math.sqrt(index));
  const col = index - row * row;
  const orientation: PyramidOrientation = col % 2 === 0 ? 'up' : 'down';
  return { row, col, orientation };
}

/**
 * Precomputed metadata for all 100 Living Pyramid triangles in master catalog order.
 */
export const PYRAMID_TILES: readonly PyramidTileNode[] = Object.freeze(
  CLASS_CATALOG.map((cls, index) => {
    const pos = getPyramidGridPosition(index);
    return Object.freeze({
      classId: cls.id,
      index,
      row: pos.row,
      col: pos.col,
      orientation: pos.orientation
    });
  })
);

/**
 * Fast lookup of pyramid tile grid metadata by class ID.
 */
export const PYRAMID_TILES_BY_ID: ReadonlyMap<string, PyramidTileNode> = new Map(
  PYRAMID_TILES.map((node) => [node.classId, node])
);

const PYRAMID_ADJACENCY: ReadonlyMap<string, readonly string[]> = (() => {
  const map = new Map<string, readonly string[]>();

  for (const node of PYRAMID_TILES) {
    const neighborIndices: number[] = [];
    const { row, col, orientation } = node;

    if (orientation === 'up') {
      if (col > 0) {
        neighborIndices.push(row * row + (col - 1));
      }
      if (col < 2 * row) {
        neighborIndices.push(row * row + (col + 1));
      }
      if (row < PYRAMID_ROWS - 1) {
        neighborIndices.push((row + 1) * (row + 1) + (col + 1));
      }
    } else {
      neighborIndices.push(row * row + (col - 1));
      neighborIndices.push(row * row + (col + 1));
      neighborIndices.push((row - 1) * (row - 1) + (col - 1));
    }

    neighborIndices.sort((a, b) => a - b);
    const neighborIds = Object.freeze(
      neighborIndices.map((idx) => PYRAMID_TILES[idx].classId)
    );
    map.set(node.classId, neighborIds);
  }

  return map;
})();

const EMPTY_NEIGHBORS: readonly string[] = Object.freeze([]);

/**
 * Returns the physical shared-edge neighbor class IDs for a pyramid triangle
 * in deterministic master catalog order, or an empty array for unknown IDs.
 */
export function getPyramidNeighbors(classId: string): readonly string[] {
  return PYRAMID_ADJACENCY.get(classId) ?? EMPTY_NEIGHBORS;
}

/**
 * Creates an initial Dormant (0★) Living Pyramid board covering all 100 classes.
 */
export function createInitialPyramidBoard(): PyramidBoardState {
  const tiles: Record<string, PyramidTileState> = {};
  for (const node of PYRAMID_TILES) {
    tiles[node.classId] = { claims: [] };
  }
  return {
    tiles,
    stagedTriangleId: null
  };
}

/**
 * Derives a triangle's current Star Rank (0..3) directly from its ordered claim history.
 */
export function getTileStarRank(tile: PyramidTileState): PyramidStarRank {
  return Math.min(3, tile.claims.length) as PyramidStarRank;
}

/**
 * Derives a triangle's current owning company ID, or null if Dormant (0★).
 */
export function getTileOwner(tile: PyramidTileState): string | null {
  if (tile.claims.length === 0) {
    return null;
  }
  return tile.claims[tile.claims.length - 1].ownerId;
}

/**
 * Returns true if the specified company has claimed the triangle at any Star Rank (1★..3★).
 */
export function hasCompanyClearedTile(
  tile: PyramidTileState,
  ownerId: string
): boolean {
  return tile.claims.some((claim) => claim.ownerId === ownerId);
}

/**
 * Returns the union of all permanently unlocked constellation class IDs across
 * the entire company roster (both staged and rested units; ignores activeClassId).
 */
export function getCompanyUnlockedClasses(
  roster: readonly Unit[]
): ReadonlySet<string> {
  const unlocked = new Set<string>();
  for (const unit of roster) {
    for (const classId of unit.progression.constellation) {
      if (PYRAMID_TILES_BY_ID.has(classId)) {
        unlocked.add(classId);
      }
    }
  }
  return unlocked;
}

/**
 * Returns the full Living Pyramid frontier opened by a company's permanent Novice origin
 * (the 3 foundational corners) plus every unlocked class and its physical edge-neighbors,
 * before applying 3★ Ascendant Sanctuary lockouts.
 */
export function getCompanyFrontier(
  unlockedClassIds: ReadonlySet<string> | readonly string[]
): ReadonlySet<string> {
  const frontier = new Set<string>(PYRAMID_CORNER_IDS);

  for (const classId of unlockedClassIds) {
    if (!PYRAMID_TILES_BY_ID.has(classId)) {
      continue;
    }
    frontier.add(classId);
    for (const neighborId of getPyramidNeighbors(classId)) {
      frontier.add(neighborId);
    }
  }

  return frontier;
}

function resolveUnlockedIds(
  rosterOrUnlocked: readonly Unit[] | ReadonlySet<string>
): ReadonlySet<string> {
  if (Array.isArray(rosterOrUnlocked)) {
    return getCompanyUnlockedClasses(rosterOrUnlocked);
  }
  return rosterOrUnlocked as ReadonlySet<string>;
}

/**
 * Returns all open, challengeable triangle class IDs for a company in deterministic
 * master catalog order (frontier minus permanently locked 3★ Ascendant Sanctuaries).
 */
export function getReachableTriangles(
  board: PyramidBoardState,
  rosterOrUnlocked: readonly Unit[] | ReadonlySet<string>
): readonly string[] {
  const frontier = getCompanyFrontier(resolveUnlockedIds(rosterOrUnlocked));
  const reachable: string[] = [];

  for (const node of PYRAMID_TILES) {
    if (!frontier.has(node.classId)) {
      continue;
    }
    const tile = board.tiles[node.classId];
    if (!tile || getTileStarRank(tile) < 3) {
      reachable.push(node.classId);
    }
  }

  return reachable;
}

/**
 * Returns true if the given triangle is inside the company's frontier and below 3★.
 */
export function isTriangleReachable(
  board: PyramidBoardState,
  rosterOrUnlocked: readonly Unit[] | ReadonlySet<string>,
  classId: string
): boolean {
  if (!PYRAMID_TILES_BY_ID.has(classId)) {
    return false;
  }
  const tile = board.tiles[classId];
  if (tile && getTileStarRank(tile) >= 3) {
    return false;
  }
  const frontier = getCompanyFrontier(resolveUnlockedIds(rosterOrUnlocked));
  return frontier.has(classId);
}

/**
 * Deterministically derives a positive 32-bit encounter seed from the campaign seed,
 * current stage index, and selected triangle class ID so re-staging the same triangle
 * within a stage reproduces the exact same encounter while distinct triangles vary.
 */
export function derivePyramidEncounterSeed(
  campaignSeed: number,
  stage: number,
  triangleId: string
): number {
  const tile = PYRAMID_TILES_BY_ID.get(triangleId);
  if (!tile) {
    throw new Error(`Unknown Living Pyramid triangle ID: ${triangleId}`);
  }

  let hash = 0x811c9dc5;
  const inputs = [
    Math.trunc(campaignSeed) >>> 0,
    Math.trunc(stage) >>> 0,
    (tile.index + 1) >>> 0
  ];

  for (const val of inputs) {
    hash ^= val;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;

  const positive = hash >>> 0;
  return positive === 0 ? 1 : positive;
}

/**
 * Records a basic 1★ player/company claim when winning on a 0★ Dormant triangle
 * and clears `stagedTriangleId` to `null`. Existing 1★+ claims are preserved
 * unchanged (2★/3★ escalation and lockout land in Phase 2A.4).
 */
export function recordFirstStarClaim(
  board: PyramidBoardState,
  triangleId: string | null,
  ownerId: string,
  round: number
): PyramidBoardState {
  if (!triangleId) {
    return {
      ...board,
      stagedTriangleId: null
    };
  }

  const tile = board.tiles[triangleId];
  if (!tile || tile.claims.length > 0) {
    return {
      ...board,
      stagedTriangleId: null
    };
  }

  return {
    tiles: {
      ...board.tiles,
      [triangleId]: {
        claims: [
          {
            starRank: 1,
            ownerId,
            round
          }
        ]
      }
    },
    stagedTriangleId: null
  };
}
