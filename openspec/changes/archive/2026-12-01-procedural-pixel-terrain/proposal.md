# Proposal

## Why

Battlefield hex tiles in combat arenas are currently flat semi-transparent slate polygons with uniform dark gradient side walls, which visually clashes with the game's pixel-art character tokens and ruins props and makes every encounter feel visually identical. Adding procedural pixel-art terrain textures and distinct biomes transforms combat readability and atmosphere without requiring hand-drawn hex tilesets or risking tile alignment issues.

## What Changes

- Introduce a deterministic procedural pixel-art terrain texture engine (`src/ui/combat/terrainTextures.ts`) using 32x32 4-shade grayscale value masks mapped through hue-shifted 4-color palettes into SVG `<pattern>` fills.
- Support 4 playable land biomes (`meadow`, `volcanic`, `desert`, `glacier`), each with distinct `+0`, `+1`, and `+2` elevation visual tiers (surface archetype + palette + overhang lip) plus directional rock-strata 2.5D cliff prism walls, subtle hex edge bevels, and deterministic pixel micro-props.
- Include dormant `water` (animated ripple) and `lava` (animated cracked magma) texture generators and palettes in the texture library so Horizon 2 tactical terrain mechanics can enable them later without rewriting the renderer; Phase 1 encounters do not spawn liquid tiles or alter movement/LoS rules.
- Deterministically roll one of the 4 biomes per generated stage encounter in `generateStageEncounter` (and set `biome: 'meadow'` on `noviceSandbox`), make `biome: TerrainBiome` required on `EncounterDefinition`, and propagate biome metadata through `Arena` and `CombatState` serialization (with `'meadow'` fallback strictly at legacy save/JSON deserialization boundaries).
- Narrow `HexTile.terrainType` and `EncounterTileOverride.terrainType` to a strict `TerrainSurface` union (`'grass' | 'rock' | 'desert' | 'ice' | 'water' | 'lava'`), removing legacy `'OBSTACLE'`/`'RUINS'` values from `terrainType` so obstacles (`isWalkable: false`, `label: 'RUINS'`) cleanly sit on top of any underlying ground terrain surface.
- Separate base terrain polygon rendering from semi-transparent tactical state overlays (reachable, ability range, stepping-stone path preview, deployment zones, hover) in `HexGridSvg.tsx` so terrain remains visible beneath highlights and maintains readability on lighter biomes (Desert, Glacier).
- Provide clean headless/SSR fallback fills when browser `<canvas>` is unavailable so Vitest `renderToStaticMarkup` suites remain fast and deterministic.

### Version Assessment

- **Target Version**: `0.30.0` (Minor bump from `0.29.0`).
- **Rationale**: Adds a new, backward-compatible visual capability (procedural pixel-art terrain rendering and deterministic combat biomes) with no breaking gameplay or save-format changes.

## Capabilities

### New Capabilities
- `procedural-terrain-rendering`: Procedural 4-shade grayscale-mask and palette-mapped pixel-art terrain texture generation, per-biome `+0/+1/+2` elevation surface tiers, stratified 2.5D cliff walls with overhang lips, directional bevels, deterministic micro-props, layered tactical highlight overlays, SSR/test fallback rendering, and dormant liquid (`water`/`lava`) texture support.

### Modified Capabilities
- `encounter-generation`: Deterministically assign a combat biome (`meadow`, `volcanic`, `desert`, `glacier`) to each generated stage encounter and propagate biome metadata into the instantiated `Arena` without altering obstacle placement or traversability rules.

## Impact

- **Core Grid & Encounter Data**: `src/core/grid/arena.ts`, `src/core/grid/templates.ts`, `src/core/combat/encounter.ts`, `src/core/campaign/encounterGenerator.ts`, `src/core/combat/stateSerializer.ts`, `src/data/encounters/noviceSandbox.ts`.
- **Combat Presentation**: New `src/ui/combat/terrainTextures.ts`, updates to `src/ui/combat/HexGridSvg.tsx` (layered terrain/overlay polygons, `<pattern>` defs, cliff lips, micro-props, contrast tuning).
- **Tests & Release Metadata**: New unit tests for headless mask/palette generation and biome determinism (`src/ui/combat/terrainTextures.test.ts`), updates to `src/ui/combat/HexGridSvg.test.tsx` and `src/core/campaign/encounterGenerator.test.ts`, plus `CHANGELOG.md` and `package.json` (`0.30.0`).
- **Deferred (Out of Scope)**: Gameplay mechanics for water, lava, or other tactical hazards (impassability/island connectivity, `blocksLoS` decoupling, knockback/leaping interactions, status triggers, AI awareness) remain parked in Horizon 2 #5 of `docs/plans/ROADMAP.md`.
