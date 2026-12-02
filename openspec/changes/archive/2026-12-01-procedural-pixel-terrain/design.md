# Design

## Context

See [proposal.md](./proposal.md) for motivation and scope. Currently:
- [HexGridSvg.tsx](../../../../src/ui/combat/HexGridSvg.tsx) renders every hex top surface as a single `<polygon>` whose `fill` switches between flat slate RGBA values and tactical highlight colors, while elevated prism walls use static dark-slate `<linearGradient>` defs (`#prism-wall-sw`, `#prism-wall-se`).
- [elevationGeometry.ts](../../../../src/ui/combat/elevationGeometry.ts) already owns exact pointy-top hex coordinates (`DEFAULT_HEX_RADIUS = 38`, `ELEVATION_Y_OFFSET = 14`) and extruded SW/SE wall quads (`getExtrudedPrismWalls`).
- [encounterGenerator.ts](../../../../src/core/campaign/encounterGenerator.ts) generates terraced elevation (`h = 0, 1, 2`) and `RUINS` obstacles (`terrainType: 'OBSTACLE'`), while [HexGridSvg.test.tsx](../../../../src/ui/combat/HexGridSvg.test.tsx) renders `<HexGridSvg />` via `renderToStaticMarkup` in Node/Vitest (no HTML `<canvas>` 2D context).

## Goals / Non-Goals

**Goals:**
- Deliver crisp, unfeathered pixel-art terrain textures that match the visual density of existing 60–68px pixel unit/ruins sprites (`pixelScale = 2` SVG units per virtual pixel on 32x32 seamless tiles).
- Give all 4 playable biomes (`meadow`, `volcanic`, `desert`, `glacier`) distinct `+0`, `+1`, and `+2+` elevation visual tiers plus biome-matched stratified 2.5D cliff walls and overhang lips.
- Keep zero per-render canvas overhead via deterministic memoized texture caching and zero runtime failures in Node/Vitest SSR renders.
- Keep `water` and `lava` texture archetypes/palettes cleanly integrated in `terrainTextures.ts` so Horizon 2 can turn them on without re-architecting the renderer.

**Non-Goals:**
- Cross-hex terrain feathering or per-tile baked blend canvases (explicitly rejected during visual prototyping in favor of crisp tabletop hexes).
- Gameplay mechanics for water, lava, or environmental hazards (impassability, island prevention, `blocksLoS` decoupling, knockback/leaping, status effects, AI heuristics) — deferred to Horizon 2 #5.
- Astral Ruin biome or dungeon flagstone tilesets (deferred until a clear art direction exists).

## Decisions

### 1. Pure Headless Mask Engine + Cached Offscreen Canvas Data URLs
- **Decision:** Implement `src/ui/combat/terrainTextures.ts` in two clear layers:
  1. **Pure headless layer:** Deterministic PRNG hashing, periodic tileable 2D value noise, 4x4 ordered Bayer dithering, and 32x32 4-shade `Uint8Array` mask generators (`speckle`, `rock`, `dune`, `facet`, `strata`, plus dormant `ripple` and `cracked`) paired with a declarative `TERRAIN_BIOMES` / `TERRAIN_SURFACES` palette registry.
  2. **Browser encoder layer:** Converts each `Uint8Array` mask + 4-color palette to a `data:image/png` URL via a shared 32x32 offscreen `<canvas>`, cached in a module-level `Map<string, TerrainTextureBundle>` keyed by `(surfaceKey, seed)`.
- **SSR / Vitest fallback:** When `typeof document === 'undefined'` or `canvas.getContext('2d')` returns `null`, the encoder returns `null` for data URLs and `HexGridSvg` falls back cleanly to the tier's mid-base hex color (`tier.top[1]`, `wall[1]`, `wall[2]`) instead of `url(#...)`.
- **Alternatives considered:**
  - *Hand-authored hex PNGs*: High art burden, alignment risk across zoom/elevation, inflexible for future biomes.
  - *Per-tile baked canvases with Bayer edge feathering*: Prototyped and rejected — user preferred crisp unfeathered hex edges, and SVG `<pattern>` fills avoid baking 37–91 individual canvases per encounter.

### 2. Required `biome` on `EncounterDefinition` & Clean Separation of Obstacles from `terrainType`
- **Decision:**
  - Add a typed `TerrainBiome = 'meadow' | 'volcanic' | 'desert' | 'glacier'` and `TerrainSurface = 'grass' | 'rock' | 'desert' | 'ice' | 'water' | 'lava'` in `src/core/grid/terrain.ts` (lightweight types + biome-to-default-surface lookup, zero gameplay side effects).
  - Make `readonly biome: TerrainBiome` **required** on `EncounterDefinition` so TypeScript enforces explicit biome selection on all encounters in code and tests. Add `biome: TerrainBiome = 'meadow'` to `Arena` (`getBiome(): TerrainBiome`) and `createRadialArena`, and keep `?? 'meadow'` fallback strictly at persistence/deserialization boundaries (`stateSerializer.ts` and legacy IndexedDB campaign save hydration) so old saves still load cleanly.
  - In `generateStageEncounter`, roll `biome` deterministically from `rng` across `['meadow', 'volcanic', 'desert', 'glacier']`. Set `biome: 'meadow'` on `noviceSandbox` and existing encounter test/simulation literals.
  - **Clean obstacle separation:** Narrow `HexTile.terrainType` and `EncounterTileOverride.terrainType` to `readonly terrainType?: TerrainSurface`. Remove `terrainType: 'OBSTACLE'` from `generateArenaTerrain` (keeping `isWalkable: false` and `label: 'RUINS'`), update `HexGridSvg.tsx` obstacle resolution to `tile.label ?? 'ruins'` (decoupled from `terrainType`), and clean up the 4 test files (`arcanistMechanics.test.ts`, `catBurglarIntegration.test.ts`, `displacement.test.ts`, `grid.test.ts`) that previously placed `'OBSTACLE'`/`'RUINS'` in `terrainType`. Obstacles and ruins standees remain fully supported and now sit cleanly atop any underlying terrain surface.
- **Alternatives considered:**
  - *Keeping `biome?: TerrainBiome` optional and filtering `'OBSTACLE'`/`'RUINS'` strings in the renderer*: Avoids ~20 small test-literal updates, but weakens type safety and leaves obstacle markers conflated with ground terrain types.

### 3. Per-Biome `+0 / +1 / +2` Elevation Tiers
- **Decision:** Each playable land surface defines an `elevTiers` tuple `[tier0, tier1, tier2]` (clamped via `Math.min(2, Math.max(0, elevation))`), where each tier specifies `{ archetype, top: [c0, c1, c2, c3], lip }`:
  - `meadow` (`grass`): `+0` Valley Grass (`speckle`) -> `+1` Sunlit Highland Turf (`speckle`) -> `+2` Mossy Alpine Ridge (`rock`).
  - `volcanic` (`rock`): `+0` Charcoal Ash Plain (`rock`) -> `+1` Smoky Basalt Terrace (`rock`) -> `+2` Scorched Caldera Rim (`rock`).
  - `desert` (`desert`): `+0` Shifting Dunes (`dune`) -> `+1` Terracotta Sandstone (`rock`) -> `+2` Sun-Bleached Mesa Cap (`rock`).
  - `glacier` (`ice`): `+0` Deep Glacial Ice (`facet`) -> `+1` Frosted Ice Shelf (`facet`) -> `+2` Wind-Swept Snow Cap (`speckle`).
- **Cliff walls:** Each biome shares a directional rock-strata texture shaded darker (`0.78x`) on `southwest` and lighter (`1.04x`) on `southeast`, topped by a `3.5px` overhang lip polygon filled with the active elevation tier's `lip` color plus a thin bottom shadow stroke.

### 4. Two-Layer SVG Tile Rendering & Light-Biome Contrast
- **Decision:** In `HexGridSvg.tsx`, decouple base terrain rendering from tactical overlays inside `lifted-tile-cap`:
  1. **Base terrain polygon:** Always filled with `url(#terrain-top-<surface>-<tier>)` (or solid fallback in SSR) with crisp dark hex border (`rgba(7, 10, 18, 0.48)`).
  2. **Directional bevel:** Subtle north-edge highlight polyline (`V3->V4->V5->V0`) and south-edge shadow polyline (`V0->V1->V2->V3`), scaled softly on lighter biomes.
  3. **Deterministic micro-props:** Small pixel-aligned `<rect>` clusters (grass blades, pebbles, ice glints) keyed by `(q, r)`, rendered inside `lifted-tile-cap` so they lift with stepping stones and suppressed when `isObstacle || isPathStep`.
  4. **Tactical overlay polygon (conditional):** Rendered *above* the base terrain only when `isPathStep`, `isReachable`, `isCandidate`, `isRange`, `isDeploymentZone`, or `isHovered`, using semi-transparent fills and crisp strokes/glows.
- **Light-biome contrast:** On `desert` and `glacier` tiles, coordinate labels (`q,r`) use a subtle dark-outlined or darker translucent text fill (or dark text-shadow/stroke) instead of faint white `rgba(255, 255, 255, 0.2)` so coordinates and highlights stay legible on bright sand/snow.

### 5. Dormant Liquid Animation Guard
- **Decision:** `terrainTextures.ts` supports 3-frame texture generation for animated surfaces (`water`, `lava`). `HexGridSvg.tsx` checks whether any tile in `allTiles` resolves to an animated surface before attaching any frame-cycling timer, keeping CPU/timer usage at zero during Phase 1 land-only encounters.

## Risks / Trade-offs

- **SVG pattern crispness across browsers** → Apply `image-rendering: pixelated` (and existing `.pixel-art` CSS class) directly on `<pattern><image>` elements and use `patternUnits="userSpaceOnUse"` with `width={64} height={64}` (`32 * 2` virtual scale) so textures remain razor-sharp across pan/zoom.
- **Tactical highlight readability on warm Desert sand** → Amber range/path overlays over tan sand have lower contrast than over dark slate; strengthen overlay stroke contrast and keep desert `+0/+1/+2` palettes muted/mid-value so `#fbbf24` / `#06b6d4` glows pop cleanly.
- **Existing tests expecting specific SVG attributes in `HexGridSvg.test.tsx`** → Preserve all existing CSS class names (`hex-tile-group`, `prism-walls`, `lifted-tile-cap`, `elevation-badge`, `obstacle-ruins-glyph`), `data-testid` attributes, and `pointer-events-none` on prism walls and decorative layers; update only assertions that checked old flat slate fill colors if any exist.
- **RNG stream shift in `generateStageEncounter`** → Rolling biome from `rng` at the **end** of `generateStageEncounter` (after squad assembly, terrain generation, and unit placement) prevents shifting existing deterministic encounter seeds' enemy rosters, elevations, and obstacle placements!
