import { describe, it, expect } from 'vitest';
import {
  PLAYABLE_BIOMES,
  DEFAULT_TERRAIN_BIOME,
  BIOME_DEFAULT_SURFACE,
  isTerrainBiome,
  isTerrainSurface,
  resolveTileSurface
} from './terrain';

describe('terrain types and surface resolution', () => {
  it('exposes the 4 playable Phase 1 biomes with meadow as default', () => {
    expect(PLAYABLE_BIOMES).toEqual(['meadow', 'volcanic', 'desert', 'glacier']);
    expect(DEFAULT_TERRAIN_BIOME).toBe('meadow');
    expect(BIOME_DEFAULT_SURFACE).toEqual({
      meadow: 'grass',
      volcanic: 'rock',
      desert: 'desert',
      glacier: 'ice'
    });
  });

  it('validates biome and surface identifiers accurately', () => {
    for (const biome of PLAYABLE_BIOMES) {
      expect(isTerrainBiome(biome)).toBe(true);
    }
    expect(isTerrainBiome('astral')).toBe(false);
    expect(isTerrainBiome(undefined)).toBe(false);

    for (const surface of ['grass', 'rock', 'desert', 'ice', 'water', 'lava']) {
      expect(isTerrainSurface(surface)).toBe(true);
    }
    expect(isTerrainSurface('OBSTACLE')).toBe(false);
    expect(isTerrainSurface('RUINS')).toBe(false);
  });

  it('resolves explicit tile surfaces or falls back to the biome default surface', () => {
    expect(resolveTileSurface({}, 'meadow')).toBe('grass');
    expect(resolveTileSurface({}, 'volcanic')).toBe('rock');
    expect(resolveTileSurface({}, 'desert')).toBe('desert');
    expect(resolveTileSurface({}, 'glacier')).toBe('ice');
    expect(resolveTileSurface({ terrainType: 'water' }, 'meadow')).toBe('water');
    expect(resolveTileSurface({ terrainType: 'lava' }, 'volcanic')).toBe('lava');
    expect(resolveTileSurface({ terrainType: 'rock' }, 'desert')).toBe('rock');
  });
});
