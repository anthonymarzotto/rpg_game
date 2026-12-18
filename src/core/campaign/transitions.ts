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
import { CampaignHistory, CampaignState } from './types';
import { EncounterDefinition } from '../combat/encounter';
import { getDeploymentZones, placeSquadTactically } from './encounterGenerator';
import { generatePyramidEncounter } from './pyramidEncounter';
import { generateProceduralRecruit } from './campaignFactory';
import {
  PyramidBoardState,
  PyramidChallengeStarRank,
  derivePyramidEncounterSeed,
  getNextChallengeStarRank,
  getTileOwner,
  getTriangleRivalIntentIds,
  isTriangleReachable,
  isTriangleRivalLocked,
  recordStarClaim
} from './pyramidBoard';
import { planRivalRoundIntents } from './rivalIntent';
import { RivalCompany } from './rivalCompany';
import {
  HeadToHeadLedger,
  computeCampaignStandings,
  extractStandingsRankMap,
  getStarRankLeaguePoints,
  recordHeadToHeadResult
} from './leagueScoring';
import { evaluateConjunctionEnd } from './conjunction';
import {
  OffscreenBoutDescriptor,
  OffscreenBoutOutcome,
  buildRivalFaceOffEncounter,
  finalizeOffscreenRivalCampPhases,
  planOffscreenRivalBouts,
  resolveSingleOffscreenBout
} from './rivalBoutResolver';

export interface CampaignBattleResult {
  readonly encounterId: string;
  readonly encounterName: string;
  readonly outcome: 'VICTORY' | 'DEFEAT';
  readonly unitXpGains: Record<string, InBattleXp>;
  /** Real enemy-faction combat XP extracted from CombatState for live Rival Face-Offs */
  readonly rivalEnemyXp?: InBattleXp;
}

export interface PlayerBoutRecap {
  readonly round: number;
  readonly outcome: 'VICTORY' | 'DEFEAT';
  readonly triangleId: string | null;
  readonly starRank: PyramidChallengeStarRank | null;
  readonly isFaceOff: boolean;
  readonly rivalId: string | null;
  readonly rivalName: string | null;
  readonly winnerId: string | null;
  readonly winnerName: string;
  readonly playerLpAwarded: number;
  readonly rivalLpAwarded: number;
  readonly lockedSanctuary: boolean;
  readonly flippedPreviousOwnerId: string | null;
}

export interface PendingRoundResolution {
  readonly round: number;
  readonly nextRound: number;
  readonly roundSeed: number;
  readonly nextSeed: number;
  readonly previousRankByCompanyId: Readonly<Record<string, number>>;
  readonly playerBoutRecap: PlayerBoutRecap;
  readonly board: PyramidBoardState;
  readonly rivalCompanies: readonly RivalCompany[];
  readonly h2hLedger: HeadToHeadLedger;
  readonly roster: readonly Unit[];
  readonly history: CampaignHistory;
  readonly leaguePoints: number;
  readonly earnedXpByRivalId: Readonly<Record<string, InBattleXp>>;
  readonly offscreenDescriptors: readonly OffscreenBoutDescriptor[];
  readonly baseCampaign: CampaignState;
}

const ZERO_XP: InBattleXp = Object.freeze({ fighter: 0, rogue: 0, mage: 0 });

/**
 * Applies the player's completed bout outcome (Guardian or Rival Face-Off) and plans
 * the remaining off-screen rival bouts for the round without yet executing them.
 * Used by both the frame-stepped RoundResultsModal and synchronous campaign resolvers.
 */
export function beginCampaignRoundResolution(
  state: CampaignState,
  result: CampaignBattleResult
): PendingRoundResolution {
  const previousRankByCompanyId = extractStandingsRankMap(computeCampaignStandings(state));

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
  const isVictory = result.outcome === 'VICTORY';
  const updatedHistory: CampaignHistory = {
    victories: state.history.victories + (isVictory ? 1 : 0),
    defeats: state.history.defeats + (isVictory ? 0 : 1),
    records: [
      ...state.history.records,
      {
        stage: state.stage,
        outcome: result.outcome,
        encounterId: result.encounterId,
        encounterName: result.encounterName,
        timestamp: now
      }
    ]
  };

  const stagedTriangleId =
    state.pyramidBoard.stagedTriangleId ?? state.currentEncounter?.pyramidContext?.triangleId ?? null;
  const stagedTile = stagedTriangleId
    ? state.pyramidBoard.tiles[stagedTriangleId] ?? { claims: [] }
    : null;
  const starRank: PyramidChallengeStarRank | null =
    state.currentEncounter?.pyramidContext?.starRank ??
    (stagedTile ? getNextChallengeStarRank(stagedTile) : null);
  const previousOwnerId = stagedTile ? getTileOwner(stagedTile) : null;

  let faceOffRivalId: string | null =
    state.currentEncounter?.pyramidContext?.rivalCompanyId ?? null;
  if (!faceOffRivalId && stagedTriangleId) {
    const intentIds = getTriangleRivalIntentIds(state.pyramidBoard, stagedTriangleId);
    if (intentIds.length === 1) {
      faceOffRivalId = intentIds[0];
    }
  }
  const faceOffRival = faceOffRivalId
    ? state.rivalCompanies.find((r) => r.id === faceOffRivalId) ?? null
    : null;
  const isFaceOff = Boolean(faceOffRival);

  let board: PyramidBoardState = state.pyramidBoard;
  let rivalCompanies: readonly RivalCompany[] = state.rivalCompanies;
  let h2hLedger: HeadToHeadLedger = state.h2hLedger;
  let leaguePoints = state.leaguePoints;
  let playerLpAwarded = 0;
  let rivalLpAwarded = 0;
  let lockedSanctuary = false;
  const earnedXpByRivalId: Record<string, InBattleXp> = {};

  if (isVictory) {
    if (stagedTriangleId && starRank !== null) {
      board = {
        ...recordStarClaim(board, stagedTriangleId, 'player', state.stage),
        stagedTriangleId: null
      };
      playerLpAwarded = getStarRankLeaguePoints(starRank);
      leaguePoints += playerLpAwarded;
      lockedSanctuary = starRank === 3;
    }

    if (faceOffRival) {
      h2hLedger = recordHeadToHeadResult(h2hLedger, 'player', faceOffRival.id);
      rivalCompanies = rivalCompanies.map((company) => {
        if (company.id !== faceOffRival.id) return company;
        return {
          ...company,
          record: {
            victories: company.record.victories,
            defeats: company.record.defeats + 1
          }
        };
      });
      earnedXpByRivalId[faceOffRival.id] = calculateRetainedPartyXp(
        result.rivalEnemyXp ?? ZERO_XP,
        'DEFEAT'
      );
    }
  } else {
    // DEFEAT
    if (faceOffRival) {
      if (stagedTriangleId && starRank !== null) {
        board = {
          ...recordStarClaim(board, stagedTriangleId, faceOffRival.id, state.stage),
          stagedTriangleId: null
        };
        rivalLpAwarded = getStarRankLeaguePoints(starRank);
        lockedSanctuary = starRank === 3;
      }
      h2hLedger = recordHeadToHeadResult(h2hLedger, faceOffRival.id, 'player');
      rivalCompanies = rivalCompanies.map((company) => {
        if (company.id !== faceOffRival.id) return company;
        return {
          ...company,
          leaguePoints: company.leaguePoints + rivalLpAwarded,
          record: {
            victories: company.record.victories + 1,
            defeats: company.record.defeats
          }
        };
      });
      earnedXpByRivalId[faceOffRival.id] = calculateRetainedPartyXp(
        result.rivalEnemyXp ?? ZERO_XP,
        'VICTORY'
      );
    }
  }

  const playerName = state.name?.trim() ? state.name.trim() : 'Your Company';
  const winnerId = isVictory ? 'player' : faceOffRival ? faceOffRival.id : null;
  const winnerName = isVictory
    ? playerName
    : faceOffRival
    ? faceOffRival.name
    : 'Trial Guardians';

  const flippedPreviousOwnerId =
    winnerId !== null && previousOwnerId !== null && previousOwnerId !== winnerId
      ? previousOwnerId
      : null;

  const offscreenDescriptors = planOffscreenRivalBouts(
    board,
    rivalCompanies,
    faceOffRival?.id ?? null
  );

  return {
    round: state.stage,
    nextRound: state.stage + 1,
    roundSeed: state.currentSeed,
    nextSeed: state.currentSeed + 1,
    previousRankByCompanyId,
    playerBoutRecap: {
      round: state.stage,
      outcome: result.outcome,
      triangleId: stagedTriangleId,
      starRank,
      isFaceOff,
      rivalId: faceOffRival?.id ?? null,
      rivalName: faceOffRival?.name ?? null,
      winnerId,
      winnerName,
      playerLpAwarded,
      rivalLpAwarded,
      lockedSanctuary,
      flippedPreviousOwnerId
    },
    board,
    rivalCompanies,
    h2hLedger,
    roster: updatedRoster,
    history: updatedHistory,
    leaguePoints,
    earnedXpByRivalId,
    offscreenDescriptors,
    baseCampaign: state
  };
}

/**
 * Finalizes a completed campaign round after all planned off-screen rival bouts have resolved:
 * evaluates Conjunction closure first (freezing stage/seed and clearing next-round intents if concluded);
 * otherwise runs AI Camp Phases for all 3 rivals entering `nextRound`, plans fresh next-round Rival Intents,
 * clears `stagedTriangleId` and `currentEncounter`, and advances the Shared Global Round Clock.
 */
export function finalizeCampaignRound(
  pending: PendingRoundResolution,
  resolvedBoard: PyramidBoardState,
  resolvedRivals: readonly RivalCompany[],
  resolvedH2h: HeadToHeadLedger,
  earnedXpByRivalId: Readonly<Record<string, InBattleXp>>
): CampaignState {
  const now = Date.now();
  const postRoundSnapshot: CampaignState = {
    ...pending.baseCampaign,
    stage: pending.round,
    roster: pending.roster,
    updatedAt: now,
    currentSeed: pending.roundSeed,
    currentEncounter: undefined,
    history: pending.history,
    leaguePoints: pending.leaguePoints,
    h2hLedger: resolvedH2h,
    previousRankByCompanyId: pending.previousRankByCompanyId,
    rivalCompanies: resolvedRivals,
    pyramidBoard: {
      ...resolvedBoard,
      stagedTriangleId: null,
      rivalIntents: []
    }
  };

  const postRoundStandings = computeCampaignStandings(postRoundSnapshot);
  const conjunctionResult = evaluateConjunctionEnd({
    board: resolvedBoard,
    standings: postRoundStandings,
    h2hLedger: resolvedH2h,
    decree: pending.baseCampaign.conjunctionDecree,
    round: pending.round,
    timestamp: now
  });

  if (conjunctionResult) {
    return {
      ...postRoundSnapshot,
      conjunctionResult
    };
  }

  const camped = finalizeOffscreenRivalCampPhases(
    resolvedRivals,
    pending.nextRound,
    pending.roundSeed,
    earnedXpByRivalId
  );

  const nextRivalIntents = planRivalRoundIntents(
    resolvedBoard,
    camped.rivalCompanies,
    pending.nextRound,
    pending.nextSeed
  );

  return {
    ...pending.baseCampaign,
    stage: pending.nextRound,
    roster: pending.roster,
    updatedAt: now,
    currentSeed: pending.nextSeed,
    currentEncounter: undefined,
    history: pending.history,
    leaguePoints: pending.leaguePoints,
    h2hLedger: resolvedH2h,
    previousRankByCompanyId: pending.previousRankByCompanyId,
    rivalCompanies: camped.rivalCompanies,
    pyramidBoard: {
      ...resolvedBoard,
      stagedTriangleId: null,
      rivalIntents: nextRivalIntents
    }
  };
}

/**
 * Synchronously runs a complete campaign round transition (player bout + all off-screen rival
 * bouts + AI Camp Phases + next-round intents) under the Shared Global Round Clock.
 */
export function resolveCampaignRound(
  state: CampaignState,
  result: CampaignBattleResult,
  options?: { readonly maxTurns?: number }
): {
  readonly campaign: CampaignState;
  readonly playerBoutRecap: PlayerBoutRecap;
  readonly offscreenOutcomes: readonly OffscreenBoutOutcome[];
} {
  const pending = beginCampaignRoundResolution(state, result);
  let board = pending.board;
  let rivalCompanies = pending.rivalCompanies;
  let h2hLedger = pending.h2hLedger;
  const earnedXpByRivalId: Record<string, InBattleXp> = { ...pending.earnedXpByRivalId };
  const offscreenOutcomes: OffscreenBoutOutcome[] = [];

  for (const descriptor of pending.offscreenDescriptors) {
    const step = resolveSingleOffscreenBout({
      board,
      rivalCompanies,
      h2hLedger,
      descriptor,
      stage: pending.round,
      seed: pending.roundSeed,
      maxTurns: options?.maxTurns
    });
    board = step.board;
    rivalCompanies = step.rivalCompanies;
    h2hLedger = step.h2hLedger;
    offscreenOutcomes.push(step.outcome);
    for (const [rivalId, xp] of Object.entries(step.outcome.retainedXpByRivalId)) {
      earnedXpByRivalId[rivalId] = xp;
    }
  }

  const campaign = finalizeCampaignRound(
    pending,
    board,
    rivalCompanies,
    h2hLedger,
    earnedXpByRivalId
  );

  return {
    campaign,
    playerBoutRecap: pending.playerBoutRecap,
    offscreenOutcomes
  };
}

/**
 * Reconciles campaign state following a victorious battle under the Shared Global Round Clock.
 */
export function resolveCampaignVictory(
  state: CampaignState,
  result: CampaignBattleResult
): CampaignState {
  return resolveCampaignRound(state, { ...result, outcome: 'VICTORY' }).campaign;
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
 * Reconciles campaign state following a battle defeat under the Shared Global Round Clock:
 * - Credits player-allocated shares from the 50% retained party XP pool
 * - Awards 0 player LP (and symmetric tile claim, LP, H2H, and 100% combat XP to the rival on a Face-Off)
 * - Resolves all remaining off-screen rival bouts + AI Camp Phases and advances to Round N+1
 */
export function resolveCampaignDefeat(
  state: CampaignState,
  result: CampaignBattleResult
): CampaignState {
  return resolveCampaignRound(state, { ...result, outcome: 'DEFEAT' }).campaign;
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

  const intentRivalIds = getTriangleRivalIntentIds(state.pyramidBoard, triangleId);
  const faceOffRival =
    intentRivalIds.length === 1
      ? state.rivalCompanies.find((r) => r.id === intentRivalIds[0]) ?? null
      : null;

  const encounter = faceOffRival
    ? buildRivalFaceOffEncounter(
        state.stage,
        triangleId,
        activeSquad,
        faceOffRival,
        encounterSeed,
        { challengeStarRank }
      )
    : generatePyramidEncounter(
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
 * Recruits a fresh Level-0 Novice into the campaign roster with a unique everyday origin
 * and personal wish (prioritizing unused wish IDs and Mortal Regions across the roster).
 */
export function recruitNovice(
  state: CampaignState,
  options?: { readonly rng?: () => number }
): CampaignState {
  const rng = options?.rng ?? Math.random;
  const nextId = `${state.id}-unit-${state.roster.length + 1}`;
  const usedNames = new Set(state.roster.map((u) => u.name));
  const usedWishIds = new Set(
    state.roster
      .map((u) => u.background?.wish.id)
      .filter((id): id is string => typeof id === 'string')
  );
  const usedRegionIds = new Set(
    state.roster
      .map((u) => u.background?.wish.regionId)
      .filter((id): id is string => typeof id === 'string')
  );
  const newRecruit = generateProceduralRecruit(
    nextId,
    rng,
    usedNames,
    undefined,
    'PLAYER',
    { usedWishIds, usedRegionIds }
  );

  return {
    ...state,
    roster: [...state.roster, newRecruit],
    updatedAt: Date.now()
  };
}

/**
 * Persists the player's chosen Wayfarer recipient (`grantedWishUnitId`) when guiding the
 * Falling Star's Favor after a Player #1 Conjunction victory.
 */
export function grantFallingStarWish(
  state: CampaignState,
  unitId: string
): CampaignState {
  const result = state.conjunctionResult;
  if (!result) {
    throw new Error('Cannot grant Falling Star’s Favor before the Conjunction has concluded.');
  }
  if (result.winnerCompanyId !== 'player') {
    throw new Error('Cannot select a Wayfarer wish when a Rival Company won the Conjunction.');
  }
  if (result.grantedWishUnitId !== undefined) {
    throw new Error('The Falling Star’s Favor has already been bestowed for this Conjunction.');
  }
  if (!state.roster.some((u) => u.id === unitId)) {
    throw new Error(`Unit ${unitId} does not exist in campaign roster.`);
  }

  return {
    ...state,
    conjunctionResult: {
      ...result,
      grantedWishUnitId: unitId
    },
    updatedAt: Date.now()
  };
}
