import { CombatState, CombatUnit, SerializedCombatState } from './types';
import { Arena } from '../grid/arena';
import { HexCoord } from '../grid/hex';
import {
  DEFAULT_TERRAIN_BIOME,
  isTerrainBiome,
  isTerrainSurface
} from '../grid/terrain';

export const TRIAL_SERIALIZATION_VERSION = 1;

/**
 * Serializes an active or concluded CombatState into a JSON-safe plain object.
 * Unpacks Map collections (Arena tiles, unit positions, units map) into arrays/records.
 */
export function serializeCombatState(state: CombatState): SerializedCombatState {
  const allTiles = state.arena.getAllTiles().map((t) => ({
    coord: { q: t.coord.q, r: t.coord.r },
    elevation: t.elevation,
    isWalkable: t.isWalkable,
    label: t.label,
    terrainType: t.terrainType,
    occupiedByUnitId: t.occupiedByUnitId
  }));

  const unitPositions: [string, HexCoord][] = [];
  for (const unitId of state.units.keys()) {
    const pos = state.arena.getUnitPosition(unitId);
    if (pos) {
      unitPositions.push([unitId, { q: pos.q, r: pos.r }]);
    }
  }

  const serializedUnits: Record<string, CombatUnit> = {};
  for (const [id, cu] of state.units.entries()) {
    serializedUnits[id] = JSON.parse(JSON.stringify(cu));
  }

  return {
    version: TRIAL_SERIALIZATION_VERSION,
    arena: {
      biome: state.arena.getBiome(),
      tiles: allTiles,
      unitPositions
    },
    units: serializedUnits,
    activeUnitId: state.activeUnitId,
    turnNumber: state.turnNumber,
    combatLog: state.combatLog.map((entry) => ({ ...entry })),
    outcome: state.outcome,
    objectives: state.objectives ? [...state.objectives] : undefined,
    aiDecisionLog: state.aiDecisionLog ? [...state.aiDecisionLog] : undefined,
    partyXpPool: state.partyXpPool ? { ...state.partyXpPool } : { fighter: 0, rogue: 0, mage: 0 },
    seed: state.seed,
    pendingBombardments: state.pendingBombardments ? JSON.parse(JSON.stringify(state.pendingBombardments)) : undefined,
    hexHazards: state.hexHazards ? JSON.parse(JSON.stringify(state.hexHazards)) : undefined,
    exportedAt: Date.now()
  };
}

/**
 * Deserializes a SerializedCombatState payload back into a fully operational CombatState.
 * Reconstructs the Arena instance, two-way spatial occupancy, and units Map.
 */
export function deserializeCombatState(payload: SerializedCombatState): CombatState {
  // Strip preexisting occupiedByUnitId and sanitize any legacy non-surface terrainType values
  const cleanTiles = payload.arena.tiles.map((tile) => ({
    ...tile,
    terrainType: isTerrainSurface(tile.terrainType) ? tile.terrainType : undefined,
    occupiedByUnitId: undefined
  }));

  const biome = isTerrainBiome(payload.arena.biome)
    ? payload.arena.biome
    : DEFAULT_TERRAIN_BIOME;
  const arena = new Arena(cleanTiles, biome);
  for (const [unitId, coord] of payload.arena.unitPositions) {
    arena.setUnitPosition(unitId, coord);
  }

  const units = new Map<string, CombatUnit>();
  for (const [id, cu] of Object.entries(payload.units)) {
    units.set(id, JSON.parse(JSON.stringify(cu)));
  }

  return {
    arena,
    units,
    activeUnitId: payload.activeUnitId,
    turnNumber: payload.turnNumber,
    combatLog: payload.combatLog ? [...payload.combatLog] : [],
    outcome: payload.outcome ?? 'IN_PROGRESS',
    objectives: payload.objectives ? [...payload.objectives] : undefined,
    aiDecisionLog: payload.aiDecisionLog ? [...payload.aiDecisionLog] : undefined,
    partyXpPool: payload.partyXpPool ? { ...payload.partyXpPool } : { fighter: 0, rogue: 0, mage: 0 },
    seed: payload.seed,
    pendingBombardments: payload.pendingBombardments ? JSON.parse(JSON.stringify(payload.pendingBombardments)) : undefined,
    hexHazards: payload.hexHazards ? JSON.parse(JSON.stringify(payload.hexHazards)) : undefined
  };
}

/**
 * Serializes a CombatState to formatted JSON string.
 */
export function exportTrialJson(state: CombatState): string {
  const serialized = serializeCombatState(state);
  return JSON.stringify(serialized, null, 2);
}

function isValidHexCoord(value: unknown): value is HexCoord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const coord = value as Record<string, unknown>;
  return (
    typeof coord.q === 'number' &&
    Number.isFinite(coord.q) &&
    typeof coord.r === 'number' &&
    Number.isFinite(coord.r)
  );
}

/**
 * Parses and validates an imported JSON string into a functional CombatState.
 */
export function importTrialJson(jsonString: string): CombatState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    throw new Error('Malformed trial JSON: Unable to parse string.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid trial JSON: Expected root object.');
  }

  const payload = parsed as Partial<SerializedCombatState>;

  if (payload.version !== TRIAL_SERIALIZATION_VERSION) {
    throw new Error(
      `Incompatible trial version: Expected version ${TRIAL_SERIALIZATION_VERSION}, received ${String(payload.version)}.`
    );
  }

  if (!payload.arena || typeof payload.arena !== 'object' || Array.isArray(payload.arena)) {
    throw new Error('Invalid trial JSON: Missing or malformed arena payload.');
  }

  if (
    !Array.isArray(payload.arena.tiles) ||
    !payload.arena.tiles.every((tile) => {
      if (!tile || typeof tile !== 'object' || Array.isArray(tile)) return false;
      const t = tile as unknown as Record<string, unknown>;
      return (
        isValidHexCoord(t.coord) &&
        typeof t.elevation === 'number' &&
        Number.isFinite(t.elevation) &&
        typeof t.isWalkable === 'boolean'
      );
    })
  ) {
    throw new Error('Invalid trial JSON: Malformed arena.tiles array.');
  }

  if (
    !Array.isArray(payload.arena.unitPositions) ||
    !payload.arena.unitPositions.every(
      (entry) =>
        Array.isArray(entry) &&
        entry.length === 2 &&
        typeof entry[0] === 'string' &&
        isValidHexCoord(entry[1])
    )
  ) {
    throw new Error('Invalid trial JSON: Malformed arena.unitPositions array.');
  }

  if (
    !payload.units ||
    typeof payload.units !== 'object' ||
    Array.isArray(payload.units) ||
    !Object.values(payload.units).every((cu) => {
      if (!cu || typeof cu !== 'object' || Array.isArray(cu)) return false;
      const unitObj = (cu as unknown as Record<string, unknown>).unit;
      return (
        Boolean(unitObj) &&
        typeof unitObj === 'object' &&
        !Array.isArray(unitObj) &&
        typeof (unitObj as Record<string, unknown>).id === 'string'
      );
    })
  ) {
    throw new Error('Invalid trial JSON: Missing or malformed units payload.');
  }

  return deserializeCombatState(payload as SerializedCombatState);
}
