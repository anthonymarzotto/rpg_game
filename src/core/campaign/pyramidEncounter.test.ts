import { describe, it, expect } from 'vitest';
import { createRng } from '../prng';
import { createRecruit } from '../units/unitFactory';
import { buildEncounterState } from '../combat/encounter';
import { resolveUnitLoadout, validateUnitLoadout } from '../units/loadout';
import { PLAYABLE_BIOMES } from '../grid/terrain';
import { CLASS_CATALOG, CLASSES_BY_ID } from '../../data/classes';
import {
  getClassPackage,
  getAbilityById,
  getPassiveById,
  NOVICE_FIGHTER_ABILITIES,
  NOVICE_ROGUE_ABILITIES,
  NOVICE_MAGE_ABILITIES,
  SHIELD_BEARER_PACKAGE
} from '../../data/packages';
import {
  computeUnitThreat,
  getStageDeploymentBudget,
  getStageHostileBonusThreat
} from './threatBudget';
import {
  getAuthoredClasses,
  getStrictEligibleAuthoredClasses,
  getStrictEligibleHighTierClasses,
  isClassStrictlyAligned,
  resolveClosestAuthoredAncestor,
  createScaledEnemyUnit,
  createThemedNoviceUnit,
  assemblePyramidEnemySquad,
  generatePyramidEncounter,
  getPyramidStarThreatBudget,
  MAX_PYRAMID_ENEMY_UNITS
} from './pyramidEncounter';
import { ClassPackage } from '../types/classPackage';

const FIGHTER_NOVICE_IDS = new Set(NOVICE_FIGHTER_ABILITIES.map((a) => a.id));
const ROGUE_NOVICE_IDS = new Set(NOVICE_ROGUE_ABILITIES.map((a) => a.id));
const MAGE_NOVICE_IDS = new Set(NOVICE_MAGE_ABILITIES.map((a) => a.id));

const LOADOUT_PROVIDERS = {
  getPackage: getClassPackage,
  getAbility: getAbilityById,
  getPassive: getPassiveById
};

function makeStarterSquad(count = 4) {
  return Array.from({ length: count }, (_, idx) =>
    createRecruit(`player-${idx + 1}`, `Wayfarer ${idx + 1}`)
  );
}

describe('Living Pyramid Class-Themed Encounters (2A.3)', () => {
  describe('Normalized Tier 5–9 Ancestor Resolution & Scaled Unit Creation', () => {
    it('discovers all 20 currently authored Tier 1–5 class packages dynamically', () => {
      const authored = getAuthoredClasses();
      expect(authored).toHaveLength(20);
      expect(authored.some((c) => c.id === 'pugilist' && c.totalPoints === 5)).toBe(true);
      expect(authored.some((c) => c.id === 'weapon-master' && c.totalPoints === 5)).toBe(true);
    });

    it('resolves authored Tier 5 classes directly and closest authored ancestor for unauthored T5–9 triangles', () => {
      const pugilist = CLASSES_BY_ID['pugilist']; // (3, 2, 0) — authored Tier 5
      expect(resolveClosestAuthoredAncestor(pugilist.requirements).id).toBe('pugilist');

      const weaponMaster = CLASSES_BY_ID['weapon-master']; // (3, 1, 1) — authored Tier 5
      expect(resolveClosestAuthoredAncestor(weaponMaster.requirements).id).toBe('weapon-master');

      const sentinel = CLASSES_BY_ID['sentinel']; // (3, 0, 2) — unauthored Tier 5
      expect(resolveClosestAuthoredAncestor(sentinel.requirements).id).toBe('dragoon');

      const paladin = CLASSES_BY_ID['paladin']; // (5, 0, 4)
      const paladinAncestor = resolveClosestAuthoredAncestor(paladin.requirements, createRng(7));
      expect(['dragoon', 'theurge']).toContain(paladinAncestor.id);

      const bard = CLASSES_BY_ID['bard']; // (3, 3, 3) — unauthored tri-hybrid
      const bardAncestor = resolveClosestAuthoredAncestor(bard.requirements, createRng(19));
      expect(bardAncestor.totalPoints).toBe(5);
      expect(['pugilist', 'weapon-master']).toContain(bardAncestor.id);
    });

    it('creates an authored Level 5 Pugilist directly with real Pugilist package and zero shards', () => {
      const pugilist = CLASSES_BY_ID['pugilist'];
      const unit = createScaledEnemyUnit('enemy-pug-1', pugilist.requirements, createRng(101));

      expect(unit.progression.currentLevel).toBe(5);
      expect(unit.baseAttributes).toEqual({ force: 3, finesse: 2, focus: 0 });
      expect(computeUnitThreat(unit)).toBe(85);
      expect(unit.loadout.activeClassId).toBe('pugilist');
      expect(unit.name).toBe('Pugilist');
      expect(unit.loadout.earnedShards ?? []).toHaveLength(0);
      expect(Object.keys(unit.loadout.slotAugments ?? {})).toHaveLength(0);
      expect(unit.progression.constellation).toContain('pugilist');

      const validation = validateUnitLoadout(unit, unit.loadout, LOADOUT_PROVIDERS);
      expect(validation.valid).toBe(true);
      const resolved = resolveUnitLoadout(unit, LOADOUT_PROVIDERS);
      expect(resolved.combatAbilities.map((a) => a.id)).toContain('flurry_of_blows');
    });

    it('creates an authored Level 5 Weapon Master directly with real Weapon Master package and zero shards', () => {
      const wm = CLASSES_BY_ID['weapon-master'];
      const unit = createScaledEnemyUnit('enemy-wm-1', wm.requirements, createRng(101));

      expect(unit.progression.currentLevel).toBe(5);
      expect(unit.baseAttributes).toEqual({ force: 3, finesse: 1, focus: 1 });
      expect(computeUnitThreat(unit)).toBe(85);
      expect(unit.loadout.activeClassId).toBe('weapon-master');
      expect(unit.name).toBe('Weapon Master');
      expect(unit.loadout.earnedShards ?? []).toHaveLength(0);
      expect(Object.keys(unit.loadout.slotAugments ?? {})).toHaveLength(0);
      expect(unit.progression.constellation).toContain('weapon-master');

      const validation = validateUnitLoadout(unit, unit.loadout, LOADOUT_PROVIDERS);
      expect(validation.valid).toBe(true);
      const resolved = resolveUnitLoadout(unit, LOADOUT_PROVIDERS);
      expect(resolved.combatAbilities.map((a) => a.id)).toContain('bill_hook_and_cleave');
    });

    it('creates a normalized Tier-5 Sentinel backed by Dragoon with +1 Focus, real name, and zero shards', () => {
      const sentinel = CLASSES_BY_ID['sentinel'];
      const unit = createScaledEnemyUnit('enemy-1', sentinel.requirements, createRng(101));

      expect(unit.progression.currentLevel).toBe(5);
      expect(unit.baseAttributes).toEqual({ force: 3, finesse: 0, focus: 2 });
      expect(computeUnitThreat(unit)).toBe(85);
      expect(unit.loadout.activeClassId).toBe('dragoon');
      expect(unit.name).toBe('Dragoon');
      expect(unit.name).not.toContain('Sentinel');
      expect(unit.loadout.earnedShards ?? []).toHaveLength(0);
      expect(Object.keys(unit.loadout.slotAugments ?? {})).toHaveLength(0);
      expect(unit.progression.constellation).toContain('dragoon');
      expect(unit.background).toBeUndefined();

      const validation = validateUnitLoadout(unit, unit.loadout, LOADOUT_PROVIDERS);
      expect(validation.valid).toBe(true);
      const resolved = resolveUnitLoadout(unit, LOADOUT_PROVIDERS);
      expect(resolved.combatAbilities.length).toBeGreaterThanOrEqual(3);
    });

    it('creates a normalized Tier-9 Paladin backed by a Fighter/Mage T4 ancestor with true Lv.9 stats and zero shards', () => {
      const paladin = CLASSES_BY_ID['paladin'];
      const unit = createScaledEnemyUnit('enemy-1', paladin.requirements, createRng(202));

      expect(unit.progression.currentLevel).toBe(9);
      expect(unit.baseAttributes).toEqual({ force: 5, finesse: 0, focus: 4 });
      expect(unit.effectiveVitals.maxHp).toBe(12 + 9 * 5);
      expect(unit.effectiveVitals.armor).toBe(5);
      expect(unit.effectiveVitals.ward).toBe(4);
      expect(computeUnitThreat(unit)).toBe(145);
      expect(['dragoon', 'theurge']).toContain(unit.loadout.activeClassId);
      expect(unit.loadout.earnedShards ?? []).toHaveLength(0);
      expect(Object.keys(unit.loadout.slotAugments ?? {})).toHaveLength(0);

      const validation = validateUnitLoadout(unit, unit.loadout, LOADOUT_PROVIDERS);
      expect(validation.valid).toBe(true);
      expect(() => resolveUnitLoadout(unit, LOADOUT_PROVIDERS)).not.toThrow();
    });

    it('dynamically adopts a newly authored Tier 5+ class package when registered in packageProvider', () => {
      const mockCutpursePkg: ClassPackage = {
        ...SHIELD_BEARER_PACKAGE,
        classId: 'cutpurse',
        className: 'Cutpurse'
      };
      const customProvider = (classId: string) =>
        classId === 'cutpurse' ? mockCutpursePkg : getClassPackage(classId);

      const cutpurseDef = CLASSES_BY_ID['cutpurse'];
      const squad = assemblePyramidEnemySquad(cutpurseDef, 255, createRng(303), {
        packageProvider: customProvider
      });

      const cutpurseAnchor = squad.find((u) => u.loadout.activeClassId === 'cutpurse');
      expect(cutpurseAnchor).toBeDefined();
      expect(cutpurseAnchor!.progression.currentLevel).toBe(5);
      expect(cutpurseAnchor!.baseAttributes).toEqual({ force: 2, finesse: 3, focus: 0 });
      expect(cutpurseAnchor!.name).toContain('Cutpurse');
    });
  });

  describe('Stage 1 Corner Opening Bouts (40 vs. 45 Readiness on Radius 5)', () => {
    it.each([
      { triangleId: 'warrior', allowedNoviceIds: FIGHTER_NOVICE_IDS },
      { triangleId: 'thief', allowedNoviceIds: ROGUE_NOVICE_IDS },
      { triangleId: 'wizard', allowedNoviceIds: MAGE_NOVICE_IDS }
    ])(
      'generates 1 real $triangleId anchor (25 pts) + 2 themed Novices (20 pts) on Stage 1',
      ({ triangleId, allowedNoviceIds }) => {
        const playerSquad = makeStarterSquad(4);
        const encounter = generatePyramidEncounter(1, triangleId, playerSquad, 4242);

        const enemies = encounter.units
          .filter((p) => p.unit.faction === 'ENEMY')
          .map((p) => p.unit);

        expect(encounter.arenaRadius).toBe(5);
        expect(encounter.pyramidContext).toEqual({ triangleId, starRank: 1 });
        expect(enemies).toHaveLength(3);

        const totalThreat = enemies.reduce((sum, u) => sum + computeUnitThreat(u), 0);
        expect(totalThreat).toBe(45);

        const anchors = enemies.filter((u) => u.loadout.activeClassId === triangleId);
        const novices = enemies.filter((u) => u.loadout.activeClassId === 'novice');
        expect(anchors).toHaveLength(1);
        expect(novices).toHaveLength(2);

        for (const novice of novices) {
          expect(novice.starterAbilityIds).toHaveLength(3);
          for (const aid of novice.starterAbilityIds) {
            expect(allowedNoviceIds.has(aid)).toBe(true);
          }
        }
      }
    );
  });

  describe('Strict Discipline Purity & Late-Stage Scaling', () => {
    it('strictly excludes the absent third discipline on dual-discipline triangles across seeds', () => {
      const dualCases = [
        { id: 'warlock', stage: 3, absent: 'rogue' as const, allowedNovice: new Set([...FIGHTER_NOVICE_IDS, ...MAGE_NOVICE_IDS]) },
        { id: 'paladin', stage: 10, absent: 'rogue' as const, allowedNovice: new Set([...FIGHTER_NOVICE_IDS, ...MAGE_NOVICE_IDS]) },
        { id: 'cavalier', stage: 5, absent: 'mage' as const, allowedNovice: new Set([...FIGHTER_NOVICE_IDS, ...ROGUE_NOVICE_IDS]) },
        { id: 'witch', stage: 4, absent: 'fighter' as const, allowedNovice: new Set([...ROGUE_NOVICE_IDS, ...MAGE_NOVICE_IDS]) }
      ];

      const playerSquad = makeStarterSquad(4);

      for (const tc of dualCases) {
        for (let seed = 1; seed <= 12; seed++) {
          const enc = generatePyramidEncounter(tc.stage, tc.id, playerSquad, seed * 97);
          const enemies = enc.units.filter((p) => p.unit.faction === 'ENEMY').map((p) => p.unit);
          const targetBudget =
            getStageDeploymentBudget(tc.stage) + getStageHostileBonusThreat(tc.stage);
          const totalThreat = enemies.reduce((s, u) => s + computeUnitThreat(u), 0);

          expect(totalThreat).toBeLessThanOrEqual(targetBudget);
          expect(enemies.length).toBeGreaterThanOrEqual(3);

          // Authored dual triangle includes at least one exact anchor
          if (getClassPackage(tc.id)) {
            expect(enemies.some((u) => u.loadout.activeClassId === tc.id)).toBe(true);
          }

          for (const enemy of enemies) {
            if (enemy.loadout.activeClassId === 'novice') {
              for (const aid of enemy.starterAbilityIds) {
                expect(tc.allowedNovice.has(aid)).toBe(true);
              }
            } else {
              const activeDef = CLASSES_BY_ID[enemy.loadout.activeClassId];
              expect(activeDef.requirements[tc.absent]).toBe(0);
              expect(enemy.progression.archetypePoints[tc.absent]).toBe(0);
            }
          }
        }
      }
    });

    it('keeps pure single-discipline triangles strictly in their dominant branch and scales into elites at high stages', () => {
      const playerSquad = makeStarterSquad(4);

      // Stage 10 Warrior (370 pts)
      const encWarrior = generatePyramidEncounter(10, 'warrior', playerSquad, 777);
      const warriorEnemies = encWarrior.units
        .filter((p) => p.unit.faction === 'ENEMY')
        .map((p) => p.unit);

      expect(warriorEnemies.length).toBeLessThanOrEqual(MAX_PYRAMID_ENEMY_UNITS);
      expect(warriorEnemies.length).toBeLessThan(12); // Scales into elites, not 14-Warrior swarm
      expect(warriorEnemies.some((u) => u.progression.currentLevel >= 3)).toBe(true);

      for (const enemy of warriorEnemies) {
        if (enemy.loadout.activeClassId === 'novice') {
          for (const aid of enemy.starterAbilityIds) {
            expect(FIGHTER_NOVICE_IDS.has(aid)).toBe(true);
          }
        } else {
          const def = CLASSES_BY_ID[enemy.loadout.activeClassId];
          expect(isClassStrictlyAligned(def.requirements, CLASSES_BY_ID['warrior'].requirements)).toBe(true);
        }
      }

      // Stage 6 Wizard (290 pts)
      const encWizard = generatePyramidEncounter(6, 'wizard', playerSquad, 888);
      const wizardEnemies = encWizard.units
        .filter((p) => p.unit.faction === 'ENEMY')
        .map((p) => p.unit);

      for (const enemy of wizardEnemies) {
        if (enemy.loadout.activeClassId === 'novice') {
          for (const aid of enemy.starterAbilityIds) {
            expect(MAGE_NOVICE_IDS.has(aid)).toBe(true);
          }
        } else {
          const def = CLASSES_BY_ID[enemy.loadout.activeClassId];
          expect(isClassStrictlyAligned(def.requirements, CLASSES_BY_ID['wizard'].requirements)).toBe(true);
        }
      }
    });

    it('handles tri-hybrid triangles (Bard, Weapon Master) cleanly within budget', () => {
      const playerSquad = makeStarterSquad(4);

      for (const id of ['bard', 'weapon-master']) {
        const enc = generatePyramidEncounter(8, id, playerSquad, 555);
        const enemies = enc.units.filter((p) => p.unit.faction === 'ENEMY').map((p) => p.unit);
        const budget = getStageDeploymentBudget(8) + getStageHostileBonusThreat(8);
        const totalThreat = enemies.reduce((s, u) => s + computeUnitThreat(u), 0);

        expect(totalThreat).toBeLessThanOrEqual(budget);
        expect(enemies.length).toBeGreaterThanOrEqual(3);
        expect(enemies.length).toBeLessThanOrEqual(MAX_PYRAMID_ENEMY_UNITS);

        for (const enemy of enemies) {
          expect(validateUnitLoadout(enemy, enemy.loadout, LOADOUT_PROVIDERS).valid).toBe(true);
          expect(() => resolveUnitLoadout(enemy, LOADOUT_PROVIDERS)).not.toThrow();
        }
      }
    });

    it('creates themed Novice filler with zero off-discipline abilities', () => {
      const mageNovice = createThemedNoviceUnit('n1', { fighter: 0, rogue: 0, mage: 2 }, createRng(1));
      expect(mageNovice.starterAbilityIds).toHaveLength(3);
      expect(new Set(mageNovice.starterAbilityIds).size).toBe(3);
      for (const aid of mageNovice.starterAbilityIds) {
        expect(MAGE_NOVICE_IDS.has(aid)).toBe(true);
      }
    });
  });

  describe('All 100 Living Pyramid Triangles End-to-End Playability', () => {
    it('builds valid, playable CombatStates for all 100 catalog classes across early, mid, and late stages', () => {
      const playerSquad = makeStarterSquad(4);
      const testStages = [3, 6, 10];

      for (const cls of CLASS_CATALOG) {
        for (const stage of testStages) {
          const seed = 10000 + stage * 131 + Number(cls.no) * 17;
          const enc = generatePyramidEncounter(stage, cls.id, playerSquad, seed);
          const targetBudget =
            getStageDeploymentBudget(stage) + getStageHostileBonusThreat(stage);
          const enemies = enc.units.filter((p) => p.unit.faction === 'ENEMY').map((p) => p.unit);
          const totalThreat = enemies.reduce((s, u) => s + computeUnitThreat(u), 0);

          expect(enemies.length).toBeGreaterThanOrEqual(3);
          expect(enemies.length).toBeLessThanOrEqual(MAX_PYRAMID_ENEMY_UNITS);
          expect(totalThreat).toBeLessThanOrEqual(targetBudget);

          // Unique coordinates for all placed units
          const coords = new Set(enc.units.map((p) => `${p.coord.q},${p.coord.r}`));
          expect(coords.size).toBe(enc.units.length);

          // Valid loadouts & zero injected shards
          for (const enemy of enemies) {
            expect(enemy.loadout.earnedShards ?? []).toHaveLength(0);
            expect(Object.keys(enemy.loadout.slotAugments ?? {})).toHaveLength(0);
            const validation = validateUnitLoadout(enemy, enemy.loadout, LOADOUT_PROVIDERS);
            expect(validation.valid).toBe(true);
            expect(() => resolveUnitLoadout(enemy, LOADOUT_PROVIDERS)).not.toThrow();
          }

          // Hydrates cleanly into live CombatState
          const state = buildEncounterState(enc);
          expect(state.outcome).toBe('IN_PROGRESS');
          expect(state.units.size).toBe(enc.units.length);
        }
      }
    });

    it('rejects unknown triangle class IDs cleanly', () => {
      expect(() =>
        generatePyramidEncounter(1, 'non-existent-class', makeStarterSquad(4), 123)
      ).toThrow(/Unknown Living Pyramid triangle class ID/);
    });
  });

  describe('Determinism & Uncoupled Random Biomes', () => {
    it('reproduces identical encounters for identical stage, triangleId, squad, and seed', () => {
      const squad = makeStarterSquad(4);
      const enc1 = generatePyramidEncounter(6, 'paladin', squad, 98765);
      const enc2 = generatePyramidEncounter(6, 'paladin', squad, 98765);

      expect(enc1).toEqual(enc2);
    });

    it('rolls across all four playable biomes for the same triangle across distinct seeds', () => {
      const squad = makeStarterSquad(4);
      const seenBiomes = new Set<string>();

      for (let seed = 1; seed <= 40; seed++) {
        const enc = generatePyramidEncounter(3, 'warrior', squad, seed * 31);
        seenBiomes.add(enc.biome);
      }

      for (const biome of PLAYABLE_BIOMES) {
        expect(seenBiomes.has(biome)).toBe(true);
      }
    });
  });

  describe('Star-Rank Difficulty Escalation (2A.4)', () => {
    it('scales target enemy budgets by 1.00x / 1.15x / 1.30x rounded to 5-pt steps', () => {
      // Stage 2 (base = 80 + 10 = 90)
      expect(getPyramidStarThreatBudget(2, 1)).toBe(90);
      expect(getPyramidStarThreatBudget(2, 2)).toBe(105);
      expect(getPyramidStarThreatBudget(2, 3)).toBe(115);

      // Stage 5 (base = 200 + 30 = 230)
      expect(getPyramidStarThreatBudget(5, 1)).toBe(230);
      expect(getPyramidStarThreatBudget(5, 2)).toBe(265);
      expect(getPyramidStarThreatBudget(5, 3)).toBe(300);

      // Stage 10 (base = 300 + 45 = 345)
      expect(getPyramidStarThreatBudget(10, 1)).toBe(345);
      expect(getPyramidStarThreatBudget(10, 2)).toBe(395);
      expect(getPyramidStarThreatBudget(10, 3)).toBe(450);

      // Stage 25 (base = 600 + 150 = 750)
      expect(getPyramidStarThreatBudget(25, 1)).toBe(750);
      expect(getPyramidStarThreatBudget(25, 2)).toBe(865);
      expect(getPyramidStarThreatBudget(25, 3)).toBe(975);
    });

    it('generates valid, strictly discipline-pure squads with matching pyramidContext across 1★, 2★, and 3★', () => {
      const playerSquad = makeStarterSquad(4);
      const knightDef = CLASSES_BY_ID['knight'];

      for (const starRank of [1, 2, 3] as const) {
        const enc = generatePyramidEncounter(5, 'knight', playerSquad, 4040, {
          challengeStarRank: starRank
        });
        const enemies = enc.units.filter((p) => p.unit.faction === 'ENEMY').map((p) => p.unit);
        const totalThreat = enemies.reduce((s, u) => s + computeUnitThreat(u), 0);
        const expectedBudget = getPyramidStarThreatBudget(5, starRank);

        expect(enc.pyramidContext).toEqual({ triangleId: 'knight', starRank });
        expect(totalThreat).toBeLessThanOrEqual(expectedBudget);
        expect(totalThreat).toBeGreaterThanOrEqual(expectedBudget - 15);
        expect(enemies.length).toBeLessThanOrEqual(MAX_PYRAMID_ENEMY_UNITS);

        for (const enemy of enemies) {
          if (enemy.loadout.activeClassId === 'novice') {
            for (const aid of enemy.starterAbilityIds) {
              expect(FIGHTER_NOVICE_IDS.has(aid)).toBe(true);
            }
          } else {
            const def = CLASSES_BY_ID[enemy.loadout.activeClassId];
            expect(isClassStrictlyAligned(def.requirements, knightDef.requirements)).toBe(true);
          }
          expect(validateUnitLoadout(enemy, enemy.loadout, LOADOUT_PROVIDERS).valid).toBe(true);
        }
      }
    });

    it('biases 3★ Ascendant squads toward higher total threat and equal or higher average enemy tier than 1★', () => {
      const playerSquad = makeStarterSquad(4);
      let sumThreat1 = 0;
      let sumThreat3 = 0;
      let sumAvgLevel1 = 0;
      let sumAvgLevel3 = 0;
      const seeds = [101, 202, 303, 404, 505, 606, 707, 808];

      for (const seed of seeds) {
        const enc1 = generatePyramidEncounter(5, 'warrior', playerSquad, seed, {
          challengeStarRank: 1
        });
        const enc3 = generatePyramidEncounter(5, 'warrior', playerSquad, seed, {
          challengeStarRank: 3
        });

        const e1 = enc1.units.filter((p) => p.unit.faction === 'ENEMY').map((p) => p.unit);
        const e3 = enc3.units.filter((p) => p.unit.faction === 'ENEMY').map((p) => p.unit);

        expect(e3.length).toBeLessThanOrEqual(MAX_PYRAMID_ENEMY_UNITS);
        sumThreat1 += e1.reduce((s, u) => s + computeUnitThreat(u), 0);
        sumThreat3 += e3.reduce((s, u) => s + computeUnitThreat(u), 0);
        sumAvgLevel1 += e1.reduce((s, u) => s + u.progression.currentLevel, 0) / e1.length;
        sumAvgLevel3 += e3.reduce((s, u) => s + u.progression.currentLevel, 0) / e3.length;
      }

      expect(sumThreat3).toBeGreaterThan(sumThreat1);
      expect(sumAvgLevel3).toBeGreaterThanOrEqual(sumAvgLevel1);
    });

    it('excludes newly authored Tier 5+ classes from getStrictEligibleHighTierClasses so they are never duplicated', () => {
      const pugilistDef = CLASSES_BY_ID['pugilist'];
      const fakeProvider = (classId: string) =>
        classId === 'pugilist' ? getClassPackage('shield-bearer') : getClassPackage(classId);

      const strictAuthored = getStrictEligibleAuthoredClasses(pugilistDef.requirements, fakeProvider);
      const strictHighTier = getStrictEligibleHighTierClasses(pugilistDef.requirements, fakeProvider);

      expect(strictAuthored.some((c) => c.id === 'pugilist')).toBe(true);
      expect(strictHighTier.some((c) => c.id === 'pugilist')).toBe(false);
    });
  });
});
