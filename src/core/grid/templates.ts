import { getHexesInRange } from './hex';
import { Arena, HexTile } from './arena';
import { TerrainBiome, DEFAULT_TERRAIN_BIOME } from './terrain';

/**
 * Creates a standard radial hexagonal arena centered at (0, 0).
 */
export function createRadialArena(
  radius: number,
  defaultElevation = 0,
  biome: TerrainBiome = DEFAULT_TERRAIN_BIOME
): Arena {
  const coords = getHexesInRange({ q: 0, r: 0 }, radius);
  const tiles: HexTile[] = coords.map((coord) => ({
    coord,
    elevation: defaultElevation,
    isWalkable: true
  }));
  return new Arena(tiles, biome);
}
