import type { Unit, WayfarerBackground, WayfarerWish, WishSource } from '../types/unit';
import type { CampaignState } from './types';
import type { RivalCompany } from './rivalCompany';
import { createRng } from '../prng';
import { computeUnitThreat } from './threatBudget';
import {
  getPrimaryFirstName,
  RIVAL_BANNER_COLOR_FAMILIES,
  RivalBannerColorFamily
} from '../../data/names';
import { getMortalRegionById } from '../../data/regions';
import {
  RIVAL_WISH_CORPUS,
  RIVAL_WISHES_BY_ID,
  WAYFARER_ORIGINS,
  WAYFARER_WISH_CORPUS,
  WAYFARER_WISHES_BY_ID
} from '../../data/wishes';

export type { WishSource, WayfarerWish, WayfarerBackground };

/**
 * Collective Company Wish drafted onto each Rival Company (hidden during active play
 * and revealed on the Conjunction Summary Epilogue Card if that rival finishes #1).
 */
export interface RivalCompanyWish {
  readonly id: string;
  readonly source: WishSource;
  readonly colorFamily: RivalBannerColorFamily;
  readonly regionId: string;
  readonly title: string;
  readonly summary: string;
  readonly worldMark: string;
}

/**
 * Derived presentation model for the Conjunction Summary Falling Star's Favor Epilogue Card.
 * Computed deterministically from the frozen CampaignState rather than duplicated in storage.
 */
export interface ResolvedWishEpilogue {
  readonly recipientType: 'WAYFARER' | 'RIVAL_COMPANY';
  readonly recipientId: string;
  readonly recipientName: string;
  readonly companyName: string;
  readonly origin?: string;
  readonly spotlightUnitName?: string;
  readonly regionId: string;
  readonly regionName: string;
  readonly wishId: string;
  readonly source: WishSource;
  readonly title: string;
  readonly summary: string;
  readonly epilogue: string;
  readonly worldMark: string;
}

export interface GenerateWayfarerBackgroundOptions {
  readonly usedWishIds?: ReadonlySet<string> | readonly string[];
  readonly usedRegionIds?: ReadonlySet<string> | readonly string[];
}

function toStringSet(input?: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  if (!input) return new Set<string>();
  return input instanceof Set ? input : new Set(input);
}

function interpolateTemplate(
  template: string,
  tokens: Readonly<Record<string, string>>
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(tokens, key) ? tokens[key] : match
  );
}

function hashSeedString(seed: number, text: string): number {
  let hash = (seed | 0) ^ 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x45d9f3b);
    hash ^= hash >>> 16;
  }
  return hash >>> 0;
}

function pickCompatibleOrigin(regionId: string, rng: () => number): string {
  const region = getMortalRegionById(regionId);
  const regionTags = new Set(region?.tags ?? []);

  const compatible = WAYFARER_ORIGINS.filter(
    (origin) =>
      origin.compatibleTags.length === 0 ||
      origin.compatibleTags.some((tag) => regionTags.has(tag))
  );
  const pool = compatible.length > 0 ? compatible : WAYFARER_ORIGINS;
  const chosen = pool[Math.floor(rng() * pool.length)] ?? pool[0];
  return chosen.label;
}

/**
 * Deterministically assigns an everyday craft origin and curated personal wish to a player
 * Wayfarer, prioritizing unused wish IDs and unused Mortal Regions across the active roster.
 */
export function generateWayfarerBackground(
  rng: () => number,
  options?: GenerateWayfarerBackgroundOptions
): WayfarerBackground {
  const usedWishIds = toStringSet(options?.usedWishIds);
  const usedRegionIds = toStringSet(options?.usedRegionIds);

  const unusedBoth = WAYFARER_WISH_CORPUS.filter(
    (entry) => !usedWishIds.has(entry.id) && !usedRegionIds.has(entry.regionId)
  );
  const unusedWish = WAYFARER_WISH_CORPUS.filter((entry) => !usedWishIds.has(entry.id));
  const pool =
    unusedBoth.length > 0
      ? unusedBoth
      : unusedWish.length > 0
      ? unusedWish
      : WAYFARER_WISH_CORPUS;

  const chosen = pool[Math.floor(rng() * pool.length)] ?? pool[0];
  const origin = pickCompatibleOrigin(chosen.regionId, rng);

  return {
    origin,
    wish: {
      id: chosen.id,
      source: chosen.source,
      regionId: chosen.regionId,
      title: chosen.title,
      summary: chosen.summary,
      worldMark: chosen.worldMark
    }
  };
}

/**
 * Deterministically drafts one collective Company Wish for a Rival Company matching its
 * banner color family and catalog home region, avoiding duplicate wish IDs when possible.
 */
export function draftRivalCompanyWish(
  colorFamily: RivalBannerColorFamily,
  regionId: string,
  rng: () => number,
  usedWishIds?: ReadonlySet<string> | readonly string[]
): RivalCompanyWish {
  const used = toStringSet(usedWishIds);
  const familyPool = RIVAL_WISH_CORPUS.filter((entry) => entry.colorFamily === colorFamily);
  const unusedFamilyPool = familyPool.filter((entry) => !used.has(entry.id));
  const pool =
    unusedFamilyPool.length > 0
      ? unusedFamilyPool
      : familyPool.length > 0
      ? familyPool
      : RIVAL_WISH_CORPUS;

  const chosen = pool[Math.floor(rng() * pool.length)] ?? pool[0];
  const safeRegionId = getMortalRegionById(regionId) ? regionId : 'riverbend';

  return {
    id: chosen.id,
    source: chosen.source,
    colorFamily: chosen.colorFamily,
    regionId: safeRegionId,
    title: chosen.title,
    summary: chosen.summary,
    worldMark: chosen.worldMark
  };
}

/**
 * Returns a Wayfarer's stored background or deterministically synthesizes a fallback
 * when rendering legacy/synthetic test units that omitted `background`.
 */
export function resolveUnitBackground(unit: Unit, fallbackSeed = 1): WayfarerBackground {
  if (unit.background) {
    return unit.background;
  }
  const rng = createRng(hashSeedString(fallbackSeed, unit.id));
  return generateWayfarerBackground(rng);
}

/**
 * Renders a rename-safe Falling Star's Favor epilogue for a player Wayfarer using
 * their live display name, craft origin, and Mortal Region home.
 */
export function renderWayfarerWishEpilogue(
  unit: Unit,
  companyName: string,
  fallbackSeed = 1
): ResolvedWishEpilogue {
  const bg = resolveUnitBackground(unit, fallbackSeed);
  const { wish, origin } = bg;
  const regionName = getMortalRegionById(wish.regionId)?.name ?? wish.regionId;
  const safeCompanyName = companyName.trim() || 'Your Company';
  const liveName = unit.name.trim() || 'Wayfarer';
  const firstName = getPrimaryFirstName(liveName) || liveName;

  const tokens = {
    name: liveName,
    firstName,
    origin,
    regionName,
    companyName: safeCompanyName
  };

  const corpusEntry = WAYFARER_WISHES_BY_ID[wish.id];
  const epilogueTemplate =
    corpusEntry?.epilogue ??
    `Guided by your Cosmic Sprite, the Falling Star descends to {name}. Returning home to {regionName}, the former {origin} wakes to see their heartfelt wish fulfilled: ${wish.worldMark}`;

  return {
    recipientType: 'WAYFARER',
    recipientId: unit.id,
    recipientName: liveName,
    companyName: safeCompanyName,
    origin,
    regionId: wish.regionId,
    regionName,
    wishId: wish.id,
    source: wish.source,
    title: wish.title,
    summary: wish.summary,
    epilogue: interpolateTemplate(epilogueTemplate, tokens),
    worldMark: interpolateTemplate(wish.worldMark, tokens)
  };
}

/**
 * Picks a Rival Company's highest-level veteran (tiebroken by unit threat, then roster order)
 * to spotlight carrying the Falling Star's Favor home in the rival epilogue.
 */
export function selectRivalSpotlightUnit(rival: RivalCompany): Unit | undefined {
  if (rival.roster.length === 0) return undefined;
  let best = rival.roster[0];
  let bestLevel = best.progression.currentLevel;
  let bestThreat = computeUnitThreat(best);

  for (let i = 1; i < rival.roster.length; i++) {
    const candidate = rival.roster[i];
    const level = candidate.progression.currentLevel;
    const threat = computeUnitThreat(candidate);
    if (level > bestLevel || (level === bestLevel && threat > bestThreat)) {
      best = candidate;
      bestLevel = level;
      bestThreat = threat;
    }
  }
  return best;
}

/**
 * Renders the Falling Star's Favor epilogue for a victorious Rival Company from its
 * collective Company Wish and spotlighted top veteran.
 */
export function resolveRivalEpilogue(rival: RivalCompany): ResolvedWishEpilogue {
  const wish = rival.companyWish;
  const regionName = getMortalRegionById(wish.regionId)?.name ?? wish.regionId;
  const spotlightUnit = selectRivalSpotlightUnit(rival);
  const championUnit = spotlightUnit?.name?.trim() || 'their seasoned banner-bearer';

  const tokens = {
    companyName: rival.name,
    regionName,
    championUnit
  };

  const corpusEntry = RIVAL_WISHES_BY_ID[wish.id];
  const epilogueTemplate =
    corpusEntry?.epilogue ??
    `{companyName} claimed the Falling Star’s Favor with honor, and {championUnit} carried its light home to {regionName}. ${wish.worldMark}`;

  return {
    recipientType: 'RIVAL_COMPANY',
    recipientId: rival.id,
    recipientName: rival.name,
    companyName: rival.name,
    spotlightUnitName: spotlightUnit?.name,
    regionId: wish.regionId,
    regionName,
    wishId: wish.id,
    source: wish.source,
    title: wish.title,
    summary: wish.summary,
    epilogue: interpolateTemplate(epilogueTemplate, tokens),
    worldMark: interpolateTemplate(wish.worldMark, tokens)
  };
}

/**
 * Deterministically derives the Conjunction Summary Falling Star's Favor Epilogue Card
 * from a concluded CampaignState without duplicating presentation strings in storage.
 *
 * Returns `null` if the Conjunction is still active or if a Player #1 winner has not yet
 * chosen which Wayfarer receives the Favor (`conjunctionResult.grantedWishUnitId`).
 */
export function resolveConjunctionEpilogue(
  campaign: CampaignState
): ResolvedWishEpilogue | null {
  const result = campaign.conjunctionResult;
  if (!result) {
    return null;
  }

  if (result.winnerCompanyId === 'player') {
    if (!result.grantedWishUnitId) {
      return null;
    }
    const chosenUnit = campaign.roster.find((u) => u.id === result.grantedWishUnitId);
    if (!chosenUnit) {
      return null;
    }
    return renderWayfarerWishEpilogue(chosenUnit, campaign.name, campaign.currentSeed);
  }

  const winningRival = campaign.rivalCompanies.find((r) => r.id === result.winnerCompanyId);
  if (!winningRival) {
    return null;
  }
  return resolveRivalEpilogue(winningRival);
}

// ============================================================================
// Runtime Validators (used by importCampaignJson)
// ============================================================================

export function isValidWishSource(value: unknown): value is WishSource {
  return value === 'corpus' || value === 'legacy' || value === 'byok';
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isValidWayfarerWish(value: unknown): value is WayfarerWish {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const wish = value as Record<string, unknown>;
  return (
    isNonEmptyString(wish.id) &&
    isValidWishSource(wish.source) &&
    isNonEmptyString(wish.regionId) &&
    Boolean(getMortalRegionById(wish.regionId)) &&
    isNonEmptyString(wish.title) &&
    isNonEmptyString(wish.summary) &&
    isNonEmptyString(wish.worldMark)
  );
}

export function isValidWayfarerBackground(value: unknown): value is WayfarerBackground {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const bg = value as Record<string, unknown>;
  return isNonEmptyString(bg.origin) && isValidWayfarerWish(bg.wish);
}

export function isValidRivalCompanyWish(value: unknown): value is RivalCompanyWish {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const wish = value as Record<string, unknown>;
  return (
    isNonEmptyString(wish.id) &&
    isValidWishSource(wish.source) &&
    typeof wish.colorFamily === 'string' &&
    (RIVAL_BANNER_COLOR_FAMILIES as readonly string[]).includes(wish.colorFamily) &&
    isNonEmptyString(wish.regionId) &&
    Boolean(getMortalRegionById(wish.regionId)) &&
    isNonEmptyString(wish.title) &&
    isNonEmptyString(wish.summary) &&
    isNonEmptyString(wish.worldMark)
  );
}
