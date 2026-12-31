import { hexDistance, getHexesInRange } from '../core/grid/hex';
import { CLASS_CATALOG, CLASSES_BY_ID } from '../data/classes';
import { CLASS_PACKAGES, NOVICE_CLASS_ID } from '../data/packages';
import { ResonantLoadoutConfig } from '../core/types/classPackage';
import { Unit } from '../core/types/unit';
import { createSimulatedCombatant } from './simulation';
import { buildEncounterState, EncounterDefinition, PlacedUnit } from '../core/combat/encounter';
import {
  assembleEnemySquad,
  getDeploymentZones,
  generateArenaTerrain,
  placeSquadTactically
} from '../core/campaign/encounterGenerator';
import { getStageDeploymentBudget } from '../core/campaign/threatBudget';
import { decideNextActionWithTrace, executeAiAction } from '../core/ai/decisionEngine';
import { endActiveTurn } from '../core/combat/turnClock';
import { SeededDiceRoller } from '../core/combat/dice';
import { createRng, shuffle } from '../core/prng';

export type { ResonantLoadoutConfig };

/**
 * All authored class IDs derived dynamically from CLASS_PACKAGES sorted by tier ascending.
 */
export const ALL_AUTHORED_CLASS_IDS: readonly string[] = Object.keys(CLASS_PACKAGES).sort(
  (a, b) => {
    const tierA = CLASSES_BY_ID[a]?.totalPoints ?? 99;
    const tierB = CLASSES_BY_ID[b]?.totalPoints ?? 99;
    if (tierA !== tierB) return tierA - tierB;
    return CLASS_CATALOG.findIndex((c) => c.id === a) - CLASS_CATALOG.findIndex((c) => c.id === b);
  }
);

export type AuthoredClassId = string;

/**
 * Authentic, thematic resonant builds derived dynamically from each authored ClassPackage's
 * `defaultResonantLoadout` declaration.
 */
export const DEFAULT_CLASS_RESONANT_LOADOUTS: Readonly<Record<string, ResonantLoadoutConfig>> =
  Object.fromEntries(
    Object.values(CLASS_PACKAGES)
      .filter((pkg) => Boolean(pkg.defaultResonantLoadout))
      .map((pkg) => [pkg.classId, pkg.defaultResonantLoadout!])
  );

export interface ClassSquadTelemetry {
  readonly classId: string;
  readonly name: string;
  readonly tier: number;
  matchesPlayed: number;
  matchesWon: number;
  winRatePercent: number;

  // Damage
  totalGrossDamage: number;
  avgGrossDamage: number;
  totalNetDamage: number;
  avgNetDamage: number;
  totalDamageSoaked: number; // mitigated by armor/ward
  avgDamageSoaked: number;
  totalDamageTaken: number; // HP damage sustained
  avgDamageTaken: number;

  // Combat Outcomes
  totalAttacks: number;
  crits: number;
  critPercent: number;
  hits: number;
  hitPercent: number;
  grazes: number;
  grazePercent: number;
  misses: number;
  missPercent: number;

  // Survivability & Kills
  kills: number;
  avgKills: number;
  deaths: number;
  firstDeaths: number; // died first in the battle
  survivedMatches: number;
  survivalPercent: number;

  // Mobility & High Ground
  totalTilesMoved: number;
  avgTilesMoved: number;
  totalTurns: number;
  turnsOnHighGround: number; // h >= 1
  turnsOnPeak: number; // h === 2
  highGroundTurnPercent: number;
  attacksFromHighGround: number; // elevationDelta > 0
  vantageAttackPercent: number;

  // Ability Breakdown & Target Dispersion
  abilityUsages: Record<string, number>;
  controlAbilityTargets: Record<string, number>; // abilityId -> total unique targets caught across matches
  aoeTotalHits: number;
  aoeCasts: number;
  avgAoeTargetsHit: number;

  // Resonant vs. Kit Ability Tracking
  kitAbilityActions: number;
  resonantAbilityActions: number;
  totalAbilityActions: number;
  resonantUsagePercent: number;
  kitAbilityUsages: Record<string, number>;
  resonantAbilityUsages: Record<string, number>;
}

export interface TierRange {
  readonly min: number;
  readonly max: number;
}

export interface StageBandDefinition {
  readonly id: string;
  readonly label: string;
  readonly tierRange: TierRange;
  readonly squadSize: number;
  readonly arenaRadius: number;
  readonly matches: number;
  readonly maxTurnsPerMatch: number;
  readonly baseSeed: number;
}

/**
 * Resolves authored class IDs within `[tierRange.min, tierRange.max]`.
 * If fewer than `minRequiredCount` authored classes exist in the requested range,
 * automatically expands `min` downward (to floor 1) so squad drafts never starve.
 */
export function resolveTierBandClassIds(
  tierRange: TierRange,
  minRequiredCount = 0
): readonly string[] {
  let minTier = Math.max(1, tierRange.min);
  const maxTier = Math.max(minTier, tierRange.max);

  const filterRange = (lo: number, hi: number): string[] =>
    ALL_AUTHORED_CLASS_IDS.filter((cid) => {
      const tier = CLASSES_BY_ID[cid]?.totalPoints ?? 1;
      return tier >= lo && tier <= hi;
    });

  let pool = filterRange(minTier, maxTier);
  while (pool.length < minRequiredCount && minTier > 1) {
    minTier -= 1;
    pool = filterRange(minTier, maxTier);
  }
  return pool;
}

/**
 * Builds campaign-mirroring natural-tier stage bands covering every tier from 1 through
 * `highestTier` with zero gaps:
 * - Early: T1–T2 (3v3, Radius-4)
 * - Mid: T2–T4 (4v4, Radius-4)
 * - High / Endgame: overlapping 3-tier 6v6 bands (Radius-5) above Tier 4 so no tier is skipped
 *   even at Tier 8 (T5–T7, T6–T8) or Tier 9 (T5–T7, T7–T9).
 */
export function buildStageBandDefinitions(highestTier: number): readonly StageBandDefinition[] {
  const maxAuthored = Math.max(1, highestTier);
  const bands: StageBandDefinition[] = [
    {
      id: 'early',
      label: `Early Campaign (T1–T${Math.min(2, maxAuthored)} | 3v3)`,
      tierRange: { min: 1, max: Math.min(2, maxAuthored) },
      squadSize: 3,
      arenaRadius: 4,
      matches: 80,
      maxTurnsPerMatch: 80,
      baseSeed: 991101
    }
  ];

  if (maxAuthored >= 3) {
    const midMax = Math.min(4, maxAuthored);
    bands.push({
      id: 'mid',
      label: `Mid Campaign (T2–T${midMax} | 4v4)`,
      tierRange: { min: 2, max: midMax },
      squadSize: 4,
      arenaRadius: 4,
      matches: 80,
      maxTurnsPerMatch: 100,
      baseSeed: 991102
    });
  }

  if (maxAuthored >= 5) {
    if (maxAuthored <= 7) {
      const lateMin = Math.max(3, maxAuthored - 2);
      bands.push({
        id: 'late',
        label: `Late Campaign (T${lateMin}–T${maxAuthored} | 6v6)`,
        tierRange: { min: lateMin, max: maxAuthored },
        squadSize: 6,
        arenaRadius: 5,
        matches: 60,
        maxTurnsPerMatch: 140,
        baseSeed: 991103
      });
    } else {
      let seedOffset = 3;
      for (let lo = 5; lo + 2 < maxAuthored; lo += 2) {
        const hi = lo + 2;
        bands.push({
          id: `high-t${lo}-t${hi}`,
          label: `High Campaign (T${lo}–T${hi} | 6v6)`,
          tierRange: { min: lo, max: hi },
          squadSize: 6,
          arenaRadius: 5,
          matches: 60,
          maxTurnsPerMatch: 140,
          baseSeed: 991100 + seedOffset
        });
        seedOffset += 1;
      }
      const endMin = maxAuthored - 2;
      bands.push({
        id: `endgame-t${endMin}-t${maxAuthored}`,
        label: `Endgame Campaign (T${endMin}–T${maxAuthored} | 6v6)`,
        tierRange: { min: endMin, max: maxAuthored },
        squadSize: 6,
        arenaRadius: 5,
        matches: 60,
        maxTurnsPerMatch: 140,
        baseSeed: 991100 + seedOffset
      });
    }
  }

  return bands;
}

export interface CampaignThreatBudgetConfig {
  readonly stage: number;
  readonly budget?: number;
}

/**
 * Splits a pre-shuffled selection of class IDs into two tier-balanced squads using
 * descending-tier snake drafting (`A, B, B, A, A, B, ...`). Preserves shuffled random
 * order among equal-tier classes via stable sort.
 */
export function snakeDraftByTier(selectedClasses: readonly string[]): {
  readonly teamA: readonly string[];
  readonly teamB: readonly string[];
} {
  const sortedByTier = [...selectedClasses].sort((a, b) => {
    const tierA = CLASSES_BY_ID[a]?.totalPoints ?? 1;
    const tierB = CLASSES_BY_ID[b]?.totalPoints ?? 1;
    return tierB - tierA;
  });

  const teamA: string[] = [];
  const teamB: string[] = [];

  for (let i = 0; i < sortedByTier.length; i++) {
    const pairIdx = Math.floor(i / 2);
    const isFirstInPair = i % 2 === 0;
    const goesToTeamA = pairIdx % 2 === 0 ? isFirstInPair : !isFirstInPair;
    if (goesToTeamA) {
      teamA.push(sortedByTier[i]);
    } else {
      teamB.push(sortedByTier[i]);
    }
  }

  return { teamA, teamB };
}

export interface SquadSimulationOptions {
  readonly matches?: number;
  readonly maxTurnsPerMatch?: number;
  readonly arenaRadius?: number;
  readonly squadSize?: number;
  readonly baseSeed?: number;
  readonly fixedTeamA?: readonly string[];
  readonly fixedTeamB?: readonly string[];
  readonly enableElevationTopography?: boolean;
  readonly enableResonantLoadouts?: boolean;
  readonly customResonantLoadouts?: Record<string, ResonantLoadoutConfig>;
  readonly normalizedLevel?: number;
  readonly tierRange?: TierRange;
  readonly campaignThreatBudget?: CampaignThreatBudgetConfig;
}

export interface SquadSimulationResult {
  readonly totalMatches: number;
  readonly timeouts: number;
  readonly teamAWins: number;
  readonly teamBWins: number;
  readonly avgTurnsPerMatch: number;
  readonly totalZocHalts?: number;
  readonly classTelemetry: Record<string, ClassSquadTelemetry>;
}

function initializeTelemetry(classId: string): ClassSquadTelemetry {
  const isNovice = classId === NOVICE_CLASS_ID;
  const classDef = isNovice ? undefined : CLASS_CATALOG.find((c) => c.id === classId);
  return {
    classId,
    name: isNovice ? 'Novice' : (classDef?.name ?? classId),
    tier: isNovice ? 0 : (classDef?.totalPoints ?? 1),
    matchesPlayed: 0,
    matchesWon: 0,
    winRatePercent: 0,
    totalGrossDamage: 0,
    avgGrossDamage: 0,
    totalNetDamage: 0,
    avgNetDamage: 0,
    totalDamageSoaked: 0,
    avgDamageSoaked: 0,
    totalDamageTaken: 0,
    avgDamageTaken: 0,
    totalAttacks: 0,
    crits: 0,
    critPercent: 0,
    hits: 0,
    hitPercent: 0,
    grazes: 0,
    grazePercent: 0,
    misses: 0,
    missPercent: 0,
    kills: 0,
    avgKills: 0,
    deaths: 0,
    firstDeaths: 0,
    survivedMatches: 0,
    survivalPercent: 0,
    totalTilesMoved: 0,
    avgTilesMoved: 0,
    totalTurns: 0,
    turnsOnHighGround: 0,
    turnsOnPeak: 0,
    highGroundTurnPercent: 0,
    attacksFromHighGround: 0,
    vantageAttackPercent: 0,
    abilityUsages: {},
    controlAbilityTargets: {},
    aoeTotalHits: 0,
    aoeCasts: 0,
    avgAoeTargetsHit: 0,
    kitAbilityActions: 0,
    resonantAbilityActions: 0,
    totalAbilityActions: 0,
    resonantUsagePercent: 0,
    kitAbilityUsages: {},
    resonantAbilityUsages: {}
  };
}

/**
 * Runs a batch of automated squad combat trials with tier-balanced snake drafting,
 * campaign threat-budget squad assembly, or fixed team compositions, deploying every
 * squad via `placeSquadTactically` and collecting granular per-class telemetry.
 */
export function runSquadSimulation(options?: SquadSimulationOptions): SquadSimulationResult {
  const matches = options?.matches ?? 100;
  const maxTurnsPerMatch = options?.maxTurnsPerMatch ?? 80;
  const arenaRadius = options?.arenaRadius ?? 3;
  const squadSize = options?.squadSize ?? 3;
  const baseSeed = options?.baseSeed ?? 88888;
  const enableElevation = options?.enableElevationTopography ?? true;
  const threatBudgetCfg = options?.campaignThreatBudget;

  const draftPool: readonly string[] = options?.tierRange
    ? resolveTierBandClassIds(options.tierRange, squadSize * 2)
    : ALL_AUTHORED_CLASS_IDS;

  const trackedClassIds: readonly string[] = threatBudgetCfg
    ? []
    : options?.fixedTeamA && options?.fixedTeamB
      ? Array.from(new Set([...options.fixedTeamA, ...options.fixedTeamB]))
      : draftPool;

  const telemetry: Record<string, ClassSquadTelemetry> = {};
  for (const cid of trackedClassIds) {
    telemetry[cid] = initializeTelemetry(cid);
  }

  let teamAWins = 0;
  let teamBWins = 0;
  let timeouts = 0;
  let totalTurns = 0;
  let totalZocHalts = 0;

  const deployment = getDeploymentZones(arenaRadius);
  const draftRng = createRng(baseSeed);

  for (let m = 0; m < matches; m++) {
    // 1. Generate Arena Topography & Obstacles across full deployment zones
    const matchRng = createRng(baseSeed + m * 37);
    const tileOverrides = enableElevation
      ? generateArenaTerrain(arenaRadius, deployment.playerCoords, deployment.enemyCoords, matchRng)
      : undefined;

    // 2. Assemble Raw Squads (Campaign Threat-Budget, Fixed, or Tier-Balanced Snake Draft)
    let rawTeamA: readonly Unit[];
    let rawTeamB: readonly Unit[];

    if (threatBudgetCfg) {
      const targetBudget =
        threatBudgetCfg.budget ?? getStageDeploymentBudget(threatBudgetCfg.stage);
      const teamARng = createRng(baseSeed + m * 1009 + 1);
      const teamBRng = createRng(baseSeed + m * 1009 + 2);
      rawTeamA = assembleEnemySquad(
        targetBudget,
        threatBudgetCfg.stage,
        teamARng,
        deployment.playerCoords.length
      ).map((u) => ({ ...u, id: `A-${u.id}`, faction: 'PLAYER' as const }));
      rawTeamB = assembleEnemySquad(
        targetBudget,
        threatBudgetCfg.stage,
        teamBRng,
        deployment.enemyCoords.length
      ).map((u) => ({ ...u, id: `B-${u.id}`, faction: 'ENEMY' as const }));
    } else {
      let teamAClasses: readonly string[];
      let teamBClasses: readonly string[];

      if (options?.fixedTeamA && options?.fixedTeamB) {
        teamAClasses = options.fixedTeamA;
        teamBClasses = options.fixedTeamB;
      } else {
        const shuffled = shuffle(draftPool, draftRng);
        const draft = snakeDraftByTier(shuffled.slice(0, squadSize * 2));
        // Alternate first-pick assignment between PLAYER (West) and ENEMY (East)
        if (m % 2 === 0) {
          teamAClasses = draft.teamA;
          teamBClasses = draft.teamB;
        } else {
          teamAClasses = draft.teamB;
          teamBClasses = draft.teamA;
        }
      }

      const enableResonant = options?.enableResonantLoadouts ?? true;

      rawTeamA = teamAClasses.map((classId, idx) => {
        const resConfig = enableResonant
          ? options?.customResonantLoadouts?.[classId] ?? DEFAULT_CLASS_RESONANT_LOADOUTS[classId]
          : undefined;
        return createSimulatedCombatant(
          {
            classId,
            normalizedLevel: options?.normalizedLevel,
            rng: matchRng,
            wildcardAbilityIds: resConfig?.wildcardAbilityIds,
            wildcardPassiveIds: resConfig?.wildcardPassiveIds
          },
          'PLAYER',
          `A${idx + 1}`
        );
      });

      rawTeamB = teamBClasses.map((classId, idx) => {
        const resConfig = enableResonant
          ? options?.customResonantLoadouts?.[classId] ?? DEFAULT_CLASS_RESONANT_LOADOUTS[classId]
          : undefined;
        return createSimulatedCombatant(
          {
            classId,
            normalizedLevel: options?.normalizedLevel,
            rng: matchRng,
            wildcardAbilityIds: resConfig?.wildcardAbilityIds,
            wildcardPassiveIds: resConfig?.wildcardPassiveIds
          },
          'ENEMY',
          `B${idx + 1}`
        );
      });
    }

    // 3. Deploy Both Squads Tactically (frontline anchors forward, casters/snipers screened behind)
    const teamAUnits: readonly PlacedUnit[] = placeSquadTactically(
      rawTeamA,
      deployment.playerCoords,
      tileOverrides,
      'PLAYER',
      arenaRadius
    );
    const teamBUnits: readonly PlacedUnit[] = placeSquadTactically(
      rawTeamB,
      deployment.enemyCoords,
      tileOverrides,
      'ENEMY',
      arenaRadius
    );

    const encounter: EncounterDefinition = {
      id: `squad-sim-${m}`,
      name: `Squad Trial ${m + 1}`,
      biome: 'meadow',
      arenaRadius,
      tileOverrides,
      units: [...teamAUnits, ...teamBUnits],
      objectives: [
        {
          id: 'obj-defeat-opponents',
          description: 'Defeat opposing squad',
          condition: {
            kind: 'FACTION_DEFEATED',
            faction: 'ENEMY'
          }
        }
      ]
    };

    const diceRoller = new SeededDiceRoller(baseSeed + m * 101);
    const state = buildEncounterState(encounter, diceRoller);

    // Track unit participation (lazily initializing classes in threat-budget mode)
    const matchUnits = [...teamAUnits, ...teamBUnits];
    for (const p of matchUnits) {
      const cid = p.unit.loadout?.activeClassId ?? p.unit.id;
      if (!telemetry[cid]) {
        telemetry[cid] = initializeTelemetry(cid);
      }
      telemetry[cid].matchesPlayed++;
    }

    // Per-match tracking for target diversity
    const matchControlTargets: Record<string, Record<string, Set<string>>> = {};
    for (const p of matchUnits) {
      const cid = p.unit.loadout?.activeClassId ?? p.unit.id;
      matchControlTargets[cid] = matchControlTargets[cid] ?? {};
    }

    let matchTurns = 0;
    let firstDeathOccurred = false;

    // 4. Combat Turn Loop
    while (state.outcome === 'IN_PROGRESS' && matchTurns < maxTurnsPerMatch) {
      matchTurns++;
      const activeId = state.activeUnitId;
      const cu = state.units.get(activeId);
      if (!cu || cu.isDefeated || cu.currentHp <= 0) {
        continue;
      }

      const activeClass = cu.unit.loadout?.activeClassId;
      const tActor = activeClass ? telemetry[activeClass] : undefined;

      // Telemetry: Elevation at Turn Start
      const startCoord = state.arena.getUnitPosition(activeId);
      const startElev = startCoord ? state.arena.getElevation(startCoord) : 0;
      if (tActor) {
        tActor.totalTurns++;
        if (startElev >= 1) tActor.turnsOnHighGround++;
        if (startElev === 2) tActor.turnsOnPeak++;
      }

      let steps = 0;
      const maxSteps = 10;

      while (steps < maxSteps) {
        steps++;
        if (
          !cu ||
          cu.isDefeated ||
          cu.currentAp <= 0 ||
          state.activeUnitId !== activeId ||
          state.outcome !== 'IN_PROGRESS'
        ) {
          break;
        }

        const currCoord = state.arena.getUnitPosition(activeId);
        const { action } = decideNextActionWithTrace(state, activeId, { diceRoller });

        if (action.type === 'CONSERVE_AP') {
          break;
        }

        if (action.type === 'MOVE') {
          if (currCoord) {
            const tiles = hexDistance(currCoord, action.destination);
            if (tActor) tActor.totalTilesMoved += tiles;
          }
          executeAiAction(state, activeId, action, diceRoller);
        } else if (action.type === 'ABILITY') {
          const abId = action.ability.id;
          const isResonant = cu.unit.loadout?.wildcardAbilityIds?.includes(abId) ?? false;
          if (tActor) {
            tActor.abilityUsages[abId] = (tActor.abilityUsages[abId] ?? 0) + 1;
            tActor.totalAbilityActions++;
            if (isResonant) {
              tActor.resonantAbilityActions++;
              tActor.resonantAbilityUsages[abId] = (tActor.resonantAbilityUsages[abId] ?? 0) + 1;
            } else {
              tActor.kitAbilityActions++;
              tActor.kitAbilityUsages[abId] = (tActor.kitAbilityUsages[abId] ?? 0) + 1;
            }
          }

          // Evaluate attack elevation delta
          const actorElev = currCoord ? state.arena.getElevation(currCoord) : 0;
          let targetElev = 0;
          let targetUnitId: string | undefined;

          if (action.target?.targetUnitId) {
            targetUnitId = action.target.targetUnitId;
            const targetPos = state.arena.getUnitPosition(targetUnitId);
            if (targetPos) targetElev = state.arena.getElevation(targetPos);
          } else if (action.target?.coord) {
            targetElev = state.arena.getElevation(action.target.coord);
            targetUnitId = state.arena.getUnitAt(action.target.coord);
          }

          // Track control target dispersion
          if (targetUnitId && activeClass) {
            matchControlTargets[activeClass][abId] =
              matchControlTargets[activeClass][abId] ?? new Set<string>();
            matchControlTargets[activeClass][abId].add(targetUnitId);
          }

          // Snapshot living HPs to accurately measure actual damage dealt & casualties
          const hpsBefore = new Map<string, number>();
          for (const [uid, u] of state.units.entries()) {
            hpsBefore.set(uid, u.currentHp);
          }

          const logsBefore = state.combatLog.length;
          const execResult = executeAiAction(state, activeId, action, diceRoller);

          if (execResult.type === 'MOVE') {
            const newLogs = state.combatLog.slice(logsBefore);
            if (newLogs.some((l) => l.actionId === 'zone_of_control_halted')) {
              totalZocHalts++;
            }
          }

          if (execResult.type === 'ABILITY' && execResult.resolution) {
            const res = execResult.resolution;
            if (tActor && res.type === 'ATTACK' && res.details) {
              tActor.totalAttacks++;
              const outcome = res.details.hitOutcome;
              if (outcome === 'CRITICAL_HIT') tActor.crits++;
              else if (outcome === 'SOLID_HIT') tActor.hits++;
              else if (outcome === 'GRAZE') tActor.grazes++;
              else if (outcome === 'MISS') tActor.misses++;

              tActor.totalGrossDamage += res.details.rawDamage ?? 0;
              if (actorElev > targetElev) {
                tActor.attacksFromHighGround++;
              }
            }

            // Damage soaked by primary target
            if (targetUnitId && res.type === 'ATTACK' && res.details) {
              const targetCu = state.units.get(targetUnitId);
              const targetCid = targetCu?.unit.loadout?.activeClassId;
              if (targetCid && telemetry[targetCid]) {
                telemetry[targetCid].totalDamageSoaked += res.details.mitigation ?? 0;
              }
            }

            // Track actual net damage dealt across all units (including AoE/Cleave)
            let damagedCount = 0;
            for (const [uid, u] of state.units.entries()) {
              const before = hpsBefore.get(uid) ?? u.currentHp;
              const loss = Math.max(0, before - u.currentHp);
              if (loss > 0) {
                damagedCount++;
                if (tActor) {
                  tActor.totalNetDamage += loss;
                }
                const victimCid = u.unit.loadout?.activeClassId;
                if (victimCid && telemetry[victimCid]) {
                  telemetry[victimCid].totalDamageTaken += loss;
                }

                // Check fatal casualties
                if (before > 0 && (u.currentHp <= 0 || u.isDefeated)) {
                  if (tActor) tActor.kills++;
                  if (victimCid && telemetry[victimCid]) {
                    telemetry[victimCid].deaths++;
                    if (!firstDeathOccurred) {
                      firstDeathOccurred = true;
                      telemetry[victimCid].firstDeaths++;
                    }
                  }
                }
              }
            }

            if (action.ability.aoeRadius && action.ability.aoeRadius > 0 && tActor) {
              tActor.aoeCasts++;
              const centerCoord =
                action.target?.coord ??
                (action.target?.targetUnitId ? state.arena.getUnitPosition(action.target.targetUnitId) : currCoord);
              if (centerCoord) {
                const aoeHexes = getHexesInRange(centerCoord, action.ability.aoeRadius);
                let targetsInAoe = 0;
                for (const hex of aoeHexes) {
                  const uId = state.arena.getUnitAt(hex);
                  if (uId && uId !== activeId) {
                    const targetUnit = state.units.get(uId);
                    if (targetUnit && !targetUnit.isDefeated) {
                      targetsInAoe++;
                    }
                  }
                }
                tActor.aoeTotalHits += Math.max(damagedCount, targetsInAoe);
              } else {
                tActor.aoeTotalHits += damagedCount;
              }
            }
          }
        }
      }

      // End active turn cleanly
      if (state.activeUnitId === activeId && state.outcome === 'IN_PROGRESS') {
        endActiveTurn(state);
      }
    }

    totalTurns += matchTurns;

    // 5. Match Outcome & Survival
    const aWon = state.outcome === 'VICTORY';
    const bWon = state.outcome === 'DEFEAT';

    if (aWon) {
      teamAWins++;
      for (const p of teamAUnits) {
        const cid = p.unit.loadout?.activeClassId;
        if (cid && telemetry[cid]) telemetry[cid].matchesWon++;
      }
    } else if (bWon) {
      teamBWins++;
      for (const p of teamBUnits) {
        const cid = p.unit.loadout?.activeClassId;
        if (cid && telemetry[cid]) telemetry[cid].matchesWon++;
      }
    } else {
      timeouts++;
    }

    // Accumulate target dispersion
    for (const [cid, abMap] of Object.entries(matchControlTargets)) {
      if (!telemetry[cid]) continue;
      for (const [abId, set] of Object.entries(abMap)) {
        telemetry[cid].controlAbilityTargets[abId] =
          (telemetry[cid].controlAbilityTargets[abId] ?? 0) + set.size;
      }
    }

    // Track surviving units
    for (const p of matchUnits) {
      const cu = state.units.get(p.unit.id);
      const cid = p.unit.loadout?.activeClassId;
      if (cu && !cu.isDefeated && cu.currentHp > 0 && cid && telemetry[cid]) {
        telemetry[cid].survivedMatches++;
      }
    }
  }

  // 6. Compute Final Percentages & Averages
  for (const t of Object.values(telemetry)) {
    const p = t.matchesPlayed;
    t.winRatePercent = p > 0 ? Math.round((t.matchesWon / p) * 1000) / 10 : 0;
    t.avgGrossDamage = p > 0 ? Math.round((t.totalGrossDamage / p) * 10) / 10 : 0;
    t.avgNetDamage = p > 0 ? Math.round((t.totalNetDamage / p) * 10) / 10 : 0;
    t.avgDamageSoaked = p > 0 ? Math.round((t.totalDamageSoaked / p) * 10) / 10 : 0;
    t.avgDamageTaken = p > 0 ? Math.round((t.totalDamageTaken / p) * 10) / 10 : 0;
    t.avgKills = p > 0 ? Math.round((t.kills / p) * 10) / 10 : 0;
    t.survivalPercent = p > 0 ? Math.round((t.survivedMatches / p) * 1000) / 10 : 0;
    t.avgTilesMoved = p > 0 ? Math.round((t.totalTilesMoved / p) * 10) / 10 : 0;

    const atk = t.totalAttacks;
    t.critPercent = atk > 0 ? Math.round((t.crits / atk) * 1000) / 10 : 0;
    t.hitPercent = atk > 0 ? Math.round((t.hits / atk) * 1000) / 10 : 0;
    t.grazePercent = atk > 0 ? Math.round((t.grazes / atk) * 1000) / 10 : 0;
    t.missPercent = atk > 0 ? Math.round((t.misses / atk) * 1000) / 10 : 0;
    t.vantageAttackPercent = atk > 0 ? Math.round((t.attacksFromHighGround / atk) * 1000) / 10 : 0;

    const turns = t.totalTurns;
    t.highGroundTurnPercent = turns > 0 ? Math.round((t.turnsOnHighGround / turns) * 1000) / 10 : 0;
    t.avgAoeTargetsHit = t.aoeCasts > 0 ? Math.round((t.aoeTotalHits / t.aoeCasts) * 10) / 10 : 0;

    const totalActs = t.kitAbilityActions + t.resonantAbilityActions;
    t.totalAbilityActions = totalActs;
    t.resonantUsagePercent = totalActs > 0
      ? Math.round((t.resonantAbilityActions / totalActs) * 1000) / 10
      : 0;
  }

  return {
    totalMatches: matches,
    timeouts,
    teamAWins,
    teamBWins,
    avgTurnsPerMatch: matches > 0 ? Math.round((totalTurns / matches) * 10) / 10 : 0,
    totalZocHalts,
    classTelemetry: telemetry
  };
}

/**
 * Formats full squad simulation telemetry into an informative ASCII / Markdown dashboard.
 */
export function formatSquadSimulationReport(
  result: SquadSimulationResult,
  customTitle?: string
): string {
  const ranked = Object.values(result.classTelemetry).sort(
    (a, b) => b.winRatePercent - a.winRatePercent
  );

  const title = customTitle ?? 'SQUAD COMBAT SIMULATION REPORT (3v3 Mixed Tiers)';
  const lines: string[] = [
    '=========================================================================================================',
    title,
    `Matches: ${result.totalMatches} | Team A Wins: ${result.teamAWins} | Team B Wins: ${result.teamBWins} | Timeouts: ${result.timeouts} | Avg Turns: ${result.avgTurnsPerMatch} | ZOC Halts: ${result.totalZocHalts ?? 0}`,
    '=========================================================================================================',
    'CLASS LEADERBOARD (Sorted by Win Contribution)',
    '---------------------------------------------------------------------------------------------------------',
    'Class        | Tier | Win Rate | Net Dmg | Gross Dmg | Soaked | Dmg Taken | Kills | Survival | Moves | HighGrd%',
    '---------------------------------------------------------------------------------------------------------'
  ];

  for (const c of ranked) {
    const pad = (str: string | number, len: number) => String(str).padEnd(len);
    lines.push(
      `${pad(c.name, 12)} |  T${c.tier}  | ${pad(c.winRatePercent.toFixed(1) + '%', 8)} | ${pad(c.avgNetDamage.toFixed(1), 7)} | ${pad(c.avgGrossDamage.toFixed(1), 9)} | ${pad(c.avgDamageSoaked.toFixed(1), 6)} | ${pad(c.avgDamageTaken.toFixed(1), 9)} | ${pad(c.avgKills.toFixed(1), 5)} | ${pad(c.survivalPercent.toFixed(1) + '%', 8)} | ${pad(c.avgTilesMoved.toFixed(1), 5)} | ${pad(c.highGroundTurnPercent.toFixed(1) + '%', 8)}`
    );
  }

  lines.push('---------------------------------------------------------------------------------------------------------');
  lines.push('\nATTACK ROLL QUALITY & ELEVATION VANTAGE');
  lines.push('---------------------------------------------------------------------------------------------------------');
  lines.push('Class        | Total Atks | Crit % | Hit %  | Graze % | Miss % | Vantage Atk % | AoE Hits / Cast');
  lines.push('---------------------------------------------------------------------------------------------------------');

  for (const c of ranked) {
    const pad = (str: string | number, len: number) => String(str).padEnd(len);
    const aoeStr = c.aoeCasts > 0 ? `${c.avgAoeTargetsHit.toFixed(1)} (${c.aoeCasts} casts)` : 'N/A';
    lines.push(
      `${pad(c.name, 12)} | ${pad(c.totalAttacks, 10)} | ${pad(c.critPercent.toFixed(1) + '%', 6)} | ${pad(c.hitPercent.toFixed(1) + '%', 6)} | ${pad(c.grazePercent.toFixed(1) + '%', 7)} | ${pad(c.missPercent.toFixed(1) + '%', 6)} | ${pad(c.vantageAttackPercent.toFixed(1) + '%', 13)} | ${aoeStr}`
    );
  }

  lines.push('---------------------------------------------------------------------------------------------------------');
  lines.push('\nRESONANT VS. KIT ABILITY USAGE BREAKDOWN');
  lines.push('---------------------------------------------------------------------------------------------------------');
  lines.push('Class        | Total Casts | Kit Casts (%)       | Resonant Casts (%)  | Resonant Abilities Used');
  lines.push('---------------------------------------------------------------------------------------------------------');

  for (const c of ranked) {
    const pad = (str: string | number, len: number) => String(str).padEnd(len);
    const kitPercentStr = c.totalAbilityActions > 0
      ? ((c.kitAbilityActions / c.totalAbilityActions) * 100).toFixed(1) + '%'
      : '0.0%';
    const kitStr = `${c.kitAbilityActions} (${kitPercentStr})`;
    const resStr = `${c.resonantAbilityActions} (${c.resonantUsagePercent.toFixed(1)}%)`;

    const resonantDetails = Object.entries(c.resonantAbilityUsages)
      .map(([abId, count]) => `${abId}: ${count}`)
      .join(', ');

    lines.push(
      `${pad(c.name, 12)} | ${pad(c.totalAbilityActions, 11)} | ${pad(kitStr, 19)} | ${pad(resStr, 19)} | ${resonantDetails || 'None'}`
    );
  }

  lines.push('---------------------------------------------------------------------------------------------------------');
  lines.push('\nCONTROL & DEBUFF TARGET DISPERSION (Unique Targets Struck in Squad Battles)');
  lines.push('---------------------------------------------------------------------------------------------------------');

  for (const c of ranked) {
    const controlEntries = Object.entries(c.controlAbilityTargets);
    if (controlEntries.length > 0) {
      const summary = controlEntries.map(([abId, count]) => `${abId}: ${count} targets`).join(', ');
      lines.push(`${c.name.padEnd(12)} -> ${summary}`);
    }
  }

  lines.push('=========================================================================================================');
  return lines.join('\n');
}

/**
 * Formats full squad simulation telemetry into deterministic GitHub-Flavored Markdown
 * tables suitable for committed reports under `docs/reports/` (no timestamps).
 */
export function formatSquadSimulationMarkdown(
  result: SquadSimulationResult,
  heading: string
): string {
  const ranked = Object.values(result.classTelemetry).sort(
    (a, b) => b.winRatePercent - a.winRatePercent || a.name.localeCompare(b.name)
  );

  const lines: string[] = [
    `## ${heading}`,
    '',
    `**Matches:** ${result.totalMatches} | **Team A Wins:** ${result.teamAWins} | **Team B Wins:** ${result.teamBWins} | **Timeouts:** ${result.timeouts} | **Avg Turns:** ${result.avgTurnsPerMatch.toFixed(1)} | **ZOC Halts:** ${result.totalZocHalts ?? 0}`,
    '',
    '### Class Leaderboard',
    '',
    '| Rank | Class | Tier | Matches | Win Rate | Net Dmg | Gross Dmg | Soaked | Dmg Taken | Kills | Survival | Moves | HighGrd% |',
    '| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |'
  ];

  ranked.forEach((c, idx) => {
    lines.push(
      `| ${idx + 1} | **${c.name}** | T${c.tier} | ${c.matchesPlayed} | **${c.winRatePercent.toFixed(1)}%** | ${c.avgNetDamage.toFixed(1)} | ${c.avgGrossDamage.toFixed(1)} | ${c.avgDamageSoaked.toFixed(1)} | ${c.avgDamageTaken.toFixed(1)} | ${c.avgKills.toFixed(1)} | ${c.survivalPercent.toFixed(1)}% | ${c.avgTilesMoved.toFixed(1)} | ${c.highGroundTurnPercent.toFixed(1)}% |`
    );
  });

  lines.push(
    '',
    '### Attack Roll Quality & Elevation Vantage',
    '',
    '| Class | Total Atks | Crit % | Hit % | Graze % | Miss % | Vantage Atk % | AoE Hits / Cast |',
    '| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |'
  );

  for (const c of ranked) {
    const aoeStr = c.aoeCasts > 0 ? `${c.avgAoeTargetsHit.toFixed(1)} (${c.aoeCasts} casts)` : 'N/A';
    lines.push(
      `| **${c.name}** | ${c.totalAttacks} | ${c.critPercent.toFixed(1)}% | ${c.hitPercent.toFixed(1)}% | ${c.grazePercent.toFixed(1)}% | ${c.missPercent.toFixed(1)}% | ${c.vantageAttackPercent.toFixed(1)}% | ${aoeStr} |`
    );
  }

  lines.push(
    '',
    '### Resonant vs. Kit Ability Usage',
    '',
    '| Class | Total Casts | Kit Casts (%) | Resonant Casts (%) | Resonant Abilities Used |',
    '| :--- | :---: | :---: | :---: | :--- |'
  );

  for (const c of ranked) {
    const kitPct = c.totalAbilityActions > 0
      ? ((c.kitAbilityActions / c.totalAbilityActions) * 100).toFixed(1)
      : '0.0';
    const resonantDetails = Object.entries(c.resonantAbilityUsages)
      .sort(([aId, aCount], [bId, bCount]) => bCount - aCount || aId.localeCompare(bId))
      .map(([abId, count]) => `\`${abId}\` (${count})`)
      .join(', ');
    lines.push(
      `| **${c.name}** | ${c.totalAbilityActions} | ${c.kitAbilityActions} (${kitPct}%) | ${c.resonantAbilityActions} (${c.resonantUsagePercent.toFixed(1)}%) | ${resonantDetails || 'None'} |`
    );
  }

  lines.push('', '### Control & Debuff Target Dispersion', '');

  for (const c of ranked) {
    const controlEntries = Object.entries(c.controlAbilityTargets).sort(
      ([aId, aCount], [bId, bCount]) => bCount - aCount || aId.localeCompare(bId)
    );
    if (controlEntries.length > 0) {
      const summary = controlEntries.map(([abId, count]) => `\`${abId}\` (${count})`).join(', ');
      lines.push(`- **${c.name}:** ${summary}`);
    }
  }

  return lines.join('\n');
}
