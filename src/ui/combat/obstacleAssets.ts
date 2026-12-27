import { HexCoord } from '../../core/grid/hex';
import { preloadImageUrls } from './tokenAssets';

/**
 * The 8 directional rotations available for obstacle prop tokens.
 */
export const RUINS_ROTATIONS = [
  'south',
  'south-east',
  'east',
  'north-east',
  'north',
  'north-west',
  'west',
  'south-west'
] as const;

export type ObstacleRotation = (typeof RUINS_ROTATIONS)[number];

export interface ObstacleArtSet {
  readonly folder: string;
  readonly rotations: readonly string[];
}

/**
 * Declarative registry mapping canonical obstacle set keys to asset folders and rotation lists.
 */
export const OBSTACLE_ART_SETS: Record<string, ObstacleArtSet> = {
  ruins: {
    folder: 'ruins',
    rotations: RUINS_ROTATIONS
  }
};

/**
 * Aliases mapping generic or legacy obstacle type names to canonical OBSTACLE_ART_SETS keys.
 */
export const OBSTACLE_TYPE_ALIASES: Record<string, string> = {
  pillar: 'ruins',
  obstacle: 'ruins'
};

const rawBase = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : './';
const BASE_URL = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

function resolveObstacleArtSet(
  obstacleType: string,
  artSets: Readonly<Record<string, ObstacleArtSet>> = OBSTACLE_ART_SETS,
  aliases: Readonly<Record<string, string>> = OBSTACLE_TYPE_ALIASES
): ObstacleArtSet | undefined {
  const normalized = obstacleType.toLowerCase();
  const canonicalKey = aliases[normalized] ?? normalized;
  return artSets[canonicalKey];
}

/**
 * Deterministically resolves one of the 8 obstacle rotations based on axial hex coordinates.
 * Using coprime multipliers ensures diverse visual rotation across adjacent hexes,
 * while guaranteeing identical orientation across re-renders and hovers without state jitter.
 */
export function getObstacleRotation(coord: HexCoord): ObstacleRotation {
  const index = Math.abs(coord.q * 37 + coord.r * 19) % RUINS_ROTATIONS.length;
  return RUINS_ROTATIONS[index];
}

/**
 * Resolves the asset URL for an obstacle token given its type and rotation.
 * Returns null if the obstacle type is not registered in the obstacle art registry.
 */
export function resolveObstacleAssetPath(
  obstacleType: string = 'ruins',
  rotation: ObstacleRotation = 'south',
  artSets: Readonly<Record<string, ObstacleArtSet>> = OBSTACLE_ART_SETS,
  aliases: Readonly<Record<string, string>> = OBSTACLE_TYPE_ALIASES
): string | null {
  const artSet = resolveObstacleArtSet(obstacleType, artSets, aliases);
  if (!artSet) {
    return null;
  }
  return `${BASE_URL}assets/objects/${artSet.folder}/rotations/${rotation}.png`;
}

/**
 * Returns all asset URLs across all rotations for an obstacle token set to support preloading.
 */
export function getObstacleTokenUrls(
  obstacleType: string = 'ruins',
  artSets: Readonly<Record<string, ObstacleArtSet>> = OBSTACLE_ART_SETS,
  aliases: Readonly<Record<string, string>> = OBSTACLE_TYPE_ALIASES
): string[] {
  const artSet = resolveObstacleArtSet(obstacleType, artSets, aliases);
  if (!artSet) {
    return [];
  }
  return artSet.rotations.map(
    (rot) => `${BASE_URL}assets/objects/${artSet.folder}/rotations/${rot}.png`
  );
}

/**
 * Eagerly preloads rotation assets for specified obstacle types.
 */
export function preloadObstacleTokens(
  obstacleTypes: Iterable<string> = Object.keys(OBSTACLE_ART_SETS),
  artSets: Readonly<Record<string, ObstacleArtSet>> = OBSTACLE_ART_SETS,
  aliases: Readonly<Record<string, string>> = OBSTACLE_TYPE_ALIASES
): Promise<void[]> {
  const urlSet = new Set<string>();
  for (const type of obstacleTypes) {
    const urls = getObstacleTokenUrls(type, artSets, aliases);
    for (const url of urls) {
      urlSet.add(url);
    }
  }
  return preloadImageUrls(urlSet);
}
