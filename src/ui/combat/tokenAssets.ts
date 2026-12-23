import { Unit } from '../../core/types/unit';
import { ClassBadgePalette } from '../../core/types/classPackage';
import { CLASS_CATALOG, CLASSES_BY_ID } from '../../data/classes';
import {
  CLASS_PACKAGES,
  NOVICE_BADGE_PALETTE,
  NOVICE_CLASS_ID,
  NOVICE_HAS_PIXEL_TOKENS
} from '../../data/packages';
import { HexDirection } from '../../core/grid/hex';

export type TokenAesthetic = 'pixel';

function buildAvailablePixelTokens(): Set<string> {
  const bases: string[] = [];
  if (NOVICE_HAS_PIXEL_TOKENS) {
    bases.push('000_human');
  }
  for (const pkg of Object.values(CLASS_PACKAGES)) {
    if (!pkg.hasPixelTokens) continue;
    const cls = CLASSES_BY_ID[pkg.classId];
    if (cls) {
      bases.push(`${cls.no}_human`);
    }
  }
  return new Set<string>(bases.flatMap((base) => [`${base}/male`, `${base}/female`]));
}

/**
 * Whitelist of unit token path segments (`<classNo>_<race>/<gender>`) derived from
 * authored ClassPackage `hasPixelTokens` declarations.
 */
export const AVAILABLE_PIXEL_TOKENS = buildAvailablePixelTokens();

function buildClassBadgePalettes(): Record<string, ClassBadgePalette> {
  const palettes: Record<string, ClassBadgePalette> = {
    [NOVICE_CLASS_ID]: NOVICE_BADGE_PALETTE
  };
  for (const pkg of Object.values(CLASS_PACKAGES)) {
    palettes[pkg.classId] = pkg.badgePalette;
  }
  return palettes;
}

/**
 * Class badge colors / palette mapping derived from authored ClassPackage metadata.
 */
export const CLASS_BADGE_PALETTES: Record<string, ClassBadgePalette> = buildClassBadgePalettes();

/**
 * Resolves the primary and border palette colors for a class badge.
 * Defaults to the neutral Novice palette if the class is not recognized or undefined.
 */
export function getClassBadgePalette(classId?: string): ClassBadgePalette {
  if (!classId) return CLASS_BADGE_PALETTES[NOVICE_CLASS_ID];
  const key = classId.toLowerCase();
  return CLASS_BADGE_PALETTES[key] ?? CLASS_BADGE_PALETTES[NOVICE_CLASS_ID];
}

/**
 * Maps the 6 pointy-topped hex directions to their corresponding 8-way pixel sprite rotation.
 * 0: East (+1, 0)
 * 1: Northeast (+1, -1)
 * 2: Northwest (0, -1)
 * 3: West (-1, 0)
 * 4: Southwest (-1, +1)
 * 5: Southeast (0, +1)
 */
export const HEX_TO_PIXEL_ROTATION: Record<HexDirection, string> = {
  0: 'east',
  1: 'north-east',
  2: 'north-west',
  3: 'west',
  4: 'south-west',
  5: 'south-east',
};

/**
 * Resolves the available pixel token identifier for a unit.
 * If a specific gender/race sprite set hasn't been generated yet,
 * it gracefully falls back to the available variant for that class (e.g. female falls back to male).
 */
export function resolvePixelTokenBase(unit: Unit): string | null {
  const activeClassId = unit.loadout.activeClassId;

  let classNo = '000';
  if (activeClassId !== NOVICE_CLASS_ID) {
    const classDef = CLASS_CATALOG.find((c) => c.id === activeClassId);
    if (classDef) {
      classNo = classDef.no;
    }
  }

  const race = unit.race ?? 'human';
  const gender = unit.gender ?? 'male';

  // 1. Exact match (e.g. 81_human/female)
  const exact = `${classNo}_${race}/${gender}`;
  if (AVAILABLE_PIXEL_TOKENS.has(exact)) {
    return exact;
  }

  // 2. Gender fallback for the same class and race (e.g. 81_human/male)
  const altGender = gender === 'female' ? 'male' : 'female';
  const genderFallback = `${classNo}_${race}/${altGender}`;
  if (AVAILABLE_PIXEL_TOKENS.has(genderFallback)) {
    return genderFallback;
  }

  // 3. Human base fallback if a non-human race lacks graphics
  const humanFallback = `${classNo}_human/${gender}`;
  if (AVAILABLE_PIXEL_TOKENS.has(humanFallback)) {
    return humanFallback;
  }
  const humanMaleFallback = `${classNo}_human/male`;
  if (AVAILABLE_PIXEL_TOKENS.has(humanMaleFallback)) {
    return humanMaleFallback;
  }

  return null;
}

/**
 * Standard pixel rotation sprite names needed for gameplay and UI.
 */
export const PIXEL_ROTATIONS = [
  'east',
  'north-east',
  'north',
  'north-west',
  'west',
  'south-west',
  'south-east',
  'south'
] as const;

export type PixelRotation = (typeof PIXEL_ROTATIONS)[number];

const rawBase = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : './';
const BASE_URL = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

/**
 * Checks whether an asset source URL belongs to the pixel token set.
 */
export function isPixelAsset(src: string | null): boolean {
  return typeof src === 'string' && src.includes('/tokens/pixel/');
}

/**
 * Maps a Unit and explicit 8-way pixel rotation name to its corresponding pixel sprite PNG URL.
 * Returns null if the unit has no pixel assets available yet.
 */
export function resolvePixelRotationPath(
  unit: Unit,
  rotation: PixelRotation = 'south'
): string | null {
  const pixelBase = resolvePixelTokenBase(unit);
  if (!pixelBase) {
    return null;
  }
  return `${BASE_URL}assets/tokens/pixel/${pixelBase}/rotations/${rotation}.png`;
}

/**
 * Maps a Unit and optional facing direction to its corresponding pixel sprite PNG URL.
 * Returns null if the unit has no pixel assets available yet (triggering vector circle fallback).
 */
export function resolveTokenAssetPath(
  unit: Unit,
  facing?: HexDirection
): string | null {
  // When facing is specified on the hex grid, resolve 6-direction rotation;
  // For general UI portraits (ribbons, banners, modals), default to 'south' (front-facing)
  const rotation: PixelRotation = facing !== undefined
    ? (HEX_TO_PIXEL_ROTATION[facing] as PixelRotation)
    : 'south';
  return resolvePixelRotationPath(unit, rotation);
}

/**
 * Returns all rotation frame asset URLs required to render a unit's pixel sprite.
 * Returns an empty array if the unit has no pixel assets available yet.
 */
export function getUnitTokenUrls(unit: Unit): string[] {
  const pixelBase = resolvePixelTokenBase(unit);
  if (!pixelBase) {
    return [];
  }
  return PIXEL_ROTATIONS.map(
    (rot) => `${BASE_URL}assets/tokens/pixel/${pixelBase}/rotations/${rot}.png`
  );
}

const imageCache = new Map<string, HTMLImageElement>();

/**
 * Preloads and decodes image URLs into the browser cache asynchronously.
 * Skips images that have already been requested.
 */
export function preloadImageUrls(urls: Iterable<string>): Promise<void[]> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve([]);
  }

  const promises: Promise<void>[] = [];
  for (const url of urls) {
    if (!url || imageCache.has(url)) continue;

    const img = new Image();
    img.src = url;
    imageCache.set(url, img);
    if (typeof img.decode === 'function') {
      promises.push(img.decode().catch(() => {}));
    }
  }

  return Promise.all(promises);
}

/**
 * Clears the in-memory preloaded image cache (primarily used in testing).
 */
export function clearImageCache(): void {
  imageCache.clear();
}

/**
 * Eagerly preloads token assets strictly for the units participating in the current battle.
 * Avoids loading unused class assets across the catalog.
 */
export function preloadCombatUnitTokens(
  units: Iterable<Unit>
): Promise<void[]> {
  const urlSet = new Set<string>();
  for (const unit of units) {
    const urls = getUnitTokenUrls(unit);
    for (const url of urls) {
      urlSet.add(url);
    }
  }
  return preloadImageUrls(urlSet);
}

