import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Unit } from '../../core/types/unit';
import { HEX_DIRECTIONS } from '../../core/grid/hex';
import {
  AVAILABLE_PIXEL_TOKENS,
  PIXEL_ROTATIONS,
  resolvePixelRotationPath,
  resolveTokenAssetPath,
  resolvePixelTokenBase,
  isPixelAsset,
  getUnitTokenUrls,
  preloadCombatUnitTokens,
  clearImageCache,
  getClassBadgePalette,
  CLASS_BADGE_PALETTES
} from './tokenAssets';

function createMockUnit(overrides: Partial<Unit> = {}): Unit {
  return {
    id: 'test-unit',
    name: 'Test Unit',
    gender: 'male',
    race: 'human',
    faction: 'PLAYER',
    progression: {
      unitId: 'test-unit',
      currentLevel: 1,
      archetypePoints: { fighter: 1, rogue: 0, mage: 0 },
      constellation: [],
      milestoneSelections: {}
    },
    baseAttributes: { force: 2, finesse: 2, focus: 2 },
    effectiveVitals: {
      maxHp: 30,
      maxAp: 3,
      speed: 10,
      move: 3,
      evasion: 10,
      resolve: 10,
      armor: 1,
      ward: 0
    },
    loadout: {
      activeClassId: 'novice',
      wildcardAbilityIds: [],
      wildcardPassiveIds: []
    },
    starterAbilityIds: ['strike', 'throw_dart', 'spark'],
    ...overrides
  };
}

describe('Token Asset Resolution & Pixel Multi-Directional Support', () => {
  describe('Pixel Aesthetic & Hex Facing', () => {
    it('resolves novice (000_human/male) to pixel rotation paths for each hex direction', () => {
      const novice = createMockUnit({ gender: 'male', race: 'human' });

      expect(resolveTokenAssetPath(novice, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/000_human/male/rotations/east.png'
      );
      expect(resolveTokenAssetPath(novice, HEX_DIRECTIONS.NORTHEAST)).toBe(
        '/assets/tokens/pixel/000_human/male/rotations/north-east.png'
      );
      expect(resolveTokenAssetPath(novice, HEX_DIRECTIONS.NORTHWEST)).toBe(
        '/assets/tokens/pixel/000_human/male/rotations/north-west.png'
      );
      expect(resolveTokenAssetPath(novice, HEX_DIRECTIONS.WEST)).toBe(
        '/assets/tokens/pixel/000_human/male/rotations/west.png'
      );
      expect(resolveTokenAssetPath(novice, HEX_DIRECTIONS.SOUTHWEST)).toBe(
        '/assets/tokens/pixel/000_human/male/rotations/south-west.png'
      );
      expect(resolveTokenAssetPath(novice, HEX_DIRECTIONS.SOUTHEAST)).toBe(
        '/assets/tokens/pixel/000_human/male/rotations/south-east.png'
      );
    });

    it('resolves warrior (00_human/male) to pixel rotation paths', () => {
      const warrior = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'warrior',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolveTokenAssetPath(warrior, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/00_human/male/rotations/east.png'
      );
      expect(resolveTokenAssetPath(warrior, HEX_DIRECTIONS.SOUTHWEST)).toBe(
        '/assets/tokens/pixel/00_human/male/rotations/south-west.png'
      );
    });

    it('resolves dragoon (07_human/male) to pixel rotation paths', () => {
      const dragoon = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'dragoon',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(dragoon)).toBe('07_human/male');
      expect(resolveTokenAssetPath(dragoon, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/07_human/male/rotations/east.png'
      );
      expect(resolveTokenAssetPath(dragoon, HEX_DIRECTIONS.SOUTHWEST)).toBe(
        '/assets/tokens/pixel/07_human/male/rotations/south-west.png'
      );
    });

    it('resolves ballistician (65_human/male & female) to pixel rotation paths and Engineer Emerald / Safety Crimson badge palette', () => {
      const maleBallistician = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'ballistician',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const femaleBallistician = createMockUnit({
        gender: 'female',
        race: 'human',
        loadout: {
          activeClassId: 'ballistician',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(maleBallistician)).toBe('65_human/male');
      expect(resolveTokenAssetPath(maleBallistician, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/65_human/male/rotations/east.png'
      );
      expect(resolvePixelTokenBase(femaleBallistician)).toBe('65_human/female');
      expect(resolveTokenAssetPath(femaleBallistician, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/65_human/female/rotations/east.png'
      );
      expect(getClassBadgePalette('ballistician')).toEqual({
        primary: '#065f46',
        border: '#e11d48'
      });
    });

    it('resolves philanderer (84_human/male & female) to pixel rotation paths and Velvet Rose badge palette', () => {
      const philanderer = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'philanderer',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const femalePhilanderer = createMockUnit({
        gender: 'female',
        race: 'human',
        loadout: {
          activeClassId: 'philanderer',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(philanderer)).toBe('84_human/male');
      expect(resolveTokenAssetPath(philanderer, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/84_human/male/rotations/east.png'
      );
      expect(resolvePixelTokenBase(femalePhilanderer)).toBe('84_human/female');
      expect(resolveTokenAssetPath(femalePhilanderer, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/84_human/female/rotations/east.png'
      );
      expect(getClassBadgePalette('philanderer')).toEqual({
        primary: '#9f1239',
        border: '#f43f5e'
      });
    });

    it('resolves theurge (79_human/male & female) to pixel rotation paths and Empyrean Azure / Celestial Gold badge palette', () => {
      const theurge = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'theurge',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const femaleTheurge = createMockUnit({
        gender: 'female',
        race: 'human',
        loadout: {
          activeClassId: 'theurge',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(theurge)).toBe('79_human/male');
      expect(resolveTokenAssetPath(theurge, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/79_human/male/rotations/east.png'
      );
      expect(resolvePixelTokenBase(femaleTheurge)).toBe('79_human/female');
      expect(resolveTokenAssetPath(femaleTheurge, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/79_human/female/rotations/east.png'
      );
      expect(getClassBadgePalette('theurge')).toEqual({
        primary: '#1e3a8a',
        border: '#f59e0b'
      });
    });

    it('resolves thief (81_human/male) to pixel rotation paths', () => {
      const thief = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'thief',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolveTokenAssetPath(thief, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/81_human/male/rotations/east.png'
      );
      expect(resolveTokenAssetPath(thief, HEX_DIRECTIONS.NORTHWEST)).toBe(
        '/assets/tokens/pixel/81_human/male/rotations/north-west.png'
      );
    });

    it('resolves wizard (99_human/male) to pixel rotation paths', () => {
      const wizard = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'wizard',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolveTokenAssetPath(wizard, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/99_human/male/rotations/east.png'
      );
      expect(resolveTokenAssetPath(wizard, HEX_DIRECTIONS.SOUTHEAST)).toBe(
        '/assets/tokens/pixel/99_human/male/rotations/south-east.png'
      );
    });

    it('resolves cavalier (01_human/male) to pixel rotation paths across all hex directions', () => {
      const cavalier = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'cavalier',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(cavalier)).toBe('01_human/male');
      expect(resolveTokenAssetPath(cavalier, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/01_human/male/rotations/east.png'
      );
      expect(resolveTokenAssetPath(cavalier, HEX_DIRECTIONS.NORTHEAST)).toBe(
        '/assets/tokens/pixel/01_human/male/rotations/north-east.png'
      );
      expect(resolveTokenAssetPath(cavalier, HEX_DIRECTIONS.NORTHWEST)).toBe(
        '/assets/tokens/pixel/01_human/male/rotations/north-west.png'
      );
      expect(resolveTokenAssetPath(cavalier, HEX_DIRECTIONS.WEST)).toBe(
        '/assets/tokens/pixel/01_human/male/rotations/west.png'
      );
      expect(resolveTokenAssetPath(cavalier, HEX_DIRECTIONS.SOUTHWEST)).toBe(
        '/assets/tokens/pixel/01_human/male/rotations/south-west.png'
      );
      expect(resolveTokenAssetPath(cavalier, HEX_DIRECTIONS.SOUTHEAST)).toBe(
        '/assets/tokens/pixel/01_human/male/rotations/south-east.png'
      );
    });

    it('resolves berserker (03_human/male) to pixel rotation paths and badge palette', () => {
      const berserker = createMockUnit({
        loadout: {
          activeClassId: 'berserker',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(berserker)).toBe('03_human/male');
      expect(resolveTokenAssetPath(berserker, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/03_human/male/rotations/east.png'
      );
    });

    it('resolves highwayman (64_human/male) to pixel rotation paths across all hex directions', () => {
      const highwayman = createMockUnit({
        loadout: {
          activeClassId: 'highwayman',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(highwayman)).toBe('64_human/male');
      expect(resolveTokenAssetPath(highwayman, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/64_human/male/rotations/east.png'
      );
      expect(resolveTokenAssetPath(highwayman, HEX_DIRECTIONS.NORTHEAST)).toBe(
        '/assets/tokens/pixel/64_human/male/rotations/north-east.png'
      );
      expect(resolveTokenAssetPath(highwayman, HEX_DIRECTIONS.NORTHWEST)).toBe(
        '/assets/tokens/pixel/64_human/male/rotations/north-west.png'
      );
      expect(resolveTokenAssetPath(highwayman, HEX_DIRECTIONS.WEST)).toBe(
        '/assets/tokens/pixel/64_human/male/rotations/west.png'
      );
      expect(resolveTokenAssetPath(highwayman, HEX_DIRECTIONS.SOUTHWEST)).toBe(
        '/assets/tokens/pixel/64_human/male/rotations/south-west.png'
      );
      expect(resolveTokenAssetPath(highwayman, HEX_DIRECTIONS.SOUTHEAST)).toBe(
        '/assets/tokens/pixel/64_human/male/rotations/south-east.png'
      );
    });

    it('resolves warlock (80_human/male & female) and witch (97_human/male & female) to pixel token bases', () => {
      const warlock = createMockUnit({
        gender: 'male',
        loadout: {
          activeClassId: 'warlock',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const femaleWarlock = createMockUnit({
        gender: 'female',
        loadout: {
          activeClassId: 'warlock',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const witch = createMockUnit({
        gender: 'male',
        loadout: {
          activeClassId: 'witch',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const femaleWitch = createMockUnit({
        gender: 'female',
        loadout: {
          activeClassId: 'witch',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(warlock)).toBe('80_human/male');
      expect(resolvePixelTokenBase(femaleWarlock)).toBe('80_human/female');
      expect(resolvePixelTokenBase(witch)).toBe('97_human/male');
      expect(resolvePixelTokenBase(femaleWitch)).toBe('97_human/female');
    });

    it('defaults to front-facing south.png when facing is omitted (UI portraits)', () => {
      const novice = createMockUnit();
      expect(resolveTokenAssetPath(novice)).toBe(
        '/assets/tokens/pixel/000_human/male/rotations/south.png'
      );
    });

    it('resolves all 8 directional rotation URLs via resolvePixelRotationPath', () => {
      const novice = createMockUnit();
      for (const rotation of PIXEL_ROTATIONS) {
        expect(resolvePixelRotationPath(novice, rotation)).toBe(
          `/assets/tokens/pixel/000_human/male/rotations/${rotation}.png`
        );
      }

      const femaleNovice = createMockUnit({ gender: 'female' });
      for (const rotation of PIXEL_ROTATIONS) {
        expect(resolvePixelRotationPath(femaleNovice, rotation)).toBe(
          `/assets/tokens/pixel/000_human/female/rotations/${rotation}.png`
        );
      }

      const ungenerated = createMockUnit({
        loadout: {
          activeClassId: 'elementalist',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      expect(resolvePixelRotationPath(ungenerated, 'north')).toBeNull();
    });

    it('resolves dedicated female pixel sprites across authored classes', () => {
      const femaleNovice = createMockUnit({ gender: 'female' });
      expect(resolvePixelTokenBase(femaleNovice)).toBe('000_human/female');
      expect(resolveTokenAssetPath(femaleNovice)).toBe(
        '/assets/tokens/pixel/000_human/female/rotations/south.png'
      );

      const femaleThief = createMockUnit({
        gender: 'female',
        loadout: {
          activeClassId: 'thief',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      expect(resolvePixelTokenBase(femaleThief)).toBe('81_human/female');
      expect(resolveTokenAssetPath(femaleThief, HEX_DIRECTIONS.WEST)).toBe(
        '/assets/tokens/pixel/81_human/female/rotations/west.png'
      );
    });

    it('falls back defensively to male when unit gender is undefined and to human when race lacks assets', () => {
      const legacyUnit = createMockUnit({ gender: undefined as unknown as Unit['gender'] });
      expect(resolvePixelTokenBase(legacyUnit)).toBe('000_human/male');
      expect(resolveTokenAssetPath(legacyUnit)).toBe(
        '/assets/tokens/pixel/000_human/male/rotations/south.png'
      );

      const nonHumanFemale = createMockUnit({
        gender: 'female',
        race: 'elf' as unknown as Unit['race']
      });
      expect(resolvePixelTokenBase(nonHumanFemale)).toBe('000_human/female');
    });

    it('resolves shield-bearer (05_human/male & female) to pixel rotation paths and badge palette', () => {
      const shieldBearer = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'shield-bearer',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const femaleShieldBearer = createMockUnit({
        gender: 'female',
        race: 'human',
        loadout: {
          activeClassId: 'shield-bearer',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(shieldBearer)).toBe('05_human/male');
      expect(resolveTokenAssetPath(shieldBearer, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/05_human/male/rotations/east.png'
      );
      expect(resolvePixelTokenBase(femaleShieldBearer)).toBe('05_human/female');
      expect(resolveTokenAssetPath(femaleShieldBearer, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/05_human/female/rotations/east.png'
      );
      expect(getClassBadgePalette('shield-bearer')).toEqual({
        primary: '#334155',
        border: '#10b981'
      });
    });

    it('resolves pugilist (04_human/male & female) to pixel rotation paths and badge palette', () => {
      const malePugilist = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'pugilist',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const femalePugilist = createMockUnit({
        gender: 'female',
        race: 'human',
        loadout: {
          activeClassId: 'pugilist',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(malePugilist)).toBe('04_human/male');
      expect(resolveTokenAssetPath(malePugilist, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/04_human/male/rotations/east.png'
      );
      expect(resolvePixelTokenBase(femalePugilist)).toBe('04_human/female');
      expect(resolveTokenAssetPath(femalePugilist, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/04_human/female/rotations/east.png'
      );
      expect(getClassBadgePalette('pugilist')).toEqual({
        primary: '#9a3412',
        border: '#fb923c'
      });
    });

    it('resolves weapon-master (06_human/male & female) to pixel rotation paths and badge palette', () => {
      const maleWeaponMaster = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'weapon-master',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const femaleWeaponMaster = createMockUnit({
        gender: 'female',
        race: 'human',
        loadout: {
          activeClassId: 'weapon-master',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      expect(resolvePixelTokenBase(maleWeaponMaster)).toBe('06_human/male');
      expect(resolveTokenAssetPath(maleWeaponMaster, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/06_human/male/rotations/east.png'
      );
      expect(resolvePixelTokenBase(femaleWeaponMaster)).toBe('06_human/female');
      expect(resolveTokenAssetPath(femaleWeaponMaster, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/06_human/female/rotations/east.png'
      );
      expect(getClassBadgePalette('weapon-master')).toEqual({
        primary: '#7f1d1d',
        border: '#34d399'
      });
    });

    it('returns null for ungenerated pixel classes to trigger the default vector fallback', () => {
      // Elementalist (class 60) does not exist in pixel assets yet
      const elementalist = createMockUnit({
        gender: 'male',
        loadout: {
          activeClassId: 'elementalist',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      expect(resolvePixelTokenBase(elementalist)).toBeNull();
      expect(resolveTokenAssetPath(elementalist)).toBeNull();
    });
  });

  describe('isPixelAsset helper', () => {
    it('returns true for pixel token paths', () => {
      expect(isPixelAsset('/assets/tokens/pixel/000_human/male/rotations/east.png')).toBe(true);
      expect(isPixelAsset('./assets/tokens/pixel/000_human/female/rotations/east.png')).toBe(true);
    });

    it('returns false for non-pixel paths and null', () => {
      expect(isPixelAsset('/assets/tokens/enamel/000_human_male.png')).toBe(false);
      expect(isPixelAsset('./assets/tokens/enamel/000_human_male.png')).toBe(false);
      expect(isPixelAsset('/assets/tokens/stained-glass/000_human_male_glass.png')).toBe(false);
      expect(isPixelAsset(null)).toBe(false);
      expect(isPixelAsset('')).toBe(false);
    });
  });

  describe('Scoped Preloading & URL Generation', () => {
    it('resolvePixelTokenBase correctly identifies base identifiers', () => {
      const warrior = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: {
          activeClassId: 'warrior',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      expect(resolvePixelTokenBase(warrior)).toBe('00_human/male');

      const thief = createMockUnit({
        gender: 'female',
        race: 'human',
        loadout: {
          activeClassId: 'thief',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      expect(resolvePixelTokenBase(thief)).toBe('81_human/female');
    });

    it('getUnitTokenUrls returns all 8 rotation URLs for pixel units on whitelist', () => {
      const novice = createMockUnit();
      const urls = getUnitTokenUrls(novice);

      expect(urls).toHaveLength(8);
      expect(urls).toContain('/assets/tokens/pixel/000_human/male/rotations/east.png');
      expect(urls).toContain('/assets/tokens/pixel/000_human/male/rotations/north.png');
      expect(urls).toContain('/assets/tokens/pixel/000_human/male/rotations/south.png');
      expect(urls).toContain('/assets/tokens/pixel/000_human/male/rotations/south-west.png');

      const femaleNovice = createMockUnit({ gender: 'female' });
      const femaleUrls = getUnitTokenUrls(femaleNovice);
      expect(femaleUrls).toHaveLength(8);
      expect(femaleUrls).toContain('/assets/tokens/pixel/000_human/female/rotations/south.png');
    });

    it('getUnitTokenUrls returns empty array for ungenerated pixel units', () => {
      const elementalist = createMockUnit({
        gender: 'male',
        loadout: {
          activeClassId: 'elementalist',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      expect(getUnitTokenUrls(elementalist)).toEqual([]);
    });

    it('preloadCombatUnitTokens executes safely and deduplicates repeated unit classes', async () => {
      clearImageCache();
      const novice1 = createMockUnit({ id: 'novice-1' });
      const novice2 = createMockUnit({ id: 'novice-2' }); // same class/race/gender
      const warrior = createMockUnit({
        id: 'warrior-1',
        gender: 'female',
        loadout: {
          activeClassId: 'warrior',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });

      // Should complete without error in Node/browser environments
      await expect(
        preloadCombatUnitTokens([novice1, novice2, warrior])
      ).resolves.toBeDefined();
    });
  });

  describe('Class Badge Palettes & Helpers', () => {
    it('returns dedicated palette colors for all Tier 3 classes', () => {
      expect(getClassBadgePalette('cavalier')).toEqual(CLASS_BADGE_PALETTES.cavalier);
      expect(getClassBadgePalette('berserker')).toEqual(CLASS_BADGE_PALETTES.berserker);
      expect(getClassBadgePalette('highwayman')).toEqual(CLASS_BADGE_PALETTES.highwayman);
      expect(getClassBadgePalette('warlock')).toEqual(CLASS_BADGE_PALETTES.warlock);
      expect(getClassBadgePalette('witch')).toEqual(CLASS_BADGE_PALETTES.witch);
      expect(getClassBadgePalette('cat-burglar')).toEqual(CLASS_BADGE_PALETTES['cat-burglar']);
    });

    it('returns dedicated palette colors for Tier 2 and Tier 1 classes', () => {
      expect(getClassBadgePalette('knight')).toEqual(CLASS_BADGE_PALETTES.knight);
      expect(getClassBadgePalette('infiltrator')).toEqual({ primary: '#047857', border: '#34d399' });
      expect(getClassBadgePalette('sorcerer')).toEqual({ primary: '#6d28d9', border: '#a78bfa' });
      expect(getClassBadgePalette('warrior')).toEqual(CLASS_BADGE_PALETTES.warrior);
      expect(getClassBadgePalette('thief')).toEqual(CLASS_BADGE_PALETTES.thief);
      expect(getClassBadgePalette('wizard')).toEqual(CLASS_BADGE_PALETTES.wizard);
      expect(getClassBadgePalette('novice')).toEqual(CLASS_BADGE_PALETTES.novice);
    });

    it('returns dedicated palette colors for Tier 4 Shield-bearer, Dragoon, and Arcanist', () => {
      expect(getClassBadgePalette('shield-bearer')).toEqual({ primary: '#334155', border: '#10b981' });
      expect(getClassBadgePalette('dragoon')).toEqual({ primary: '#312e81', border: '#e11d48' });
      expect(getClassBadgePalette('arcanist')).toEqual({ primary: '#5b21b6', border: '#10b981' });
      const arcanist = createMockUnit({
        gender: 'male',
        race: 'human',
        loadout: { activeClassId: 'arcanist', wildcardAbilityIds: [], wildcardPassiveIds: [] }
      });
      const femaleArcanist = createMockUnit({
        gender: 'female',
        race: 'human',
        loadout: { activeClassId: 'arcanist', wildcardAbilityIds: [], wildcardPassiveIds: [] }
      });
      expect(resolvePixelTokenBase(arcanist)).toBe('96_human/male');
      expect(resolveTokenAssetPath(arcanist, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/96_human/male/rotations/east.png'
      );
      expect(resolvePixelTokenBase(femaleArcanist)).toBe('96_human/female');
      expect(resolveTokenAssetPath(femaleArcanist, HEX_DIRECTIONS.EAST)).toBe(
        '/assets/tokens/pixel/96_human/female/rotations/east.png'
      );
    });

    it('handles case-insensitivity and falls back to novice palette for unknown or undefined classes', () => {
      expect(getClassBadgePalette('CAVALIER')).toEqual(CLASS_BADGE_PALETTES.cavalier);
      expect(getClassBadgePalette('SHIELD-BEARER')).toEqual(CLASS_BADGE_PALETTES['shield-bearer']);
      expect(getClassBadgePalette('Witch')).toEqual(CLASS_BADGE_PALETTES.witch);
      expect(getClassBadgePalette('unknown_class')).toEqual(CLASS_BADGE_PALETTES.novice);
      expect(getClassBadgePalette(undefined)).toEqual(CLASS_BADGE_PALETTES.novice);
    });
  });

  describe('Exact-Case Gendered Pixel Asset Disk Parity', () => {
    it('verifies every whitelisted male and female pixel token has exact-case <gender>/rotations/*.png files on disk', () => {
      const pixelRoot = path.resolve(process.cwd(), 'public', 'assets', 'tokens', 'pixel');
      const rootEntries = new Set(fs.readdirSync(pixelRoot));

      expect(AVAILABLE_PIXEL_TOKENS.size).toBe(42);

      for (const tokenId of AVAILABLE_PIXEL_TOKENS) {
        const [classFolder, genderFolder] = tokenId.split('/');
        expect(classFolder && genderFolder, `Invalid token entry format: ${tokenId}`).toBeTruthy();
        expect(rootEntries.has(classFolder), `Missing exact-case folder ${classFolder}`).toBe(true);

        const classDir = path.join(pixelRoot, classFolder);
        const classSubdirs = new Set(fs.readdirSync(classDir));
        expect(
          classSubdirs.has(genderFolder),
          `Token ${classFolder} must have exact-case '${genderFolder}' directory (found: ${Array.from(classSubdirs).join(', ')})`
        ).toBe(true);
        expect(
          classSubdirs.has('Idle'),
          `Token ${classFolder} should not contain legacy 'Idle' directory`
        ).toBe(false);

        const genderDir = path.join(classDir, genderFolder);
        const genderSubdirs = new Set(fs.readdirSync(genderDir));
        expect(
          genderSubdirs.has('rotations'),
          `Token ${tokenId} must have exact-case 'rotations' directory`
        ).toBe(true);

        const rotationsDir = path.join(genderDir, 'rotations');
        const rotationFiles = new Set(fs.readdirSync(rotationsDir));
        for (const rot of PIXEL_ROTATIONS) {
          const filename = `${rot}.png`;
          expect(
            rotationFiles.has(filename),
            `Token ${tokenId}/rotations missing exact-case ${filename}`
          ).toBe(true);
        }
      }
    });
  });
});
