import { Unit } from '../types/unit';
import { Archetype, ArchetypePoints, UnitProgression } from '../types/class';
import { UnitLoadout } from '../types/loadout';
import { InBattleXp } from '../combat/types';
import { LEVEL_XP_THRESHOLDS } from '../config/balance';
import { computeDerivedVitals } from '../units/vitals';
import { validateUnitLoadout, pruneIncompatibleSlotAugments } from '../units/loadout';
import { advanceArchetypeLevel, MAX_LEVEL } from '../progression/pyramid';
import { applyWayfarerAttunement, WayfarerAttunementId } from '../progression/harmonization';
import { Ability } from '../types/ability';
import { ClassPackage } from '../types/classPackage';
import { ClassRegistry } from '../progression/registry';
import { CLASS_REGISTRY } from '../../data/classes';
import { getClassPackage, getAbilityById } from '../../data/packages';
import { CampaignState } from './types';
import { EncounterDefinition } from '../combat/encounter';
import { getDeploymentZones, placeSquadTactically } from './encounterGenerator';
import { generatePyramidEncounter } from './pyramidEncounter';
import { generateProceduralRecruit } from './campaignFactory';
import {
  derivePyramidEncounterSeed,
  getNextChallengeStarRank,
  isTriangleReachable,
  isTriangleRivalLocked,
  recordStarClaim
} from './pyramidBoard';
import { planRivalRoundIntents } from './rivalIntent';

export interface CampaignBattleResult {
  readonly encounterId: string;
  readonly encounterName: string;
  readonly outcome: 'VICTORY' | 'DEFEAT';
  readonly unitXpGains: Record<string, InBattleXp>;
}

/**
 * Reconciles campaign state following a victorious battle:
 * - Restores all squad members to full HP
 * - Credits in-battle XP directly into each unit's accumulatedXp
 * - Records a basic 1★ player claim if the staged triangle is 0★ Dormant
 * - Clears stagedTriangleId and currentEncounter for explicit next-ground selection
 * - Increments stage index by 1
 * - Records victory in campaign history
 */
export function resolveCampaignVictory(
  state: CampaignState,
  result: CampaignBattleResult
): CampaignState {
  const updatedRoster = state.roster.map((unit) => {
    const gains = result.unitXpGains[unit.id];
    const currentXp = unit.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
    const updatedXp: ArchetypePoints = {
      fighter: currentXp.fighter + (gains?.fighter ?? 0),
      rogue: currentXp.rogue + (gains?.rogue ?? 0),
      mage: currentXp.mage + (gains?.mage ?? 0)
    };

    return {
      ...unit,
      progression: {
        ...unit.progression,
        accumulatedXp: updatedXp
      }
    };
  });

  const nextStage = state.stage + 1;
  const nextSeed = state.currentSeed + 1;
  const claimedBoard = recordStarClaim(
    state.pyramidBoard,
    state.pyramidBoard.stagedTriangleId,
    'player',
    state.stage
  );
  const nextRivalIntents = planRivalRoundIntents(
    claimedBoard,
    state.rivalCompanies,
    nextStage,
    nextSeed
  );
  const updatedBoard = {
    ...claimedBoard,
    rivalIntents: nextRivalIntents
  };

  const now = Date.now();

  return {
    ...state,
    stage: nextStage,
    roster: updatedRoster,
    updatedAt: now,
    currentSeed: nextSeed,
    currentEncounter: undefined,
    pyramidBoard: updatedBoard,
    history: {
      victories: state.history.victories + 1,
      defeats: state.history.defeats,
      records: [
        ...state.history.records,
        {
          stage: state.stage,
          outcome: 'VICTORY',
          encounterId: result.encounterId,
          encounterName: result.encounterName,
          timestamp: now
        }
      ]
    }
  };
}

/**
 * Calculates the retained party XP pool based on battle outcome:
 * - Victory: 100% of earned pool
 * - Defeat: 50% of earned pool (Math.floor(x * 0.5))
 */
export function calculateRetainedPartyXp(
  pool: InBattleXp,
  outcome: 'VICTORY' | 'DEFEAT'
): InBattleXp {
  if (outcome === 'VICTORY') {
    return { ...pool };
  }
  return {
    fighter: Math.floor((pool.fighter ?? 0) * 0.5),
    rogue: Math.floor((pool.rogue ?? 0) * 0.5),
    mage: Math.floor((pool.mage ?? 0) * 0.5)
  };
}

/**
 * Reconciles campaign state following a battle defeat:
 * - Restores all squad members to full HP
 * - Credits player-allocated shares from the 50% retained party XP pool into each unit's accumulatedXp
 * - Preserves stage index and current encounter for retry or reroll
 * - Records defeat in campaign history
 */
export function resolveCampaignDefeat(
  state: CampaignState,
  result: CampaignBattleResult
): CampaignState {
  const updatedRoster = state.roster.map((unit) => {
    const gains = result.unitXpGains?.[unit.id];
    if (!gains) return unit;
    const currentXp = unit.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
    const updatedXp: ArchetypePoints = {
      fighter: currentXp.fighter + (gains.fighter ?? 0),
      rogue: currentXp.rogue + (gains.rogue ?? 0),
      mage: currentXp.mage + (gains.mage ?? 0)
    };

    return {
      ...unit,
      progression: {
        ...unit.progression,
        accumulatedXp: updatedXp
      }
    };
  });

  const now = Date.now();

  return {
    ...state,
    roster: updatedRoster,
    updatedAt: now,
    history: {
      victories: state.history.victories,
      defeats: state.history.defeats + 1,
      records: [
        ...state.history.records,
        {
          stage: state.stage,
          outcome: 'DEFEAT',
          encounterId: result.encounterId,
          encounterName: result.encounterName,
          timestamp: now
        }
      ]
    }
  };
}

/**
 * Synchronizes player units in an EncounterDefinition with their current live roster state.
 */
export function syncEncounterPlayerUnits(
  encounter: EncounterDefinition,
  roster: readonly Unit[]
): EncounterDefinition {
  const rosterMap = new Map(roster.map((u) => [u.id, u]));
  const updatedUnits = encounter.units.map((placed) => {
    if (placed.unit.faction !== 'PLAYER') {
      return placed;
    }
    const liveUnit = rosterMap.get(placed.unit.id);
    if (!liveUnit) return placed;
    return {
      ...placed,
      unit: { ...liveUnit, faction: 'PLAYER' as const }
    };
  });

  return {
    ...encounter,
    units: updatedUnits
  };
}

export interface AllocateCampArchetypeOptions {
  readonly attunementId?: WayfarerAttunementId;
  readonly unlockedAbilityId?: string;
  readonly earnedShardId?: string;
}

/**
 * Pure unit-level archetype ascension helper shared by Player Camp and Rival AI Camp:
 * - Deducts threshold cost strictly from the chosen archetype's accumulated XP
 * - Retains all excess XP and non-chosen archetype XP
 * - Increments level, unlocks new class node (or off-node milestone), and recalculates derived vitals
 * - Applies any chosen Wayfarer Attunement bonuses and adds earned shards to loadout
 */
export function advanceUnitArchetypeLevel(
  unit: Unit,
  archetype: Archetype,
  options?: AllocateCampArchetypeOptions,
  registry: ClassRegistry = CLASS_REGISTRY
): Unit {
  const currentLevel = unit.progression.currentLevel;

  if (currentLevel >= MAX_LEVEL) {
    throw new Error(`Unit ${unit.id} has already reached the maximum level cap of ${MAX_LEVEL}.`);
  }

  const threshold = LEVEL_XP_THRESHOLDS[currentLevel] ?? 5;
  const currentXp = unit.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
  const archKey = archetype.toLowerCase() as keyof ArchetypePoints;

  if (currentXp[archKey] < threshold) {
    throw new Error(
      `Unit ${unit.id} does not have enough ${archetype} XP to level up (${currentXp[archKey]} < ${threshold}).`
    );
  }

  const advancedProg = advanceArchetypeLevel(unit.progression, archetype, registry, {
    attunementId: options?.attunementId,
    unlockedAbilityId: options?.unlockedAbilityId,
    earnedShardId: options?.earnedShardId
  });

  const updatedAccumulatedXp: ArchetypePoints = {
    ...currentXp,
    [archKey]: currentXp[archKey] - threshold
  };

  const finalProgression: UnitProgression = {
    ...advancedProg,
    accumulatedXp: updatedAccumulatedXp
  };

  const attrKey = archKey === 'fighter' ? 'force' : archKey === 'rogue' ? 'finesse' : 'focus';
  const updatedAttributes = {
    ...unit.baseAttributes,
    [attrKey]: unit.baseAttributes[attrKey] + 1
  };

  let updatedVitals = computeDerivedVitals(updatedAttributes, finalProgression.currentLevel);
  if (finalProgression.earnedAttunements) {
    for (const attunementId of finalProgression.earnedAttunements) {
      updatedVitals = applyWayfarerAttunement(updatedVitals, attunementId as WayfarerAttunementId);
    }
  }

  let updatedLoadout = unit.loadout;
  if (options?.earnedShardId) {
    const existingShards = unit.loadout?.earnedShards ?? [];
    updatedLoadout = {
      ...unit.loadout,
      earnedShards: [...existingShards, options.earnedShardId]
    };
  }

  return {
    ...unit,
    progression: finalProgression,
    baseAttributes: updatedAttributes,
    effectiveVitals: updatedVitals,
    loadout: updatedLoadout
  };
}

/**
 * Levels up a unit in Camp by spending threshold XP on the chosen archetype:
 * - Deducts threshold cost strictly from the chosen archetype's accumulated XP
 * - Retains all excess XP and non-chosen archetype XP
 * - Increments level, unlocks new class node, and recalculates derived vitals
 * - Applies any chosen Wayfarer Attunement bonuses and adds earned shards to loadout
 */
export function allocateCampArchetypePoint(
  state: CampaignState,
  unitId: string,
  archetype: Archetype,
  optionsOrRegistry?: AllocateCampArchetypeOptions | ClassRegistry,
  maybeRegistry?: ClassRegistry
): CampaignState {
  let options: AllocateCampArchetypeOptions | undefined;
  let registry: ClassRegistry = CLASS_REGISTRY;

  if (optionsOrRegistry && 'getClassAtCoord' in optionsOrRegistry) {
    registry = optionsOrRegistry as ClassRegistry;
  } else if (optionsOrRegistry) {
    options = optionsOrRegistry as AllocateCampArchetypeOptions;
    if (maybeRegistry) {
      registry = maybeRegistry;
    }
  }

  const unit = state.roster.find((u) => u.id === unitId);
  if (!unit) {
    throw new Error(`Unit ${unitId} not found in campaign roster.`);
  }

  const updatedUnit = advanceUnitArchetypeLevel(unit, archetype, options, registry);
  const updatedRoster = state.roster.map((u) => (u.id === unitId ? updatedUnit : u));
  const updatedEncounter = state.currentEncounter
    ? syncEncounterPlayerUnits(state.currentEncounter, updatedRoster)
    : undefined;

  return {
    ...state,
    roster: updatedRoster,
    currentEncounter: updatedEncounter,
    updatedAt: Date.now()
  };
}

/**
 * Pure unit-level validated loadout application helper shared by Player Camp and Rival AI Camp.
 */
export function applyValidatedUnitLoadout(
  unit: Unit,
  loadout: UnitLoadout,
  packageProvider: (classId: string) => ClassPackage | undefined = getClassPackage,
  abilityProvider: (abilityId: string) => Ability | undefined = getAbilityById
): Unit {
  const providers = { getPackage: packageProvider, getAbility: abilityProvider };
  const normalizedLoadout: UnitLoadout = loadout.slotAugments
    ? {
        ...loadout,
        slotAugments: pruneIncompatibleSlotAugments(unit, loadout, providers).slotAugments
      }
    : loadout;

  const validation = validateUnitLoadout(unit, normalizedLoadout, providers);
  if (!validation.valid) {
    throw new Error(`Invalid loadout for unit ${unit.id}: ${validation.reason}`);
  }

  return {
    ...unit,
    loadout: { ...normalizedLoadout }
  };
}

/**
 * Updates a unit's active class and wildcard slots in Camp after validating against constellation.
 */
export function updateCampUnitLoadout(
  state: CampaignState,
  unitId: string,
  loadout: UnitLoadout,
  packageProvider: (classId: string) => ClassPackage | undefined = getClassPackage,
  abilityProvider: (abilityId: string) => Ability | undefined = getAbilityById
): CampaignState {
  const unit = state.roster.find((u) => u.id === unitId);
  if (!unit) {
    throw new Error(`Unit ${unitId} not found in campaign roster.`);
  }

  const updatedUnit = applyValidatedUnitLoadout(unit, loadout, packageProvider, abilityProvider);
  const updatedRoster = state.roster.map((u) => (u.id === unitId ? updatedUnit : u));
  const updatedEncounter = state.currentEncounter
    ? syncEncounterPlayerUnits(state.currentEncounter, updatedRoster)
    : undefined;

  return {
    ...state,
    roster: updatedRoster,
    currentEncounter: updatedEncounter,
    updatedAt: Date.now()
  };
}

/**
 * Synchronizes the placed player units in an EncounterDefinition with a newly selected active squad,
 * preserving existing enemy hostiles, arena radius, and terrain overrides.
 */
export function syncEncounterActiveSquad(
  encounter: EncounterDefinition,
  activeSquad: readonly Unit[]
): EncounterDefinition {
  const radius = encounter.arenaRadius ?? 3;
  const { playerCoords } = getDeploymentZones(radius);
  const enemyUnits = encounter.units.filter((p) => p.unit.faction !== 'PLAYER');

  const playerUnits = placeSquadTactically(
    activeSquad,
    playerCoords,
    encounter.tileOverrides ?? [],
    'PLAYER',
    radius
  );

  return {
    ...encounter,
    units: [...enemyUnits, ...playerUnits]
  };
}

/**
 * Reconfigures the active squad combat deployment within the stage deployment point budget.
 */
export function setCampActiveSquad(
  state: CampaignState,
  squadUnitIds: readonly string[]
): CampaignState {
  if (squadUnitIds.length === 0) {
    throw new Error('Active squad must contain at least 1 unit.');
  }

  for (const id of squadUnitIds) {
    if (!state.roster.some((u) => u.id === id)) {
      throw new Error(`Unit ${id} does not exist in campaign roster.`);
    }
  }

  const activeSquad = state.roster.filter((u) => squadUnitIds.includes(u.id));
  const updatedEncounter = state.currentEncounter
    ? syncEncounterActiveSquad(state.currentEncounter, activeSquad)
    : undefined;

  return {
    ...state,
    activeSquadIds: [...squadUnitIds],
    currentEncounter: updatedEncounter,
    updatedAt: Date.now()
  };
}


/**
 * Stages an open, reachable Living Pyramid triangle for the upcoming bout and
 * deterministically generates its stage encounter from (currentSeed, stage, triangleId).
 */
export function stagePyramidTriangle(
  state: CampaignState,
  triangleId: string
): CampaignState {
  if (!isTriangleReachable(state.pyramidBoard, state.roster, triangleId)) {
    throw new Error(
      `Triangle "${triangleId}" is not currently open and reachable on the Living Pyramid.`
    );
  }

  if (isTriangleRivalLocked(state.pyramidBoard, triangleId)) {
    throw new Error(
      `Triangle "${triangleId}" is locked out by a Rival-vs-Rival bout this round.`
    );
  }

  const tile = state.pyramidBoard.tiles[triangleId] ?? { claims: [] };
  const challengeStarRank = getNextChallengeStarRank(tile);
  if (challengeStarRank === null) {
    throw new Error(
      `Triangle "${triangleId}" is permanently locked as a 3★ Ascendant Sanctuary.`
    );
  }

  const encounterSeed = derivePyramidEncounterSeed(
    state.currentSeed,
    state.stage,
    triangleId
  );
  const activeSquad = state.roster.filter((u) => state.activeSquadIds.includes(u.id));
  const encounter = generatePyramidEncounter(
    state.stage,
    triangleId,
    activeSquad,
    encounterSeed,
    { challengeStarRank }
  );

  return {
    ...state,
    pyramidBoard: {
      ...state.pyramidBoard,
      stagedTriangleId: triangleId
    },
    currentEncounter: encounter,
    updatedAt: Date.now()
  };
}

/**
 * Recruits a fresh Level-0 Novice into the campaign roster.
 */
export function recruitNovice(
  state: CampaignState,
  options?: { readonly rng?: () => number }
): CampaignState {
  const rng = options?.rng ?? Math.random;
  const nextId = `${state.id}-unit-${state.roster.length + 1}`;
  const usedNames = new Set(state.roster.map((u) => u.name));
  const newRecruit = generateProceduralRecruit(nextId, rng, usedNames);

  return {
    ...state,
    roster: [...state.roster, newRecruit],
    updatedAt: Date.now()
  };
}
