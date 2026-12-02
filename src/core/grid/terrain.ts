/**
 * Core terrain biome and surface identifiers for combat arenas.
 * Phase 1 biomes are purely visual; liquid surfaces ('water', 'lava') are
 * defined here so texture generation and future Horizon 2 mechanics share one contract.
 */

export type TerrainBiome = 'meadow' | 'volcanic' | 'desert' | 'glacier';

export type TerrainSurface = 'grass' | 'rock' | 'desert' | 'ice' | 'water' | 'lava';

export const PLAYABLE_BIOMES: readonly TerrainBiome[] = [
  'meadow',
  'volcanic',
  'desert',
  'glacier'
] as const;

export const DEFAULT_TERRAIN_BIOME: TerrainBiome = 'meadow';

export const BIOME_DEFAULT_SURFACE: Record<TerrainBiome, TerrainSurface> = {
  meadow: 'grass',
  volcanic: 'rock',
  desert: 'desert',
  glacier: 'ice'
};

export function isTerrainBiome(value: unknown): value is TerrainBiome {
  return (
    value === 'meadow' ||
    value === 'volcanic' ||
    value === 'desert' ||
    value === 'glacier'
  );
}

export function isTerrainSurface(value: unknown): value is TerrainSurface {
  return (
    value === 'grass' ||
    value === 'rock' ||
    value === 'desert' ||
    value === 'ice' ||
    value === 'water' ||
    value === 'lava'
  );
}

/**
 * Resolves the ground surface for a hex tile: uses an explicit tile surface
 * when set, otherwise falls back to the arena biome's default land surface.
 */
export function resolveTileSurface(
  tile: { readonly terrainType?: TerrainSurface },
  biome: TerrainBiome = DEFAULT_TERRAIN_BIOME
): TerrainSurface {
  return tile.terrainType ?? BIOME_DEFAULT_SURFACE[biome];
}
