import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_NOVICE_ABILITIES,
  CLASS_PACKAGES,
  getAbilityById,
  getClassPackage,
  getPassiveById,
  NOVICE_FIGHTER_ABILITIES,
  NOVICE_MAGE_ABILITIES,
  NOVICE_ROGUE_ABILITIES
} from './index';
import { CLASSES_BY_ID } from '../classes';
import { formatAbilityDescription } from '../../core/combat/abilityFormatter';
import { Ability } from '../../core/types/ability';
import { createRecruit } from '../../core/units/unitFactory';
import { validateUnitLoadout } from '../../core/units/loadout';
import { PIXEL_ROTATIONS } from '../../ui/combat/tokenAssets';

describe('Ability Catalog Flavor & Formatting Guardrails', () => {
  const allAbilities: Ability[] = [...ALL_NOVICE_ABILITIES];
  for (const pkg of Object.values(CLASS_PACKAGES)) {
    allAbilities.push(pkg.signatureAbility, ...pkg.domainAbilities);
  }

  // Deduplicate by id
  const uniqueAbilities = Array.from(new Map(allAbilities.map((a) => [a.id, a])).values());

  it('ensures every registered ability has pure flavor prose without hardcoded dice notation', () => {
    for (const ability of uniqueAbilities) {
      expect(ability.description.trim().length, `${ability.id} description should be non-empty`).toBeGreaterThan(5);
      expect(
        ability.description,
        `${ability.id} description should not hardcode dice notation`
      ).not.toMatch(/\b\d+d\d+\b/i);
    }
  });

  it('ensures every registered ability formats cleanly via formatAbilityDescription', () => {
    for (const ability of uniqueAbilities) {
      const formatted = formatAbilityDescription(ability);
      expect(formatted.statPills.length, `${ability.id} should have statPills`).toBeGreaterThan(0);
      expect(formatted.compactSummary.length, `${ability.id} should have compactSummary`).toBeGreaterThan(0);
      expect(formatted.compactSummary).not.toContain('undefined');
      for (const clause of formatted.effectClauses) {
        expect(clause.text).not.toContain('undefined');
        expect(clause.text).not.toContain('STAT_MODIFIER');
        expect(clause.text).not.toContain('CTB_DELAY');
      }
    }
  });
});

describe('Authored ClassPackage Single-Source Parity Suite', () => {
  const pixelRoot = path.resolve(process.cwd(), 'public/assets/tokens/pixel');
  const hexColorRe = /^#[0-9a-f]{6}$/i;

  it('verifies every authored ClassPackage has valid badgePalette, unique shortCode, legal defaultResonantLoadout, and all 16 gendered PNGs on disk', () => {
    const seenShortCodes = new Set<string>();
    const providers = {
      getPackage: getClassPackage,
      getAbility: getAbilityById,
      getPassive: getPassiveById
    };

    for (const [key, pkg] of Object.entries(CLASS_PACKAGES)) {
      expect(pkg.classId).toBe(key);

      const cls = CLASSES_BY_ID[pkg.classId];
      expect(cls, `CLASS_CATALOG entry missing for ${pkg.classId}`).toBeDefined();

      // Valid badge palette
      expect(pkg.badgePalette.primary, `${pkg.classId}.badgePalette.primary`).toMatch(hexColorRe);
      expect(pkg.badgePalette.border, `${pkg.classId}.badgePalette.border`).toMatch(hexColorRe);

      // Unique 3-letter shortCode
      expect(pkg.shortCode, `${pkg.classId}.shortCode`).toMatch(/^[A-Z]{3}$/);
      expect(seenShortCodes.has(pkg.shortCode), `Duplicate shortCode ${pkg.shortCode}`).toBe(false);
      seenShortCodes.add(pkg.shortCode);

      // Legal default resonant loadout validated against validateUnitLoadout
      expect(pkg.defaultResonantLoadout, `${pkg.classId}.defaultResonantLoadout`).toBeDefined();
      const resonant = pkg.defaultResonantLoadout!;
      const starterIds = [
        ...NOVICE_FIGHTER_ABILITIES,
        ...NOVICE_ROGUE_ABILITIES,
        ...NOVICE_MAGE_ABILITIES
      ].map((a) => a.id);

      const req = cls.requirements;
      const unlockedConstellation = Object.values(CLASSES_BY_ID)
        .filter(
          (c) =>
            c.requirements.fighter <= req.fighter &&
            c.requirements.rogue <= req.rogue &&
            c.requirements.mage <= req.mage
        )
        .map((c) => c.id);

      const recruit = createRecruit(`parity-${pkg.classId}`, cls.name, { faction: 'PLAYER' });
      const unit = {
        ...recruit,
        starterAbilityIds: starterIds,
        progression: {
          ...recruit.progression,
          currentLevel: cls.totalPoints,
          archetypePoints: { ...req },
          constellation: unlockedConstellation
        },
        loadout: {
          activeClassId: pkg.classId,
          wildcardAbilityIds: [...resonant.wildcardAbilityIds],
          wildcardPassiveIds: [...resonant.wildcardPassiveIds]
        }
      };

      const validation = validateUnitLoadout(unit, unit.loadout, providers);
      expect(
        validation.valid,
        `${pkg.classId}.defaultResonantLoadout invalid: ${validation.reason}`
      ).toBe(true);

      // Exact-case 16 gendered pixel PNGs on disk when hasPixelTokens is true
      if (pkg.hasPixelTokens) {
        const classDir = path.join(pixelRoot, `${cls.no}_human`);
        expect(fs.existsSync(classDir), `Missing pixel folder ${classDir}`).toBe(true);
        for (const gender of ['male', 'female'] as const) {
          const rotDir = path.join(classDir, gender, 'rotations');
          expect(fs.existsSync(rotDir), `Missing rotations dir ${rotDir}`).toBe(true);
          const entries = new Set(fs.readdirSync(rotDir));
          for (const rot of PIXEL_ROTATIONS) {
            expect(entries.has(`${rot}.png`), `Missing ${cls.no}_human/${gender}/rotations/${rot}.png`).toBe(true);
          }
        }
      }
    }
  });
});
