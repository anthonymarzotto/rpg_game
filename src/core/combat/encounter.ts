import { Unit } from '../types/unit';
import { HexCoord, HexDirection } from '../grid/hex';
import { createRadialArena } from '../grid/templates';
import {
  TerrainBiome,
  TerrainSurface,
  DEFAULT_TERRAIN_BIOME,
  isTerrainBiome
} from '../grid/terrain';
import { CombatState, EncounterObjective } from './types';
import { createCombatState } from './resolver';
import { DiceRoller } from './dice';
export { applyPreEncounterSetup } from './resolver';

/**
 * Unit placement on the tactical grid.
 */
export interface PlacedUnit {
  readonly unit: Unit;
  readonly coord: HexCoord;
  readonly facing?: HexDirection;
}

/**
 * Custom tile override for walls, obstacles, or elevation.
 */
export interface EncounterTileOverride {
  readonly coord: HexCoord;
  readonly isWalkable?: boolean;
  readonly elevation?: number;
  readonly label?: string;
  readonly terrainType?: TerrainSurface;
}

/**
 * Living Pyramid challenge metadata attached to pyramid-generated encounters.
 */
export interface EncounterPyramidContext {
  readonly triangleId: string;
  readonly starRank: 1 | 2 | 3;
  readonly rivalCompanyId?: string;
  readonly rivalCompanyName?: string;
}

/**
 * Declarative definition of a combat encounter map, participant roster, and objectives.
 */
export interface EncounterDefinition {
  readonly id: string;
  readonly name: string;
  readonly biome: TerrainBiome;
  readonly arenaRadius?: number;
  readonly tileOverrides?: readonly EncounterTileOverride[];
  readonly units: readonly PlacedUnit[];
  readonly initialActiveUnitId?: string;
  readonly objectives?: readonly EncounterObjective[];
  readonly background?: string;
  readonly pyramidContext?: EncounterPyramidContext;
}

/**
 * Instantiates a concrete CombatState from an EncounterDefinition.
 */
export function buildEncounterState(
  definition: EncounterDefinition,
  diceRoller?: DiceRoller
): CombatState {
  const radius = definition.arenaRadius ?? 3;
  const biome: TerrainBiome = isTerrainBiome(definition.biome)
    ? definition.biome
    : DEFAULT_TERRAIN_BIOME;
  const arena = createRadialArena(radius, 0, biome);

  if (definition.tileOverrides) {
    for (const override of definition.tileOverrides) {
      const existing = arena.getTile(override.coord);
      if (existing) {
        arena.setTile({
          ...existing,
          isWalkable: override.isWalkable ?? existing.isWalkable,
          elevation: override.elevation ?? existing.elevation,
          label: override.label ?? existing.label,
          terrainType: override.terrainType ?? existing.terrainType
        });
      }
    }
  }

  const units: Unit[] = [];
  for (const placed of definition.units) {
    units.push(placed.unit);
    arena.setUnitPosition(placed.unit.id, placed.coord);
  }

  const state = createCombatState(
    arena,
    units,
    definition.initialActiveUnitId,
    undefined,
    definition.objectives,
    diceRoller
  );
  for (const placed of definition.units) {
    if (placed.facing !== undefined) {
      const cu = state.units.get(placed.unit.id);
      if (cu) {
        cu.facing = placed.facing;
      }
    }
  }

  return state;
}
