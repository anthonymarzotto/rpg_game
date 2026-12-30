import { Unit, UnitGender } from '../types/unit';
import { Archetype, ClassDefinition } from '../types/class';
import { EncounterDefinition } from '../combat/encounter';
import { createRng } from '../prng';
import {
  BASE_RECRUIT_THREAT,
  getStageDeploymentBudget,
  getStageHostileBonusThreat,
  getThreatCostForLevel
} from './threatBudget';
import {
  assembleEncounterDefinition,
  generateArenaTerrain,
  getDeploymentZones,
  placeSquadTactically,
  resolveUnitTacticalRole,
  selectEnemyWildcards
} from './encounterBuilder';
import { createRecruit } from '../units/unitFactory';
import { advanceArchetypeLevel } from '../progression/pyramid';
import { CLASS_CATALOG, CLASS_REGISTRY, CLASSES_BY_ID } from '../../data/classes';
import { ClassPackage } from '../types/classPackage';
import { getClassPackage, NOVICE_CLASS_ID } from '../../data/packages';
import { computeDerivedVitals } from '../units/vitals';
import { assignEnemyTitles } from '../../data/names';

export {
  getDeploymentZones,
  resolveUnitTacticalRole,
  placeSquadTactically,
  generateArenaTerrain
};

/**
 * Groups all CLASS_CATALOG definitions that currently have an authored ClassPackage by tier (1..9).
 */
export function getAuthoredClassesByTier(
  packageProvider: (classId: string) => ClassPackage | undefined = getClassPackage
): Map<number, ClassDefinition[]> {
  const byTier = new Map<number, ClassDefinition[]>();
  for (const cls of CLASS_CATALOG) {
    if (!packageProvider(cls.id)) continue;
    const list = byTier.get(cls.totalPoints) ?? [];
    list.push(cls);
    byTier.set(cls.totalPoints, list);
  }
  return byTier;
}

const DEFAULT_AUTHORED_BY_TIER = getAuthoredClassesByTier();
const getDerivedTierClassIds = (tier: number): readonly string[] =>
  (DEFAULT_AUTHORED_BY_TIER.get(tier) ?? []).map((cls) => cls.id);

export const TIER1_CLASSES: readonly string[] = getDerivedTierClassIds(1);
export const TIER2_CLASSES: readonly string[] = getDerivedTierClassIds(2);
export const TIER3_CLASSES: readonly string[] = getDerivedTierClassIds(3);
export const TIER4_CLASSES: readonly string[] = getDerivedTierClassIds(4);

/**
 * Creates an enemy combatant using Novice or any authored class from CLASS_CATALOG (Tiers 1–9).
 */
export function createEnemyUnit(
  id: string,
  classId: string,
  rng?: () => number,
  customName?: string
): Unit {
  const defaultClassName =
    classId === NOVICE_CLASS_ID ? 'Novice' : (CLASSES_BY_ID[classId]?.name ?? 'Enemy');
  const unitName = customName ?? defaultClassName;
  const gender: UnitGender = rng ? (rng() < 0.5 ? 'male' : 'female') : 'male';

  if (classId === NOVICE_CLASS_ID) {
    return createRecruit(id, unitName, {
      faction: 'ENEMY',
      gender,
      rng
    });
  }

  const classDef = CLASSES_BY_ID[classId];
  if (!classDef) {
    throw new Error(`Unknown enemy class: ${classId}`);
  }

  const req = classDef.requirements;
  const level = classDef.totalPoints;

  const recruit = createRecruit(id, unitName, {
    faction: 'ENEMY',
    gender,
    rng
  });

  let progression = recruit.progression;

  // Advance progression matching class requirements.
  // Advance dominant archetype first so intermediate pure nodes are unlocked
  // before branching into hybrid classes (e.g. warrior->knight for cavalier/berserker).
  const archetypes: Archetype[] = ['FIGHTER', 'ROGUE', 'MAGE'];
  archetypes.sort((a, b) => {
    const keyA = a.toLowerCase() as keyof typeof req;
    const keyB = b.toLowerCase() as keyof typeof req;
    return req[keyB] - req[keyA];
  });

  for (const arch of archetypes) {
    const key = arch.toLowerCase() as keyof typeof req;
    const count = req[key];
    for (let i = 0; i < count; i++) {
      progression = advanceArchetypeLevel(progression, arch, CLASS_REGISTRY);
    }
  }

  const baseAttributes = {
    ...recruit.baseAttributes,
    force: recruit.baseAttributes.force + req.fighter,
    finesse: recruit.baseAttributes.finesse + req.rogue,
    focus: recruit.baseAttributes.focus + req.mage
  };
  const effectiveVitals = computeDerivedVitals(baseAttributes, level);

  const { wildcardAbilityIds, wildcardPassiveIds } = selectEnemyWildcards({
    activeClassId: classId,
    constellation: progression.constellation,
    starterAbilityIds: recruit.starterAbilityIds,
    rng
  });

  return {
    ...recruit,
    name: unitName,
    progression,
    baseAttributes,
    effectiveVitals,
    loadout: {
      activeClassId: classId,
      wildcardAbilityIds,
      wildcardPassiveIds
    }
  };
}

/**
 * Assembles an enemy squad whose combined threat cost matches the target threat budget
 * using Novice (10 threat) and any authored classes across Tiers 1–9 (`10 + tier * 15` threat).
 */
export function assembleEnemySquad(
  budget: number,
  stage: number,
  rng: () => number,
  maxUnits = 18,
  packageProvider: (classId: string) => ClassPackage | undefined = getClassPackage
): readonly Unit[] {
  let remaining = budget;
  const squad: Unit[] = [];
  let unitIndex = 1;
  const authoredByTier = getAuthoredClassesByTier(packageProvider);

  // Dynamically draft from highest authored tier down to Tier 1 so newly authored Tier 5–9
  // packages enter procedural encounters automatically without editing encounterGenerator.ts.
  for (let tier = 9; tier >= 1; tier--) {
    const pool = authoredByTier.get(tier);
    if (!pool || pool.length === 0) continue;

    const minStage = tier >= 5 ? tier + 1 : tier >= 3 ? 5 : tier === 2 ? 3 : 2;
    if (stage < minStage) continue;

    const tierCost = getThreatCostForLevel(tier);
    if (remaining < tierCost) continue;

    const maxCount =
      tier >= 4
        ? budget >= 280
          ? Math.max(2, Math.floor(budget / Math.max(90, tierCost + 20)))
          : budget >= tierCost * 3
            ? 2
            : 1
        : tier === 3
          ? budget >= 280
            ? Math.max(2, Math.floor(budget / 110))
            : budget >= 160
              ? 2
              : 1
          : maxUnits;

    let drafted = 0;
    while (remaining >= tierCost && drafted < maxCount && squad.length < maxUnits) {
      const shouldDraft =
        tier === 1
          ? true
          : tier === 2
            ? squad.length === 0 ||
              rng() < 0.75 ||
              remaining === tierCost ||
              (budget >= 280 && remaining >= tierCost * 3)
            : tier === 3
              ? rng() < 0.6 ||
                remaining === tierCost ||
                (budget >= 280 && remaining >= tierCost * 3)
              : rng() < 0.5 ||
                remaining === tierCost ||
                (budget >= 280 && remaining >= tierCost * 3);

      if (shouldDraft) {
        const classPick = pool[Math.floor(rng() * pool.length)];
        squad.push(createEnemyUnit(`enemy-${unitIndex++}`, classPick.id, rng));
        remaining -= tierCost;
        drafted++;
      } else {
        break;
      }
    }
  }

  // Fill remaining threat with Novices (10 threat each)
  while (remaining >= BASE_RECRUIT_THREAT && squad.length < maxUnits) {
    squad.push(createEnemyUnit(`enemy-${unitIndex++}`, NOVICE_CLASS_ID, rng));
    remaining -= BASE_RECRUIT_THREAT;
  }

  // Guarantee at least 2 enemies even if budget was small
  while (squad.length < 2) {
    squad.push(createEnemyUnit(`enemy-${unitIndex++}`, NOVICE_CLASS_ID, rng));
  }

  // Assign unique astral adjectives across the squad
  const squadDescriptors = squad.map((u) => ({
    id: u.id,
    className: u.name,
    unit: u
  }));
  const titled = assignEnemyTitles(squadDescriptors, rng);
  return titled.map((t) => ({
    ...t.unit,
    name: t.name
  }));
}


/**
 * Procedurally generates a balanced combat encounter for the current stage and player squad.
 */
export function generateStageEncounter(
  stage: number,
  playerSquad: readonly Unit[],
  seed?: number
): EncounterDefinition {
  const effectiveSeed = seed ?? (1000 + stage * 37);
  const rng = createRng(effectiveSeed);

  const stageBudget = getStageDeploymentBudget(stage);
  const hostileBonus = getStageHostileBonusThreat(stage);
  const targetBudget = stageBudget + hostileBonus;

  const enemies = assembleEnemySquad(targetBudget, stage, rng);

  return assembleEncounterDefinition({
    id: `stage-${stage}-encounter-${effectiveSeed}`,
    stage,
    playerUnits: playerSquad,
    enemyUnits: enemies,
    rng
  });
}
