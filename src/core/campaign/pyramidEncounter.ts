import { Unit, UnitGender } from '../types/unit';
import { Archetype, ArchetypePoints, ClassDefinition } from '../types/class';
import { ClassPackage } from '../types/classPackage';
import { EncounterDefinition, PlacedUnit } from '../combat/encounter';
import { PLAYABLE_BIOMES, TerrainBiome } from '../grid/terrain';
import { createRng, shuffle } from '../prng';
import { createRecruit } from '../units/unitFactory';
import { computeDerivedVitals } from '../units/vitals';
import { advanceArchetypeLevel, MAX_LEVEL } from '../progression/pyramid';
import {
  BASE_RECRUIT_THREAT,
  THREAT_PER_LEVEL,
  getStageDeploymentBudget,
  getStageHostileBonusThreat
} from './threatBudget';
import { PyramidChallengeStarRank } from './pyramidBoard';
import {
  getDeploymentZones,
  generateArenaTerrain,
  placeSquadTactically
} from './encounterGenerator';
import { CLASS_CATALOG, CLASSES_BY_ID, CLASS_REGISTRY } from '../../data/classes';
import {
  getClassPackage,
  NOVICE_FIGHTER_ABILITIES,
  NOVICE_ROGUE_ABILITIES,
  NOVICE_MAGE_ABILITIES
} from '../../data/packages';
import { assignEnemyTitles, generateBoutTitle } from '../../data/names';

export type DisciplineKey = keyof ArchetypePoints;

export type ClassPackageProvider = (classId: string) => ClassPackage | undefined;

export interface PyramidEncounterOptions {
  readonly packageProvider?: ClassPackageProvider;
  readonly maxUnits?: number;
  readonly challengeStarRank?: PyramidChallengeStarRank;
}

/**
 * Threat budget multipliers applied on top of the stage baseline for escalating Star Ranks.
 * 1★ Kindled = 1.00x, 2★ Radiant = 1.15x (+15%), 3★ Ascendant = 1.30x (+30%).
 */
export const STAR_RANK_THREAT_MULTIPLIERS: Readonly<Record<PyramidChallengeStarRank, number>> = {
  1: 1.0,
  2: 1.15,
  3: 1.3
};

/**
 * Computes the target enemy threat budget for a Living Pyramid encounter at `(stage, challengeStarRank)`.
 * Scales the stage baseline (`stageBudget + hostileBonus`) by Star Rank multiplier, rounded to 5-pt steps.
 */
export function getPyramidStarThreatBudget(
  stage: number,
  challengeStarRank: PyramidChallengeStarRank = 1
): number {
  const baseBudget = getStageDeploymentBudget(stage) + getStageHostileBonusThreat(stage);
  if (challengeStarRank <= 1) {
    return baseBudget;
  }
  const multiplier = STAR_RANK_THREAT_MULTIPLIERS[challengeStarRank] ?? 1.0;
  const scaled = Math.round(baseBudget * multiplier * 100) / 100;
  return Math.round(scaled / 5) * 5;
}

const ALL_DISCIPLINES: readonly DisciplineKey[] = ['fighter', 'rogue', 'mage'];

const DISCIPLINE_TO_ARCHETYPE: Readonly<Record<DisciplineKey, Archetype>> = {
  fighter: 'FIGHTER',
  rogue: 'ROGUE',
  mage: 'MAGE'
};

const DISCIPLINE_TO_TIER1_ID: Readonly<Record<DisciplineKey, string>> = {
  fighter: 'warrior',
  rogue: 'thief',
  mage: 'wizard'
};

const DISCIPLINE_NOVICE_POOLS = {
  fighter: NOVICE_FIGHTER_ABILITIES.map((a) => a.id),
  rogue: NOVICE_ROGUE_ABILITIES.map((a) => a.id),
  mage: NOVICE_MAGE_ABILITIES.map((a) => a.id)
} as const;

export const MAX_PYRAMID_ENEMY_UNITS = 18;

/**
 * Computes unit threat cost for a given progression level (Novice 0 = 10, Tier k = 10 + 15*k).
 */
export function getThreatCostForLevel(level: number): number {
  if (level <= 0) {
    return BASE_RECRUIT_THREAT;
  }
  return BASE_RECRUIT_THREAT + level * THREAT_PER_LEVEL;
}

/**
 * Returns all catalog classes that currently have an authored ClassPackage available.
 */
export function getAuthoredClasses(
  packageProvider: ClassPackageProvider = getClassPackage
): readonly ClassDefinition[] {
  return CLASS_CATALOG.filter((cls) => Boolean(packageProvider(cls.id)));
}

/**
 * Returns the list of non-zero disciplines in an ArchetypePoints recipe.
 */
export function getActiveDisciplines(points: ArchetypePoints): readonly DisciplineKey[] {
  return ALL_DISCIPLINES.filter((k) => points[k] > 0);
}

/**
 * Computes the normalized L1 proportion distance between two non-zero ArchetypePoints recipes.
 */
export function computeDisciplineDistance(
  a: ArchetypePoints,
  b: ArchetypePoints
): number {
  const totalA = a.fighter + a.rogue + a.mage;
  const totalB = b.fighter + b.rogue + b.mage;
  if (totalA <= 0 || totalB <= 0) {
    return 0;
  }
  return (
    Math.abs(a.fighter / totalA - b.fighter / totalB) +
    Math.abs(a.rogue / totalA - b.rogue / totalB) +
    Math.abs(a.mage / totalA - b.mage / totalB)
  );
}

/**
 * Evaluates whether a candidate class satisfies strict discipline purity for a target triangle recipe:
 * - Pure (1 active discipline): candidate's active discipline must be strictly dominant (> both others).
 * - Dual (2 active disciplines): candidate must have 0 in the absent third discipline.
 * - Tri-hybrid (3 active disciplines): all classes are eligible (weighted by ratio proximity).
 */
export function isClassStrictlyAligned(
  candidateReq: ArchetypePoints,
  targetReq: ArchetypePoints
): boolean {
  const active = getActiveDisciplines(targetReq);
  if (active.length === 1) {
    const dom = active[0];
    const domVal = candidateReq[dom];
    return ALL_DISCIPLINES.every((k) => k === dom || domVal > candidateReq[k]);
  }
  if (active.length === 2) {
    const absent = ALL_DISCIPLINES.find((k) => targetReq[k] === 0)!;
    return candidateReq[absent] === 0;
  }
  return true;
}

/**
 * Returns all authored classes that satisfy strict discipline purity for the target triangle.
 */
export function getStrictEligibleAuthoredClasses(
  targetReq: ArchetypePoints,
  packageProvider: ClassPackageProvider = getClassPackage
): readonly ClassDefinition[] {
  return getAuthoredClasses(packageProvider).filter((cls) =>
    isClassStrictlyAligned(cls.requirements, targetReq)
  );
}

/**
 * Returns all catalog classes (Tiers 5-9) that satisfy strict discipline purity for high-budget scaling.
 */
export function getStrictEligibleHighTierClasses(
  targetReq: ArchetypePoints,
  packageProvider: ClassPackageProvider = getClassPackage
): readonly ClassDefinition[] {
  return CLASS_CATALOG.filter(
    (cls) =>
      cls.totalPoints >= 5 &&
      !packageProvider(cls.id) &&
      isClassStrictlyAligned(cls.requirements, targetReq)
  );
}

/**
 * Scales a target ArchetypePoints coordinate down to `targetLevel` while preserving
 * strict zero disciplines and keeping at least 1 point in every active discipline
 * whenever `targetLevel >= activeCount`.
 */
export function scaleRequirementToLevel(
  targetReq: ArchetypePoints,
  targetLevel: number
): ArchetypePoints {
  const currentTotal = targetReq.fighter + targetReq.rogue + targetReq.mage;
  const clampedLevel = Math.max(1, Math.min(MAX_LEVEL, Math.trunc(targetLevel)));
  if (currentTotal <= 0 || clampedLevel === currentTotal) {
    return { ...targetReq };
  }

  const active = getActiveDisciplines(targetReq);
  const result: Record<DisciplineKey, number> = { fighter: 0, rogue: 0, mage: 0 };

  if (clampedLevel <= active.length) {
    // Pick the top `clampedLevel` disciplines by weight
    const sorted = [...active].sort((a, b) => targetReq[b] - targetReq[a]);
    for (let i = 0; i < clampedLevel; i++) {
      result[sorted[i]] = 1;
    }
    return result;
  }

  // Reserve 1 point per active discipline so dual/tri recipes never collapse a discipline to 0
  for (const key of active) {
    result[key] = 1;
  }

  const remaining = clampedLevel - active.length;
  const rawExtras = active.map((key) => {
    const exact = (targetReq[key] / currentTotal) * clampedLevel - 1;
    const clampedExact = Math.max(0, exact);
    const floorVal = Math.floor(clampedExact);
    return { key, floorVal, frac: clampedExact - floorVal };
  });

  let distributed = 0;
  for (const item of rawExtras) {
    result[item.key] += item.floorVal;
    distributed += item.floorVal;
  }

  // Largest-remainder distribution for leftover points
  let deficit = remaining - distributed;
  if (deficit > 0) {
    const byFrac = [...rawExtras].sort(
      (a, b) => b.frac - a.frac || targetReq[b.key] - targetReq[a.key]
    );
    let idx = 0;
    while (deficit > 0) {
      result[byFrac[idx % byFrac.length].key] += 1;
      deficit -= 1;
      idx += 1;
    }
  } else if (deficit < 0) {
    const bySmallestFrac = [...rawExtras].sort(
      (a, b) => a.frac - b.frac || targetReq[a.key] - targetReq[b.key]
    );
    let idx = 0;
    while (deficit < 0 && idx < bySmallestFrac.length * 4) {
      const key = bySmallestFrac[idx % bySmallestFrac.length].key;
      if (result[key] > 1) {
        result[key] -= 1;
        deficit += 1;
      }
      idx += 1;
    }
  }

  return result;
}

/**
 * Resolves the closest authored ancestor class whose requirements do not exceed `targetReq`.
 * If an authored class exists at the exact `targetReq` coordinate, returns it directly.
 */
export function resolveClosestAuthoredAncestor(
  targetReq: ArchetypePoints,
  rng?: () => number,
  packageProvider: ClassPackageProvider = getClassPackage
): ClassDefinition {
  const exact = CLASS_REGISTRY.getClassAtCoord(targetReq);
  if (exact && packageProvider(exact.id)) {
    return exact;
  }

  const authored = getAuthoredClasses(packageProvider);
  const ancestors = authored.filter(
    (cls) =>
      cls.requirements.fighter <= targetReq.fighter &&
      cls.requirements.rogue <= targetReq.rogue &&
      cls.requirements.mage <= targetReq.mage
  );

  if (ancestors.length === 0) {
    // Fallback to dominant Tier-1 authored class
    const dominant = [...ALL_DISCIPLINES].sort((a, b) => targetReq[b] - targetReq[a])[0];
    const fallbackId = DISCIPLINE_TO_TIER1_ID[dominant];
    return CLASSES_BY_ID[fallbackId];
  }

  const maxTier = Math.max(...ancestors.map((a) => a.totalPoints));
  const highestTierAncestors = ancestors.filter((a) => a.totalPoints === maxTier);

  const scored = highestTierAncestors.map((cls) => ({
    cls,
    dist: computeDisciplineDistance(cls.requirements, targetReq)
  }));
  const minDist = Math.min(...scored.map((s) => s.dist));
  const best = scored
    .filter((s) => Math.abs(s.dist - minDist) < 1e-9)
    .map((s) => s.cls);

  if (best.length === 1 || !rng) {
    return best[0];
  }
  return best[Math.floor(rng() * best.length)];
}

/**
 * Advances progression from current points to `goalReq` one level at a time,
 * preferring steps that land on catalog classes so intermediate constellation nodes unlock cleanly.
 */
function stepProgressionToward(
  startProgression: Unit['progression'],
  goalReq: ArchetypePoints
): Unit['progression'] {
  let progression = startProgression;

  while (
    progression.archetypePoints.fighter < goalReq.fighter ||
    progression.archetypePoints.rogue < goalReq.rogue ||
    progression.archetypePoints.mage < goalReq.mage
  ) {
    const cur = progression.archetypePoints;
    const needed = ALL_DISCIPLINES.filter((k) => cur[k] < goalReq[k]);
    if (needed.length === 0 || progression.currentLevel >= MAX_LEVEL) {
      break;
    }

    // Prefer advancing a discipline that unlocks a catalog class on the next step
    const sortedNeeded = [...needed].sort((a, b) => {
      const nextA: ArchetypePoints = { ...cur, [a]: cur[a] + 1 };
      const nextB: ArchetypePoints = { ...cur, [b]: cur[b] + 1 };
      const hitsNodeA = CLASS_REGISTRY.getClassAtCoord(nextA) ? 1 : 0;
      const hitsNodeB = CLASS_REGISTRY.getClassAtCoord(nextB) ? 1 : 0;
      if (hitsNodeA !== hitsNodeB) {
        return hitsNodeB - hitsNodeA;
      }
      const defA = goalReq[a] - cur[a];
      const defB = goalReq[b] - cur[b];
      return defB - defA;
    });

    const chosen = sortedNeeded[0];
    progression = advanceArchetypeLevel(
      progression,
      DISCIPLINE_TO_ARCHETYPE[chosen],
      CLASS_REGISTRY
    );
  }

  return progression;
}

/**
 * Rolls 3 distinct Novice starter ability IDs drawn strictly from the target recipe's active disciplines.
 */
export function rollThemedNoviceStarterIds(
  targetReq: ArchetypePoints,
  rng?: () => number
): readonly string[] {
  const active = getActiveDisciplines(targetReq);
  if (active.length === 0 || active.length === 3) {
    const pickFrom = (pool: readonly string[]) =>
      rng ? pool[Math.floor(rng() * pool.length)] : pool[0];
    return [
      pickFrom(DISCIPLINE_NOVICE_POOLS.fighter),
      pickFrom(DISCIPLINE_NOVICE_POOLS.rogue),
      pickFrom(DISCIPLINE_NOVICE_POOLS.mage)
    ];
  }

  if (active.length === 1) {
    const pool = [...DISCIPLINE_NOVICE_POOLS[active[0]]];
    return rng ? shuffle(pool, rng).slice(0, 3) : pool.slice(0, 3);
  }

  // Dual-discipline: at least 1 from each active pool, 3rd from the heavier (or weighted) active pool
  const [d1, d2] = active;
  const pool1 = rng ? shuffle([...DISCIPLINE_NOVICE_POOLS[d1]], rng) : [...DISCIPLINE_NOVICE_POOLS[d1]];
  const pool2 = rng ? shuffle([...DISCIPLINE_NOVICE_POOLS[d2]], rng) : [...DISCIPLINE_NOVICE_POOLS[d2]];

  const w1 = targetReq[d1];
  const w2 = targetReq[d2];
  const pickFirstForThird = rng ? rng() < w1 / (w1 + w2) : w1 >= w2;
  const third = pickFirstForThird ? pool1[1] : pool2[1];
  return [pool1[0], pool2[0], third];
}

/**
 * Creates a Level-0 enemy Novice whose starter abilities strictly match the triangle's active disciplines.
 */
export function createThemedNoviceUnit(
  id: string,
  targetReq: ArchetypePoints,
  rng?: () => number,
  customName?: string
): Unit {
  const gender: UnitGender = rng ? (rng() < 0.5 ? 'male' : 'female') : 'male';
  const starterAbilityIds = rollThemedNoviceStarterIds(targetReq, rng);
  return createRecruit(id, customName ?? 'Novice', {
    faction: 'ENEMY',
    gender,
    rng,
    starterAbilityIds
  });
}

/**
 * Creates an enemy combatant targeting any `(Force, Finesse, Focus)` coordinate (Levels 1..9),
 * backed by either its own authored class package or its closest authored ancestor class.
 * Keeps the real authored class name and sprite with zero injected Augment Shards.
 */
export function createScaledEnemyUnit(
  id: string,
  targetReq: ArchetypePoints,
  rng?: () => number,
  options?: {
    readonly packageProvider?: ClassPackageProvider;
    readonly activeClassOverride?: ClassDefinition;
    readonly customName?: string;
  }
): Unit {
  const packageProvider = options?.packageProvider ?? getClassPackage;
  const level = Math.min(
    MAX_LEVEL,
    targetReq.fighter + targetReq.rogue + targetReq.mage
  );
  if (level <= 0) {
    return createThemedNoviceUnit(id, targetReq, rng, options?.customName);
  }

  const activeClassDef =
    options?.activeClassOverride ??
    resolveClosestAuthoredAncestor(targetReq, rng, packageProvider);

  const unitName = options?.customName ?? activeClassDef.name;
  const gender: UnitGender = rng ? (rng() < 0.5 ? 'male' : 'female') : 'male';
  const starterAbilityIds = rollThemedNoviceStarterIds(targetReq, rng);

  const recruit = createRecruit(id, unitName, {
    faction: 'ENEMY',
    gender,
    rng,
    starterAbilityIds
  });

  // Advance through the authored ancestor's lineage first, then spend remaining delta points
  let progression = stepProgressionToward(recruit.progression, activeClassDef.requirements);
  progression = stepProgressionToward(progression, targetReq);

  const baseAttributes = {
    force: progression.archetypePoints.fighter,
    finesse: progression.archetypePoints.rogue,
    focus: progression.archetypePoints.mage
  };
  const effectiveVitals = computeDerivedVitals(baseAttributes, progression.currentLevel);

  const activePkg = packageProvider(activeClassDef.id);
  const activeCoreAbilityIds = new Set<string>(
    activePkg
      ? [activePkg.signatureAbility.id, ...activePkg.domainAbilities.map((a) => a.id)]
      : []
  );
  const activeInnatePassiveId = activePkg?.passive.id;

  const priorClassIds = progression.constellation.filter((c) => c !== activeClassDef.id);
  const candidateDomainAbilities: string[] = [];
  const candidatePassives: string[] = [];

  for (const cId of priorClassIds) {
    const pkg = packageProvider(cId);
    if (!pkg) continue;
    for (const dAbility of pkg.domainAbilities) {
      if (
        !activeCoreAbilityIds.has(dAbility.id) &&
        !candidateDomainAbilities.includes(dAbility.id)
      ) {
        candidateDomainAbilities.push(dAbility.id);
      }
    }
    if (
      pkg.passive &&
      pkg.passive.id !== activeInnatePassiveId &&
      !candidatePassives.includes(pkg.passive.id)
    ) {
      candidatePassives.push(pkg.passive.id);
    }
  }

  let wildcardAbilities: string[];
  if (candidateDomainAbilities.length > 0) {
    const ordered = rng ? shuffle(candidateDomainAbilities, rng) : candidateDomainAbilities;
    wildcardAbilities = ordered.slice(0, 2);
  } else {
    wildcardAbilities = recruit.starterAbilityIds
      .filter((aid) => aid !== 'strike' && !activeCoreAbilityIds.has(aid))
      .slice(0, 2);
  }

  let wildcardPassive = 'momentum';
  if (candidatePassives.length > 0) {
    wildcardPassive = rng
      ? candidatePassives[Math.floor(rng() * candidatePassives.length)]
      : candidatePassives[0];
  }

  return {
    ...recruit,
    name: unitName,
    progression,
    baseAttributes,
    effectiveVitals,
    loadout: {
      activeClassId: activeClassDef.id,
      wildcardAbilityIds: wildcardAbilities,
      wildcardPassiveIds: [wildcardPassive],
      earnedShards: [],
      slotAugments: {}
    }
  };
}

interface WeightedClassCandidate {
  readonly classDef: ClassDefinition;
  readonly threat: number;
  readonly weight: number;
}

function pickWeighted<T extends { readonly weight: number }>(
  items: readonly T[],
  rng: () => number
): T {
  const totalWeight = items.reduce((sum, item) => sum + Math.max(0.0001, item.weight), 0);
  let roll = rng() * totalWeight;
  for (const item of items) {
    roll -= Math.max(0.0001, item.weight);
    if (roll <= 0) {
      return item;
    }
  }
  return items[items.length - 1];
}

/**
 * Assembles a class-themed enemy squad for a Living Pyramid triangle within `targetBudget`,
 * enforcing strict discipline purity, normalized Tier 5-9 ancestor level-scaling,
 * and deployment capacity bounds (<= 18 units).
 */
export function assemblePyramidEnemySquad(
  triangleDef: ClassDefinition,
  targetBudget: number,
  rng: () => number,
  options?: PyramidEncounterOptions
): readonly Unit[] {
  const packageProvider = options?.packageProvider ?? getClassPackage;
  const maxUnits = Math.min(MAX_PYRAMID_ENEMY_UNITS, options?.maxUnits ?? MAX_PYRAMID_ENEMY_UNITS);
  const challengeStarRank: PyramidChallengeStarRank = options?.challengeStarRank ?? 1;
  const targetReq = triangleDef.requirements;
  const strictAuthored = getStrictEligibleAuthoredClasses(targetReq, packageProvider);
  const strictHighTier = getStrictEligibleHighTierClasses(targetReq, packageProvider);

  // Higher Star Ranks concentrate extra threat into tougher champions & elites rather than Novice filler
  const secondAnchorBudgetThreshold =
    challengeStarRank === 3 ? 160 : challengeStarRank === 2 ? 200 : 240;
  const secondAnchorMinRemaining =
    challengeStarRank === 3 ? 85 : challengeStarRank === 2 ? 100 : 120;
  const t1RevisitEliteBudgetThreshold =
    challengeStarRank === 3 ? 140 : challengeStarRank === 2 ? 170 : 200;
  const t1RevisitHighTierThreshold =
    challengeStarRank === 3 ? 210 : challengeStarRank === 2 ? 245 : 280;
  const retinueHighTierBudgetThreshold =
    challengeStarRank === 3 ? 200 : challengeStarRank === 2 ? 240 : 280;
  const preferTier2BudgetThreshold =
    challengeStarRank === 3 ? 115 : challengeStarRank === 2 ? 135 : 160;
  const preferTier3RemainingThreshold =
    challengeStarRank === 3 ? 120 : challengeStarRank === 2 ? 150 : 180;
  const tierBiasHighExponent =
    challengeStarRank === 3 ? 1.85 : challengeStarRank === 2 ? 1.6 : 1.35;
  const tierBiasLowExponent =
    challengeStarRank === 3 ? 1.4 : challengeStarRank === 2 ? 1.2 : 1.0;

  const squad: Unit[] = [];
  const activeClassCounts = new Map<string, number>();
  let remaining = Math.max(0, targetBudget);
  let unitIndex = 1;

  const pushScaledUnit = (req: ArchetypePoints, preferredClass?: ClassDefinition): number => {
    const unit = createScaledEnemyUnit(`enemy-${unitIndex++}`, req, rng, {
      packageProvider,
      activeClassOverride: preferredClass
    });
    const cost = getThreatCostForLevel(unit.progression.currentLevel);
    squad.push(unit);
    activeClassCounts.set(
      unit.loadout.activeClassId,
      (activeClassCounts.get(unit.loadout.activeClassId) ?? 0) + 1
    );
    return cost;
  };

  const pushNovice = (): number => {
    const unit = createThemedNoviceUnit(`enemy-${unitIndex++}`, targetReq, rng);
    squad.push(unit);
    return BASE_RECRUIT_THREAT;
  };

  // --- Layer 1: Primary Triangle Anchor(s) ---
  // Reserve enough budget for at least 2 retainers whenever budget >= 45 (3+ units total)
  const anchorReserve = targetBudget >= 45 ? 20 : 0;
  const maxAnchorThreat = Math.max(25, remaining - anchorReserve);
  const maxAnchorLevel = Math.min(
    MAX_LEVEL,
    Math.max(1, Math.floor((maxAnchorThreat - BASE_RECRUIT_THREAT) / THREAT_PER_LEVEL))
  );

  const isTriangleAuthored = Boolean(packageProvider(triangleDef.id));
  const triangleThreat = getThreatCostForLevel(triangleDef.totalPoints);

  if (remaining >= 25 && squad.length < maxUnits) {
    if (isTriangleAuthored && triangleThreat <= maxAnchorThreat) {
      remaining -= pushScaledUnit(triangleDef.requirements, triangleDef);
    } else {
      const effectiveLevel = Math.min(triangleDef.totalPoints, maxAnchorLevel);
      const scaledReq = scaleRequirementToLevel(triangleDef.requirements, effectiveLevel);
      const scaledCost = getThreatCostForLevel(effectiveLevel);
      if (scaledCost <= remaining) {
        remaining -= pushScaledUnit(scaledReq);
      }
    }
  }

  // On large budgets (or escalated 2★/3★ bouts), draft a second high-impact anchor to keep squad sizes snappy
  if (
    targetBudget >= secondAnchorBudgetThreshold &&
    remaining >= secondAnchorMinRemaining &&
    squad.length < maxUnits
  ) {
    const secondMaxThreat = remaining - 40;
    const secondMaxLevel = Math.min(
      MAX_LEVEL,
      Math.floor((secondMaxThreat - BASE_RECRUIT_THREAT) / THREAT_PER_LEVEL)
    );
    if (triangleDef.totalPoints >= 5 && secondMaxLevel >= 5) {
      // Pick a secondary high-tier strict sibling or scaled anchor
      const desiredLevel = Math.max(5, Math.min(secondMaxLevel, triangleDef.totalPoints - 1));
      const siblingPool = strictHighTier.filter(
        (c) => c.totalPoints <= secondMaxLevel && c.id !== triangleDef.id
      );
      if (siblingPool.length > 0 && rng() < 0.7) {
        const weightedSiblings: WeightedClassCandidate[] = siblingPool.map((c) => ({
          classDef: c,
          threat: getThreatCostForLevel(c.totalPoints),
          weight: (1 / (0.15 + computeDisciplineDistance(c.requirements, targetReq))) * c.totalPoints
        }));
        const picked = pickWeighted(weightedSiblings, rng);
        remaining -= pushScaledUnit(picked.classDef.requirements);
      } else {
        const scaledReq = scaleRequirementToLevel(targetReq, desiredLevel);
        remaining -= pushScaledUnit(scaledReq);
      }
    } else if (triangleDef.totalPoints <= 2 && targetBudget >= t1RevisitEliteBudgetThreshold) {
      // High-stage revisit (or escalated 2★/3★ bout) of a T1-T2 outer tile: promote a strict high-tier branch elite
      const elitePool: ClassDefinition[] = [
        ...strictAuthored.filter((c) => c.totalPoints >= 3 && getThreatCostForLevel(c.totalPoints) <= secondMaxThreat),
        ...(targetBudget >= t1RevisitHighTierThreshold
          ? strictHighTier.filter((c) => c.totalPoints <= Math.min(7, secondMaxLevel))
          : [])
      ];
      if (elitePool.length > 0) {
        const weightedElites: WeightedClassCandidate[] = elitePool.map((c) => ({
          classDef: c,
          threat: getThreatCostForLevel(c.totalPoints),
          weight: (1 / (0.15 + computeDisciplineDistance(c.requirements, targetReq))) * (c.totalPoints * c.totalPoints)
        }));
        const picked = pickWeighted(weightedElites, rng);
        const exactPkg = packageProvider(picked.classDef.id) ? picked.classDef : undefined;
        remaining -= pushScaledUnit(picked.classDef.requirements, exactPkg);
      }
    }
  }

  // --- Layer 2: Strict Thematic Retinue ---
  while (remaining >= 25 && squad.length < maxUnits) {
    const neededMoreForMinThree = targetBudget >= 45 ? Math.max(0, 3 - squad.length - 1) : 0;
    const reserve = neededMoreForMinThree * BASE_RECRUIT_THREAT;
    const maxSpend = remaining - reserve;

    if (maxSpend < 25) {
      break;
    }

    // If remaining is small (<= 35) and leaving it for filler yields cleaner packing (e.g. 30 = 3 Novices),
    // only draft a T1 here when remaining is 25 or >= 35
    if (remaining === 30 && squad.length <= maxUnits - 3) {
      break;
    }

    const allowHighTierElites = targetBudget >= retinueHighTierBudgetThreshold && remaining >= 115;
    const highTierCap = Math.min(
      MAX_LEVEL,
      Math.max(5, Math.min(8, Math.floor((maxSpend - BASE_RECRUIT_THREAT) / THREAT_PER_LEVEL)))
    );

    const seenCandidateIds = new Set<string>();
    const candidateDefs: ClassDefinition[] = [
      ...strictAuthored.filter((c) => getThreatCostForLevel(c.totalPoints) <= maxSpend),
      ...(allowHighTierElites
        ? strictHighTier.filter(
            (c) =>
              c.totalPoints <= highTierCap &&
              getThreatCostForLevel(c.totalPoints) <= maxSpend
          )
        : [])
    ].filter((cls) => {
      if (seenCandidateIds.has(cls.id)) return false;
      seenCandidateIds.add(cls.id);
      return true;
    });

    if (candidateDefs.length === 0) {
      break;
    }

    // Avoid filling mid/late-stage squads with T1 units while plenty of budget remains
    const preferTier2Plus = targetBudget >= preferTier2BudgetThreshold && maxSpend >= 40;
    const filteredCandidates =
      preferTier2Plus && candidateDefs.some((c) => c.totalPoints >= 2)
        ? candidateDefs.filter((c) => c.totalPoints >= 2)
        : candidateDefs;

    // On very large remaining budgets, strongly prefer T3+ to avoid low-tier unit swarms
    const preferTier3Plus = remaining >= preferTier3RemainingThreshold && filteredCandidates.some((c) => c.totalPoints >= 3);
    const pool = preferTier3Plus
      ? filteredCandidates.filter((c) => c.totalPoints >= 3)
      : filteredCandidates;

    const weighted: WeightedClassCandidate[] = pool.map((cls) => {
      const threat = getThreatCostForLevel(cls.totalPoints);
      const dist = computeDisciplineDistance(cls.requirements, targetReq);
      const alignWeight = 1 / (0.15 + dist);

      // Variety weighting based on the resolved active class so squads don't turn into clone armies
      const resolvedActiveId = packageProvider(cls.id)
        ? cls.id
        : resolveClosestAuthoredAncestor(cls.requirements, undefined, packageProvider).id;
      const existingCount = activeClassCounts.get(resolvedActiveId) ?? 0;
      const varietyMult = existingCount === 0 ? 1.0 : existingCount === 1 ? 0.45 : 0.2;

      // Favor higher tiers when lots of budget remains or on escalated 2★/3★ bouts
      const tierBias =
        remaining >= 150
          ? Math.pow(cls.totalPoints, tierBiasHighExponent)
          : Math.pow(cls.totalPoints, tierBiasLowExponent);

      return {
        classDef: cls,
        threat,
        weight: alignWeight * varietyMult * tierBias
      };
    });

    const picked = pickWeighted(weighted, rng);
    const exactPkg = packageProvider(picked.classDef.id) ? picked.classDef : undefined;
    remaining -= pushScaledUnit(picked.classDef.requirements, exactPkg);
  }

  // --- Layer 3: On-Theme Filler ---
  // Spend remaining 25+ if exact (25) or >= 35 on active-discipline Tier-1, otherwise themed Novices
  const activeDisciplines = getActiveDisciplines(targetReq);
  const fillerTier1Defs = (activeDisciplines.length > 0 ? activeDisciplines : ALL_DISCIPLINES)
    .map((d) => CLASSES_BY_ID[DISCIPLINE_TO_TIER1_ID[d]])
    .filter((c): c is ClassDefinition => Boolean(c && packageProvider(c.id)));

  while (
    (remaining === 25 || remaining >= 35) &&
    squad.length < maxUnits &&
    fillerTier1Defs.length > 0 &&
    !(targetBudget >= 45 && squad.length === 1 && remaining < 35)
  ) {
    const weightedT1 = fillerTier1Defs.map((cls) => ({
      cls,
      weight: 1 / (0.15 + computeDisciplineDistance(cls.requirements, targetReq))
    }));
    const picked = pickWeighted(weightedT1, rng).cls;
    remaining -= pushScaledUnit(picked.requirements, picked);
  }

  while (remaining >= BASE_RECRUIT_THREAT && squad.length < maxUnits) {
    remaining -= pushNovice();
  }

  // Guarantee at least 2 enemies even for tiny custom budgets
  while (squad.length < 2) {
    pushNovice();
  }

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
 * Procedurally generates a deterministic, class-themed Living Pyramid encounter
 * anchored to the selected triangle's class and (Force, Finesse, Focus) identity,
 * scaled to the current stage deployment budget.
 */
export function generatePyramidEncounter(
  stage: number,
  triangleId: string,
  playerSquad: readonly Unit[],
  seed?: number,
  options?: PyramidEncounterOptions
): EncounterDefinition {
  const triangleDef = CLASSES_BY_ID[triangleId];
  if (!triangleDef) {
    throw new Error(`Unknown Living Pyramid triangle class ID: ${triangleId}`);
  }

  const effectiveSeed = seed ?? (1000 + stage * 37);
  const rng = createRng(effectiveSeed);
  const challengeStarRank: PyramidChallengeStarRank = options?.challengeStarRank ?? 1;

  const targetBudget = getPyramidStarThreatBudget(stage, challengeStarRank);

  const enemies = assemblePyramidEnemySquad(triangleDef, targetBudget, rng, {
    ...options,
    challengeStarRank
  });
  const totalUnits = playerSquad.length + enemies.length;
  const radius = totalUnits >= 7 ? 5 : (stage === 1 ? 3 : 4);
  const { playerCoords, enemyCoords } = getDeploymentZones(radius);

  const tileOverrides = generateArenaTerrain(radius, playerCoords, enemyCoords, rng);

  const placedPlayerUnits = placeSquadTactically(
    playerSquad,
    playerCoords,
    tileOverrides,
    'PLAYER',
    radius
  );
  const placedEnemyUnits = placeSquadTactically(
    enemies,
    enemyCoords,
    tileOverrides,
    'ENEMY',
    radius
  );
  const placedUnits: PlacedUnit[] = [...placedPlayerUnits, ...placedEnemyUnits];

  const boutTitle = generateBoutTitle(rng);
  const biome: TerrainBiome =
    PLAYABLE_BIOMES[Math.floor(rng() * PLAYABLE_BIOMES.length)] ?? 'meadow';

  const encounterId =
    challengeStarRank > 1
      ? `pyramid-${triangleId}-s${challengeStarRank}-stage-${stage}-${effectiveSeed}`
      : `pyramid-${triangleId}-stage-${stage}-${effectiveSeed}`;

  return {
    id: encounterId,
    name: boutTitle,
    biome,
    arenaRadius: radius,
    tileOverrides,
    units: placedUnits,
    pyramidContext: {
      triangleId,
      starRank: challengeStarRank
    },
    objectives: [
      {
        id: 'rout_enemies',
        description: 'Bring all rival contenders to yield',
        condition: { kind: 'FACTION_DEFEATED', faction: 'ENEMY' }
      }
    ]
  };
}
