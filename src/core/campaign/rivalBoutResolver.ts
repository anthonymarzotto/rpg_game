import { Unit } from '../types/unit';
import { EncounterDefinition, PlacedUnit, buildEncounterState } from '../combat/encounter';
import { InBattleXp } from '../combat/types';
import { SeededDiceRoller } from '../combat/dice';
import { aggregateFactionInBattleXp } from '../combat/resolver';
import { endActiveTurn } from '../combat/turnClock';
import { decideNextActionWithTrace, executeAiAction } from '../ai/decisionEngine';
import { PLAYABLE_BIOMES, TerrainBiome } from '../grid/terrain';
import { createRng } from '../prng';
import { CLASSES_BY_ID } from '../../data/classes';
import {
  PYRAMID_TILES_BY_ID,
  PyramidBoardState,
  PyramidChallengeStarRank,
  getNextChallengeStarRank,
  recordStarClaim
} from './pyramidBoard';
import {
  getDeploymentZones,
  generateArenaTerrain,
  placeSquadTactically
} from './encounterGenerator';
import { generatePyramidEncounter } from './pyramidEncounter';
import {
  RivalCampResult,
  RivalCampTuning,
  RivalCompany,
  runRivalCampPhase
} from './rivalCompany';
import {
  HeadToHeadLedger,
  getStarRankLeaguePoints,
  recordHeadToHeadResult
} from './leagueScoring';
import { calculateRetainedPartyXp } from './transitions';

export const DEFAULT_HEADLESS_BOUT_MAX_TURNS = 80;

const ZERO_XP: InBattleXp = Object.freeze({ fighter: 0, rogue: 0, mage: 0 });

export interface HeadlessBoutOptions {
  readonly maxTurns?: number;
}

export interface HeadlessBoutResult {
  readonly winnerFaction: 'PLAYER' | 'ENEMY';
  readonly turns: number;
  readonly timedOut: boolean;
  readonly elapsedMs: number;
  readonly playerXp: InBattleXp;
  readonly enemyXp: InBattleXp;
  readonly playerSurvivors: number;
  readonly enemySurvivors: number;
  readonly playerHpRatio: number;
  readonly enemyHpRatio: number;
}

export type OffscreenBoutKind = 'RIVAL_VS_GUARDIANS' | 'RIVAL_VS_RIVAL';

export type OffscreenBoutDescriptor =
  | {
      readonly kind: 'RIVAL_VS_GUARDIANS';
      readonly triangleId: string;
      readonly starRank: PyramidChallengeStarRank;
      readonly rivalId: string;
    }
  | {
      readonly kind: 'RIVAL_VS_RIVAL';
      readonly triangleId: string;
      readonly starRank: PyramidChallengeStarRank;
      readonly rivalAId: string;
      readonly rivalBId: string;
    };

export interface OffscreenBoutOutcome {
  readonly kind: OffscreenBoutKind;
  readonly round: number;
  readonly triangleId: string;
  readonly starRank: PyramidChallengeStarRank;
  readonly rivalAId: string;
  readonly rivalAName: string;
  readonly rivalBId: string | null;
  readonly rivalBName: string | null;
  readonly winnerId: string | null;
  readonly winnerName: string;
  readonly loserId: string | null;
  readonly guardiansWon: boolean;
  readonly lpAwarded: number;
  readonly lockedSanctuary: boolean;
  readonly turns: number;
  readonly timedOut: boolean;
  readonly elapsedMs: number;
  readonly retainedXpByRivalId: Readonly<Record<string, InBattleXp>>;
}

export interface ResolveOffscreenBoutParams {
  readonly board: PyramidBoardState;
  readonly rivalCompanies: readonly RivalCompany[];
  readonly h2hLedger: HeadToHeadLedger;
  readonly descriptor: OffscreenBoutDescriptor;
  readonly stage: number;
  readonly seed: number;
  readonly maxTurns?: number;
}

export interface ResolveOffscreenBoutResult {
  readonly board: PyramidBoardState;
  readonly rivalCompanies: readonly RivalCompany[];
  readonly h2hLedger: HeadToHeadLedger;
  readonly outcome: OffscreenBoutOutcome;
}

export interface FinalizeRivalCampResult {
  readonly rivalCompanies: readonly RivalCompany[];
  readonly campResultsByRivalId: Readonly<Record<string, RivalCampResult>>;
}

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function hashSeed(inputs: readonly number[]): number {
  let hash = 0x811c9dc5;
  for (const val of inputs) {
    hash ^= val >>> 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  const positive = hash >>> 0;
  return positive === 0 ? 1 : positive;
}

/**
 * Deterministically derives a positive 32-bit seed for an off-screen rival bout.
 */
export function deriveOffscreenBoutSeed(
  campaignSeed: number,
  stage: number,
  triangleId: string
): number {
  const tileIdx = (PYRAMID_TILES_BY_ID.get(triangleId)?.index ?? 0) + 1;
  return hashSeed([
    0x424f5554, // 'BOUT'
    Math.trunc(campaignSeed),
    Math.trunc(stage),
    tileIdx
  ]);
}

/**
 * Deterministically derives a positive 32-bit seed for a rival company's AI Camp Phase.
 */
export function deriveRivalCampPhaseSeed(
  campaignSeed: number,
  nextStage: number,
  rivalIndex: number
): number {
  return hashSeed([
    0x43414d50, // 'CAMP'
    Math.trunc(campaignSeed),
    Math.trunc(nextStage),
    rivalIndex + 1
  ]);
}

/**
 * Extracts a Rival Company's active squad in `activeSquadIds` order (without mutating roster units).
 */
export function getRivalActiveSquad(rival: RivalCompany): readonly Unit[] {
  const byId = new Map(rival.roster.map((u) => [u.id, u]));
  const squad: Unit[] = [];
  for (const id of rival.activeSquadIds) {
    const unit = byId.get(id);
    if (unit) {
      squad.push(unit);
    }
  }
  if (squad.length === 0 && rival.roster.length > 0) {
    return [rival.roster[0]];
  }
  return squad;
}

function cloneSquadWithFaction(squad: readonly Unit[], faction: 'PLAYER' | 'ENEMY'): Unit[] {
  return squad.map((unit) => ({
    ...unit,
    faction
  }));
}

function assembleCompanyClashEncounter(params: {
  readonly id: string;
  readonly name: string;
  readonly stage: number;
  readonly triangleId: string;
  readonly challengeStarRank: PyramidChallengeStarRank;
  readonly sideAUnits: readonly Unit[];
  readonly sideBUnits: readonly Unit[];
  readonly seed: number;
  readonly rivalCompanyId?: string;
  readonly rivalCompanyName?: string;
}): EncounterDefinition {
  const {
    id,
    name,
    stage,
    triangleId,
    challengeStarRank,
    sideAUnits,
    sideBUnits,
    seed,
    rivalCompanyId,
    rivalCompanyName
  } = params;

  const rng = createRng(seed);
  const totalUnits = sideAUnits.length + sideBUnits.length;
  const radius = totalUnits >= 7 ? 5 : stage === 1 ? 3 : 4;
  const { playerCoords, enemyCoords } = getDeploymentZones(radius);
  const tileOverrides = generateArenaTerrain(radius, playerCoords, enemyCoords, rng);

  const placedSideA = placeSquadTactically(
    cloneSquadWithFaction(sideAUnits, 'PLAYER'),
    playerCoords,
    tileOverrides,
    'PLAYER',
    radius
  );
  const placedSideB = placeSquadTactically(
    cloneSquadWithFaction(sideBUnits, 'ENEMY'),
    enemyCoords,
    tileOverrides,
    'ENEMY',
    radius
  );
  const placedUnits: PlacedUnit[] = [...placedSideA, ...placedSideB];

  const biome: TerrainBiome =
    PLAYABLE_BIOMES[Math.floor(rng() * PLAYABLE_BIOMES.length)] ?? 'meadow';

  return {
    id,
    name,
    biome,
    arenaRadius: radius,
    tileOverrides,
    units: placedUnits,
    pyramidContext: {
      triangleId,
      starRank: challengeStarRank,
      ...(rivalCompanyId ? { rivalCompanyId } : {}),
      ...(rivalCompanyName ? { rivalCompanyName } : {})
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

/**
 * Builds a deterministic equal-cap Player-vs-Rival Face-Off encounter deploying
 * the player's active squad as `'PLAYER'` against the Rival Company's exact
 * `activeSquadIds` roster cloned as `'ENEMY'` (without mutating stored rival units).
 */
export function buildRivalFaceOffEncounter(
  stage: number,
  triangleId: string,
  playerSquad: readonly Unit[],
  rival: RivalCompany,
  seed: number,
  options?: { readonly challengeStarRank?: PyramidChallengeStarRank }
): EncounterDefinition {
  const triangleDef = CLASSES_BY_ID[triangleId];
  if (!triangleDef) {
    throw new Error(`Unknown Living Pyramid triangle class ID: ${triangleId}`);
  }
  const challengeStarRank: PyramidChallengeStarRank = options?.challengeStarRank ?? 1;
  const rivalSquad = getRivalActiveSquad(rival);

  return assembleCompanyClashEncounter({
    id: `faceoff-${triangleId}-s${challengeStarRank}-${rival.id}-stage-${stage}-${seed}`,
    name: `${triangleDef.name} Face-Off vs. ${rival.name}`,
    stage,
    triangleId,
    challengeStarRank,
    sideAUnits: playerSquad,
    sideBUnits: rivalSquad,
    seed,
    rivalCompanyId: rival.id,
    rivalCompanyName: rival.name
  });
}

/**
 * Builds a deterministic equal-cap Rival-vs-Rival lockout encounter deploying
 * `rivalA`'s active squad as Side A (`'PLAYER'`) and `rivalB`'s active squad as
 * Side B (`'ENEMY'`) without mutating either rival's stored roster.
 */
export function buildRivalVsRivalEncounter(
  stage: number,
  triangleId: string,
  rivalA: RivalCompany,
  rivalB: RivalCompany,
  seed: number,
  options?: { readonly challengeStarRank?: PyramidChallengeStarRank }
): EncounterDefinition {
  const triangleDef = CLASSES_BY_ID[triangleId];
  if (!triangleDef) {
    throw new Error(`Unknown Living Pyramid triangle class ID: ${triangleId}`);
  }
  const challengeStarRank: PyramidChallengeStarRank = options?.challengeStarRank ?? 1;
  const squadA = getRivalActiveSquad(rivalA);
  const squadB = getRivalActiveSquad(rivalB);

  return assembleCompanyClashEncounter({
    id: `rival-clash-${triangleId}-s${challengeStarRank}-${rivalA.id}-vs-${rivalB.id}-stage-${stage}-${seed}`,
    name: `${triangleDef.name}: ${rivalA.name} vs. ${rivalB.name}`,
    stage,
    triangleId,
    challengeStarRank,
    sideAUnits: squadA,
    sideBUnits: squadB,
    seed,
    rivalCompanyId: rivalB.id,
    rivalCompanyName: rivalB.name
  });
}

/**
 * Pure headless tactical bout simulator executing an EncounterDefinition to completion
 * using the live combat AI and a seeded dice roller.
 *
 * Returns the winning side, both sides' real usage-based in-battle XP pools,
 * turns elapsed, wall-clock execution duration (`elapsedMs`), and surviving HP stats.
 * Turn-cap stalemates resolve deterministically via HP% ratio -> surviving unit count -> seeded tiebreak.
 */
export function simulateHeadlessBout(
  encounter: EncounterDefinition,
  seed: number,
  options?: HeadlessBoutOptions
): HeadlessBoutResult {
  const maxTurns = Math.max(1, Math.floor(options?.maxTurns ?? DEFAULT_HEADLESS_BOUT_MAX_TURNS));
  const startTime = nowMs();

  const diceRoller = new SeededDiceRoller(seed);
  const state = buildEncounterState(encounter, diceRoller);

  let turns = 0;

  while (state.outcome === 'IN_PROGRESS' && turns < maxTurns) {
    turns += 1;
    const activeId = state.activeUnitId;
    const cu = state.units.get(activeId);

    if (!cu || cu.isDefeated || cu.currentHp <= 0) {
      endActiveTurn(state);
      continue;
    }

    let steps = 0;
    const maxSteps = 10;

    while (steps < maxSteps) {
      steps += 1;
      if (
        cu.isDefeated ||
        cu.currentHp <= 0 ||
        cu.currentAp <= 0 ||
        state.activeUnitId !== activeId ||
        state.outcome !== 'IN_PROGRESS'
      ) {
        break;
      }

      const { action } = decideNextActionWithTrace(state, activeId, { diceRoller });
      if (action.type === 'CONSERVE_AP') {
        break;
      }

      executeAiAction(state, activeId, action, diceRoller);
    }

    if (state.activeUnitId === activeId && state.outcome === 'IN_PROGRESS') {
      endActiveTurn(state);
    }
  }

  let playerCurrentHp = 0;
  let playerMaxHp = 0;
  let playerSurvivors = 0;
  let enemyCurrentHp = 0;
  let enemyMaxHp = 0;
  let enemySurvivors = 0;

  for (const cu of state.units.values()) {
    const trueFaction = cu.originalFaction ?? cu.unit.faction ?? cu.faction ?? 'PLAYER';
    const maxHp = Math.max(1, cu.unit.effectiveVitals.maxHp);
    const curHp = cu.isDefeated ? 0 : Math.max(0, cu.currentHp);

    if (trueFaction === 'PLAYER') {
      playerMaxHp += maxHp;
      playerCurrentHp += curHp;
      if (!cu.isDefeated && curHp > 0) playerSurvivors += 1;
    } else {
      enemyMaxHp += maxHp;
      enemyCurrentHp += curHp;
      if (!cu.isDefeated && curHp > 0) enemySurvivors += 1;
    }
  }

  const playerHpRatio = playerMaxHp > 0 ? playerCurrentHp / playerMaxHp : 0;
  const enemyHpRatio = enemyMaxHp > 0 ? enemyCurrentHp / enemyMaxHp : 0;

  let winnerFaction: 'PLAYER' | 'ENEMY';
  let timedOut = false;

  if (state.outcome === 'VICTORY') {
    winnerFaction = 'PLAYER';
  } else if (state.outcome === 'DEFEAT') {
    winnerFaction = 'ENEMY';
  } else {
    timedOut = true;
    const hpDiff = playerHpRatio - enemyHpRatio;
    if (Math.abs(hpDiff) > 1e-9) {
      winnerFaction = hpDiff > 0 ? 'PLAYER' : 'ENEMY';
    } else if (playerSurvivors !== enemySurvivors) {
      winnerFaction = playerSurvivors > enemySurvivors ? 'PLAYER' : 'ENEMY';
    } else {
      const tieRng = createRng(hashSeed([seed, 0x54494542]));
      winnerFaction = tieRng() < 0.5 ? 'PLAYER' : 'ENEMY';
    }
  }

  const elapsedMs = Math.max(0, nowMs() - startTime);

  return {
    winnerFaction,
    turns,
    timedOut,
    elapsedMs,
    playerXp: aggregateFactionInBattleXp(state, 'PLAYER'),
    enemyXp: aggregateFactionInBattleXp(state, 'ENEMY'),
    playerSurvivors,
    enemySurvivors,
    playerHpRatio,
    enemyHpRatio
  };
}

/**
 * Plans the ordered list of off-screen rival bouts for the current round from
 * `board.rivalIntents`, excluding any rival already engaged in a live Player Face-Off.
 */
export function planOffscreenRivalBouts(
  board: PyramidBoardState,
  rivalCompanies: readonly RivalCompany[],
  excludedRivalId?: string | null
): readonly OffscreenBoutDescriptor[] {
  const validRivalIds = new Set(rivalCompanies.map((r) => r.id));
  const grouped = new Map<string, string[]>();
  const triangleOrder: string[] = [];

  for (const intent of board.rivalIntents) {
    if (!intent.triangleId) continue;
    if (!validRivalIds.has(intent.rivalId)) continue;
    if (excludedRivalId && intent.rivalId === excludedRivalId) continue;

    const existing = grouped.get(intent.triangleId);
    if (existing) {
      existing.push(intent.rivalId);
    } else {
      grouped.set(intent.triangleId, [intent.rivalId]);
      triangleOrder.push(intent.triangleId);
    }
  }

  const descriptors: OffscreenBoutDescriptor[] = [];

  for (const triangleId of triangleOrder) {
    const rivalIds = grouped.get(triangleId) ?? [];
    const tile = board.tiles[triangleId] ?? { claims: [] };
    const starRank = getNextChallengeStarRank(tile);
    if (starRank === null) {
      continue;
    }

    if (rivalIds.length >= 2) {
      descriptors.push({
        kind: 'RIVAL_VS_RIVAL',
        triangleId,
        starRank,
        rivalAId: rivalIds[0],
        rivalBId: rivalIds[1]
      });
    } else if (rivalIds.length === 1) {
      descriptors.push({
        kind: 'RIVAL_VS_GUARDIANS',
        triangleId,
        starRank,
        rivalId: rivalIds[0]
      });
    }
  }

  return descriptors;
}

/**
 * Resolves a single planned off-screen rival bout via headless tactical combat,
 * returning updated board claims, rival LP & W/L records, Head-to-Head ledger,
 * and structured outcome + retained XP payload ready for AI Camp Phase.
 */
export function resolveSingleOffscreenBout(
  params: ResolveOffscreenBoutParams
): ResolveOffscreenBoutResult {
  const { board, rivalCompanies, h2hLedger, descriptor, stage, seed, maxTurns } = params;
  const rivalsById = new Map(rivalCompanies.map((r) => [r.id, r]));
  const boutSeed = deriveOffscreenBoutSeed(seed, stage, descriptor.triangleId);

  if (descriptor.kind === 'RIVAL_VS_GUARDIANS') {
    const rival = rivalsById.get(descriptor.rivalId);
    if (!rival) {
      throw new Error(`Unknown RivalCompany ID in off-screen bout: ${descriptor.rivalId}`);
    }

    const rivalSquad = cloneSquadWithFaction(getRivalActiveSquad(rival), 'PLAYER');
    const encounter = generatePyramidEncounter(
      stage,
      descriptor.triangleId,
      rivalSquad,
      boutSeed,
      { challengeStarRank: descriptor.starRank }
    );

    const sim = simulateHeadlessBout(encounter, boutSeed, { maxTurns });
    const rivalWon = sim.winnerFaction === 'PLAYER';
    const lpAwarded = rivalWon ? getStarRankLeaguePoints(descriptor.starRank) : 0;

    const nextBoard = rivalWon
      ? {
          ...recordStarClaim(board, descriptor.triangleId, rival.id, stage),
          stagedTriangleId: board.stagedTriangleId
        }
      : board;

    const nextRivals = rivalCompanies.map((company) => {
      if (company.id !== rival.id) return company;
      return {
        ...company,
        leaguePoints: company.leaguePoints + lpAwarded,
        record: {
          victories: company.record.victories + (rivalWon ? 1 : 0),
          defeats: company.record.defeats + (rivalWon ? 0 : 1)
        }
      };
    });

    const retainedXp = calculateRetainedPartyXp(
      sim.playerXp,
      rivalWon ? 'VICTORY' : 'DEFEAT'
    );

    return {
      board: nextBoard,
      rivalCompanies: nextRivals,
      h2hLedger,
      outcome: {
        kind: 'RIVAL_VS_GUARDIANS',
        round: stage,
        triangleId: descriptor.triangleId,
        starRank: descriptor.starRank,
        rivalAId: rival.id,
        rivalAName: rival.name,
        rivalBId: null,
        rivalBName: null,
        winnerId: rivalWon ? rival.id : null,
        winnerName: rivalWon ? rival.name : 'Trial Guardians',
        loserId: rivalWon ? null : rival.id,
        guardiansWon: !rivalWon,
        lpAwarded,
        lockedSanctuary: rivalWon && descriptor.starRank === 3,
        turns: sim.turns,
        timedOut: sim.timedOut,
        elapsedMs: sim.elapsedMs,
        retainedXpByRivalId: {
          [rival.id]: retainedXp
        }
      }
    };
  }

  // RIVAL_VS_RIVAL
  const rivalA = rivalsById.get(descriptor.rivalAId);
  const rivalB = rivalsById.get(descriptor.rivalBId);
  if (!rivalA || !rivalB) {
    throw new Error(
      `Unknown RivalCompany ID(s) in Rival-vs-Rival bout: ${descriptor.rivalAId}, ${descriptor.rivalBId}`
    );
  }

  const encounter = buildRivalVsRivalEncounter(
    stage,
    descriptor.triangleId,
    rivalA,
    rivalB,
    boutSeed,
    { challengeStarRank: descriptor.starRank }
  );
  const sim = simulateHeadlessBout(encounter, boutSeed, { maxTurns });

  const aWon = sim.winnerFaction === 'PLAYER';
  const winner = aWon ? rivalA : rivalB;
  const loser = aWon ? rivalB : rivalA;
  const lpAwarded = getStarRankLeaguePoints(descriptor.starRank);

  const nextBoard = {
    ...recordStarClaim(board, descriptor.triangleId, winner.id, stage),
    stagedTriangleId: board.stagedTriangleId
  };

  const nextH2h = recordHeadToHeadResult(h2hLedger, winner.id, loser.id);

  const nextRivals = rivalCompanies.map((company) => {
    if (company.id === winner.id) {
      return {
        ...company,
        leaguePoints: company.leaguePoints + lpAwarded,
        record: {
          victories: company.record.victories + 1,
          defeats: company.record.defeats
        }
      };
    }
    if (company.id === loser.id) {
      return {
        ...company,
        record: {
          victories: company.record.victories,
          defeats: company.record.defeats + 1
        }
      };
    }
    return company;
  });

  const winnerXp = calculateRetainedPartyXp(aWon ? sim.playerXp : sim.enemyXp, 'VICTORY');
  const loserXp = calculateRetainedPartyXp(aWon ? sim.enemyXp : sim.playerXp, 'DEFEAT');

  return {
    board: nextBoard,
    rivalCompanies: nextRivals,
    h2hLedger: nextH2h,
    outcome: {
      kind: 'RIVAL_VS_RIVAL',
      round: stage,
      triangleId: descriptor.triangleId,
      starRank: descriptor.starRank,
      rivalAId: rivalA.id,
      rivalAName: rivalA.name,
      rivalBId: rivalB.id,
      rivalBName: rivalB.name,
      winnerId: winner.id,
      winnerName: winner.name,
      loserId: loser.id,
      guardiansWon: false,
      lpAwarded,
      lockedSanctuary: descriptor.starRank === 3,
      turns: sim.turns,
      timedOut: sim.timedOut,
      elapsedMs: sim.elapsedMs,
      retainedXpByRivalId: {
        [winner.id]: winnerXp,
        [loser.id]: loserXp
      }
    }
  };
}

/**
 * Runs the AI Camp Phase for every Rival Company entering `nextStage`, feeding each
 * company its accumulated retained Harvest XP from the completed round (or zero XP
 * if it had no eligible target).
 */
export function finalizeOffscreenRivalCampPhases(
  rivalCompanies: readonly RivalCompany[],
  nextStage: number,
  seed: number,
  earnedXpByRivalId: Readonly<Record<string, InBattleXp>>,
  tuningByCompanyId?: Readonly<Record<string, RivalCampTuning>>
): FinalizeRivalCampResult {
  const updatedCompanies: RivalCompany[] = [];
  const campResultsByRivalId: Record<string, RivalCampResult> = {};

  for (let i = 0; i < rivalCompanies.length; i++) {
    const company = rivalCompanies[i];
    const xp = earnedXpByRivalId[company.id] ?? ZERO_XP;
    const rng = createRng(deriveRivalCampPhaseSeed(seed, nextStage, i));
    const result = runRivalCampPhase(company, {
      stage: nextStage,
      earnedPartyXp: xp,
      rng,
      tuning: tuningByCompanyId?.[company.id]
    });

    updatedCompanies.push(result.company);
    campResultsByRivalId[company.id] = result;
  }

  return {
    rivalCompanies: updatedCompanies,
    campResultsByRivalId
  };
}
