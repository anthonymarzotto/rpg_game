import { describe, it, expect } from 'vitest';
import {
  resolveClashPerspective,
  classifyAttackDelivery,
  computeElevationOffsets,
  resolvePlatformPalette
} from './clashDiorama';
import { TERRAIN_SURFACE_STYLES } from './terrainTextures';

describe('clashDiorama helpers', () => {
  describe('resolveClashPerspective', () => {
    it('places player in foreground-right and enemy in background-left on player attacks', () => {
      const result = resolveClashPerspective({ faction: 'PLAYER' }, { faction: 'ENEMY' });
      expect(result).toEqual({
        foregroundRole: 'ATTACKER',
        backgroundRole: 'TARGET',
        attackDirection: 'FG_TO_BG',
        foregroundRotation: 'north-west',
        backgroundRotation: 'south-east'
      });
    });

    it('keeps defending player anchored in foreground-right on hostile attacks', () => {
      const result = resolveClashPerspective({ faction: 'ENEMY' }, { faction: 'PLAYER' });
      expect(result).toEqual({
        foregroundRole: 'TARGET',
        backgroundRole: 'ATTACKER',
        attackDirection: 'BG_TO_FG',
        foregroundRotation: 'north-west',
        backgroundRotation: 'south-east'
      });
    });

    it('falls back to attacker foreground / target background for same-faction or neutral clashes', () => {
      expect(resolveClashPerspective({ faction: 'PLAYER' }, { faction: 'PLAYER' })).toMatchObject({
        foregroundRole: 'ATTACKER',
        backgroundRole: 'TARGET',
        attackDirection: 'FG_TO_BG'
      });

      expect(resolveClashPerspective({ faction: 'ENEMY' }, { faction: 'ENEMY' })).toMatchObject({
        foregroundRole: 'ATTACKER',
        backgroundRole: 'TARGET',
        attackDirection: 'FG_TO_BG'
      });

      expect(resolveClashPerspective({ faction: 'NEUTRAL' }, { faction: 'ENEMY' })).toMatchObject({
        foregroundRole: 'ATTACKER',
        backgroundRole: 'TARGET',
        attackDirection: 'FG_TO_BG'
      });

      expect(resolveClashPerspective(undefined, undefined)).toMatchObject({
        foregroundRole: 'ATTACKER',
        backgroundRole: 'TARGET',
        attackDirection: 'FG_TO_BG'
      });
    });
  });

  describe('classifyAttackDelivery', () => {
    it('defaults to MELEE when ability is omitted', () => {
      expect(classifyAttackDelivery(undefined)).toBe('MELEE');
    });

    it('classifies MAGICAL abilities as MAGIC regardless of range', () => {
      expect(
        classifyAttackDelivery({ damageType: 'MAGICAL', range: 1, effects: [] })
      ).toBe('MAGIC');
      expect(
        classifyAttackDelivery({ damageType: 'MAGICAL', range: 4, effects: [] })
      ).toBe('MAGIC');
    });

    it('classifies close-range PHYSICAL abilities as MELEE', () => {
      expect(
        classifyAttackDelivery({ damageType: 'PHYSICAL', range: 1, effects: [] })
      ).toBe('MELEE');
    });

    it('classifies range >= 2 PHYSICAL gap-closers (RUSH_CHARGE / AERIAL_VAULT / PENETRATE_STEP / TELEPORT) as MELEE', () => {
      expect(
        classifyAttackDelivery({
          damageType: 'PHYSICAL',
          range: 3,
          effects: [{ type: 'RUSH_CHARGE' }]
        })
      ).toBe('MELEE');

      expect(
        classifyAttackDelivery({
          damageType: 'PHYSICAL',
          range: 3,
          effects: [{ type: 'AERIAL_VAULT' }]
        })
      ).toBe('MELEE');

      expect(
        classifyAttackDelivery({
          damageType: 'PHYSICAL',
          range: 2,
          effects: [{ type: 'PENETRATE_STEP' }]
        })
      ).toBe('MELEE');

      expect(
        classifyAttackDelivery({
          damageType: 'PHYSICAL',
          range: 3,
          effects: [{ type: 'TELEPORT' }]
        })
      ).toBe('MELEE');
    });

    it('classifies range >= 2 standard PHYSICAL abilities as RANGED', () => {
      expect(
        classifyAttackDelivery({
          damageType: 'PHYSICAL',
          range: 4,
          effects: [{ type: 'DAMAGE' }]
        })
      ).toBe('RANGED');
    });
  });

  describe('computeElevationOffsets', () => {
    it('returns flat offsets when elevations match', () => {
      const flat = computeElevationOffsets(1, 1);
      expect(flat.relativeDelta).toBe(0);
      expect(flat.fgOffsetY).toBe(0);
      expect(flat.bgOffsetY).toBe(0);
    });

    it('raises foreground platform when foreground is higher and clamps across dh in [-3..+3]', () => {
      const plus1 = computeElevationOffsets(2, 1);
      expect(plus1.relativeDelta).toBe(1);
      expect(plus1.fgOffsetY).toBeLessThan(0);
      expect(plus1.bgOffsetY).toBeGreaterThan(0);
      expect(plus1.fgCliffHeight).toBeGreaterThan(plus1.bgCliffHeight);

      const plus2 = computeElevationOffsets(2, 0);
      const plus3 = computeElevationOffsets(3, 0);
      expect(plus2.relativeDelta).toBe(2);
      expect(plus3.relativeDelta).toBe(2);
      expect(plus3.fgOffsetY).toBe(plus2.fgOffsetY);
      expect(plus3.fgOffsetY).toBe(-18);
    });

    it('raises background platform when background is higher and clamps at -2', () => {
      const minus1 = computeElevationOffsets(0, 1);
      expect(minus1.relativeDelta).toBe(-1);
      expect(minus1.bgOffsetY).toBeLessThan(0);
      expect(minus1.fgOffsetY).toBeGreaterThan(0);
      expect(minus1.bgCliffHeight).toBeGreaterThan(minus1.fgCliffHeight);

      const minus3 = computeElevationOffsets(0, 3);
      expect(minus3.relativeDelta).toBe(-2);
      expect(minus3.bgOffsetY).toBe(-18);
    });
  });

  describe('resolvePlatformPalette', () => {
    it('resolves biome default surface and elevation tier colors', () => {
      const glacialHigh = resolvePlatformPalette(undefined, 2, 'glacier');
      expect(glacialHigh.surface).toBe('ice');
      expect(glacialHigh.topPrimary).toBe(TERRAIN_SURFACE_STYLES.ice.elevTiers[2].top[2]);
      expect(glacialHigh.wallDark).toBe(TERRAIN_SURFACE_STYLES.ice.wall[0]);

      const volcanicBase = resolvePlatformPalette('rock', 0, 'meadow');
      expect(volcanicBase.surface).toBe('rock');
      expect(volcanicBase.lip).toBe(TERRAIN_SURFACE_STYLES.rock.elevTiers[0].lip);
    });

    it('clamps out-of-range elevation indices cleanly', () => {
      const high = resolvePlatformPalette('desert', 99, 'desert');
      const maxTier = TERRAIN_SURFACE_STYLES.desert.elevTiers[TERRAIN_SURFACE_STYLES.desert.elevTiers.length - 1];
      expect(high.topPrimary).toBe(maxTier.top[2]);

      const low = resolvePlatformPalette('grass', -5, 'meadow');
      expect(low.topPrimary).toBe(TERRAIN_SURFACE_STYLES.grass.elevTiers[0].top[2]);
    });
  });
});
