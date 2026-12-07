# Living Pyramid Board Specification

## Purpose

Defines the pure headless 100-triangle Living Pyramid tessellation coordinate model, physical shared-edge adjacency graph, immutable board state representation, and additive company-wide reachability rules shared by UI views and AI rivals.

## Requirements

### Requirement: 100-Triangle Grid Coordinate Mapping
The system SHALL map every class in the 100-class master catalog deterministically to its 10-row equilateral triangle grid position (`row` in `0..9`, `col` in `0..2*row`, and `orientation` `'up'` for even columns or `'down'` for odd columns) as a single shared source of truth consumed by both core board logic and SVG pyramid rendering.

#### Scenario: Mapping apex and corner landmarks
- **WHEN** querying grid coordinates for `warrior` (`#00`), `thief` (`#81`), `wizard` (`#99`), and `bard` (`#42`)
- **THEN** `warrior` maps to `(row 0, col 0, up)`, `thief` maps to `(row 9, col 0, up)`, `wizard` maps to `(row 9, col 18, up)`, and `bard` maps to `(row 6, col 6, up)`

#### Scenario: Parity with rendered pyramid geometry
- **WHEN** comparing the core grid coordinate mapping against rendered pyramid triangle geometry for all 100 classes
- **THEN** every class has identical `row`, `col`, and `orientation` values and every pair of adjacent classes shares two geometric triangle vertices forming a physical shared edge

### Requirement: Physical Shared-Edge Adjacency Graph
The system SHALL expose a static, undirected, connected, bipartite adjacency graph across all 100 pyramid triangles based strictly on physical shared triangle edges (`135` undirected edges total: `3` degree-1 corner vertices, `24` degree-2 non-corner perimeter upright tiles, and `73` degree-3 interior upright and inverted tiles).

#### Scenario: Corner opening adjacency chains
- **WHEN** querying physical edge-neighbors for the three foundational corners and their immediate neighbors
- **THEN** `warrior` connects only to `knight`, which connects to `warrior`, `cavalier`, and `berserker`; `thief` connects only to `infiltrator`, which connects to `thief`, `highwayman`, and `cat-burglar`; and `wizard` connects only to `sorcerer`, which connects to `wizard`, `warlock`, and `witch`

#### Scenario: Graph symmetry and structural invariants
- **WHEN** inspecting all 100 nodes in the adjacency graph
- **THEN** adjacency is symmetric for every pair (`B` is a neighbor of `A` if and only if `A` is a neighbor of `B`), every edge connects an upright tile to an inverted tile, all 100 triangles belong to a single connected component, and querying an unknown class identifier returns an empty neighbor list

### Requirement: Living Pyramid Board State Initialization and Claim History
The system SHALL represent Living Pyramid board progress as an immutable state containing per-triangle ordered star-claim histories (`claims` of 0 to 3 entries, each recording `starRank` `1 | 2 | 3`, `ownerId`, and `round`) for all 100 catalog classes plus a required `stagedTriangleId` (`string | null`) field, initialized on every newly created campaign. Each triangle's current Star Rank (`0 | 1 | 2 | 3`), current owner (`string | null`), and whether a given company has previously cleared it SHALL be derived directly from its ordered `claims` history.

#### Scenario: Creating an initial Living Pyramid board
- **WHEN** a new campaign is created
- **THEN** `campaign.pyramidBoard` is initialized with all 100 catalog class IDs set to `{ claims: [] }` (deriving Star Rank `0` and owner `null`) and `stagedTriangleId` set to `null`

#### Scenario: Deriving Star Rank, current owner, and prior clearers from claim history
- **WHEN** a triangle has ordered claims `[{ starRank: 1, ownerId: 'player', round: 1 }, { starRank: 2, ownerId: 'rival-1', round: 4 }]`
- **THEN** its derived Star Rank is `2`, its derived current owner is `'rival-1'`, and prior-clear queries report `true` for both `'player'` and `'rival-1'` and `false` for `'rival-2'`

### Requirement: Additive Company-Wide Reachability Engine
The system SHALL compute a company's Living Pyramid frontier from the permanent Novice origin (always opening the three foundational corners `warrior`, `thief`, and `wizard`) plus the union of all permanently unlocked classes in `unit.progression.constellation` across the entire company roster (ignoring equipped `activeClassId` and regardless of whether a unit is staged or rested), opening each unlocked class and all of its physical shared-edge neighbors.

#### Scenario: All-Novice starting company reach
- **WHEN** evaluating reachability for a company whose roster consists only of Level-0 Novices with empty constellations on a fresh board
- **THEN** the company's reachable triangles are exactly `warrior`, `thief`, and `wizard`

#### Scenario: Permanent Novice origin after all units ascend
- **WHEN** all units on a company roster have ascended to `warrior` (leaving zero Level-0 Novices on the roster)
- **THEN** `thief` and `wizard` remain reachable alongside `warrior` and its edge-neighbor `knight` because no Wayfarer ever loses the Novice origin

#### Scenario: Constellation-driven reach across rested and active roster units
- **WHEN** a rested unit in Campfire Commons has unlocked `knight` in its constellation while actively equipping `warrior`, and no staged unit has unlocked `knight`
- **THEN** `knight` and its touching edge-neighbors (`warrior`, `cavalier`, and `berserker`) are included in the company's frontier and reachable triangles

#### Scenario: Reachability ignores equipped active class changes
- **WHEN** a unit with `['warrior', 'knight']` in its constellation switches its equipped `activeClassId` between `warrior` and `knight`
- **THEN** the company's frontier and reachable triangle set remain unchanged

### Requirement: Ascendant Sanctuary Lockout Exclusion
The system SHALL exclude any triangle whose derived Star Rank is `3` (3 claims recorded — Ascendant Sanctuary) from a company's open reachable triangles while preserving its membership in the underlying constellation frontier.

#### Scenario: Excluding a 3-star locked corner and interior tile
- **WHEN** `warrior` and `knight` each have 3 recorded claims (`starRank` `1`, `2`, and `3`) on the board for a company that has unlocked `warrior` and `knight`
- **THEN** `warrior` and `knight` remain in the company's constellation frontier, neither appears in the company's open reachable triangles, and their non-locked neighbors (`cavalier`, `berserker`, plus `thief` and `wizard`) remain reachable

### Requirement: Deterministic Triangle Staging and Per-Triangle Seeding
The system SHALL provide a pure campaign transition that stages a specified triangle class identifier on `pyramidBoard.stagedTriangleId` only when that triangle is currently open and reachable for the company roster (inside the company frontier and below `3★`). Staging a triangle SHALL generate `currentEncounter` deterministically from the campaign's current seed, current stage, and the selected triangle's class identifier using the class-themed Living Pyramid encounter generator anchored to that triangle's class and `(Force, Finesse, Focus)` discipline recipe, so that re-staging the same triangle within the same stage yields identical enemy contenders and arena topography, while staging a different triangle yields a distinct class-themed encounter. Attempting to stage an unknown, Beyond Reach, or `3★` locked triangle SHALL be rejected with an error.

#### Scenario: Staging a reachable triangle deterministically
- **WHEN** a player stages `warrior`, then stages `wizard`, and then re-stages `warrior` during Stage 1
- **THEN** `pyramidBoard.stagedTriangleId` updates each time, `warrior` stages a Fighter-themed encounter led by a `Warrior`, `wizard` stages a Mage-themed encounter led by a `Wizard`, and re-staging `warrior` reproduces the exact same enemy roster, arena biome, and tile overrides as the first staging of `warrior`

#### Scenario: Rejecting an unreachable or locked triangle
- **WHEN** staging is requested for a triangle outside the company's open frontier (such as `knight` for an all-Novice company) or for a triangle already locked at `3★`
- **THEN** the staging transition rejects the request with a validation error and does not mutate the board state

### Requirement: Basic First-Star Claim Recording on Victory
Upon resolving a victorious bout when `pyramidBoard.stagedTriangleId` references a `0★` Dormant triangle (`claims.length === 0`), the system SHALL append a `1★` player claim (`{ starRank: 1, ownerId: 'player', round: currentStage }`) to that triangle's claim history and clear `stagedTriangleId` to `null`. If the staged triangle already holds `1★` or higher, victory SHALL preserve its existing claim history unchanged (reserving `2★`/`3★` escalation for a subsequent phase) while clearing `stagedTriangleId` to `null`.

#### Scenario: Kindling a Dormant triangle on victory
- **WHEN** the player wins a bout staged on a `0★` Dormant `warrior` triangle during stage 1
- **THEN** `pyramidBoard.tiles['warrior'].claims` contains `[{ starRank: 1, ownerId: 'player', round: 1 }]` (deriving Star Rank `1` and owner `'player'`) and `pyramidBoard.stagedTriangleId` resets to `null`

#### Scenario: Winning on an already-kindled triangle preserves claim rank
- **WHEN** the player wins a bout staged on a `warrior` triangle that already has a `1★` claim
- **THEN** `pyramidBoard.tiles['warrior'].claims` retains its existing `1★` claim without escalating to `2★`, and `pyramidBoard.stagedTriangleId` resets to `null`
