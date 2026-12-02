# Procedural Terrain Rendering Specification

## Purpose

Generates deterministic pixel-art terrain textures from 4-shade grayscale masks and hue-shifted biome palettes, rendering crisp hex surfaces with per-biome elevation tiers, stratified 2.5D cliff prism walls, overhang lips, micro-props, and cleanly layered tactical overlays in the combat arena.

## ADDED Requirements

### Requirement: Deterministic Procedural Pixel-Art Texture Generation
The terrain rendering system SHALL generate deterministic, tileable 4-shade grayscale surface masks across procedural texture archetypes (`speckle`, `rock`, `dune`, `facet`, `strata`, `ripple`, and `cracked`) and map each shade index (`0..3`) through a terrain-specific 4-color palette. Identical biome, terrain, elevation tier, and seed inputs SHALL produce identical texture output across renders.

#### Scenario: Deterministic mask generation for identical seeds
- **WHEN** surface masks are generated twice for the same archetype and seed
- **THEN** the resulting 4-shade pixel arrays are byte-for-byte identical

#### Scenario: Dormant liquid texture generation capability
- **WHEN** texture assets are requested for `water` (`ripple`) or `lava` (`cracked`) surfaces
- **THEN** the texture generator produces multi-frame pixel-art textures mapped through their respective 4-color palettes without requiring manual tileset files

### Requirement: Per-Biome Elevation Tier Surface Styling
The terrain rendering system SHALL support 4 playable combat biomes (`meadow`, `volcanic`, `desert`, `glacier`), where each biome defines distinct visual surface tiers for elevation levels `0`, `1`, and `2+` so terrain height is visually legible from surface styling in addition to elevation contours:
- **Meadow**: `+0` Valley Grass, `+1` Sunlit Highland Turf, `+2+` Mossy Alpine Ridge
- **Volcanic**: `+0` Charcoal Ash Plain, `+1` Smoky Basalt Terrace, `+2+` Scorched Caldera Rim
- **Desert**: `+0` Shifting Dunes, `+1` Terracotta Sandstone, `+2+` Sun-Bleached Mesa Cap
- **Glacier**: `+0` Deep Glacial Ice, `+1` Frosted Ice Shelf, `+2+` Wind-Swept Snow Cap

#### Scenario: Distinct elevation tier patterns within a single biome
- **WHEN** an arena in the `meadow` biome contains tiles at elevations `0`, `1`, and `2`
- **THEN** each elevation tier renders with its corresponding biome-tier surface texture rather than a uniform flat fill

#### Scenario: Underlying terrain surface rendered beneath obstacles and ruins
- **WHEN** an obstacle tile (`isWalkable: false`, e.g. `label: 'RUINS'`) has either an explicit `terrainType` surface or an omitted `terrainType`
- **THEN** the tile renders its explicit surface (or the arena biome's default surface when omitted) for its elevation underneath the obstacle standee, preserving full obstacle blocking and ruins standee rendering

### Requirement: Stratified 2.5D Cliff Walls and Overhang Lips
The terrain rendering system SHALL render extruded 2.5D prism side walls on elevated tiles (`elevation >= 1`) using biome-matched rock-strata textures with directional shading (darker Southwest face, lighter Southeast face) and a top-edge overhang lip tinted to the tile's surface elevation tier.

#### Scenario: Elevated tile renders shaded cliff walls and overhang lip
- **WHEN** a hex tile with `elevation >= 1` is rendered
- **THEN** its Southwest and Southeast extruded prism walls display directional rock-strata textures with a colored overhang lip along the upper cliff edge

#### Scenario: Ground-level tile renders no cliff walls or overhang lips
- **WHEN** a hex tile with `elevation = 0` is rendered
- **THEN** no extruded cliff wall or overhang lip elements are emitted for that tile

### Requirement: Crisp Hex Presentation with Bevels and Deterministic Micro-Props
The terrain rendering system SHALL preserve crisp, unfeathered hexagon borders with subtle directional north-highlight and south-shadow edge bevels and deterministic pixel micro-props seeded by tile coordinates `(q, r)`. Micro-props SHALL be omitted on obstacle tiles and active movement-path step tiles to avoid visual clutter.

#### Scenario: Deterministic micro-prop placement on walkable ground
- **WHEN** a walkable non-obstacle hex tile is rendered across hover or state updates
- **THEN** any decorative pixel micro-props remain stable at the same coordinates without jitter and lift together with the tile surface during movement-path previews

#### Scenario: Micro-props omitted on obstacle and path-step tiles
- **WHEN** a tile is an obstacle or part of an active movement-path preview
- **THEN** decorative micro-props are suppressed on that tile so ruins sprites and step badges remain unobstructed

### Requirement: Layered Tactical Overlays Over Terrain Textures
The combat arena renderer SHALL render base terrain surfaces and tactical state overlays (reachable movement range, ability range, stepping-stone path preview, deployment zone, and hover highlight) as separate stacked layers so terrain textures remain visible beneath semi-transparent tactical indicators and contrast remains readable across all biomes.

#### Scenario: Reachable tile preserves underlying terrain texture
- **WHEN** a walkable tile is highlighted as reachable during movement selection
- **THEN** the tile renders its biome terrain surface polygon underneath a semi-transparent cyan tactical overlay polygon rather than replacing the terrain fill

#### Scenario: Coordinate labels and elevation badges remain legible on light biomes
- **WHEN** tiles are rendered in lighter biomes such as `desert` or `glacier`
- **THEN** elevation badges, coordinate labels, and tactical highlight borders retain readable contrast against the textured surface

### Requirement: Headless and Server-Side Render Fallback Safety
The terrain rendering system SHALL operate cleanly in non-browser environments where HTML canvas 2D contexts are unavailable (such as static markup rendering and unit test suites) by falling back to solid biome-tier palette colors without throwing runtime errors.

#### Scenario: Rendering the hex grid in a headless test environment
- **WHEN** the combat hex grid is rendered via static server markup without browser canvas support
- **THEN** rendering succeeds without error and emits valid SVG tile fills corresponding to the arena's biome and elevation tiers
