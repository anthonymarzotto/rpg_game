import { describe, it, expect, beforeEach } from 'vitest';
import {
  TERRAIN_TEX_SIZE,
  TERRAIN_SURFACE_STYLES,
  TextureArchetype,
  generateTerrainMask,
  getElevationTier,
  getFallbackSurfaceColors,
  getTileMicroProps,
  getTerrainTextureBundle,
  clearTerrainTextureCache
} from './terrainTextures';
import { TerrainSurface } from '../../core/grid/terrain';

describe('terrainTextures procedural pixel-art engine', () => {
  beforeEach(() => {
    clearTerrainTextureCache();
  });

  it('generates deterministic 32x32 4-shade masks with valid 0..3 values across all 7 archetypes', () => {
    const archetypes: readonly TextureArchetype[] = [
      'speckle',
      'rock',
      'dune',
      'facet',
      'strata',
      'ripple',
      'cracked'
    ];

    for (const archetype of archetypes) {
      const maskA = generateTerrainMask(archetype, 42, 0);
      const maskB = generateTerrainMask(archetype, 42, 0);
      expect(maskA).toHaveLength(TERRAIN_TEX_SIZE * TERRAIN_TEX_SIZE);
      expect(maskA).toEqual(maskB);

      const distinctShades = new Set<number>();
      for (let i = 0; i < maskA.length; i++) {
        expect(maskA[i]).toBeGreaterThanOrEqual(0);
        expect(maskA[i]).toBeLessThanOrEqual(3);
        distinctShades.add(maskA[i]);
      }
      expect(distinctShades.size).toBeGreaterThanOrEqual(3);
    }
  });

  it('produces distinct multi-frame masks for dormant animated water (ripple) and lava (cracked)', () => {
    const waterF0 = generateTerrainMask('ripple', 42, 0);
    const waterF1 = generateTerrainMask('ripple', 42, 1);
    const waterF2 = generateTerrainMask('ripple', 42, 2);
    expect(waterF0).not.toEqual(waterF1);
    expect(waterF1).not.toEqual(waterF2);

    const lavaF0 = generateTerrainMask('cracked', 42, 0);
    const lavaF1 = generateTerrainMask('cracked', 42, 1);
    expect(lavaF0).not.toEqual(lavaF1);
  });

  it('defines distinct +0, +1, and +2+ elevation surface tiers for all 4 playable land surfaces', () => {
    const landSurfaces: readonly TerrainSurface[] = ['grass', 'rock', 'desert', 'ice'];
    for (const surface of landSurfaces) {
      const t0 = getElevationTier(surface, 0);
      const t1 = getElevationTier(surface, 1);
      const t2 = getElevationTier(surface, 2);
      const t3 = getElevationTier(surface, 3);

      expect(t0.tierIndex).toBe(0);
      expect(t1.tierIndex).toBe(1);
      expect(t2.tierIndex).toBe(2);
      // Elevations above 2 clamp cleanly to the +2 summit tier
      expect(t3.tierIndex).toBe(2);
      expect(t0.tier.top).not.toEqual(t1.tier.top);
      expect(t1.tier.top).not.toEqual(t2.tier.top);

      const fallback0 = getFallbackSurfaceColors(surface, 0);
      const fallback1 = getFallbackSurfaceColors(surface, 1);
      const fallback2 = getFallbackSurfaceColors(surface, 2);
      expect(fallback0.top).toMatch(/^#[0-9a-f]{6}$/i);
      expect(fallback0.top).not.toBe(fallback1.top);
      expect(fallback1.top).not.toBe(fallback2.top);
    }

    // Dormant liquid surfaces are marked animated and sunken
    expect(TERRAIN_SURFACE_STYLES.water.animated).toBe(true);
    expect(TERRAIN_SURFACE_STYLES.water.sunken).toBe(true);
    expect(TERRAIN_SURFACE_STYLES.lava.animated).toBe(true);
    expect(TERRAIN_SURFACE_STYLES.lava.sunken).toBe(true);
  });

  it('produces deterministic micro-props per coordinate and skips a clean subset of tiles', () => {
    let populatedCount = 0;
    let emptyCount = 0;
    for (let q = -3; q <= 3; q++) {
      for (let r = -3; r <= 3; r++) {
        const propsA = getTileMicroProps('grass', { q, r }, 100, 100, 42);
        const propsB = getTileMicroProps('grass', { q, r }, 100, 100, 42);
        expect(propsA).toEqual(propsB);
        if (propsA.length > 0) populatedCount++;
        else emptyCount++;
      }
    }
    expect(populatedCount).toBeGreaterThan(0);
    expect(emptyCount).toBeGreaterThan(0);
  });

  it('handles headless/SSR environments without canvas 2D cleanly and caches bundle instances', () => {
    const grassBundleA = getTerrainTextureBundle('grass', 42);
    const grassBundleB = getTerrainTextureBundle('grass', 42);
    expect(grassBundleA).toBe(grassBundleB);
    expect(grassBundleA.tiers).toHaveLength(3);
    expect(grassBundleA.tiers[0]).toHaveLength(1);

    const waterBundle = getTerrainTextureBundle('water', 42);
    expect(waterBundle.tiers).toHaveLength(1);
    expect(waterBundle.tiers[0]).toHaveLength(3);
  });
});
