import { Unit, UnitGender } from '../types/unit';
import { Archetype, ArchetypePoints } from '../types/class';
import { Ability } from '../types/ability';
import { ClassPackage } from '../types/classPackage';
import { UnitLoadout } from '../types/loadout';
import { InBattleXp } from '../combat/types';
import { LEVEL_XP_THRESHOLDS } from '../config/balance';
import { createRng, shuffle } from '../prng';
import { MAX_LEVEL } from '../progression/pyramid';
import { ClassRegistry } from '../progression/registry';
import {
  ALL_ASTRAL_SHARDS,
  evaluateShardCompatibility,
  getEligibleDomainUnlocks,
  getShardById,
  isTriCentroidCoordinate,
  WayfarerAttunementId
} from '../progression/harmonization';
import {
  getSlotBaseAbilities,
  MAX_WILDCARD_ABILITIES,
  MAX_WILDCARD_PASSIVES,
  NOVICE_CLASS_ID,
  NOVICE_PASSIVE_ID
} from '../units/loadout';
import { DEFAULT_CLASS_RESONANT_LOADOUTS } from '../combat/squadSimulation';
import {
  BASE_RECRUIT_THREAT,
  computeSquadThreat,
  computeUnitThreat,
  getStageDeploymentBudget
} from './threatBudget';
import { getCompanyUnlockedClasses } from './pyramidBoard';
import { MAX_PYRAMID_ENEMY_UNITS } from './pyramidEncounter';
import {
  advanceUnitArchetypeLevel,
  AllocateCampArchetypeOptions,
  applyValidatedUnitLoadout
} from './transitions';
import { generateProceduralRecruit } from './campaignFactory';
import { draftRivalCompanyWish, RivalCompanyWish } from './wishes';
import { CLASS_REGISTRY, CLASSES_BY_ID } from '../../data/classes';
import { getAbilityById, getClassPackage } from '../../data/packages';
import {
  RIVAL_BANNER_COLOR_FAMILIES,
  RIVAL_COMPANY_CATALOG,
  RivalBannerColor,
  RivalBannerColorFamily
} from '../../data/names';

export type RivalRosterStyle = 'TALL' | 'BALANCED' | 'WIDE';
export type DisciplineLean = 'FORCE' | 'FINESSE' | 'FOCUS';

export const RIVAL_ROSTER_STYLES: readonly RivalRosterStyle[] = Object.freeze([
  'TALL',
  'BALANCED',
  'WIDE'
]);

export const DISCIPLINE_LEANS: readonly DisciplineLean[] = Object.freeze([
  'FORCE',
  'FINESSE',
  'FOCUS'
]);

export const DISCIPLINE_TO_ARCHETYPE: Readonly<Record<DisciplineLean, Archetype>> = Object.freeze({
  FORCE: 'FIGHTER',
  FINESSE: 'ROGUE',
  FOCUS: 'MAGE'
});

export const DISCIPLINE_TO_XP_KEY: Readonly<Record<DisciplineLean, keyof ArchetypePoints>> =
  Object.freeze({
    FORCE: 'fighter',
    FINESSE: 'rogue',
    FOCUS: 'mage'
  });

export const XP_KEY_TO_DISCIPLINE: Readonly<Record<keyof ArchetypePoints, DisciplineLean>> =
  Object.freeze({
    fighter: 'FORCE',
    rogue: 'FINESSE',
    mage: 'FOCUS'
  });

export const XP_KEY_TO_ARCHETYPE: Readonly<Record<keyof ArchetypePoints, Archetype>> = Object.freeze({
  fighter: 'FIGHTER',
  rogue: 'ROGUE',
  mage: 'MAGE'
});

export interface RivalPersonality {
  readonly rosterStyle: RivalRosterStyle;
  readonly disciplineLean: DisciplineLean;
}

export interface RivalRecord {
  readonly victories: number;
  readonly defeats: number;
}

/**
 * Persistent AI Rival Company competing on the Living Pyramid.
 * Individual units intentionally leave `faction` unset (`undefined`); persistent allegiance
 * is owned by `RivalCompany.id` and bout-time combat sides are assigned when staging encounters.
 */
export interface RivalCompany {
  readonly id: string;
  readonly catalogId: string;
  readonly name: string;
  readonly colorFamily: RivalBannerColorFamily;
  readonly bannerColor: RivalBannerColor;
  readonly personality: RivalPersonality;
  readonly roster: readonly Unit[];
  readonly activeSquadIds: readonly string[];
  readonly leaguePoints: number;
  readonly record: RivalRecord;
  /** Hidden collective Company Wish revealed only if this rival wins the Conjunction */
  readonly companyWish: RivalCompanyWish;
}

export interface RivalCampTuning {
  /** Number of core aces heavily prioritized by TALL (and mildly by BALANCED). */
  readonly coreFocusCount?: number;
  /** Safety ceiling on total roster size (defaults to 18 so Readiness is never starved). */
  readonly maxRosterCap?: number;
  /** Weight rewarding level-up steps that unlock new classes on the Living Pyramid. */
  readonly constellationBias?: number;
  /** Weight rewarding alignment with the company's mild disciplineLean (FORCE/FINESSE/FOCUS). */
  readonly disciplineLeanWeight?: number;
  /** Probability [0..1] of picking an Astral Augment Shard over a Domain Ability on off-node milestones. */
  readonly offNodeShardChance?: number;
}

export interface ResolvedRivalCampTuning {
  readonly coreFocusCount: number;
  readonly maxRosterCap: number;
  readonly constellationBias: number;
  readonly disciplineLeanWeight: number;
  readonly offNodeShardChance: number;
}

export const DEFAULT_RIVAL_CAMP_TUNING: Readonly<Record<RivalRosterStyle, ResolvedRivalCampTuning>> =
  Object.freeze({
    TALL: Object.freeze({
      coreFocusCount: 3,
      maxRosterCap: MAX_PYRAMID_ENEMY_UNITS,
      constellationBias: 2.0,
      disciplineLeanWeight: 1.5,
      offNodeShardChance: 0.45
    }),
    BALANCED: Object.freeze({
      coreFocusCount: 4,
      maxRosterCap: MAX_PYRAMID_ENEMY_UNITS,
      constellationBias: 2.5,
      disciplineLeanWeight: 1.5,
      offNodeShardChance: 0.4
    }),
    WIDE: Object.freeze({
      coreFocusCount: 8,
      maxRosterCap: MAX_PYRAMID_ENEMY_UNITS,
      constellationBias: 3.5,
      disciplineLeanWeight: 1.5,
      offNodeShardChance: 0.35
    })
  });

export interface DraftRivalCompaniesOptions {
  readonly playerCompanyName?: string;
  readonly existingUnitNames?: readonly string[];
  readonly rng?: () => number;
  readonly initialSquadSize?: number;
}

export interface RivalCampPhaseOptions {
  readonly stage: number;
  readonly earnedPartyXp: InBattleXp;
  readonly rng?: () => number;
  readonly tuning?: RivalCampTuning;
  readonly registry?: ClassRegistry;
  readonly packageProvider?: (classId: string) => ClassPackage | undefined;
  readonly abilityProvider?: (abilityId: string) => Ability | undefined;
}

export interface RivalCampSummary {
  readonly stage: number;
  readonly deploymentBudget: number;
  readonly activeSquadThreat: number;
  readonly activeSquadCount: number;
  readonly rosterCount: number;
  readonly ascensions: number;
  readonly offNodeAscensions: number;
  readonly recruitsAdded: number;
  readonly xpAllocated: InBattleXp;
  readonly maxUnitLevel: number;
  readonly unlockedClassCount: number;
}

export interface RivalCampResult {
  readonly company: RivalCompany;
  readonly campLog: readonly string[];
  readonly summary: RivalCampSummary;
}

/**
 * Resolves effective AI Camp tuning parameters by merging optional overrides over
 * the personality's defaults.
 */
export function resolveRivalCampTuning(
  rosterStyle: RivalRosterStyle,
  overrides?: RivalCampTuning
): ResolvedRivalCampTuning {
  const base = DEFAULT_RIVAL_CAMP_TUNING[rosterStyle];
  return {
    coreFocusCount: Math.max(1, Math.floor(overrides?.coreFocusCount ?? base.coreFocusCount)),
    maxRosterCap: Math.max(1, Math.floor(overrides?.maxRosterCap ?? base.maxRosterCap)),
    constellationBias: Math.max(0, overrides?.constellationBias ?? base.constellationBias),
    disciplineLeanWeight: Math.max(0, overrides?.disciplineLeanWeight ?? base.disciplineLeanWeight),
    offNodeShardChance: Math.min(1, Math.max(0, overrides?.offNodeShardChance ?? base.offNodeShardChance))
  };
}

/**
 * Deterministically drafts 3 Rival Companies for a Conjunction—1 from each banner color family
 * (`crimson`, `teal`, `violet`), excluding any name matching the player's company name—assigning
 * shuffled `{TALL, BALANCED, WIDE}` roster styles and `{FORCE, FINESSE, FOCUS}` discipline leans,
 * each starting with 4 mixed-gender Level-0 Novices (`faction: undefined`).
 */
export function draftRivalCompanies(
  seed: number,
  options?: DraftRivalCompaniesOptions
): readonly RivalCompany[] {
  const rng = options?.rng ?? createRng(seed);
  const squadSize = options?.initialSquadSize ?? 4;
  const excludedCompanyName = options?.playerCompanyName?.trim().toLowerCase() ?? '';
  const usedNames = new Set<string>(options?.existingUnitNames ?? []);

  const shuffledStyles = shuffle(RIVAL_ROSTER_STYLES, rng);
  const shuffledLeans = shuffle(DISCIPLINE_LEANS, rng);

  const drafted: RivalCompany[] = [];
  const usedRivalWishIds = new Set<string>();

  for (let i = 0; i < RIVAL_BANNER_COLOR_FAMILIES.length; i++) {
    const family = RIVAL_BANNER_COLOR_FAMILIES[i];
    const familyEntries = RIVAL_COMPANY_CATALOG.filter(
      (entry) =>
        entry.colorFamily === family &&
        entry.name.trim().toLowerCase() !== excludedCompanyName
    );
    const pool =
      familyEntries.length > 0
        ? familyEntries
        : RIVAL_COMPANY_CATALOG.filter((entry) => entry.colorFamily === family);

    const chosenEntry = pool[Math.floor(rng() * pool.length)] ?? pool[0];
    const companyId = `rival-${i + 1}`;

    const squadGenders: UnitGender[] = [];
    for (let g = 0; g < squadSize; g++) {
      squadGenders.push(rng() < 0.5 ? 'male' : 'female');
    }
    if (squadSize >= 2 && new Set(squadGenders).size === 1) {
      const flipIndex = Math.floor(rng() * squadSize);
      squadGenders[flipIndex] = squadGenders[flipIndex] === 'male' ? 'female' : 'male';
    }

    const roster: Unit[] = [];
    const activeSquadIds: string[] = [];
    for (let u = 1; u <= squadSize; u++) {
      const unitId = `${companyId}-unit-${u}`;
      const recruit = generateProceduralRecruit(
        unitId,
        rng,
        usedNames,
        squadGenders[u - 1],
        null
      );
      roster.push(recruit);
      activeSquadIds.push(recruit.id);
    }

    const companyWish = draftRivalCompanyWish(
      chosenEntry.colorFamily,
      chosenEntry.regionId,
      rng,
      usedRivalWishIds
    );
    usedRivalWishIds.add(companyWish.id);

    drafted.push({
      id: companyId,
      catalogId: chosenEntry.catalogId,
      name: chosenEntry.name,
      colorFamily: chosenEntry.colorFamily,
      bannerColor: chosenEntry.bannerColor,
      personality: {
        rosterStyle: shuffledStyles[i],
        disciplineLean: shuffledLeans[i]
      },
      roster,
      activeSquadIds,
      leaguePoints: 0,
      record: { victories: 0, defeats: 0 },
      companyWish
    });
  }

  return drafted;
}

function getNextUnitSequenceNumber(companyId: string, roster: readonly Unit[]): number {
  const prefix = `${companyId}-unit-`;
  let maxNum = roster.length;
  for (const unit of roster) {
    if (unit.id.startsWith(prefix)) {
      const parsed = Number.parseInt(unit.id.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return maxNum + 1;
}

function getDominantXpKey(points: ArchetypePoints, fallback: keyof ArchetypePoints): keyof ArchetypePoints {
  const maxVal = Math.max(points.fighter, points.rogue, points.mage);
  if (maxVal === 0) return fallback;
  if (points[fallback] === maxVal) return fallback;
  if (points.fighter === maxVal) return 'fighter';
  if (points.rogue === maxVal) return 'rogue';
  return 'mage';
}

function selectOffNodeOptions(
  unit: Unit,
  archetype: Archetype,
  nextPoints: ArchetypePoints,
  nextLevel: number,
  tuning: ResolvedRivalCampTuning,
  rng: () => number,
  packageProvider: (classId: string) => ClassPackage | undefined,
  abilityProvider: (abilityId: string) => Ability | undefined
): AllocateCampArchetypeOptions {
  // 1. Wayfarer Attunement
  let attunementId: WayfarerAttunementId;
  if (isTriCentroidCoordinate(nextPoints)) {
    attunementId = 'wayfarer_zenith';
  } else {
    const dom = getDominantXpKey(
      nextPoints,
      archetype.toLowerCase() as keyof ArchetypePoints
    );
    attunementId =
      dom === 'fighter'
        ? 'wayfarer_bastion'
        : dom === 'rogue'
        ? 'wayfarer_stride'
        : 'wayfarer_ward';
  }

  // 2. Domain Ability vs. Compatible Astral Augment Shard
  const eligibleAbilities = getEligibleDomainUnlocks(unit, archetype, nextLevel, packageProvider);
  const ownedShards = new Set(unit.loadout.earnedShards ?? []);
  const currentBaseAbilities = getSlotBaseAbilities(unit, unit.loadout, {
    getPackage: packageProvider,
    getAbility: abilityProvider
  }).filter((a): a is Ability => a !== undefined);

  const compatibleShards = ALL_ASTRAL_SHARDS.filter(
    (shard) =>
      !ownedShards.has(shard.id) &&
      currentBaseAbilities.some((ability) => evaluateShardCompatibility(shard, ability).compatible)
  );

  const wantShard =
    compatibleShards.length > 0 &&
    (eligibleAbilities.length === 0 || rng() < tuning.offNodeShardChance);

  if (wantShard) {
    // Prefer POWER / GEOMETRY / AFFLICTION shards deterministically with slight variety
    const scoredShards = compatibleShards
      .map((shard) => {
        const catScore =
          shard.category === 'POWER'
            ? 3
            : shard.category === 'GEOMETRY'
            ? 2.2
            : shard.category === 'AFFLICTION'
            ? 2.0
            : 1.5;
        return { shard, score: catScore + rng() * 0.8 };
      })
      .sort((a, b) => b.score - a.score || a.shard.id.localeCompare(b.shard.id));
    return {
      attunementId,
      earnedShardId: scoredShards[0].shard.id
    };
  }

  if (eligibleAbilities.length > 0) {
    const scoredAbilities = eligibleAbilities
      .map((ability) => {
        const archMatch = ability.archetypeTag === archetype ? 2.5 : 0;
        const dmgBonus = ability.damageType !== 'NONE' ? 1.0 : 0.6;
        return { ability, score: archMatch + dmgBonus + rng() * 0.75 };
      })
      .sort((a, b) => b.score - a.score || a.ability.id.localeCompare(b.ability.id));
    return {
      attunementId,
      unlockedAbilityId: scoredAbilities[0].ability.id
    };
  }

  const fallbackShard =
    compatibleShards[0]?.id ??
    ALL_ASTRAL_SHARDS.find((s) => !ownedShards.has(s.id))?.id ??
    'starlight_lens';
  return {
    attunementId,
    earnedShardId: fallbackShard
  };
}

/**
 * Builds a combat-ready, validated `UnitLoadout` for a Rival unit:
 * - Equips the highest-tier AUTHORED ClassPackage in `unit.progression.constellation` (fallback `'novice'`)
 *   so Level 5–9 units remain 100% legal for `resolveUnitLoadout` while retaining T5–9 constellations.
 * - Selects up to 2 unlocked non-signature wildcard abilities and up to 1 non-innate passive.
 * - Sockets compatible earned Astral Augment Shards into slots `0..4` (`<= 2` per slot).
 */
export function buildAutoUnitLoadout(
  unit: Unit,
  disciplineLean: DisciplineLean,
  packageProvider: (classId: string) => ClassPackage | undefined = getClassPackage,
  abilityProvider: (abilityId: string) => Ability | undefined = getAbilityById
): Unit {
  const constellation = unit.progression.constellation;

  // 1. Highest-tier authored class in constellation (ties broken by latest unlocked)
  let activeClassId = NOVICE_CLASS_ID;
  let bestTier = 0;
  for (const classId of constellation) {
    if (!packageProvider(classId)) continue;
    const tier = CLASSES_BY_ID[classId]?.totalPoints ?? 1;
    if (tier >= bestTier) {
      bestTier = tier;
      activeClassId = classId;
    }
  }

  // 2. Collect disallowed signature abilities & active-class core abilities
  const signatureIds = new Set<string>();
  const unlockedDomainIds = new Set<string>();
  const unlockedPassives: { id: string; tier: number }[] = [];

  for (const classId of constellation) {
    const pkg = packageProvider(classId);
    if (!pkg) continue;
    const tier = CLASSES_BY_ID[classId]?.totalPoints ?? 1;
    signatureIds.add(pkg.signatureAbility.id);
    for (const dom of pkg.domainAbilities) {
      unlockedDomainIds.add(dom.id);
    }
    unlockedPassives.push({ id: pkg.passive.id, tier });
  }

  const activeCoreIds = new Set<string>();
  let innatePassiveId = NOVICE_PASSIVE_ID;
  if (activeClassId === NOVICE_CLASS_ID) {
    for (const starterId of unit.starterAbilityIds) {
      activeCoreIds.add(starterId);
    }
  } else {
    const activePkg = packageProvider(activeClassId);
    if (activePkg) {
      activeCoreIds.add(activePkg.signatureAbility.id);
      for (const dom of activePkg.domainAbilities) {
        activeCoreIds.add(dom.id);
      }
      innatePassiveId = activePkg.passive.id;
    }
  }

  // 3. Build candidate wildcard abilities
  const candidateAbilityIds = new Set<string>();
  for (const id of unit.progression.unlockedAbilityIds ?? []) {
    candidateAbilityIds.add(id);
  }
  for (const id of unlockedDomainIds) {
    candidateAbilityIds.add(id);
  }
  for (const id of unit.starterAbilityIds) {
    candidateAbilityIds.add(id);
  }

  const resonantConfig = DEFAULT_CLASS_RESONANT_LOADOUTS[activeClassId];
  const preferredResonantAbilities = new Set(resonantConfig?.wildcardAbilityIds ?? []);
  const domArchetype = XP_KEY_TO_ARCHETYPE[
    getDominantXpKey(unit.progression.archetypePoints, DISCIPLINE_TO_XP_KEY[disciplineLean])
  ];

  const rankedAbilities = Array.from(candidateAbilityIds)
    .filter((id) => !signatureIds.has(id) && !activeCoreIds.has(id) && Boolean(abilityProvider(id)))
    .map((id) => {
      const ability = abilityProvider(id)!;
      let score = 0;
      if (preferredResonantAbilities.has(id)) score += 6;
      if (unlockedDomainIds.has(id) || (unit.progression.unlockedAbilityIds ?? []).includes(id)) {
        score += 4;
      }
      if (ability.archetypeTag === domArchetype) score += 2;
      if (ability.damageType !== 'NONE') score += 1;
      return { id, score, archetypeTag: ability.archetypeTag };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  // For mono-archetype Tier 1–2 classes (e.g. Warrior/Knight, Thief/Infiltrator, Wizard/Sorcerer),
  // reserve 1 wildcard slot for an off-discipline ability so pure-branch units still generate
  // splash XP toward hybrid Tier 3+ classes and never trap the company in a single-XP monoculture.
  const coreArchetypes = new Set<Archetype>();
  if (activeClassId !== NOVICE_CLASS_ID) {
    const activePkg = packageProvider(activeClassId);
    if (activePkg) {
      if (activePkg.signatureAbility.archetypeTag) {
        coreArchetypes.add(activePkg.signatureAbility.archetypeTag);
      }
      for (const dom of activePkg.domainAbilities) {
        if (dom.archetypeTag) coreArchetypes.add(dom.archetypeTag);
      }
    }
  }

  let wildcardAbilityIds: string[];
  if (bestTier >= 1 && bestTier <= 2 && coreArchetypes.size === 1) {
    const [coreArch] = Array.from(coreArchetypes);
    const leanArch = DISCIPLINE_TO_ARCHETYPE[disciplineLean];
    const offDiscipline = rankedAbilities.filter(
      (a) => a.archetypeTag && a.archetypeTag !== coreArch
    );

    if (offDiscipline.length > 0) {
      // If company lean differs from coreArch, prefer the company's lean;
      // otherwise deterministically alternate between the two off-disciplines by unit ID
      // so same-branch units split splash XP across both hybrid paths (e.g. Warlock & Witch).
      let preferredOffArch: Archetype;
      if (leanArch !== coreArch) {
        preferredOffArch = leanArch;
      } else {
        const otherArches = (['FIGHTER', 'ROGUE', 'MAGE'] as const).filter((a) => a !== coreArch);
        let hash = 0;
        for (let i = 0; i < unit.id.length; i++) {
          hash = (hash * 31 + unit.id.charCodeAt(i)) >>> 0;
        }
        preferredOffArch = otherArches[hash % otherArches.length];
      }

      const bestOff = [...offDiscipline].sort((a, b) => {
        const aPref = a.archetypeTag === preferredOffArch ? 1 : 0;
        const bPref = b.archetypeTag === preferredOffArch ? 1 : 0;
        return bPref - aPref || b.score - a.score || a.id.localeCompare(b.id);
      })[0];

      const rest = rankedAbilities.filter((a) => a.id !== bestOff.id);
      wildcardAbilityIds = [bestOff.id, ...rest.map((a) => a.id)].slice(0, MAX_WILDCARD_ABILITIES);
    } else {
      wildcardAbilityIds = rankedAbilities.slice(0, MAX_WILDCARD_ABILITIES).map((a) => a.id);
    }
  } else {
    wildcardAbilityIds = rankedAbilities.slice(0, MAX_WILDCARD_ABILITIES).map((a) => a.id);
  }

  // 4. Build candidate wildcard passive
  const preferredResonantPassives = new Set(resonantConfig?.wildcardPassiveIds ?? []);
  const passivePoolMap = new Map<string, number>();
  passivePoolMap.set(NOVICE_PASSIVE_ID, 0);
  for (const p of unlockedPassives) {
    const prev = passivePoolMap.get(p.id) ?? -1;
    if (p.tier > prev) {
      passivePoolMap.set(p.id, p.tier);
    }
  }

  const rankedPassives = Array.from(passivePoolMap.entries())
    .filter(([id]) => id !== innatePassiveId)
    .map(([id, tier]) => ({
      id,
      score: (preferredResonantPassives.has(id) ? 10 : 0) + tier * 2
    }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  const wildcardPassiveIds = rankedPassives.slice(0, MAX_WILDCARD_PASSIVES).map((p) => p.id);

  // 5. Greedily socket compatible earned Astral Augment Shards (slots 0..4, max 2/slot)
  const earnedShards = [...(unit.loadout.earnedShards ?? [])];
  const draftLoadout: UnitLoadout = {
    activeClassId,
    wildcardAbilityIds,
    wildcardPassiveIds,
    earnedShards,
    slotAugments: {}
  };

  const slotAbilities = getSlotBaseAbilities(unit, draftLoadout, {
    getPackage: packageProvider,
    getAbility: abilityProvider
  });

  const slotAugments: Record<number, string[]> = {};
  const socketed = new Set<string>();

  for (const shardId of earnedShards) {
    if (socketed.has(shardId)) continue;
    const shard = getShardById(shardId);
    if (!shard) continue;

    for (let slot = 0; slot <= 4; slot++) {
      const slotAbility = slotAbilities[slot];
      if (!slotAbility) continue;
      const existing = slotAugments[slot] ?? [];
      if (existing.length >= 2) continue;
      if (evaluateShardCompatibility(shard, slotAbility).compatible) {
        slotAugments[slot] = [...existing, shardId];
        socketed.add(shardId);
        break;
      }
    }
  }

  const finalLoadout: UnitLoadout = {
    activeClassId,
    wildcardAbilityIds,
    wildcardPassiveIds,
    earnedShards,
    slotAugments
  };

  return applyValidatedUnitLoadout(unit, finalLoadout, packageProvider, abilityProvider);
}

/**
 * Selects active squad unit IDs strictly within `deploymentBudget` (guaranteeing >= 1 unit)
 * according to the company's `rosterStyle`.
 */
export function packRivalActiveSquad(
  roster: readonly Unit[],
  deploymentBudget: number,
  rosterStyle: RivalRosterStyle,
  disciplineLean: DisciplineLean = 'FORCE'
): readonly string[] {
  if (roster.length === 0) return [];

  const indexed = roster.map((unit, index) => ({
    unit,
    index,
    level: unit.progression.currentLevel,
    threat: computeUnitThreat(unit)
  }));

  let ordered: typeof indexed;
  if (rosterStyle === 'TALL') {
    ordered = [...indexed].sort(
      (a, b) => b.level - a.level || b.threat - a.threat || a.index - b.index
    );
  } else if (rosterStyle === 'WIDE') {
    // Seed up to 3 promoted units covering Force, Finesse, and Focus (starting with disciplineLean)
    // so WIDE squads never collapse into a mono-discipline active lineup, then fill remaining
    // Readiness with promoted units ascending (maximizing promoted headcount & breadth) + Novices.
    const promoted = indexed
      .filter((item) => item.level >= 1)
      .sort((a, b) => a.level - b.level || a.index - b.index);
    const novices = indexed
      .filter((item) => item.level === 0)
      .sort((a, b) => a.index - b.index);

    const leanKey = DISCIPLINE_TO_XP_KEY[disciplineLean];
    const laneOrder: (keyof ArchetypePoints)[] = [
      leanKey,
      ...(['fighter', 'rogue', 'mage'] as const).filter((k) => k !== leanKey)
    ];

    const seededIds = new Set<string>();
    const seeds: typeof indexed = [];
    for (const lane of laneOrder) {
      const candidate = promoted.find(
        (item) =>
          !seededIds.has(item.unit.id) &&
          item.unit.progression.archetypePoints[lane] > 0 &&
          getDominantXpKey(item.unit.progression.archetypePoints, lane) === lane
      );
      if (candidate) {
        seededIds.add(candidate.unit.id);
        seeds.push(candidate);
      }
    }

    const remainingPromoted = promoted.filter((item) => !seededIds.has(item.unit.id));
    ordered = [...seeds, ...remainingPromoted, ...novices];
  } else {
    // BALANCED: top 2 anchors first, then fill best-fit descending threat
    const byLevelDesc = [...indexed].sort(
      (a, b) => b.level - a.level || b.threat - a.threat || a.index - b.index
    );
    const anchors = byLevelDesc.slice(0, 2);
    const anchorIds = new Set(anchors.map((a) => a.unit.id));
    const rest = indexed
      .filter((item) => !anchorIds.has(item.unit.id))
      .sort((a, b) => b.threat - a.threat || a.index - b.index);
    ordered = [...anchors, ...rest];
  }

  const picked: string[] = [];
  let usedThreat = 0;

  for (const item of ordered) {
    if (usedThreat + item.threat <= deploymentBudget) {
      picked.push(item.unit.id);
      usedThreat += item.threat;
    }
  }

  // Fallback guarantee: always field at least 1 unit (cheapest unit on roster)
  if (picked.length === 0) {
    const cheapest = [...indexed].sort((a, b) => a.threat - b.threat || a.index - b.index)[0];
    picked.push(cheapest.unit.id);
  }

  return picked;
}

/**
 * Estimates a realistic stage-scaled Harvest XP pool for a Rival Company bout
 * (100% on WIN, 50% on DEFEAT), biased mildly by the active squad's discipline profile
 * and company lean. Used by headless simulation tests and the Rival Camp Lab presets.
 */
export function estimateStageHarvestXp(
  stage: number,
  company: RivalCompany,
  outcome: 'WIN' | 'DEFEAT' = 'WIN',
  rng: () => number = createRng(stage * 997 + 13)
): InBattleXp {
  const safeStage = Math.max(1, Math.floor(stage));
  const baseTotal = Math.min(96, Math.round(18 + (safeStage - 1) * 4.5));
  const jitteredTotal = Math.max(8, Math.round(baseTotal * (0.9 + rng() * 0.2)));

  const activeSet = new Set(company.activeSquadIds);
  const activeSquad = company.roster.filter((u) => activeSet.has(u.id));
  const rawPts: Record<keyof ArchetypePoints, number> = {
    fighter: 0,
    rogue: 0,
    mage: 0
  };

  for (const unit of activeSquad) {
    rawPts.fighter += unit.progression.archetypePoints.fighter;
    rawPts.rogue += unit.progression.archetypePoints.rogue;
    rawPts.mage += unit.progression.archetypePoints.mage;
  }

  // Dampen squad attribute weights with sqrt + healthy base floor so a company's
  // lean and squad shape visibly flavor Harvest XP (~45-55% primary) without
  // starving the other two disciplines into unusable crumbs.
  const weights: Record<keyof ArchetypePoints, number> = {
    fighter: 4 + Math.sqrt(rawPts.fighter) * 1.4,
    rogue: 4 + Math.sqrt(rawPts.rogue) * 1.4,
    mage: 4 + Math.sqrt(rawPts.mage) * 1.4
  };

  const leanKey = DISCIPLINE_TO_XP_KEY[company.personality.disciplineLean];
  weights[leanKey] += 2.2;

  const weightSum = weights.fighter + weights.rogue + weights.mage;
  let fighter = Math.round((jitteredTotal * weights.fighter) / weightSum);
  let rogue = Math.round((jitteredTotal * weights.rogue) / weightSum);
  let mage = Math.max(0, jitteredTotal - fighter - rogue);

  if (outcome === 'DEFEAT') {
    fighter = Math.floor(fighter * 0.5);
    rogue = Math.floor(rogue * 0.5);
    mage = Math.floor(mage * 0.5);
  }

  return { fighter, rogue, mage };
}

function isPureStatPurist(unitId: string): boolean {
  // Deterministic ~35% chance for a Tall ace to embrace a pure-stat Wayfarer off-node build
  let hash = 0;
  for (let i = 0; i < unitId.length; i++) {
    hash = (hash * 31 + unitId.charCodeAt(i)) >>> 0;
  }
  return hash % 100 < 35;
}

/**
 * Assigns each core unit in `coreList` a primary XP lane (`fighter` | `rogue` | `mage`)
 * stably across rounds: units with an established dominant stat claim that lane first,
 * and remaining core units claim unclaimed lanes in `channelOrder`.
 */
function assignCoreDisciplineLanes(
  roster: readonly Unit[],
  coreList: readonly number[],
  channelOrder: readonly (keyof ArchetypePoints)[]
): ReadonlyMap<number, keyof ArchetypePoints> {
  const unitToLane = new Map<number, keyof ArchetypePoints>();
  const claimedLanes = new Set<keyof ArchetypePoints>();

  // Pass 1: Units with an existing strictly dominant stat claim their lane (highest investment wins)
  const withDominant = coreList
    .map((idx) => {
      const pts = roster[idx].progression.archetypePoints;
      const entries: [keyof ArchetypePoints, number][] = [
        ['fighter', pts.fighter],
        ['rogue', pts.rogue],
        ['mage', pts.mage]
      ];
      entries.sort((a, b) => b[1] - a[1]);
      const [topKey, topVal] = entries[0];
      const secondVal = entries[1][1];
      return { idx, topKey, topVal, isStrict: topVal > 0 && topVal > secondVal };
    })
    .filter((item) => item.isStrict)
    .sort((a, b) => b.topVal - a.topVal || a.idx - b.idx);

  for (const item of withDominant) {
    if (!claimedLanes.has(item.topKey)) {
      unitToLane.set(item.idx, item.topKey);
      claimedLanes.add(item.topKey);
    }
  }

  // Pass 2: Assign remaining core units to unclaimed lanes (cycling if coreFocusCount > 3)
  let cycleOffset = 0;
  for (const idx of coreList) {
    if (unitToLane.has(idx)) continue;
    const openLane = channelOrder.find((lane) => !claimedLanes.has(lane));
    if (openLane) {
      unitToLane.set(idx, openLane);
      claimedLanes.add(openLane);
    } else {
      unitToLane.set(idx, channelOrder[cycleOffset % channelOrder.length]);
      cycleOffset += 1;
    }
  }

  return unitToLane;
}

/**
 * Runs a complete pure-TS Headless AI Camp Phase for a Rival Company:
 * 1. Constellation-aware max-dump Harvest XP distribution & iterative ascension (on-node + off-node)
 * 2. Readiness-filling Novice recruiting (never starving Stage Deployment Budget)
 * 3. Combat-ready validated auto-loadouts (authored-class fallback for T5–9 + shard socketing)
 * 4. Stage Deployment Budget squad packing
 */
export function runRivalCampPhase(
  company: RivalCompany,
  options: RivalCampPhaseOptions
): RivalCampResult {
  const safeStage = Math.max(1, Math.floor(options.stage));
  const deploymentBudget = getStageDeploymentBudget(safeStage);
  const rng = options.rng ?? createRng(safeStage * 7919 + company.roster.length * 31);
  const registry = options.registry ?? CLASS_REGISTRY;
  const packageProvider = options.packageProvider ?? getClassPackage;
  const abilityProvider = options.abilityProvider ?? getAbilityById;
  const tuning = resolveRivalCampTuning(company.personality.rosterStyle, options.tuning);

  const campLog: string[] = [];
  let roster: Unit[] = company.roster.map((u) => u);
  let ascensions = 0;
  let offNodeAscensions = 0;
  let recruitsAdded = 0;
  const xpAllocated = { fighter: 0, rogue: 0, mage: 0 };

  const leanXpKey = DISCIPLINE_TO_XP_KEY[company.personality.disciplineLean];
  const channelOrder: (keyof ArchetypePoints)[] = [
    leanXpKey,
    ...(['fighter', 'rogue', 'mage'] as const).filter((k) => k !== leanXpKey)
  ];

  const tryAscendUnitAtIndex = (unitIdx: number, archKey: keyof ArchetypePoints): boolean => {
    const unit = roster[unitIdx];
    const level = unit.progression.currentLevel;
    if (level >= MAX_LEVEL) return false;
    const threshold = LEVEL_XP_THRESHOLDS[level] ?? 5;
    const have = unit.progression.accumulatedXp?.[archKey] ?? 0;
    if (have < threshold) return false;

    const archetype = XP_KEY_TO_ARCHETYPE[archKey];
    const nextPoints: ArchetypePoints = {
      ...unit.progression.archetypePoints,
      [archKey]: unit.progression.archetypePoints[archKey] + 1
    };
    const nextLevel = level + 1;
    const nextClass = registry.getClassAtCoord(nextPoints);
    const isOnNode = Boolean(nextClass && nextClass.totalPoints === nextLevel);

    let advanceOptions: AllocateCampArchetypeOptions | undefined;
    if (!isOnNode) {
      advanceOptions = selectOffNodeOptions(
        unit,
        archetype,
        nextPoints,
        nextLevel,
        tuning,
        rng,
        packageProvider,
        abilityProvider
      );
    }

    const ascended = advanceUnitArchetypeLevel(unit, archetype, advanceOptions, registry);
    roster[unitIdx] = ascended;
    ascensions += 1;

    const disciplineLabel = XP_KEY_TO_DISCIPLINE[archKey];
    if (isOnNode && nextClass) {
      const authoredNote = packageProvider(nextClass.id) ? '' : ' (T5-9 constellation unlock)';
      campLog.push(
        `Ascended ${ascended.name} -> Lv.${ascended.progression.currentLevel} (${disciplineLabel}): unlocked ${nextClass.name}${authoredNote}`
      );
    } else {
      offNodeAscensions += 1;
      const rewardNote = advanceOptions?.earnedShardId
        ? `shard ${advanceOptions.earnedShardId}`
        : `ability ${advanceOptions?.unlockedAbilityId ?? 'none'}`;
      campLog.push(
        `Ascended ${ascended.name} -> Lv.${ascended.progression.currentLevel} (${disciplineLabel}): off-node ${advanceOptions?.attunementId ?? 'attunement'} + ${rewardNote}`
      );
    }

    return true;
  };

  // Step 1 & 2: Constellation-aware Max-Dump Harvest XP + Iterative Ascension
  for (const archKey of channelOrder) {
    let remaining = Math.max(0, Math.floor(options.earnedPartyXp[archKey] ?? 0));
    if (remaining <= 0) continue;

    let guard = 0;
    const maxIterations = Math.max(32, roster.length * MAX_LEVEL * 2);

    while (remaining > 0 && guard < maxIterations) {
      guard += 1;
      const eligibleIndices: number[] = [];
      for (let i = 0; i < roster.length; i++) {
        if (roster[i].progression.currentLevel < MAX_LEVEL) {
          eligibleIndices.push(i);
        }
      }
      if (eligibleIndices.length === 0) {
        campLog.push(
          `Ignored ${remaining} excess ${XP_KEY_TO_DISCIPLINE[archKey]} XP (all roster units at Lv.${MAX_LEVEL})`
        );
        break;
      }

      const companyUnlocked = getCompanyUnlockedClasses(roster);
      const classHolderCounts = new Map<string, number>();
      for (const u of roster) {
        for (const cid of u.progression.constellation) {
          classHolderCounts.set(cid, (classHolderCounts.get(cid) ?? 0) + 1);
        }
      }

      // Core focus set: top `coreFocusCount` non-capped units by level & total XP
      const coreList = [...eligibleIndices]
        .sort((a, b) => {
          const ua = roster[a];
          const ub = roster[b];
          const xpA =
            (ua.progression.accumulatedXp?.fighter ?? 0) +
            (ua.progression.accumulatedXp?.rogue ?? 0) +
            (ua.progression.accumulatedXp?.mage ?? 0);
          const xpB =
            (ub.progression.accumulatedXp?.fighter ?? 0) +
            (ub.progression.accumulatedXp?.rogue ?? 0) +
            (ub.progression.accumulatedXp?.mage ?? 0);
          return ub.progression.currentLevel - ua.progression.currentLevel || xpB - xpA || a - b;
        })
        .slice(0, tuning.coreFocusCount);
      const coreIndices = new Set(coreList);
      const coreLanes =
        company.personality.rosterStyle === 'TALL'
          ? assignCoreDisciplineLanes(roster, coreList, channelOrder)
          : undefined;

      let bestIdx = eligibleIndices[0];
      let bestScore = Number.NEGATIVE_INFINITY;
      let bestNeeded = 0;

      for (const idx of eligibleIndices) {
        const unit = roster[idx];
        const level = unit.progression.currentLevel;
        const threshold = LEVEL_XP_THRESHOLDS[level] ?? 5;
        const have = unit.progression.accumulatedXp?.[archKey] ?? 0;
        const needed = Math.max(0, threshold - have);
        const canCross = needed <= remaining;

        const nextPoints: ArchetypePoints = {
          ...unit.progression.archetypePoints,
          [archKey]: unit.progression.archetypePoints[archKey] + 1
        };
        const nextClass = registry.getClassAtCoord(nextPoints);
        const unlocksClass = Boolean(nextClass && nextClass.totalPoints === level + 1);
        const unlocksNewCompanyClass = Boolean(
          unlocksClass && nextClass && !companyUnlocked.has(nextClass.id)
        );
        const unlocksAuthoredClass = Boolean(
          unlocksClass && nextClass && packageProvider(nextClass.id)
        );

        let score = 0;
        const inCore = coreIndices.has(idx);
        const existingArchPts = unit.progression.archetypePoints[archKey];

        if (company.personality.rosterStyle === 'TALL') {
          const ownedLane = coreLanes?.get(idx);
          if (inCore && ownedLane === archKey) {
            // Primary lane owner for this XP channel: concentrate XP here cleanly.
            // If this non-purist ace is at a pure-stat off-node cliff (e.g. Sorcerer 0/0/2)
            // and an off-lane step unlocks a real catalog class, soften own-lane priority slightly
            // so it can take an on-node splash into Tier 3–9 rather than always going pure off-node.
            const purist = isPureStatPurist(unit.id);
            const hasOffLaneClass =
              !unlocksClass &&
              !purist &&
              (['fighter', 'rogue', 'mage'] as const).some((other) => {
                if (other === archKey) return false;
                const altPts: ArchetypePoints = {
                  ...unit.progression.archetypePoints,
                  [other]: unit.progression.archetypePoints[other] + 1
                };
                const altCls = registry.getClassAtCoord(altPts);
                return Boolean(altCls && altCls.totalPoints === level + 1);
              });

            score += hasOffLaneClass ? 68 : 95;
            score += level * 6;
            score += canCross ? 24 : 0;
            score += existingArchPts * 2.5;
            score += Math.max(0, 30 - needed) * 0.6;
          } else if (inCore && ownedLane && ownedLane !== archKey) {
            // Another core ace owns a different discipline.
            // Purist aces never take off-lane splashes (staying pure-stat Wayfarer builds).
            // Non-purist aces sitting on an off-node cliff on their own lane CAN splash into
            // a real next-tier class (beating the lane owner so they actually climb Tier 3–9!),
            // while never hoarding random off-stat XP when their own lane is already on-node.
            const ownLaneNextPts: ArchetypePoints = {
              ...unit.progression.archetypePoints,
              [ownedLane]: unit.progression.archetypePoints[ownedLane] + 1
            };
            const ownLaneClass = registry.getClassAtCoord(ownLaneNextPts);
            const ownLaneIsOffNode = !(ownLaneClass && ownLaneClass.totalPoints === level + 1);

            if (unlocksClass && ownLaneIsOffNode && !isPureStatPurist(unit.id)) {
              score +=
                (canCross ? 145 : 108) +
                level * 4 +
                (unlocksNewCompanyClass ? 16 : 0) +
                (unlocksAuthoredClass ? 8 : 0);
            } else {
              score -= 60;
            }
          } else {
            // Bench / filler unit outside core focus set
            score -= 30;
            score += canCross ? 10 : 0;
          }
        } else if (company.personality.rosterStyle === 'WIDE') {
          score += (MAX_LEVEL - level) * 8;
          if (level <= 3) score += 10;
          if (unlocksNewCompanyClass) {
            // Strongly prioritize unlocking brand-new classes (even when banking partial XP)
            // so WIDE explores broad Tier 1–4 branches instead of cloning duplicates.
            score += tuning.constellationBias * 14;
            score += canCross ? 36 : 18;
          } else if (unlocksClass && nextClass) {
            const holders = classHolderCounts.get(nextClass.id) ?? 0;
            const isSecondBaseBranch = nextClass.totalPoints === 1 && holders < 2;
            score += canCross ? (isSecondBaseBranch ? 20 : 8) : 0;
            score -= isSecondBaseBranch ? 6 : 18 + Math.min(3, holders) * 14;
          } else {
            // Off-node step: allow gradual progress when no on-node class is better,
            // but penalize pushing pure-branch units further off-node over new class unlocks.
            score += canCross ? 18 : 0;
            score -= 12;
          }
          if (level === 0 && archKey === leanXpKey) {
            score += 6;
          }
          score += Math.max(0, 20 - needed) * 0.5;
        } else {
          // BALANCED: greedy threshold completion across a cohesive mixed squad,
          // rewarding banked XP continuity and discouraging cloning duplicate classes
          score += canCross ? 36 : 0;
          score += Math.max(0, 45 - needed);
          score += have * 1.5;
          score += inCore ? 16 : 0;
          score += existingArchPts * 1.5;
          if (unlocksClass && !unlocksNewCompanyClass) {
            score -= 14;
          }
        }

        // Constellation unlock awareness
        if (unlocksClass) score += tuning.constellationBias * 3;
        if (unlocksNewCompanyClass) score += tuning.constellationBias * 4;
        if (unlocksAuthoredClass) score += tuning.constellationBias * 1.5;

        // Mild discipline lean tie-breaker
        if (archKey === leanXpKey) {
          score += tuning.disciplineLeanWeight * 2;
        }
        if (getDominantXpKey(unit.progression.archetypePoints, leanXpKey) === archKey) {
          score += tuning.disciplineLeanWeight * 1.5;
        }

        // Deterministic tie-breaker
        score -= idx * 0.001;

        if (score > bestScore) {
          bestScore = score;
          bestIdx = idx;
          bestNeeded = needed;
        }
      }

      if (bestNeeded === 0) {
        const ascended = tryAscendUnitAtIndex(bestIdx, archKey);
        if (!ascended) break;
        continue;
      }

      const grant = Math.min(remaining, bestNeeded);
      const targetUnit = roster[bestIdx];
      const prevXp = targetUnit.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
      roster[bestIdx] = {
        ...targetUnit,
        progression: {
          ...targetUnit.progression,
          accumulatedXp: {
            ...prevXp,
            [archKey]: prevXp[archKey] + grant
          }
        }
      };
      remaining -= grant;
      xpAllocated[archKey] += grant;

      campLog.push(
        `Dumped ${grant} ${XP_KEY_TO_DISCIPLINE[archKey]} XP -> ${targetUnit.name} (Lv.${targetUnit.progression.currentLevel})`
      );

      tryAscendUnitAtIndex(bestIdx, archKey);
    }
  }

  // Sweep any unit that entered Camp already at/above threshold in another archetype
  for (let i = 0; i < roster.length; i++) {
    let ascended = true;
    let sweepGuard = 0;
    while (ascended && sweepGuard < MAX_LEVEL) {
      sweepGuard += 1;
      ascended = false;
      for (const archKey of channelOrder) {
        if (tryAscendUnitAtIndex(i, archKey)) {
          ascended = true;
          break;
        }
      }
    }
  }

  // Step 3: Readiness-Filling Novice Recruiting (never starves Stage Deployment Budget)
  let nextSeq = getNextUnitSequenceNumber(company.id, roster);
  const usedNames = new Set(roster.map((u) => u.name));

  while (roster.length < tuning.maxRosterCap) {
    const tentativeIds = packRivalActiveSquad(
      roster,
      deploymentBudget,
      company.personality.rosterStyle,
      company.personality.disciplineLean
    );
    const tentativeSet = new Set(tentativeIds);
    const tentativeThreat = computeSquadThreat(roster.filter((u) => tentativeSet.has(u.id)));
    const unusedBudget = deploymentBudget - tentativeThreat;

    if (unusedBudget < BASE_RECRUIT_THREAT) {
      break;
    }

    const recruitId = `${company.id}-unit-${nextSeq}`;
    nextSeq += 1;
    const recruit = generateProceduralRecruit(recruitId, rng, usedNames, undefined, null);
    roster.push(recruit);
    recruitsAdded += 1;
    campLog.push(
      `Recruited Novice ${recruit.name} to fill ${unusedBudget} unused Readiness (budget ${deploymentBudget})`
    );
  }

  // Step 4: Combat-Ready Validated Auto-Loadout + Shard Socketing
  roster = roster.map((unit) => {
    const prevActive = unit.loadout.activeClassId;
    const equipped = buildAutoUnitLoadout(
      unit,
      company.personality.disciplineLean,
      packageProvider,
      abilityProvider
    );
    if (equipped.loadout.activeClassId !== prevActive) {
      const className =
        CLASSES_BY_ID[equipped.loadout.activeClassId]?.name ?? equipped.loadout.activeClassId;
      campLog.push(`Equipped ${equipped.name} as ${className}`);
    }
    return equipped;
  });

  // Step 5: Final Stage Deployment Budget Squad Packing
  const activeSquadIds = packRivalActiveSquad(
    roster,
    deploymentBudget,
    company.personality.rosterStyle,
    company.personality.disciplineLean
  );
  const activeSet = new Set(activeSquadIds);
  const activeSquadThreat = computeSquadThreat(roster.filter((u) => activeSet.has(u.id)));
  const maxUnitLevel = roster.reduce(
    (max, u) => Math.max(max, u.progression.currentLevel),
    0
  );
  const unlockedClassCount = getCompanyUnlockedClasses(roster).size;

  campLog.push(
    `Packed ${activeSquadIds.length}/${roster.length} active units (${activeSquadThreat}/${deploymentBudget} Readiness)`
  );

  const updatedCompany: RivalCompany = {
    ...company,
    roster,
    activeSquadIds
  };

  return {
    company: updatedCompany,
    campLog,
    summary: {
      stage: safeStage,
      deploymentBudget,
      activeSquadThreat,
      activeSquadCount: activeSquadIds.length,
      rosterCount: roster.length,
      ascensions,
      offNodeAscensions,
      recruitsAdded,
      xpAllocated,
      maxUnitLevel,
      unlockedClassCount
    }
  };
}
