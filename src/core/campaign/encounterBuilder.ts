import { Unit, Faction } from '../types/unit';
import { ClassPackage } from '../types/classPackage';
import { AIProfile } from '../ai/types';
import { HexCoord, HEX_DIRECTIONS, hexDistance, getHexNeighbors } from '../grid/hex';
import { createRadialArena } from '../grid/templates';
import { PLAYABLE_BIOMES, TerrainBiome } from '../grid/terrain';
import {
  EncounterDefinition,
  PlacedUnit,
  EncounterTileOverride,
  EncounterPyramidContext
} from '../combat/encounter';
import { shuffle } from '../prng';
import { MAX_WILDCARD_ABILITIES, NOVICE_PASSIVE_ID } from '../units/loadout';
import { getClassPackage, NOVICE_CLASS_ID } from '../../data/packages';
import { generateBoutTitle } from '../../data/names';

export type ClassPackageLookup = (classId: string) => ClassPackage | undefined;

export interface AssembleEncounterParams {
  readonly id: string;
  /** Optional explicit bout title; when omitted, generates a deterministic title from `rng` before rolling biome. */
  readonly name?: string;
  readonly stage: number;
  readonly playerUnits: readonly Unit[];
  readonly enemyUnits: readonly Unit[];
  readonly rng: () => number;
  readonly pyramidContext?: EncounterPyramidContext;
}

/**
 * Shared arena sizing rule used by stage, Living Pyramid, and Rival Company encounters.
 */
export function resolveEncounterArenaRadius(stage: number, totalUnits: number): number {
  return totalUnits >= 7 ? 5 : stage === 1 ? 3 : 4;
}

/**
 * Generates candidate player (West) and enemy (East) deployment coordinates for the given radius.
 * Uses horizontal screen-column projection (col = 2*q + r) to create symmetric full-height
 * deployment crescents across the North-to-South span of the radial arena:
 * - Radius 3: |2*q + r| >= 3 (8 hexes per side)
 * - Radius 4: |2*q + r| >= 4 (12 hexes per side)
 * - Radius 5: |2*q + r| >= 5 (18 hexes per side)
 */
export function getDeploymentZones(radius: number): {
  readonly playerCoords: readonly HexCoord[];
  readonly enemyCoords: readonly HexCoord[];
} {
  const effectiveRadius = Math.max(2, radius);
  const threshold = effectiveRadius <= 3 ? Math.min(3, effectiveRadius) : effectiveRadius === 4 ? 4 : 5;

  const playerCoords: HexCoord[] = [];
  const enemyCoords: HexCoord[] = [];

  for (let q = -effectiveRadius; q <= effectiveRadius; q++) {
    const r1 = Math.max(-effectiveRadius, -q - effectiveRadius);
    const r2 = Math.min(effectiveRadius, -q + effectiveRadius);
    for (let r = r1; r <= r2; r++) {
      const col = 2 * q + r;
      if (col <= -threshold) {
        playerCoords.push({ q, r });
      } else if (col >= threshold) {
        enemyCoords.push({ q, r });
      }
    }
  }

  // Sort deterministically: front-to-back (|2q+r| ascending), then center-to-wings (|r| ascending, r ascending)
  const sortZone = (a: HexCoord, b: HexCoord) => {
    const absColA = Math.abs(2 * a.q + a.r);
    const absColB = Math.abs(2 * b.q + b.r);
    if (absColA !== absColB) return absColA - absColB;
    const absRA = Math.abs(a.r);
    const absRB = Math.abs(b.r);
    if (absRA !== absRB) return absRA - absRB;
    return a.r - b.r;
  };

  playerCoords.sort(sortZone);
  enemyCoords.sort(sortZone);

  const maxCandidates = effectiveRadius <= 3 ? 8 : effectiveRadius === 4 ? 12 : 18;
  return {
    playerCoords: playerCoords.slice(0, maxCandidates),
    enemyCoords: enemyCoords.slice(0, maxCandidates)
  };
}

function isFrontlineAnchor(unit: Unit): boolean {
  const classId = unit.loadout?.activeClassId;
  if (!classId || classId === NOVICE_CLASS_ID) return false;
  return getClassPackage(classId)?.formationRole === 'frontline_anchor';
}

/**
 * Resolves the tactical formation role for a unit from its class package or base attributes.
 * Classes declaring `formationRole` as `'frontline_anchor'` or `'frontline_vanguard'` deploy as BRAWLER vanguards.
 */
export function resolveUnitTacticalRole(unit: Unit): AIProfile {
  const classId = unit.loadout?.activeClassId;
  if (classId && classId !== NOVICE_CLASS_ID) {
    const pkg = getClassPackage(classId);
    if (pkg?.formationRole === 'frontline_anchor' || pkg?.formationRole === 'frontline_vanguard') {
      return 'BRAWLER';
    }
    if (pkg?.formationRole === 'skirmisher') {
      return 'SKIRMISHER';
    }
    if (pkg?.formationRole === 'backline') {
      return 'SNIPER';
    }
    if (pkg?.aiProfile) {
      return pkg.aiProfile;
    }
  }

  const { force, finesse, focus } = unit.baseAttributes;
  if (focus > force && focus >= finesse) {
    return 'SNIPER';
  }
  if (finesse > force && finesse > focus) {
    return 'SKIRMISHER';
  }
  return 'BRAWLER';
}

/**
 * Places a squad onto candidate deployment coordinates using deterministic role-aware tactical scoring:
 * - BRAWLER: Forward row closest to center, central lanes (|r| small), anti-clumping spacing.
 * - SNIPER / SUPPORT: Back/mid rows behind frontline, prioritizes h>=1 terrace elevation and Brawler screening.
 * - SKIRMISHER: Outer North/South flank wings (|r| larger) on forward/mid rows, balancing wings.
 */
export function placeSquadTactically(
  units: readonly Unit[],
  candidateCoords: readonly HexCoord[],
  tileOverrides: readonly EncounterTileOverride[] = [],
  faction: Faction = 'ENEMY',
  arenaRadius?: number
): readonly PlacedUnit[] {
  if (units.length === 0 || candidateCoords.length === 0) {
    return [];
  }

  const elevationMap = new Map<string, number>();
  const blockedSet = new Set<string>();
  for (const ov of tileOverrides) {
    const key = `${ov.coord.q},${ov.coord.r}`;
    if (ov.elevation !== undefined) {
      elevationMap.set(key, ov.elevation);
    }
    if (ov.isWalkable === false) {
      blockedSet.add(key);
    }
  }

  const walkableCandidates = candidateCoords.filter(
    (c) => !blockedSet.has(`${c.q},${c.r}`)
  );
  const pool = walkableCandidates.length > 0 ? walkableCandidates : candidateCoords;

  const minAbsCol = Math.min(...pool.map((c) => Math.abs(2 * c.q + c.r)));
  const maxAbsR = Math.max(1, ...pool.map((c) => Math.abs(c.r)));

  const rolePriority: Record<AIProfile, number> = {
    BRAWLER: 0,
    SNIPER: 1,
    SUPPORT: 2,
    SKIRMISHER: 3
  };

  const indexedUnits = units.map((unit, originalIndex) => ({
    unit,
    originalIndex,
    role: resolveUnitTacticalRole(unit),
    isAnchor: isFrontlineAnchor(unit)
  }));

  // Order units for placement so frontline Brawlers anchor first, then Snipers/Supports screen behind them, then Skirmishers take wings
  const placementOrder = [...indexedUnits].sort((a, b) => {
    const prioDiff = rolePriority[a.role] - rolePriority[b.role];
    if (prioDiff !== 0) return prioDiff;
    if (a.isAnchor && !b.isAnchor) return -1;
    if (b.isAnchor && !a.isAnchor) return 1;
    return a.originalIndex - b.originalIndex;
  });

  const occupied = new Map<string, { coord: HexCoord; role: AIProfile; unit: Unit }>();
  const assignedByIndex = new Map<number, HexCoord>();

  for (const entry of placementOrder) {
    let bestCoord: HexCoord | undefined;
    let bestScore = -Infinity;

    for (const coord of pool) {
      const key = `${coord.q},${coord.r}`;
      if (occupied.has(key)) continue;

      const absCol = Math.abs(2 * coord.q + coord.r);
      const depth = absCol - minAbsCol;
      const absR = Math.abs(coord.r);
      const elev = elevationMap.get(key) ?? 0;

      let score = 0;

      if (entry.role === 'BRAWLER') {
        score -= depth * 18;
        score -= absR * (entry.isAnchor ? 6 : 2.5);
        score += elev * 2;

        for (const placed of occupied.values()) {
          const dist = hexDistance(coord, placed.coord);
          if (dist === 1) {
            score -= placed.role === 'BRAWLER' ? 5 : 3;
          } else if (dist === 2 && placed.role === 'BRAWLER') {
            score += 4;
          }
        }
      } else if (entry.role === 'SNIPER' || entry.role === 'SUPPORT') {
        if (depth === 0) {
          score -= 22;
        } else {
          score += Math.min(depth, 3) * 10;
        }

        score += elev * 15;
        score -= absR * 1.5;

        let isScreened = false;
        let isAheadOrEqualToAnyBrawler = false;
        for (const placed of occupied.values()) {
          if (placed.role === 'BRAWLER') {
            const brawlerAbsCol = Math.abs(2 * placed.coord.q + placed.coord.r);
            if (brawlerAbsCol < absCol && Math.abs(placed.coord.r - coord.r) <= 1) {
              isScreened = true;
            }
            if (brawlerAbsCol >= absCol) {
              isAheadOrEqualToAnyBrawler = true;
            }
          }
          const dist = hexDistance(coord, placed.coord);
          if (dist === 1 && (placed.role === 'SNIPER' || placed.role === 'SUPPORT')) {
            score -= 2;
          }
        }
        if (isScreened) {
          score += 9;
        }
        if (isAheadOrEqualToAnyBrawler) {
          score -= 14;
        }
      } else if (entry.role === 'SKIRMISHER') {
        score += Math.min(absR, maxAbsR) * 7;
        if (depth <= 1) {
          score += 8 - depth * 2;
        } else {
          score -= depth * 4;
        }
        score += elev * 3;

        for (const placed of occupied.values()) {
          if (placed.role === 'SKIRMISHER') {
            if ((placed.coord.r < 0 && coord.r > 0) || (placed.coord.r > 0 && coord.r < 0)) {
              score += 10;
            } else if (hexDistance(coord, placed.coord) === 1) {
              score -= 10;
            }
          } else if (hexDistance(coord, placed.coord) === 1) {
            score -= 5;
          }
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestCoord = coord;
      }
    }

    let chosen = bestCoord;
    if (!chosen) {
      const inferredRadius =
        arenaRadius ??
        Math.max(
          3,
          ...pool.map((c) => Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(c.q + c.r)))
        );
      const overflowCandidates: HexCoord[] = [];
      for (let q = -inferredRadius; q <= inferredRadius; q++) {
        const r1 = Math.max(-inferredRadius, -q - inferredRadius);
        const r2 = Math.min(inferredRadius, -q + inferredRadius);
        for (let r = r1; r <= r2; r++) {
          const key = `${q},${r}`;
          if (!occupied.has(key) && !blockedSet.has(key)) {
            overflowCandidates.push({ q, r });
          }
        }
      }
      overflowCandidates.sort((a, b) => {
        const colA = 2 * a.q + a.r;
        const colB = 2 * b.q + b.r;
        const sideDiff = faction === 'PLAYER' ? colA - colB : colB - colA;
        if (sideDiff !== 0) return sideDiff;
        const absRDiff = Math.abs(a.r) - Math.abs(b.r);
        if (absRDiff !== 0) return absRDiff;
        return a.r - b.r;
      });
      chosen = overflowCandidates[0] ?? pool[entry.originalIndex % pool.length];
    }
    occupied.set(`${chosen.q},${chosen.r}`, {
      coord: chosen,
      role: entry.role,
      unit: entry.unit
    });
    assignedByIndex.set(entry.originalIndex, chosen);
  }

  const facing = faction === 'PLAYER' ? HEX_DIRECTIONS.EAST : HEX_DIRECTIONS.WEST;

  return units.map((unit, idx) => ({
    unit: { ...unit, faction },
    coord: assignedByIndex.get(idx) ?? pool[idx % pool.length],
    facing
  }));
}

/**
 * Procedurally generates terraced elevation topography and obstacles ensuring
 * guaranteed traversable path connectivity between player and enemy deployment zones.
 */
export function generateArenaTerrain(
  radius: number,
  playerSpawns: readonly HexCoord[],
  enemySpawns: readonly HexCoord[],
  rng: () => number
): readonly EncounterTileOverride[] {
  const spawnSet = new Set(
    [...playerSpawns, ...enemySpawns].map((c) => `${c.q},${c.r}`)
  );

  const allCoords: HexCoord[] = [];
  const allCoordSet = new Set<string>();
  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r++) {
      allCoords.push({ q, r });
      allCoordSet.add(`${q},${r}`);
    }
  }

  const interiorCoords = allCoords.filter((c) => {
    const dist = hexDistance(c, { q: 0, r: 0 });
    return dist < radius && !spawnSet.has(`${c.q},${c.r}`);
  });

  const terraceCandidateCoords = allCoords.filter((c) => {
    const dist = hexDistance(c, { q: 0, r: 0 });
    return dist < radius || spawnSet.has(`${c.q},${c.r}`);
  });

  for (let attempt = 0; attempt < 12; attempt++) {
    const elevationMap = new Map<string, number>();

    const numPeaks = radius >= 4 ? (rng() < 0.75 ? 2 : 1) : 1;
    const peakCandidates = shuffle(
      interiorCoords.filter((c) => hexDistance(c, { q: 0, r: 0 }) <= Math.max(1, radius - 2)),
      rng
    );
    const peaks = peakCandidates.slice(0, numPeaks);
    for (const p of peaks) {
      elevationMap.set(`${p.q},${p.r}`, 2);
    }

    for (const p of peaks) {
      const neighbors = getHexNeighbors(p);
      for (const n of neighbors) {
        const key = `${n.q},${n.r}`;
        if (allCoordSet.has(key) && !elevationMap.has(key)) {
          if (rng() < 0.75) {
            elevationMap.set(key, 1);
          }
        }
      }
    }

    for (const p of peaks) {
      for (const c of terraceCandidateCoords) {
        const key = `${c.q},${c.r}`;
        if (!elevationMap.has(key)) {
          const d = hexDistance(p, c);
          if ((d === 2 && rng() < 0.35) || (spawnSet.has(key) && d <= 3 && rng() < 0.22)) {
            elevationMap.set(key, 1);
          }
        }
      }
    }

    const numObstacles = 2 + Math.floor(rng() * 3);
    const obstacleCandidates = shuffle(
      interiorCoords.filter((c) => !peaks.some((p) => p.q === c.q && p.r === c.r)),
      rng
    );
    const obstacleCoords = obstacleCandidates.slice(0, numObstacles);
    const obstacleSet = new Set(obstacleCoords.map((c) => `${c.q},${c.r}`));

    const arena = createRadialArena(radius);
    for (const c of allCoords) {
      const key = `${c.q},${c.r}`;
      const elev = elevationMap.get(key) ?? 0;
      const isObstacle = obstacleSet.has(key);
      const existing = arena.getTile(c);
      if (existing) {
        arena.setTile({
          ...existing,
          elevation: elev,
          isWalkable: !isObstacle
        });
      }
    }

    const reachable = arena.getReachableHexes(playerSpawns[0], 99);
    const reachableSet = new Set(reachable.map((c) => `${c.q},${c.r}`));
    const connectsToEnemy = enemySpawns.every((c) => reachableSet.has(`${c.q},${c.r}`));

    if (connectsToEnemy) {
      const overrides: EncounterTileOverride[] = [];

      for (const c of allCoords) {
        const key = `${c.q},${c.r}`;
        const elev = elevationMap.get(key) ?? 0;
        const isObstacle = obstacleSet.has(key);

        if (isObstacle) {
          overrides.push({
            coord: c,
            elevation: elev,
            isWalkable: false,
            label: 'RUINS'
          });
        } else if (elev > 0) {
          overrides.push({
            coord: c,
            elevation: elev,
            isWalkable: true
          });
        }
      }

      return overrides;
    }
  }

  return [];
}

/**
 * Shared encounter assembly pipeline unifying arena radius selection, deployment zone calculation,
 * terrain generation, tactical placement, biome rolling, and standard rout objectives.
 */
export function assembleEncounterDefinition(params: AssembleEncounterParams): EncounterDefinition {
  const { id, name, stage, playerUnits, enemyUnits, rng, pyramidContext } = params;
  const totalUnits = playerUnits.length + enemyUnits.length;
  const radius = resolveEncounterArenaRadius(stage, totalUnits);
  const { playerCoords, enemyCoords } = getDeploymentZones(radius);
  const tileOverrides = generateArenaTerrain(radius, playerCoords, enemyCoords, rng);

  const placedPlayerUnits = placeSquadTactically(
    playerUnits,
    playerCoords,
    tileOverrides,
    'PLAYER',
    radius
  );
  const placedEnemyUnits = placeSquadTactically(
    enemyUnits,
    enemyCoords,
    tileOverrides,
    'ENEMY',
    radius
  );
  const placedUnits: PlacedUnit[] = [...placedPlayerUnits, ...placedEnemyUnits];

  const resolvedName = name ?? generateBoutTitle(rng);
  const biome: TerrainBiome =
    PLAYABLE_BIOMES[Math.floor(rng() * PLAYABLE_BIOMES.length)] ?? 'meadow';

  return {
    id,
    name: resolvedName,
    biome,
    arenaRadius: radius,
    tileOverrides,
    units: placedUnits,
    ...(pyramidContext ? { pyramidContext } : {}),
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
 * Shared wildcard ability & passive selector for generated enemy units across
 * `encounterGenerator.ts` and `pyramidEncounter.ts`.
 */
export function selectEnemyWildcards(params: {
  readonly activeClassId: string;
  readonly constellation: readonly string[];
  readonly starterAbilityIds: readonly string[];
  readonly rng?: () => number;
  readonly packageProvider?: ClassPackageLookup;
  readonly excludeActiveCoreAbilities?: boolean;
}): {
  readonly wildcardAbilityIds: readonly string[];
  readonly wildcardPassiveIds: readonly string[];
} {
  const {
    activeClassId,
    constellation,
    starterAbilityIds,
    rng,
    packageProvider = getClassPackage,
    excludeActiveCoreAbilities = false
  } = params;

  const activePkg = packageProvider(activeClassId);
  const activeCoreAbilityIds = new Set<string>(
    excludeActiveCoreAbilities && activePkg
      ? [activePkg.signatureAbility.id, ...activePkg.domainAbilities.map((a) => a.id)]
      : []
  );
  const activeInnatePassiveId = excludeActiveCoreAbilities ? activePkg?.passive.id : undefined;

  const priorClassIds = constellation.filter((c) => c !== activeClassId);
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

  let wildcardAbilityIds: string[];
  if (candidateDomainAbilities.length > 0) {
    const ordered = rng ? shuffle(candidateDomainAbilities, rng) : candidateDomainAbilities;
    wildcardAbilityIds = ordered.slice(0, MAX_WILDCARD_ABILITIES);
  } else {
    wildcardAbilityIds = starterAbilityIds
      .filter((aid) => aid !== 'strike' && !activeCoreAbilityIds.has(aid))
      .slice(0, MAX_WILDCARD_ABILITIES);
  }

  let wildcardPassive = NOVICE_PASSIVE_ID;
  if (candidatePassives.length > 0) {
    wildcardPassive = rng
      ? candidatePassives[Math.floor(rng() * candidatePassives.length)]
      : candidatePassives[0];
  }

  return {
    wildcardAbilityIds,
    wildcardPassiveIds: [wildcardPassive]
  };
}
