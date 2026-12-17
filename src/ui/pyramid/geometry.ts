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

// Map for fast coord lookup of star points
export const POINTS_BY_ID: ReadonlyMap<string, StarPoint> = new Map(
  STAR_POINTS.map((p) => [p.cls.id, p])
);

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
 * When rootClassId is provided (e.g. 'warrior', 'thief', 'wizard'), applies tier-scaled
 * anchor interpolation so early-game waypoints (like Level 2 (1,1,0)) remain adjacent
 * to their origin and destination classes instead of leaping to the center of the chart.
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
  const warriorPoint = POINTS_BY_ID.get('warrior')!;
  const thiefPoint = POINTS_BY_ID.get('thief')!;
  const wizardPoint = POINTS_BY_ID.get('wizard')!;

  if (rootClassId) {
    // Level 2 off-nodes (1,1,0), (1,0,1), (0,1,1)
    if (total === 2) {
      if (rootClassId === 'warrior') {
        if (points.rogue === 1) {
          const cavalier = POINTS_BY_ID.get('cavalier')!;
          return {
            x: Number(((warriorPoint.x + cavalier.x) / 2).toFixed(1)),
            y: Number(((warriorPoint.y + cavalier.y) / 2).toFixed(1))
          };
        }
        if (points.mage === 1) {
          const berserker = POINTS_BY_ID.get('berserker')!;
          return {
            x: Number(((warriorPoint.x + berserker.x) / 2).toFixed(1)),
            y: Number(((warriorPoint.y + berserker.y) / 2).toFixed(1))
          };
        }
      } else if (rootClassId === 'thief') {
        if (points.fighter === 1) {
          const highwayman = POINTS_BY_ID.get('highwayman')!;
          return {
            x: Number(((thiefPoint.x + highwayman.x) / 2).toFixed(1)),
            y: Number(((thiefPoint.y + highwayman.y) / 2).toFixed(1))
          };
        }
        if (points.mage === 1) {
          const catBurglar = POINTS_BY_ID.get('cat-burglar')!;
          return {
            x: Number(((thiefPoint.x + catBurglar.x) / 2).toFixed(1)),
            y: Number(((thiefPoint.y + catBurglar.y) / 2).toFixed(1))
          };
        }
      } else if (rootClassId === 'wizard') {
        if (points.fighter === 1) {
          const warlock = POINTS_BY_ID.get('warlock')!;
          return {
            x: Number(((wizardPoint.x + warlock.x) / 2).toFixed(1)),
            y: Number(((wizardPoint.y + warlock.y) / 2).toFixed(1))
          };
        }
        if (points.rogue === 1) {
          const witch = POINTS_BY_ID.get('witch')!;
          return {
            x: Number(((wizardPoint.x + witch.x) / 2).toFixed(1)),
            y: Number(((wizardPoint.y + witch.y) / 2).toFixed(1))
          };
        }
      }
    }

    // Level 3 Tri-Hybrid off-node (1,1,1)
    if (total === 3 && points.fighter === 1 && points.rogue === 1 && points.mage === 1) {
      const rootPoint = POINTS_BY_ID.get(rootClassId) ?? warriorPoint;
      // Interpolates 1/3 of the way from the root class toward the pyramid center (0, 0)
      return {
        x: Number(((rootPoint.x * 2) / 3).toFixed(1)),
        y: Number(((rootPoint.y * 2) / 3).toFixed(1))
      };
    }
  }

  // Standard global barycentric interpolation (fallback / root-independent)
  const wF = points.fighter / total;
  const wR = points.rogue / total;
  const wM = points.mage / total;

  const x = Number((wF * warriorPoint.x + wR * thiefPoint.x + wM * wizardPoint.x).toFixed(1));
  const y = Number((wF * warriorPoint.y + wR * thiefPoint.y + wM * wizardPoint.y).toFixed(1));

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

