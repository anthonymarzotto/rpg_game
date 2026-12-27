import { Unit, Faction, UnitGender } from '../types/unit';
import { Archetype } from '../types/class';
import { AIProfile } from '../ai/types';
import { HexCoord, HEX_DIRECTIONS, hexDistance, getHexNeighbors } from '../grid/hex';
import { createRadialArena } from '../grid/templates';
import { PLAYABLE_BIOMES, TerrainBiome } from '../grid/terrain';
import {
  EncounterDefinition,
  PlacedUnit,
  EncounterTileOverride
} from '../combat/encounter';
import { createRng, shuffle } from '../prng';
import {
  getStageDeploymentBudget,
  getStageHostileBonusThreat
} from './threatBudget';
import { createRecruit } from '../units/unitFactory';
import { advanceArchetypeLevel } from '../progression/pyramid';
import { CLASS_CATALOG, CLASS_REGISTRY, CLASSES_BY_ID } from '../../data/classes';
import { ClassDefinition } from '../types/class';
import { ClassPackage } from '../types/classPackage';
import { getClassPackage, NOVICE_CLASS_ID } from '../../data/packages';
import { computeDerivedVitals } from '../units/vitals';
import { assignEnemyTitles, generateBoutTitle } from '../../data/names';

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

  // Collect candidate domain abilities and passives from prior unlocked classes in the constellation
  const priorClassIds = progression.constellation.filter((c) => c !== classId);
  const candidateDomainAbilities: string[] = [];
  const candidatePassives: string[] = [];

  for (const cId of priorClassIds) {
    const pkg = getClassPackage(cId);
    if (pkg) {
      for (const dAbility of pkg.domainAbilities) {
        if (!candidateDomainAbilities.includes(dAbility.id)) {
          candidateDomainAbilities.push(dAbility.id);
        }
      }
      if (pkg.passive && !candidatePassives.includes(pkg.passive.id)) {
        candidatePassives.push(pkg.passive.id);
      }
    }
  }

  // If prior classes provided domain abilities, equip up to 2; otherwise fallback to non-strike starter abilities
  let wildcardAbilities: string[];
  if (candidateDomainAbilities.length > 0) {
    const shuffled = rng ? shuffle(candidateDomainAbilities, rng) : candidateDomainAbilities;
    wildcardAbilities = shuffled.slice(0, 2);
  } else {
    wildcardAbilities = recruit.starterAbilityIds.filter((aid) => aid !== 'strike').slice(0, 2);
  }

  // Select wildcard passive from prior classes or fallback to momentum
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
      activeClassId: classId,
      wildcardAbilityIds: wildcardAbilities,
      wildcardPassiveIds: [wildcardPassive]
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

    const tierCost = 10 + tier * 15;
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
  while (remaining >= 10 && squad.length < maxUnits) {
    squad.push(createEnemyUnit(`enemy-${unitIndex++}`, NOVICE_CLASS_ID, rng));
    remaining -= 10;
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
    // Frontline anchors claim center first among Brawlers
    if (a.isAnchor && !b.isAnchor) {
      return -1;
    }
    if (b.isAnchor && !a.isAnchor) {
      return 1;
    }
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
      const depth = absCol - minAbsCol; // 0 = front row, 1..2 = mid row, 3+ = back row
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
        // Prefer backline rows (depth >= 2) behind the frontline
        if (depth === 0) {
          score -= 22;
        } else {
          score += Math.min(depth, 3) * 10;
        }

        // High-ground terrace perch bonus
        score += elev * 15;
        score -= absR * 1.5;

        // Screening bonus behind an already-placed friendly Brawler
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
        // Prefer outer North/South wings (|r| larger) near forward/mid rows
        score += Math.min(absR, maxAbsR) * 7;
        if (depth <= 1) {
          score += 8 - depth * 2;
        } else {
          score -= depth * 4;
        }
        score += elev * 3;

        // Split wings if another Skirmisher is already placed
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
      // All candidate deployment hexes are occupied: search outward into unoccupied walkable arena hexes
      // on the unit's side of the field rather than overlapping an occupied tile.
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
 * Non-walkable obstacles and h=2 peaks are kept strictly in the neutral center strip
 * outside deployment zones, while h=1 elevation terraces may spread into deployment zones.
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

  // Collect all radial arena coordinates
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

  // Eligible interior coordinates (strictly inside perimeter, excluding deployment zones)
  const interiorCoords = allCoords.filter((c) => {
    const dist = hexDistance(c, { q: 0, r: 0 });
    return dist < radius && !spawnSet.has(`${c.q},${c.r}`);
  });

  // Candidate coordinates for h=1 terrace spreading (includes interior and deployment zone hexes)
  const terraceCandidateCoords = allCoords.filter((c) => {
    const dist = hexDistance(c, { q: 0, r: 0 });
    return dist < radius || spawnSet.has(`${c.q},${c.r}`);
  });

  for (let attempt = 0; attempt < 12; attempt++) {
    const elevationMap = new Map<string, number>();

    // 1. Seed 1-2 peak foci (h = 2) strictly in the neutral interior
    const numPeaks = radius >= 4 ? (rng() < 0.75 ? 2 : 1) : 1;
    const peakCandidates = shuffle(
      interiorCoords.filter((c) => hexDistance(c, { q: 0, r: 0 }) <= Math.max(1, radius - 2)),
      rng
    );
    const peaks = peakCandidates.slice(0, numPeaks);
    for (const p of peaks) {
      elevationMap.set(`${p.q},${p.r}`, 2);
    }

    // 2. Flood-fill surrounding terraces (h = 1), allowing spread into deployment zones
    for (const p of peaks) {
      const neighbors = getHexNeighbors(p);
      for (const n of neighbors) {
        const key = `${n.q},${n.r}`;
        if (allCoordSet.has(key) && !elevationMap.has(key)) {
          // Asymmetrical terrace contour: 75% chance for adjacent to be terrace, leaving some raw cliff edges (h=2 -> h=0)
          if (rng() < 0.75) {
            elevationMap.set(key, 1);
          }
        }
      }
    }

    // Secondary terrace spreading for Radius 3+ (can spill h=1 terraces into deployment zones)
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

    // 3. Place 2 to 4 obstacles (RUINS) strictly in the neutral interior outside deployment zones
    const numObstacles = 2 + Math.floor(rng() * 3);
    const obstacleCandidates = shuffle(
      interiorCoords.filter((c) => !peaks.some((p) => p.q === c.q && p.r === c.r)),
      rng
    );
    const obstacleCoords = obstacleCandidates.slice(0, numObstacles);
    const obstacleSet = new Set(obstacleCoords.map((c) => `${c.q},${c.r}`));

    // 4. Verify traversable path connectivity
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

    // Check connectivity from first player spawn to all other spawns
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

  // Fallback: flat ground without overrides if all generation attempts failed
  return [];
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
  // Roll biome last so existing deterministic encounter seeds keep identical squads, elevation, and obstacles
  const biome: TerrainBiome =
    PLAYABLE_BIOMES[Math.floor(rng() * PLAYABLE_BIOMES.length)] ?? 'meadow';

  return {
    id: `stage-${stage}-encounter-${effectiveSeed}`,
    name: boutTitle,
    biome,
    arenaRadius: radius,
    tileOverrides,
    units: placedUnits,
    objectives: [
      {
        id: 'rout_enemies',
        description: 'Bring all rival contenders to yield',
        condition: { kind: 'FACTION_DEFEATED', faction: 'ENEMY' }
      }
    ]
  };
}
