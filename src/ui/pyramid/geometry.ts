import { ClassDefinition, ArchetypePoints } from '../../core/types/class';
import {
  getPyramidGridPosition,
  PYRAMID_ROWS as CORE_PYRAMID_ROWS
} from '../../core/campaign/pyramidBoard';
import { CLASS_CATALOG } from '../../data/classes';

export interface TriangleGeometry {
  readonly row: number;
  readonly col: number;
  readonly orientation: 'up' | 'down';
  readonly pointsStr: string;
  readonly insetPointsStr: string;
  readonly centroidX: number;
  readonly centroidY: number;
}

export interface StarPoint {
  readonly cls: ClassDefinition;
  readonly x: number;
  readonly y: number;
  readonly color: string;
  readonly triangle: TriangleGeometry;
}

// Fixed equilateral pyramid geometric dimensions
export const PYRAMID_HEIGHT = 620;
export const PYRAMID_ROWS = CORE_PYRAMID_ROWS;
export const ROW_HEIGHT = PYRAMID_HEIGHT / PYRAMID_ROWS;
export const TILE_SIDE = (2 * ROW_HEIGHT) / Math.sqrt(3);
export const PYRAMID_TOP_Y = (-2 / 3) * PYRAMID_HEIGHT;
export const TRIANGLE_INSET_FACTOR = 0.065;

// Precompute 100 pyramid class positions once at module initialization
export const STAR_POINTS: readonly StarPoint[] = Object.freeze(
  CLASS_CATALOG.map((cls, index) => {
    const f = cls.requirements.fighter;
    const r = cls.requirements.rogue;
    const m = cls.requirements.mage;
    const total = cls.totalPoints;

    // Triangle subdivision geometry (100 = 10^2 cells)
    const { row, col, orientation } = getPyramidGridPosition(index);
    const yTopR = PYRAMID_TOP_Y + row * ROW_HEIGHT;
    const yBotR = PYRAMID_TOP_Y + (row + 1) * ROW_HEIGHT;
    const isUpright = orientation === 'up';

    let v1: [number, number];
    let v2: [number, number];
    let v3: [number, number];
    let centroidX: number;
    let centroidY: number;

    if (isUpright) {
      const k = col / 2;
      const xTop = -row * (TILE_SIDE / 2) + k * TILE_SIDE;
      v1 = [xTop, yTopR];
      v2 = [xTop - TILE_SIDE / 2, yBotR];
      v3 = [xTop + TILE_SIDE / 2, yBotR];
      centroidX = xTop;
      centroidY = yTopR + (2 / 3) * ROW_HEIGHT;
    } else {
      const k = (col - 1) / 2;
      const xBot = -row * (TILE_SIDE / 2) + (k + 0.5) * TILE_SIDE;
      v1 = [xBot - TILE_SIDE / 2, yTopR];
      v2 = [xBot + TILE_SIDE / 2, yTopR];
      v3 = [xBot, yBotR];
      centroidX = xBot;
      centroidY = yTopR + (1 / 3) * ROW_HEIGHT;
    }

    const pointsStr = `${v1[0].toFixed(1)},${v1[1].toFixed(1)} ${v2[0].toFixed(1)},${v2[1].toFixed(1)} ${v3[0].toFixed(1)},${v3[1].toFixed(1)}`;
    const insetVertex = ([vx, vy]: [number, number]): [number, number] => [
      vx + (centroidX - vx) * TRIANGLE_INSET_FACTOR,
      vy + (centroidY - vy) * TRIANGLE_INSET_FACTOR
    ];
    const iv1 = insetVertex(v1);
    const iv2 = insetVertex(v2);
    const iv3 = insetVertex(v3);
    const insetPointsStr = `${iv1[0].toFixed(1)},${iv1[1].toFixed(1)} ${iv2[0].toFixed(1)},${iv2[1].toFixed(1)} ${iv3[0].toFixed(1)},${iv3[1].toFixed(1)}`;

    const triangle: TriangleGeometry = {
      row,
      col,
      orientation: isUpright ? 'up' : 'down',
      pointsStr,
      insetPointsStr,
      centroidX: Number(centroidX.toFixed(1)),
      centroidY: Number(centroidY.toFixed(1))
    };

    const x = triangle.centroidX;
    const y = triangle.centroidY;

    // Color interpolation based on archetype weights
    const rf = Math.round((f / total) * 239);
    const gg = Math.round((r / total) * 210);
    const bb = Math.round((m / total) * 246);
    const color = `rgb(${Math.max(70, rf)}, ${Math.max(70, gg)}, ${Math.max(70, bb)})`;

    return { cls, x, y, color, triangle };
  })
);

// Map for fast lookup of star points by class ID and coordinate key
export const POINTS_BY_ID: ReadonlyMap<string, StarPoint> = new Map(
  STAR_POINTS.map((p) => [p.cls.id, p])
);

export const POINTS_BY_COORD: ReadonlyMap<string, StarPoint> = new Map(
  STAR_POINTS.map((p) => [
    `${p.cls.requirements.fighter},${p.cls.requirements.rogue},${p.cls.requirements.mage}`,
    p
  ])
);

/** Tier-1 corner class IDs derived dynamically from CLASS_CATALOG. */
export const CORNER_CLASS_IDS: ReadonlySet<string> = new Set(
  STAR_POINTS.filter((p) => p.cls.totalPoints === 1).map((p) => p.cls.id)
);

const FIGHTER_CORNER_POINT = POINTS_BY_COORD.get('1,0,0')!;
const ROGUE_CORNER_POINT = POINTS_BY_COORD.get('0,1,0')!;
const MAGE_CORNER_POINT = POINTS_BY_COORD.get('0,0,1')!;

export interface StarlightWaypoint {
  readonly coordKey: string;
  readonly points: ArchetypePoints;
  readonly x: number;
  readonly y: number;
}

/**
 * Parses a coordinate key like '1,1,0' into an ArchetypePoints object.
 */
export function parseCoordKey(key: string): ArchetypePoints {
  const parts = key.split(',').map((p) => parseInt(p, 10) || 0);
  return {
    fighter: parts[0] ?? 0,
    rogue: parts[1] ?? 0,
    mage: parts[2] ?? 0
  };
}

/**
 * Calculates star chart (x, y) coordinates for an off-node point.
 * When rootClassId is provided (a Tier-1 corner class), applies tier-scaled
 * anchor interpolation derived from CLASS_CATALOG coordinates so early-game waypoints
 * remain adjacent to their origin and Tier-3 destination classes instead of leaping to center.
 * Falls back to global barycentric midpoint when rootClassId is omitted.
 */
export function getOffNodeWaypointPosition(
  points: ArchetypePoints,
  rootClassId?: string
): { x: number; y: number } {
  const total = points.fighter + points.rogue + points.mage;
  if (total === 0) {
    return { x: 0, y: 0 };
  }

  if (rootClassId) {
    const rootPoint = POINTS_BY_ID.get(rootClassId);
    // Level 2 off-nodes (1,1,0), (1,0,1), (0,1,1): midpoint between Tier-1 root and its
    // corresponding Tier-3 branch node (root.requirements + offNodePoints).
    if (total === 2 && rootPoint) {
      const req = rootPoint.cls.requirements;
      const targetKey = `${points.fighter + req.fighter},${points.rogue + req.rogue},${points.mage + req.mage}`;
      const targetPoint = POINTS_BY_COORD.get(targetKey);
      if (targetPoint) {
        return {
          x: Number(((rootPoint.x + targetPoint.x) / 2).toFixed(1)),
          y: Number(((rootPoint.y + targetPoint.y) / 2).toFixed(1))
        };
      }
    }

    // Level 3 Tri-Hybrid off-node (1,1,1)
    if (total === 3 && points.fighter === 1 && points.rogue === 1 && points.mage === 1) {
      const anchor = rootPoint ?? FIGHTER_CORNER_POINT;
      // Interpolates 1/3 of the way from the root class toward the pyramid center (0, 0)
      return {
        x: Number(((anchor.x * 2) / 3).toFixed(1)),
        y: Number(((anchor.y * 2) / 3).toFixed(1))
      };
    }
  }

  // Standard global barycentric interpolation (fallback / root-independent)
  const wF = points.fighter / total;
  const wR = points.rogue / total;
  const wM = points.mage / total;

  const x = Number(
    (wF * FIGHTER_CORNER_POINT.x + wR * ROGUE_CORNER_POINT.x + wM * MAGE_CORNER_POINT.x).toFixed(1)
  );
  const y = Number(
    (wF * FIGHTER_CORNER_POINT.y + wR * ROGUE_CORNER_POINT.y + wM * MAGE_CORNER_POINT.y).toFixed(1)
  );

  return { x, y };
}

/**
 * Creates a StarlightWaypoint descriptor for an off-node coordinate key.
 */
export function getOffNodeWaypoint(coordKey: string, rootClassId?: string): StarlightWaypoint {
  const points = parseCoordKey(coordKey);
  const { x, y } = getOffNodeWaypointPosition(points, rootClassId);
  return {
    coordKey,
    points,
    x,
    y
  };
}

