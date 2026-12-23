import { describe, it, expect } from 'vitest';
import { createNoviceSandboxEncounter } from '../../data/encounters/noviceSandbox';
import { validateUnitLoadout, LoadoutLookupProviders } from './loadout';
import {
  CLASS_PACKAGES,
  getClassPackage,
  getAbilityById,
  getPassiveById,
  NOVICE_FIGHTER_ABILITIES,
  NOVICE_ROGUE_ABILITIES,
  NOVICE_MAGE_ABILITIES
} from '../../data/packages';
import { CLASSES_BY_ID } from '../../data/classes';
import { Unit } from '../types/unit';
import { computeDerivedVitals } from './vitals';

const PROVIDERS: LoadoutLookupProviders = {
  getPackage: getClassPackage,
  getAbility: getAbilityById,
  getPassive: getPassiveById
};

const ALL_NOVICE_STARTER_IDS = [
  ...NOVICE_FIGHTER_ABILITIES,
  ...NOVICE_ROGUE_ABILITIES,
  ...NOVICE_MAGE_ABILITIES
].map((a) => a.id);

describe('Loadout Integrity Guardrails', () => {
  it('validates every unit in createNoviceSandboxEncounter against validateUnitLoadout', () => {
    const encounter = createNoviceSandboxEncounter();
    for (const placed of encounter.units) {
      const result = validateUnitLoadout(placed.unit, placed.unit.loadout, PROVIDERS);
      expect(
        result,
        `Sandbox unit ${placed.unit.id} (${placed.unit.name}) failed loadout validation: ${result.reason}`
      ).toEqual({ valid: true });
    }
  });

  it('validates every authored ClassPackage defaultResonantLoadout has legal non-signature wildcards and valid passives', () => {
    for (const [classId, pkg] of Object.entries(CLASS_PACKAGES)) {
      const resonant = pkg.defaultResonantLoadout!;
      expect(resonant, `Missing defaultResonantLoadout on ${classId}`).toBeDefined();
      const classDef = CLASSES_BY_ID[classId];
      expect(classDef, `Missing class definition for ${classId}`).toBeDefined();

      // Build a unit that unlocked all ancestor classes matching this class's coordinate
      const unlockedConstellation = Object.values(CLASSES_BY_ID)
        .filter(
          (c) =>
            c.requirements.fighter <= classDef.requirements.fighter &&
            c.requirements.rogue <= classDef.requirements.rogue &&
            c.requirements.mage <= classDef.requirements.mage
        )
        .map((c) => c.id);

      const attrs = {
        force: classDef.requirements.fighter,
        finesse: classDef.requirements.rogue,
        focus: classDef.requirements.mage
      };

      const unit: Unit = {
        id: `resonant-check-${classId}`,
        name: classDef.name,
        gender: 'male',
        race: 'human',
        faction: 'PLAYER',
        progression: {
          unitId: `resonant-check-${classId}`,
          currentLevel: classDef.totalPoints,
          archetypePoints: { ...classDef.requirements },
          constellation: unlockedConstellation,
          milestoneSelections: {}
        },
        baseAttributes: attrs,
        effectiveVitals: computeDerivedVitals(attrs, classDef.totalPoints),
        loadout: {
          activeClassId: classId,
          wildcardAbilityIds: [...resonant.wildcardAbilityIds],
          wildcardPassiveIds: [...resonant.wildcardPassiveIds]
        },
        starterAbilityIds: [...ALL_NOVICE_STARTER_IDS]
      };

      const result = validateUnitLoadout(unit, unit.loadout, PROVIDERS);
      expect(
        result,
        `DEFAULT_CLASS_RESONANT_LOADOUTS[${classId}] failed validation: ${result.reason}`
      ).toEqual({ valid: true });
    }
  });
});
