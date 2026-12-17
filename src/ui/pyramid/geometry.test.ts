import { describe, it, expect } from 'vitest';
import {
  parseCoordKey,
  getOffNodeWaypointPosition,
  getOffNodeWaypoint,
  POINTS_BY_ID,
  STAR_POINTS,
  TRIANGLE_INSET_FACTOR
} from './geometry';

describe('pyramid geometry off-node waypoint calculations', () => {
  it('parses coordinate keys into ArchetypePoints', () => {
    expect(parseCoordKey('1,1,0')).toEqual({ fighter: 1, rogue: 1, mage: 0 });
    expect(parseCoordKey('2,1,3')).toEqual({ fighter: 2, rogue: 1, mage: 3 });
  });

  it('calculates off-node waypoint position for 1,1,0 exactly between warrior and thief', () => {
    const warrior = POINTS_BY_ID.get('warrior')!;
    const thief = POINTS_BY_ID.get('thief')!;

    const pos = getOffNodeWaypointPosition({ fighter: 1, rogue: 1, mage: 0 });

    const expectedX = Number(((warrior.x + thief.x) / 2).toFixed(1));
    const expectedY = Number(((warrior.y + thief.y) / 2).toFixed(1));

    expect(pos.x).toBeCloseTo(expectedX, 1);
    expect(pos.y).toBeCloseTo(expectedY, 1);
  });

  it('calculates tri-centroid 1,1,1 at pyramid geometric center (x ≈ 0)', () => {
    const pos = getOffNodeWaypointPosition({ fighter: 1, rogue: 1, mage: 1 });
    // Equilateral symmetry around x = 0
    expect(pos.x).toBeCloseTo(0, 1);
  });

  it('constructs a StarlightWaypoint descriptor', () => {
    const wp = getOffNodeWaypoint('1,1,0');
    expect(wp.coordKey).toBe('1,1,0');
    expect(wp.points).toEqual({ fighter: 1, rogue: 1, mage: 0 });
    expect(typeof wp.x).toBe('number');
    expect(typeof wp.y).toBe('number');
  });

  it('calculates tier-scaled waypoint position for 1,1,0 anchored to warrior root', () => {
    const warrior = POINTS_BY_ID.get('warrior')!;
    const cavalier = POINTS_BY_ID.get('cavalier')!;
    const pos = getOffNodeWaypointPosition({ fighter: 1, rogue: 1, mage: 0 }, 'warrior');
    expect(pos.x).toBeCloseTo((warrior.x + cavalier.x) / 2, 1);
    expect(pos.y).toBeCloseTo((warrior.y + cavalier.y) / 2, 1);
  });

  it('calculates tier-scaled waypoint position for 1,1,0 anchored to thief root', () => {
    const thief = POINTS_BY_ID.get('thief')!;
    const highwayman = POINTS_BY_ID.get('highwayman')!;
    const pos = getOffNodeWaypointPosition({ fighter: 1, rogue: 1, mage: 0 }, 'thief');
    expect(pos.x).toBeCloseTo((thief.x + highwayman.x) / 2, 1);
    expect(pos.y).toBeCloseTo((thief.y + highwayman.y) / 2, 1);
  });

  it('calculates tier-scaled waypoint position for 1,0,1 anchored to wizard root', () => {
    const wizard = POINTS_BY_ID.get('wizard')!;
    const warlock = POINTS_BY_ID.get('warlock')!;
    const pos = getOffNodeWaypointPosition({ fighter: 1, rogue: 0, mage: 1 }, 'wizard');
    expect(pos.x).toBeCloseTo((wizard.x + warlock.x) / 2, 1);
    expect(pos.y).toBeCloseTo((wizard.y + warlock.y) / 2, 1);
  });
});

describe('pyramid triangle inset geometry', () => {
  const parsePolygon = (pointsStr: string): [number, number][] =>
    pointsStr
      .trim()
      .split(/\s+/)
      .map((pair) => {
        const [x, y] = pair.split(',').map(Number);
        return [x, y];
      });

  it('precomputes valid insetPointsStr strictly closer to each centroid than pointsStr for all 100 tiles', () => {
    expect(STAR_POINTS).toHaveLength(100);
    expect(TRIANGLE_INSET_FACTOR).toBeCloseTo(0.065, 5);

    for (const pt of STAR_POINTS) {
      const outer = parsePolygon(pt.triangle.pointsStr);
      const inset = parsePolygon(pt.triangle.insetPointsStr);
      expect(outer).toHaveLength(3);
      expect(inset).toHaveLength(3);

      for (let i = 0; i < 3; i++) {
        const [ox, oy] = outer[i];
        const [ix, iy] = inset[i];
        expect(Number.isFinite(ix)).toBe(true);
        expect(Number.isFinite(iy)).toBe(true);

        const outerDist = Math.hypot(ox - pt.triangle.centroidX, oy - pt.triangle.centroidY);
        const insetDist = Math.hypot(ix - pt.triangle.centroidX, iy - pt.triangle.centroidY);
        expect(insetDist).toBeLessThan(outerDist);
        expect(insetDist / outerDist).toBeCloseTo(1 - TRIANGLE_INSET_FACTOR, 2);
      }
    }
  });
});
