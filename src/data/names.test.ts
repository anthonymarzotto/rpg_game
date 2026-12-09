import { describe, it, expect } from 'vitest';
import {
  MALE_FIRST_NAMES,
  FEMALE_FIRST_NAMES,
  SURNAMES_AND_HOUSES,
  ASTRAL_EPITHETS,
  ENEMY_ASTRAL_ADJECTIVES,
  RIVAL_COMPANY_NAMES,
  RIVAL_COMPANY_CATALOG,
  RIVAL_BANNER_COLOR_FAMILIES,
  RIVAL_BANNER_PALETTES,
  getPrimaryFirstName,
  generateProceduralRecruitName,
  assignEnemyTitles
} from './names';
import { createRng } from '../core/prng';

describe('Centralized Name Catalog (src/data/names.ts)', () => {
  it('exports populated, non-empty naming arrays with no empty entries', () => {
    expect(MALE_FIRST_NAMES.length).toBeGreaterThanOrEqual(50);
    expect(FEMALE_FIRST_NAMES.length).toBeGreaterThanOrEqual(50);
    expect(new Set(FEMALE_FIRST_NAMES).size).toBe(FEMALE_FIRST_NAMES.length);
    expect(SURNAMES_AND_HOUSES.length).toBeGreaterThanOrEqual(30);
    expect(ASTRAL_EPITHETS.length).toBeGreaterThanOrEqual(25);
    expect(ENEMY_ASTRAL_ADJECTIVES.length).toBeGreaterThanOrEqual(25);
    expect(RIVAL_COMPANY_NAMES).toContain('Millfield Bannerguard');
    expect(RIVAL_COMPANY_NAMES).not.toContain('Millfield Bannermen');

    for (const name of MALE_FIRST_NAMES) {
      expect(name.trim().length).toBeGreaterThan(0);
    }
    for (const name of FEMALE_FIRST_NAMES) {
      expect(name.trim().length).toBeGreaterThan(0);
    }
    for (const house of SURNAMES_AND_HOUSES) {
      expect(house.trim().length).toBeGreaterThan(0);
    }
    for (const ep of ASTRAL_EPITHETS) {
      expect(ep.trim().length).toBeGreaterThan(0);
    }
    for (const adj of ENEMY_ASTRAL_ADJECTIVES) {
      expect(adj.trim().length).toBeGreaterThan(0);
    }
  });

  describe('getPrimaryFirstName', () => {
    it('extracts first name from compound names', () => {
      expect(getPrimaryFirstName('Alden Vale')).toBe('Alden');
      expect(getPrimaryFirstName('Lyra Dawnseeker')).toBe('Lyra');
      expect(getPrimaryFirstName('Cassian the Bold')).toBe('Cassian');
    });

    it('handles single-word names and whitespace cleanly', () => {
      expect(getPrimaryFirstName('Alden')).toBe('Alden');
      expect(getPrimaryFirstName('  Kieran  ')).toBe('Kieran');
      expect(getPrimaryFirstName('')).toBe('');
    });
  });

  describe('generateProceduralRecruitName', () => {
    it('generates two-word First + Title compound names deterministically', () => {
      const rng1 = createRng(42);
      const name1 = generateProceduralRecruitName(rng1);
      const rng2 = createRng(42);
      const name2 = generateProceduralRecruitName(rng2);

      expect(name1).toBe(name2);
      expect(name1.split(' ').length).toBeGreaterThanOrEqual(2);
    });

    it('avoids duplicate first names when existing names are provided', () => {
      const rng = createRng(100);
      const existing = new Set(['Alden Vale', 'Boran Frost']);
      const generated = generateProceduralRecruitName(rng, existing);
      const first = getPrimaryFirstName(generated);

      expect(first).not.toBe('Alden');
      expect(first).not.toBe('Boran');
    });

    it('draws from FEMALE_FIRST_NAMES for female recruits and MALE_FIRST_NAMES for male/default recruits', () => {
      for (let seed = 1; seed <= 25; seed++) {
        const femaleName = generateProceduralRecruitName(createRng(seed), undefined, 'female');
        const maleName = generateProceduralRecruitName(createRng(seed), undefined, 'male');
        const defaultName = generateProceduralRecruitName(createRng(seed));

        expect(FEMALE_FIRST_NAMES).toContain(getPrimaryFirstName(femaleName));
        expect(MALE_FIRST_NAMES).toContain(getPrimaryFirstName(maleName));
        expect(defaultName).toBe(maleName);
      }

      const usedFemales = new Set(['Lyra Vale', 'Astrid Dawnseeker']);
      const generatedFemale = generateProceduralRecruitName(createRng(77), usedFemales, 'female');
      expect(FEMALE_FIRST_NAMES).toContain(getPrimaryFirstName(generatedFemale));
      expect(getPrimaryFirstName(generatedFemale)).not.toBe('Lyra');
      expect(getPrimaryFirstName(generatedFemale)).not.toBe('Astrid');
    });
  });

  describe('assignEnemyTitles', () => {
    it('assigns unique astral adjectives without replacement across enemy squad', () => {
      const rng = createRng(999);
      const rawSquad = [
        { id: 'e1', className: 'Novice' },
        { id: 'e2', className: 'Novice' },
        { id: 'e3', className: 'Novice' },
        { id: 'e4', className: 'Warrior' }
      ];

      const titled = assignEnemyTitles(rawSquad, rng);

      expect(titled).toHaveLength(4);
      // Verify names are distinct
      const names = titled.map((u) => u.name);
      const uniqueNames = new Set(names);
      expect(uniqueNames.size).toBe(4);

      // Verify each name ends with class and starts with an astral adjective
      for (let i = 0; i < rawSquad.length; i++) {
        expect(titled[i].name).toContain(rawSquad[i].className);
        const prefix = titled[i].name.split(' ')[0];
        expect(ENEMY_ASTRAL_ADJECTIVES).toContain(prefix);
      }
    });
  });

  describe('RIVAL_COMPANY_CATALOG', () => {
    it('groups at least 3 distinct named companies into each of the 3 banner color families with consistent tokens', () => {
      expect(RIVAL_BANNER_COLOR_FAMILIES).toEqual(['crimson', 'teal', 'violet']);
      expect(RIVAL_COMPANY_CATALOG.length).toBeGreaterThanOrEqual(12);
      expect(RIVAL_COMPANY_NAMES).toEqual(RIVAL_COMPANY_CATALOG.map((c) => c.name));

      const uniqueIds = new Set(RIVAL_COMPANY_CATALOG.map((c) => c.catalogId));
      const uniqueNames = new Set(RIVAL_COMPANY_CATALOG.map((c) => c.name));
      expect(uniqueIds.size).toBe(RIVAL_COMPANY_CATALOG.length);
      expect(uniqueNames.size).toBe(RIVAL_COMPANY_CATALOG.length);

      for (const family of RIVAL_BANNER_COLOR_FAMILIES) {
        const members = RIVAL_COMPANY_CATALOG.filter((c) => c.colorFamily === family);
        expect(members.length).toBeGreaterThanOrEqual(3);
        for (const member of members) {
          expect(member.bannerColor).toEqual(RIVAL_BANNER_PALETTES[family]);
          expect(member.bannerColor.primaryHex).toMatch(/^#[0-9a-f]{6}$/i);
        }
      }
    });
  });
});
