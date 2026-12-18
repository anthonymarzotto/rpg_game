import { describe, it, expect } from 'vitest';
import { createRng } from '../prng';
import { createRecruit } from '../units/unitFactory';
import { MORTAL_REGIONS, getMortalRegionById } from '../../data/regions';
import { RIVAL_BANNER_COLOR_FAMILIES, RIVAL_COMPANY_CATALOG } from '../../data/names';
import {
  RIVAL_WISH_CORPUS,
  WAYFARER_ORIGINS,
  WAYFARER_WISH_CORPUS
} from '../../data/wishes';
import {
  draftRivalCompanyWish,
  generateWayfarerBackground,
  isValidRivalCompanyWish,
  isValidWayfarerBackground,
  renderWayfarerWishEpilogue,
  resolveRivalEpilogue,
  selectRivalSpotlightUnit
} from './wishes';
import type { RivalCompany } from './rivalCompany';

describe('Mortal Regions & Curated Wish Corpus (1.1 & 1.2)', () => {
  it('defines 8 lore-aligned MortalRegions with valid metadata and maps all 12 rival catalog entries', () => {
    expect(MORTAL_REGIONS.length).toBe(8);
    const ids = new Set<string>();
    for (const region of MORTAL_REGIONS) {
      expect(region.id.trim().length).toBeGreaterThan(0);
      expect(region.name.trim().length).toBeGreaterThan(0);
      expect(region.baseSummary.trim().length).toBeGreaterThan(10);
      expect(region.tags.length).toBeGreaterThan(0);
      expect(getMortalRegionById(region.id)).toEqual(region);
      ids.add(region.id);
    }
    expect(ids.size).toBe(8);

    expect(RIVAL_COMPANY_CATALOG.length).toBe(12);
    for (const entry of RIVAL_COMPANY_CATALOG) {
      expect(getMortalRegionById(entry.regionId)).toBeDefined();
    }
  });

  it('provides at least 36 unique Wayfarer wishes with valid regions and zero unresolved epilogue tokens', () => {
    expect(WAYFARER_ORIGINS.length).toBeGreaterThanOrEqual(18);
    expect(WAYFARER_WISH_CORPUS.length).toBeGreaterThanOrEqual(36);

    const seenIds = new Set<string>();
    for (const entry of WAYFARER_WISH_CORPUS) {
      expect(seenIds.has(entry.id)).toBe(false);
      seenIds.add(entry.id);
      expect(entry.source).toBe('corpus');
      expect(getMortalRegionById(entry.regionId)).toBeDefined();
      expect(entry.title.trim().length).toBeGreaterThan(0);
      expect(entry.summary.trim().length).toBeGreaterThan(0);
      expect(entry.worldMark.trim().length).toBeGreaterThan(0);

      const unit = createRecruit('u-test', 'Alden Vale', {
        rng: createRng(101),
        background: {
          origin: 'Orchard Tender',
          wish: {
            id: entry.id,
            source: entry.source,
            regionId: entry.regionId,
            title: entry.title,
            summary: entry.summary,
            worldMark: entry.worldMark
          }
        }
      });

      const rendered = renderWayfarerWishEpilogue(unit, 'Hearthlight Band');
      expect(rendered.epilogue).not.toMatch(/[{}]/);
      expect(rendered.worldMark).not.toMatch(/[{}]/);
      expect(rendered.summary).not.toMatch(/[{}]/);
      expect(rendered.epilogue).toContain('Alden');
    }
  });

  it('provides at least 4 unique Rival Company wishes per banner family with zero unresolved tokens', () => {
    expect(RIVAL_WISH_CORPUS.length).toBeGreaterThanOrEqual(12);
    const seenIds = new Set<string>();

    for (const family of RIVAL_BANNER_COLOR_FAMILIES) {
      const entries = RIVAL_WISH_CORPUS.filter((w) => w.colorFamily === family);
      expect(entries.length).toBeGreaterThanOrEqual(4);
    }

    for (const entry of RIVAL_WISH_CORPUS) {
      expect(seenIds.has(entry.id)).toBe(false);
      seenIds.add(entry.id);
      expect(entry.source).toBe('corpus');

      const unit = createRecruit('r-u-1', 'Corin Brook', { rng: createRng(7) });
      const rival: RivalCompany = {
        id: 'rival-1',
        catalogId: 'riverbend-watch',
        name: 'Riverbend Watch',
        colorFamily: entry.colorFamily,
        bannerColor: RIVAL_COMPANY_CATALOG[0].bannerColor,
        personality: { rosterStyle: 'BALANCED', disciplineLean: 'FORCE' },
        roster: [unit],
        activeSquadIds: [unit.id],
        leaguePoints: 45,
        record: { victories: 10, defeats: 2 },
        companyWish: {
          id: entry.id,
          source: entry.source,
          colorFamily: entry.colorFamily,
          regionId: 'riverbend',
          title: entry.title,
          summary: entry.summary,
          worldMark: entry.worldMark
        }
      };

      const rendered = resolveRivalEpilogue(rival);
      expect(rendered.epilogue).not.toMatch(/[{}]/);
      expect(rendered.worldMark).not.toMatch(/[{}]/);
      expect(rendered.epilogue).toContain('Riverbend Watch');
      expect(rendered.epilogue).toContain('Corin Brook');
      expect(rendered.epilogue).toContain('Riverbend');
    }
  });
});

describe('Core Wish Engine & Validators (2.1)', () => {
  it('generates deterministic backgrounds and prioritizes unused wishes and regions', () => {
    const first = generateWayfarerBackground(createRng(42));
    const second = generateWayfarerBackground(createRng(42));
    expect(first).toEqual(second);

    const rng = createRng(99);
    const usedWishIds = new Set<string>();
    const usedRegionIds = new Set<string>();

    // First 8 draws should cover all 8 distinct MortalRegions and 8 unique wish IDs
    for (let i = 0; i < MORTAL_REGIONS.length; i++) {
      const bg = generateWayfarerBackground(rng, { usedWishIds, usedRegionIds });
      expect(usedWishIds.has(bg.wish.id)).toBe(false);
      expect(usedRegionIds.has(bg.wish.regionId)).toBe(false);
      usedWishIds.add(bg.wish.id);
      usedRegionIds.add(bg.wish.regionId);
    }
    expect(usedRegionIds.size).toBe(8);

    // Remaining draws up to corpus size stay unique in wish ID
    for (let i = MORTAL_REGIONS.length; i < WAYFARER_WISH_CORPUS.length; i++) {
      const bg = generateWayfarerBackground(rng, { usedWishIds, usedRegionIds });
      expect(usedWishIds.has(bg.wish.id)).toBe(false);
      usedWishIds.add(bg.wish.id);
    }
    expect(usedWishIds.size).toBe(WAYFARER_WISH_CORPUS.length);

    // Once corpus is exhausted, gracefully cycles without throwing
    const cycled = generateWayfarerBackground(rng, { usedWishIds, usedRegionIds });
    expect(isValidWayfarerBackground(cycled)).toBe(true);
  });

  it('drafts deterministic color-family matched Rival Company wishes without duplicates', () => {
    const rng1 = createRng(314);
    const rng2 = createRng(314);

    const w1 = draftRivalCompanyWish('crimson', 'riverbend', rng1);
    const w2 = draftRivalCompanyWish('crimson', 'riverbend', rng2);
    expect(w1).toEqual(w2);
    expect(w1.colorFamily).toBe('crimson');
    expect(w1.regionId).toBe('riverbend');

    const used = new Set<string>([w1.id]);
    const w3 = draftRivalCompanyWish('crimson', 'suncrest', createRng(314), used);
    expect(w3.id).not.toBe(w1.id);
    expect(w3.regionId).toBe('suncrest');
  });

  it('renders rename-safe epilogues reflecting a hero live name', () => {
    const bg = generateWayfarerBackground(createRng(55));
    const unit = createRecruit('u-1', 'Alden Vale', {
      rng: createRng(55),
      background: bg
    });
    const renamed = { ...unit, name: 'Rowan Bright' };

    const epilogue = renderWayfarerWishEpilogue(renamed, 'Hearthlight Band');
    expect(epilogue.recipientName).toBe('Rowan Bright');
    expect(epilogue.epilogue).toContain('Rowan');
    expect(epilogue.epilogue).not.toContain('Alden');
  });

  it('spotlights the highest-level veteran on a Rival Company roster', () => {
    const novice = createRecruit('r-1', 'Low Novice', { rng: createRng(1) });
    const vetBase = createRecruit('r-2', 'Veteran Elena', { rng: createRng(2) });
    const veteran = {
      ...vetBase,
      progression: { ...vetBase.progression, currentLevel: 5 }
    };

    const rival: RivalCompany = {
      id: 'rival-2',
      catalogId: 'lantern-guild',
      name: 'Lantern Guild',
      colorFamily: 'teal',
      bannerColor: RIVAL_COMPANY_CATALOG[4].bannerColor,
      personality: { rosterStyle: 'TALL', disciplineLean: 'FINESSE' },
      roster: [novice, veteran],
      activeSquadIds: [novice.id, veteran.id],
      leaguePoints: 45,
      record: { victories: 12, defeats: 1 },
      companyWish: draftRivalCompanyWish('teal', 'riverbend', createRng(10))
    };

    expect(selectRivalSpotlightUnit(rival)?.id).toBe('r-2');
    const epilogue = resolveRivalEpilogue(rival);
    expect(epilogue.spotlightUnitName).toBe('Veteran Elena');
    expect(epilogue.epilogue).toContain('Veteran Elena');
  });

  it('validates WayfarerBackground and RivalCompanyWish runtime shapes', () => {
    const bg = generateWayfarerBackground(createRng(12));
    expect(isValidWayfarerBackground(bg)).toBe(true);
    expect(isValidWayfarerBackground({ origin: '', wish: bg.wish })).toBe(false);
    expect(
      isValidWayfarerBackground({
        origin: bg.origin,
        wish: { ...bg.wish, regionId: 'nonexistent-region' }
      })
    ).toBe(false);
    expect(
      isValidWayfarerBackground({
        origin: bg.origin,
        wish: { ...bg.wish, source: 'unknown' }
      })
    ).toBe(false);

    const rw = draftRivalCompanyWish('violet', 'oakhaven', createRng(12));
    expect(isValidRivalCompanyWish(rw)).toBe(true);
    expect(isValidRivalCompanyWish({ ...rw, colorFamily: 'gold' })).toBe(false);
    expect(isValidRivalCompanyWish({ ...rw, regionId: 'bad-region' })).toBe(false);
    expect(isValidRivalCompanyWish(null)).toBe(false);
  });
});
