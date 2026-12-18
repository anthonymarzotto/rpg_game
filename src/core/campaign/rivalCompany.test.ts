import { describe, it, expect } from 'vitest';
import {
  draftRivalCompanies,
  runRivalCampPhase,
  estimateStageHarvestXp,
  packRivalActiveSquad,
  RivalCompany,
  RIVAL_ROSTER_STYLES,
  DISCIPLINE_LEANS
} from './rivalCompany';
import { createRng } from '../prng';
import {
  BASE_RECRUIT_THREAT,
  computeSquadThreat,
  getStageDeploymentBudget
} from './threatBudget';
import {
  createInitialPyramidBoard,
  getCompanyUnlockedClasses,
  getReachableTriangles
} from './pyramidBoard';
import { resolveUnitLoadout, validateUnitLoadout } from '../units/loadout';
import { MAX_LEVEL } from '../progression/pyramid';
import {
  getPrimaryFirstName,
  RIVAL_BANNER_COLOR_FAMILIES,
  RIVAL_COMPANY_CATALOG
} from '../../data/names';
import { getAbilityById, getClassPackage, getPassiveById } from '../../data/packages';
import { CLASSES_BY_ID } from '../../data/classes';

const LOADOUT_PROVIDERS = {
  getPackage: getClassPackage,
  getAbility: getAbilityById,
  getPassive: getPassiveById
};

describe('Rival Company Model & Headless AI Camp Phase', () => {
  describe('draftRivalCompanies', () => {
    it('deterministically drafts 3 distinct companies across all 3 banner families, styles, and disciplines', () => {
      const playerUnits = ['Alden Vale', 'Lyra Dawnseeker', 'Boran Frost', 'Mira Finch'];
      const draft1 = draftRivalCompanies(4201, {
        playerCompanyName: 'Riverbend Watch',
        existingUnitNames: playerUnits
      });
      const draft2 = draftRivalCompanies(4201, {
        playerCompanyName: 'Riverbend Watch',
        existingUnitNames: playerUnits
      });

      expect(draft1).toEqual(draft2);
      expect(draft1).toHaveLength(3);

      // Distinct banner color families
      expect(draft1.map((c) => c.colorFamily)).toEqual(RIVAL_BANNER_COLOR_FAMILIES);
      // Distinct IDs and non-colliding company names
      expect(draft1.map((c) => c.id)).toEqual(['rival-1', 'rival-2', 'rival-3']);
      const names = draft1.map((c) => c.name);
      expect(new Set(names).size).toBe(3);
      expect(names).not.toContain('Riverbend Watch');

      // Covers all 3 roster styles and all 3 FORCE/FINESSE/FOCUS leans
      expect(new Set(draft1.map((c) => c.personality.rosterStyle))).toEqual(
        new Set(RIVAL_ROSTER_STYLES)
      );
      expect(new Set(draft1.map((c) => c.personality.disciplineLean))).toEqual(
        new Set(DISCIPLINE_LEANS)
      );

      // Starting rosters: 4 mixed-gender Novices, unset faction, 40 threat, unique first names
      const seenFirstNames = new Set(playerUnits.map(getPrimaryFirstName));
      for (const company of draft1) {
        expect(company.leaguePoints).toBe(0);
        expect(company.record).toEqual({ victories: 0, defeats: 0 });
        expect(company.roster).toHaveLength(4);
        expect(company.activeSquadIds).toEqual(company.roster.map((u) => u.id));
        expect(computeSquadThreat(company.roster)).toBe(40);

        const genders = new Set(company.roster.map((u) => u.gender));
        expect(genders.has('male')).toBe(true);
        expect(genders.has('female')).toBe(true);

        for (const unit of company.roster) {
          expect(unit.faction).toBeUndefined();
          expect(unit.background).toBeUndefined();
          expect(unit.progression.currentLevel).toBe(0);
          const first = getPrimaryFirstName(unit.name);
          expect(seenFirstNames.has(first)).toBe(false);
          seenFirstNames.add(first);
        }
        expect(company.companyWish.colorFamily).toBe(company.colorFamily);
      }
      expect(new Set(draft1.map((c) => c.companyWish.id)).size).toBe(3);
    });

    it('preserves catalog company banner colors while shifting personalities across Conjunction seeds', () => {
      const seenByCatalog = new Map<
        string,
        {
          colorFamily: string;
          primaryHex: string;
          styles: Set<string>;
          leans: Set<string>;
        }
      >();

      for (let seed = 1; seed <= 60; seed++) {
        const drafted = draftRivalCompanies(seed);
        for (const company of drafted) {
          const catalogEntry = RIVAL_COMPANY_CATALOG.find((e) => e.catalogId === company.catalogId);
          expect(catalogEntry).toBeDefined();
          expect(company.colorFamily).toBe(catalogEntry!.colorFamily);
          expect(company.bannerColor).toEqual(catalogEntry!.bannerColor);

          const record = seenByCatalog.get(company.catalogId) ?? {
            colorFamily: company.colorFamily,
            primaryHex: company.bannerColor.primaryHex,
            styles: new Set<string>(),
            leans: new Set<string>()
          };
          expect(company.colorFamily).toBe(record.colorFamily);
          expect(company.bannerColor.primaryHex).toBe(record.primaryHex);
          record.styles.add(company.personality.rosterStyle);
          record.leans.add(company.personality.disciplineLean);
          seenByCatalog.set(company.catalogId, record);
        }
      }

      // At least one recurring catalog company shifted both style and discipline lean across seeds
      const shiftedCompanies = Array.from(seenByCatalog.values()).filter(
        (rec) => rec.styles.size >= 2 && rec.leans.size >= 2
      );
      expect(shiftedCompanies.length).toBeGreaterThanOrEqual(6);
    });
  });

  describe('runRivalCampPhase core mechanics', () => {
    it('concentrates Harvest XP using max-dump to cross thresholds and ascend immediately', () => {
      const [company] = draftRivalCompanies(777);
      const result = runRivalCampPhase(company, {
        stage: 1,
        earnedPartyXp: { fighter: 10, rogue: 5, mage: 0 },
        rng: createRng(777)
      });

      expect(result.summary.xpAllocated).toEqual({ fighter: 10, rogue: 5, mage: 0 });
      expect(result.summary.ascensions).toBeGreaterThanOrEqual(2);
      const promoted = result.company.roster.filter((u) => u.progression.currentLevel >= 1);
      expect(promoted.length).toBeGreaterThanOrEqual(2);
      expect(result.campLog.length).toBeGreaterThan(0);

      // Every unit loadout is valid and combat-ready
      for (const unit of result.company.roster) {
        expect(validateUnitLoadout(unit, unit.loadout, LOADOUT_PROVIDERS).valid).toBe(true);
        expect(() => resolveUnitLoadout(unit, LOADOUT_PROVIDERS)).not.toThrow();
      }
    });

    it('handles off-node ascensions with valid Wayfarer Attunements (including Zenith) and compatible rewards', () => {
      const [base] = draftRivalCompanies(314);
      // 1. Force pure-Force off-node (3,0,0) on a TALL unit by feeding pure Fighter XP across rounds
      let current: RivalCompany = {
        ...base,
        personality: { rosterStyle: 'TALL', disciplineLean: 'FORCE' }
      };

      let totalOffNodes = 0;
      const rng = createRng(31415);
      for (let stage = 1; stage <= 6; stage++) {
        const res = runRivalCampPhase(current, {
          stage,
          earnedPartyXp: { fighter: 20, rogue: 0, mage: 0 },
          rng,
          tuning: { offNodeShardChance: 0.5, maxRosterCap: 4 }
        });
        current = res.company;
        totalOffNodes += res.summary.offNodeAscensions;
      }

      expect(totalOffNodes).toBeGreaterThan(0);
      const offNodeUnits = current.roster.filter(
        (u) => (u.progression.offNodeMilestones?.length ?? 0) > 0
      );
      expect(offNodeUnits.length).toBeGreaterThan(0);

      for (const unit of offNodeUnits) {
        expect(unit.progression.earnedAttunements?.length ?? 0).toBeGreaterThan(0);
        expect(Object.keys(unit.progression.milestoneSelections).length).toBeGreaterThan(0);
        expect(validateUnitLoadout(unit, unit.loadout, LOADOUT_PROVIDERS).valid).toBe(true);
        expect(() => resolveUnitLoadout(unit, LOADOUT_PROVIDERS)).not.toThrow();
      }

      // 2. Verify tri-centroid off-node selects wayfarer_zenith
      const [triBase] = draftRivalCompanies(999);
      const triUnit = {
        ...triBase.roster[0],
        progression: {
          ...triBase.roster[0].progression,
          currentLevel: 2,
          archetypePoints: { fighter: 1, rogue: 1, mage: 0 },
          accumulatedXp: { fighter: 0, rogue: 0, mage: 15 }
        }
      };
      const triCompany: RivalCompany = {
        ...triBase,
        roster: [triUnit],
        activeSquadIds: [triUnit.id]
      };
      const triRes = runRivalCampPhase(triCompany, {
        stage: 1,
        earnedPartyXp: { fighter: 0, rogue: 0, mage: 0 },
        rng: createRng(999),
        tuning: { maxRosterCap: 1 }
      });
      expect(triRes.company.roster[0].progression.earnedAttunements).toContain('wayfarer_zenith');
    });

    it('fills unused Stage Deployment Budget with Novice recruits for TALL companies too (never starves Readiness)', () => {
      const drafted = draftRivalCompanies(101);
      const tallBase = drafted.find((c) => c.personality.rosterStyle === 'TALL')!;

      // Give 1 unit a Level-1 promotion (25 + 10 + 10 + 10 = 55 threat) then run Stage 2 (80 budget -> 25 unused)
      const stage1Res = runRivalCampPhase(tallBase, {
        stage: 1,
        earnedPartyXp: { fighter: 5, rogue: 0, mage: 0 },
        rng: createRng(101)
      });
      expect(computeSquadThreat(stage1Res.company.roster)).toBe(55);

      const stage2Res = runRivalCampPhase(stage1Res.company, {
        stage: 2,
        earnedPartyXp: { fighter: 0, rogue: 0, mage: 0 },
        rng: createRng(102)
      });

      expect(stage2Res.summary.deploymentBudget).toBe(80);
      expect(stage2Res.summary.recruitsAdded).toBe(2);
      expect(stage2Res.summary.activeSquadThreat).toBe(75);
      expect(stage2Res.summary.deploymentBudget - stage2Res.summary.activeSquadThreat).toBeLessThan(
        BASE_RECRUIT_THREAT
      );
      for (const unit of stage2Res.company.roster) {
        expect(unit.faction).toBeUndefined();
      }
    });

    it('safely ignores excess XP when all roster units are at MAX_LEVEL', () => {
      const [base] = draftRivalCompanies(555);
      let current = base;
      const rng = createRng(555);

      // Push all units to MAX_LEVEL with a tight roster cap of 4
      for (let i = 0; i < 20; i++) {
        current = runRivalCampPhase(current, {
          stage: 1,
          earnedPartyXp: { fighter: 100, rogue: 100, mage: 100 },
          rng,
          tuning: { maxRosterCap: 4 }
        }).company;
      }

      expect(current.roster.every((u) => u.progression.currentLevel === MAX_LEVEL)).toBe(true);

      const extraRes = runRivalCampPhase(current, {
        stage: 1,
        earnedPartyXp: { fighter: 25, rogue: 10, mage: 5 },
        rng,
        tuning: { maxRosterCap: 4 }
      });

      expect(extraRes.summary.ascensions).toBe(0);
      expect(extraRes.campLog.some((line) => line.includes('Ignored'))).toBe(true);
    });

    it('respects tuning lever overrides such as maxRosterCap and emits structured campLog', () => {
      const [base] = draftRivalCompanies(808);
      const res = runRivalCampPhase(base, {
        stage: 5, // 200 budget
        earnedPartyXp: { fighter: 10, rogue: 5, mage: 5 },
        rng: createRng(808),
        tuning: { maxRosterCap: 5, coreFocusCount: 2 }
      });

      expect(res.company.roster.length).toBeLessThanOrEqual(5);
      expect(res.campLog.length).toBeGreaterThanOrEqual(2);
      expect(res.campLog[res.campLog.length - 1]).toContain('Readiness');
    });
  });

  describe('15-round headless simulations (Tall vs. Balanced vs. Wide & Tier 5-9 fallback)', () => {
    it('maintains valid combat-ready loadouts, Stage Budget compliance, Readiness fill, and T5-9 authored fallback across 15 rounds', () => {
      const drafted = draftRivalCompanies(2026);
      const emptyBoard = createInitialPyramidBoard();
      let companies = [...drafted];
      let sawTier5PlusConstellation = false;

      for (let stage = 1; stage <= 15; stage++) {
        const expectedBudget = getStageDeploymentBudget(stage);

        companies = companies.map((company, idx) => {
          const roundRng = createRng(2026 + stage * 97 + idx * 13);
          const xp = estimateStageHarvestXp(stage, company, 'WIN', roundRng);
          const res = runRivalCampPhase(company, {
            stage,
            earnedPartyXp: xp,
            rng: roundRng
          });

          const updated = res.company;
          const activeIds = updated.activeSquadIds;
          const uniqueActive = new Set(activeIds);
          const activeUnits = updated.roster.filter((u) => uniqueActive.has(u.id));
          const activeThreat = computeSquadThreat(activeUnits);

          // Budget & squad invariants
          expect(activeIds.length).toBeGreaterThanOrEqual(1);
          expect(uniqueActive.size).toBe(activeIds.length);
          expect(activeUnits.length).toBe(activeIds.length);
          expect(activeThreat).toBeLessThanOrEqual(expectedBudget);
          if (updated.roster.length < 18) {
            expect(expectedBudget - activeThreat).toBeLessThan(BASE_RECRUIT_THREAT);
          }

          // Every roster unit passes loadout validation & combat resolution
          for (const unit of updated.roster) {
            expect(unit.faction).toBeUndefined();
            const validation = validateUnitLoadout(unit, unit.loadout, LOADOUT_PROVIDERS);
            expect(validation.valid).toBe(true);
            expect(() => resolveUnitLoadout(unit, LOADOUT_PROVIDERS)).not.toThrow();

            // Active class must always be 'novice' or an authored ClassPackage
            if (unit.loadout.activeClassId !== 'novice') {
              expect(getClassPackage(unit.loadout.activeClassId)).toBeDefined();
            }

            // Detect Tier 5–9 unauthored constellation unlocks
            for (const classId of unit.progression.constellation) {
              const cls = CLASSES_BY_ID[classId];
              if (cls && cls.totalPoints >= 5 && !getClassPackage(classId)) {
                sawTier5PlusConstellation = true;
              }
            }
          }

          return updated;
        });
      }

      // Confirm all 3 companies expanded across the Pyramid (including Tier 3+ and Tier 5–9 unlocks)
      expect(sawTier5PlusConstellation).toBe(true);
      for (const company of companies) {
        const unlocked = getCompanyUnlockedClasses(company.roster);
        const reachable = getReachableTriangles(emptyBoard, company.roster, company.id);
        expect(unlocked.size).toBeGreaterThanOrEqual(7);
        expect(reachable.length).toBeGreaterThan(10);

        // No company (especially BALANCED) should collapse into a single mono-discipline clone army
        const hasForce = company.roster.some((u) => u.progression.archetypePoints.fighter > 0);
        const hasFinesse = company.roster.some((u) => u.progression.archetypePoints.rogue > 0);
        const hasFocus = company.roster.some((u) => u.progression.archetypePoints.mage > 0);
        expect([hasForce, hasFinesse, hasFocus].filter(Boolean).length).toBeGreaterThanOrEqual(2);
      }
    });

    it('produces distinguishable Tall vs. Wide trajectories under identical stage-scaled XP pools', () => {
      const [base] = draftRivalCompanies(9001);
      let tall: RivalCompany = {
        ...base,
        id: 'rival-tall',
        personality: { rosterStyle: 'TALL', disciplineLean: 'FORCE' }
      };
      let wide: RivalCompany = {
        ...base,
        id: 'rival-wide',
        personality: { rosterStyle: 'WIDE', disciplineLean: 'FORCE' }
      };

      for (let stage = 1; stage <= 10; stage++) {
        const sharedXp = {
          fighter: 12 + stage * 2,
          rogue: 8 + stage,
          mage: 8 + stage
        };
        tall = runRivalCampPhase(tall, {
          stage,
          earnedPartyXp: sharedXp,
          rng: createRng(9001 + stage)
        }).company;
        wide = runRivalCampPhase(wide, {
          stage,
          earnedPartyXp: sharedXp,
          rng: createRng(9001 + stage)
        }).company;
      }

      const tallMaxLevel = Math.max(...tall.roster.map((u) => u.progression.currentLevel));
      const wideMaxLevel = Math.max(...wide.roster.map((u) => u.progression.currentLevel));
      const tallPromotedCount = tall.roster.filter((u) => u.progression.currentLevel >= 1).length;
      const widePromotedCount = wide.roster.filter((u) => u.progression.currentLevel >= 1).length;
      const tallUnlocked = getCompanyUnlockedClasses(tall.roster).size;
      const wideUnlocked = getCompanyUnlockedClasses(wide.roster).size;
      const tallCoreAces = tall.roster.filter((u) => u.progression.currentLevel >= 3);

      // Tall builds a tight core of 3 high-level specialists climbing into Tier 3+ classes
      // (fewer active bodies than Wide); Wide promotes more Wayfarers & unlocks broader constellations
      expect(tallMaxLevel).toBeGreaterThan(wideMaxLevel);
      expect(tallCoreAces.length).toBeGreaterThanOrEqual(3);
      expect(tallUnlocked).toBeGreaterThan(6);
      expect(wide.activeSquadIds.length).toBeGreaterThan(tall.activeSquadIds.length);
      expect(widePromotedCount).toBeGreaterThan(tallPromotedCount);
      expect(wideUnlocked).toBeGreaterThan(tallUnlocked);

      // Ensure Tall aces do not simultaneously strand XP across both off-stats
      for (const ace of tallCoreAces) {
        const xp = ace.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
        const pts = ace.progression.archetypePoints;
        const maxPt = Math.max(pts.fighter, pts.rogue, pts.mage);
        const strandedChannels = (['fighter', 'rogue', 'mage'] as const).filter(
          (k) => pts[k] < maxPt && xp[k] >= 15
        );
        expect(strandedChannels.length).toBeLessThanOrEqual(1);
      }
    });

    it('slots an off-discipline wildcard on mono-archetype Tier 1-2 units and prevents WIDE Wizard/Sorcerer XP monocultures', () => {
      const [base] = draftRivalCompanies(2026);
      let wide: RivalCompany = {
        ...base,
        id: 'rival-wide-force',
        personality: { rosterStyle: 'WIDE', disciplineLean: 'FORCE' }
      };

      // Feed heavy MAGE XP with small FIGHTER/ROGUE drips (mimicking early ranged Novice bias)
      for (let stage = 1; stage <= 6; stage++) {
        wide = runRivalCampPhase(wide, {
          stage,
          earnedPartyXp: { fighter: 5, rogue: 5, mage: 15 },
          rng: createRng(2026 + stage)
        }).company;
      }

      // Every mono-archetype Tier 1-2 unit (Wizard/Sorcerer/Warrior/Knight/Thief/Infiltrator)
      // must carry at least 1 off-discipline wildcard so it can always generate splash XP in combat
      const monoTier12Ids = new Set(['warrior', 'knight', 'thief', 'infiltrator', 'wizard', 'sorcerer']);
      const monoUnits = wide.roster.filter((u) => monoTier12Ids.has(u.loadout.activeClassId));
      expect(monoUnits.length).toBeGreaterThan(0);

      for (const unit of monoUnits) {
        const pkg = getClassPackage(unit.loadout.activeClassId)!;
        const coreArch = pkg.signatureAbility.archetypeTag;
        const wildcardArches = unit.loadout.wildcardAbilityIds
          .map((id) => getAbilityById(id)?.archetypeTag)
          .filter(Boolean);
        expect(wildcardArches.some((arch) => arch !== coreArch)).toBe(true);
        expect(validateUnitLoadout(unit, unit.loadout, LOADOUT_PROVIDERS).valid).toBe(true);
      }

      // WIDE must unlock hybrid/multi-branch classes rather than cloning duplicate Wizards/Sorcerers
      const unlocked = getCompanyUnlockedClasses(wide.roster);
      expect(unlocked.size).toBeGreaterThanOrEqual(6);

      // Active squad packing seeds Force, Finesse, and Focus promoted units when available
      const activeIds = packRivalActiveSquad(wide.roster, 120, 'WIDE', 'FORCE');
      const activeUnits = wide.roster.filter((u) => activeIds.includes(u.id));
      const hasForce = activeUnits.some((u) => u.progression.archetypePoints.fighter > 0);
      const hasFocus = activeUnits.some((u) => u.progression.archetypePoints.mage > 0);
      expect(hasForce).toBe(true);
      expect(hasFocus).toBe(true);
    });
  });
});
