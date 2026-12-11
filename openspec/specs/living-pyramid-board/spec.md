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
The system SHALL represent Living Pyramid board progress as an immutable state containing per-triangle ordered star-claim histories (`claims` of 0 to 3 entries, each recording `starRank` `1 | 2 | 3`, `ownerId`, and `round`) for all 100 catalog classes, a required `stagedTriangleId` (`string | null`) field, and per-round `rivalIntents` (`readonly RivalRoundIntent[]`, mapping each Rival Company to its current-round `triangleId` or `null`), initialized on every newly created campaign. Each triangle's current Star Rank (`0 | 1 | 2 | 3`), current owner (`string | null`), and whether a given company has previously cleared it SHALL be derived directly from its ordered `claims` history.

#### Scenario: Creating an initial Living Pyramid board
- **WHEN** a new campaign is created
- **THEN** `campaign.pyramidBoard` is initialized with all 100 catalog class IDs set to `{ claims: [] }` (deriving Star Rank `0` and owner `null`), `stagedTriangleId` set to `null`, and `rivalIntents` populated deterministically for all 3 drafted Rival Companies

#### Scenario: Deriving Star Rank, current owner, and prior clearers from claim history
- **WHEN** a triangle has ordered claims `[{ starRank: 1, ownerId: 'player', round: 1 }, { starRank: 2, ownerId: 'rival-1', round: 4 }]`
- **THEN** its derived Star Rank is `2`, its derived current owner is `'rival-1'`, and prior-clear queries report `true` for both `'player'` and `'rival-1'` and `false` for `'rival-2'`

### Requirement: Additive Company-Wide Reachability Engine
The system SHALL compute a company's Living Pyramid frontier strictly additively as the union of:
1. The permanent Novice origin (always opening the three foundational corners `warrior`, `thief`, and `wizard`),
2. All permanently unlocked classes in `unit.progression.constellation` across the entire company roster (ignoring equipped `activeClassId` and regardless of whether a unit is staged or rested) plus all of their physical shared-edge neighbors, and
3. All triangles that the specified company has ever cleared (`hasCompanyClearedTile(tile, ownerId)`, defaulting to `'player'`) plus all of their physical shared-edge neighbors.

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

#### Scenario: Claiming a triangle opens its touching edge-neighbors without unlocking its class
- **WHEN** a company whose roster has unlocked `thief` (but not `infiltrator`) wins and claims `infiltrator` (`1★`) on the board
- **THEN** `infiltrator` and its touching edge-neighbors (`thief`, `highwayman`, and `cat-burglar`) are included in that company's frontier and open reachable triangles

#### Scenario: Company-cleared reach stays strictly additive after a rival flips a tile
- **WHEN** `'player'` clears `infiltrator` at `1★` and `'rival-1'` later flips `infiltrator` to `2★`
- **THEN** `'player'` retains `infiltrator`, `highwayman`, and `cat-burglar` in its frontier because `'player'` previously cleared `infiltrator`
- **AND** another company `'rival-2'` that has neither unlocked `infiltrator` nor cleared `infiltrator` does not gain reach to `highwayman` or `cat-burglar` from `'player'` or `'rival-1'` clearing it

### Requirement: Ascendant Sanctuary Lockout Exclusion
The system SHALL exclude any triangle whose derived Star Rank is `3` (3 claims recorded — Ascendant Sanctuary) from a company's open reachable triangles while preserving its membership in the underlying constellation frontier.

#### Scenario: Excluding a 3-star locked corner and interior tile
- **WHEN** `warrior` and `knight` each have 3 recorded claims (`starRank` `1`, `2`, and `3`) on the board for a company that has unlocked `warrior` and `knight`
- **THEN** `warrior` and `knight` remain in the company's constellation frontier, neither appears in the company's open reachable triangles, and their non-locked neighbors (`cavalier`, `berserker`, plus `thief` and `wizard`) remain reachable

### Requirement: Deterministic Triangle Staging and Per-Triangle Seeding
The system SHALL provide a pure campaign transition that stages a specified triangle class identifier on `pyramidBoard.stagedTriangleId` only when that triangle is currently open and reachable for the company roster (inside the company frontier, below `3★`, and not locked by a Rival-vs-Rival bout for the current round). Staging a triangle SHALL derive `challengeStarRank` as `currentStarRank + 1` (`1 | 2 | 3`) and generate `currentEncounter` deterministically from the campaign's current seed, current stage, the selected triangle's class identifier, and `challengeStarRank` using the class-themed Living Pyramid encounter generator anchored to that triangle's class and `(Force, Finesse, Focus)` discipline recipe, so that re-staging the same triangle within the same stage yields identical enemy contenders, Star Rank context, and arena topography, while staging a different triangle yields a distinct class-themed encounter. Attempting to stage an unknown, Beyond Reach, `3★` locked, or Rival-vs-Rival locked triangle SHALL be rejected with an error.

#### Scenario: Staging a reachable triangle deterministically
- **WHEN** a player stages `warrior`, then stages `wizard`, and then re-stages `warrior` during Stage 1 (when neither is rival-locked)
- **THEN** `pyramidBoard.stagedTriangleId` updates each time, `warrior` stages a `1★` Fighter-themed encounter led by a `Warrior` with `pyramidContext` `{ triangleId: 'warrior', starRank: 1 }`, `wizard` stages a `1★` Mage-themed encounter led by a `Wizard`, and re-staging `warrior` reproduces the exact same enemy roster, arena biome, and tile overrides as the first staging of `warrior`

#### Scenario: Staging an already-kindled or radiant triangle targets the next Star Rank
- **WHEN** a player stages `warrior` while `warrior` currently holds `1★` Kindled (and later while it holds `2★` Radiant)
- **THEN** `currentEncounter` is generated at `challengeStarRank: 2` (`pyramidContext.starRank === 2`) on the `1★` ground and `challengeStarRank: 3` (`pyramidContext.starRank === 3`) on the `2★` ground with escalated enemy threat budgets

#### Scenario: Rejecting an unreachable or locked triangle
- **WHEN** staging is requested for a triangle outside the company's open frontier (such as `knight` for an all-Novice company with no clears), for a triangle already locked at `3★`, or for a triangle currently locked by 2 clashing Rival Companies
- **THEN** the staging transition rejects the request with a validation error and does not mutate the board state

### Requirement: Escalating Star Rank Claim Recording and Complete 3-Star Lockout
The system SHALL expose the next challenge Star Rank (`1 | 2 | 3`, or `null` when locked at `3★`) for any Living Pyramid triangle as `currentStarRank + 1` whenever `currentStarRank < 3`. Upon resolving a victorious bout on a staged or targeted triangle below `3★`, the system SHALL append an escalating claim `{ starRank: currentStarRank + 1, ownerId, round }` to that triangle's ordered `claims` history (escalating `0★ -> 1★ -> 2★ -> 3★` identically whether upgrading a company's own triangle or flipping and upgrading another company's triangle) and clear `stagedTriangleId` to `null`. Once a triangle holds 3 recorded claims (`3★` Ascendant Sanctuary), its ownership SHALL be permanently locked, subsequent claim attempts SHALL be rejected without mutating `claims`, and the triangle SHALL remain excluded from open reachable grounds for the rest of the Conjunction.

#### Scenario: Escalating a triangle from 0★ through 3★ Ascendant Sanctuary
- **WHEN** the player wins staged bouts on `warrior` during Trial 1 (`0★`), Trial 4 (`1★`), and Trial 7 (`2★`)
- **THEN** `pyramidBoard.tiles['warrior'].claims` records `[{ starRank: 1, ownerId: 'player', round: 1 }, { starRank: 2, ownerId: 'player', round: 4 }, { starRank: 3, ownerId: 'player', round: 7 }]`
- **AND** after Trial 7, `warrior` has derived Star Rank `3`, next challenge rank `null`, and is excluded from open reachable triangles while `stagedTriangleId` resets to `null`

#### Scenario: Flipping and upgrading a rival-held triangle atomically
- **WHEN** a `1★` triangle held by `'rival-1'` (`[{ starRank: 1, ownerId: 'rival-1', round: 2 }]`) is won by `'player'` on Trial 5
- **THEN** the triangle appends `{ starRank: 2, ownerId: 'player', round: 5 }`, deriving Star Rank `2`, current owner `'player'`, and prior-clear status `true` for both `'rival-1'` and `'player'`

#### Scenario: Rejecting additional claims on a 3★ Ascendant Sanctuary
- **WHEN** a claim recording is attempted on a triangle that already has 3 recorded claims (`3★` Ascendant Sanctuary)
- **THEN** the triangle's 3-claim history and owner remain unchanged and no 4th claim is appended

### Requirement: Board Rival Intent and Lockout Queries
The system SHALL expose pure board query helpers that return all Rival Company IDs targeting a given triangle in the current round and identify whether a triangle is locked out by a 2-rival Rival-vs-Rival bout (`>= 2` active intents on that triangle).

#### Scenario: Querying single-rival, locked, and uncontested triangles
- **WHEN** `pyramidBoard.rivalIntents` assigns `'rival-1'` and `'rival-2'` to `warrior`, `'rival-3'` to `wizard`, and no rival to `thief`
- **THEN** querying intents for `warrior` returns `['rival-1', 'rival-2']` and reports it as rival-locked
- **AND** querying intents for `wizard` returns `['rival-3']` and reports it as not rival-locked
- **AND** querying intents for `thief` returns `[]` and reports it as not rival-locked
