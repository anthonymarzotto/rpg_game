# Design: Living Pyramid Adjacency Graph & Reachability Engine

## Context

See `proposal.md` for motivation and scope. Currently, `CLASS_CATALOG` (`src/data/classes.ts`) defines all 100 classes in index order `0..99`, and `src/ui/pyramid/geometry.ts` computes each tile's 10-row equilateral triangle `(row, col, orientation)` inline while generating SVG polygons (`STAR_POINTS`). `CampaignState` (`src/core/campaign/types.ts`) currently tracks linear `stage` progression with `SAVE_VERSION = 4` (`src/core/storage/types.ts`) and has no Living Pyramid board representation.

## Goals / Non-Goals

**Goals:**
- Provide a pure, deterministic, immutable TypeScript module `src/core/campaign/pyramidBoard.ts` that owns the 10-row tessellation coordinate mapping, static 100-node edge-adjacency graph, `PyramidBoardState`, and company-wide reachability engine.
- Eliminate coordinate duplication by exporting the `(row, col, orientation)` mapping from core and importing it in `src/ui/pyramid/geometry.ts` (`ui -> core -> data`).
- Support both Player Company reach (`readonly Unit[]`) and future Phase 2B Rival Company AI / Pyramid Lens (`ReadonlySet<string> | readonly string[]`) via clean composable reachability primitives.
- Integrate required `pyramidBoard: PyramidBoardState` into `CampaignState` and bump `SAVE_VERSION` from `4` to `5`.

**Non-Goals:**
- No React/SVG Living Pyramid modal UI (`2A.2`).
- No class-themed triangle encounter generation or First-Clear rewards (`2A.3`).
- No battle-victory star-rank escalation mutations wired into `resolveCampaignVictory` (`2A.4`).
- No Rival Companies, Intent Banners, Rival-vs-Rival lockouts, or League Points (`2B`).
- No backward-compatible migration for v4 saves (explicitly invalidated via `SAVE_VERSION = 5`).

## Decisions

### 1. Single Source of Truth for Tessellation Grid Coordinates
- **Decision**: Export `getPyramidGridPosition(index: number)` and precomputed node metadata (`PYRAMID_TILES`, `PYRAMID_TILES_BY_ID`) from `src/core/campaign/pyramidBoard.ts`, and update `src/ui/pyramid/geometry.ts` to import `getPyramidGridPosition` instead of re-deriving `row`, `col`, and `isUpright` inline.
- **Rationale**: Maintains strict one-way architecture (`ui -> core -> data`, never `core -> ui`) while preventing drift between SVG polygon rendering and board adjacency rules. A Vitest parity test will additionally verify that every edge in the core adjacency graph corresponds to two `STAR_POINTS` triangles in `geometry.ts` sharing exactly two polygon vertices.
- **Alternative Considered**: Leaving `geometry.ts` untouched and duplicating the formula in `pyramidBoard.ts`. Rejected to avoid duplicating geometry math when `geometry.ts` already imports from `src/core/`.

### 2. Static Precomputed Physical Shared-Edge Graph
- **Decision**: Compute the 100-node adjacency map once at module initialization from `CLASS_CATALOG` using the closed-form triangular grid rules:
  - Upright (`col % 2 === 0`): Left `(row, col - 1)` if `col > 0`; Right `(row, col + 1)` if `col < 2 * row`; Bottom `(row + 1, col + 1)` if `row < 9`.
  - Inverted (`col % 2 === 1`): Left `(row, col - 1)`; Right `(row, col + 1)`; Top `(row - 1, col - 1)`.
  - Neighbor lists are frozen in deterministic catalog index order and exposed via `getPyramidNeighbors(classId: string): readonly string[]`.
- **Rationale**: O(1) lookup, zero runtime allocations on repeated UI hover/render or AI simulation loops, and verifiable graph invariants (100 nodes, 135 undirected edges, bipartite `up <-> down`, fully connected).

### 3. Board State Shape (`PyramidBoardState`) & Per-Tile Claim History
- **Decision**:
  ```ts
  export type PyramidStarRank = 0 | 1 | 2 | 3;

  export interface PyramidStarClaim {
    readonly starRank: 1 | 2 | 3;
    readonly ownerId: string;
    readonly round: number;
  }

  export interface PyramidTileState {
    readonly claims: readonly PyramidStarClaim[]; // ordered 1★ -> 2★ -> 3★ (length 0..3)
  }

  export interface PyramidBoardState {
    readonly tiles: Readonly<Record<string, PyramidTileState>>;
    readonly stagedTriangleId: string | null;
  }
  ```
  `createInitialPyramidBoard()` populates all 100 `CLASS_CATALOG` IDs with `{ claims: [] }` and sets `stagedTriangleId: null`. Pure helpers derive current tile state directly from `claims`:
  - `getTileStarRank(tile: PyramidTileState): PyramidStarRank` (`Math.min(3, tile.claims.length) as PyramidStarRank`)
  - `getTileOwner(tile: PyramidTileState): string | null` (`tile.claims[tile.claims.length - 1]?.ownerId ?? null`)
  - `hasCompanyClearedTile(tile: PyramidTileState, ownerId: string): boolean` (`tile.claims.some((c) => c.ownerId === ownerId)`)
- **Rationale**:
  - Because every triangle escalates strictly `0★ -> 1★ -> 2★ -> 3★` and locks at `3★`, `claims` is bounded at 0..3 entries per tile and serves as the single source of truth—making it impossible for `starRank`, `ownerId`, and claim history to drift out of sync.
  - Preserving `{ starRank, ownerId, round }` for each star tier unlocks hover-card tile history (`2A.2`/`2B`), global (`claims.length === 0`) or per-company (`hasCompanyClearedTile`) first-clear checks, and clean extension with optional future metadata (e.g., `wasFaceOff?` in `2B`) without changing the array shape.
  - Keeping all 100 tile entries explicitly populated (`{ claims: [] }`) avoids defensive fallback lookups across UI/AI consumers and keeps fresh-board JSON compact (~2 KB).
  - Including required `stagedTriangleId: string | null` now lets `2A.2` wire triangle staging directly onto `PyramidBoardState` without changing the `CampaignState` schema or bumping `SAVE_VERSION` again.
- **Alternatives Considered**:
  - Storing cached `starRank` and `ownerId` alongside `claims`: rejected because duplicating derived fields risks state drift across mutations and test fixtures.
  - Storing only `claimHistory: readonly string[]` (company IDs without `round`): rejected because dropping `round` limits hover-card chronicle display and would require changing the array element type later.

### 4. Additive Company-Wide Reachability Semantics
- **Decision**: Split reachability into three composable pure functions:
  1. `getCompanyUnlockedClasses(roster: readonly Unit[]): ReadonlySet<string>` — union of `unit.progression.constellation` across all units in `roster` (Staging Dais + Campfire Commons; never inspects `unit.loadout.activeClassId`).
  2. `getCompanyFrontier(unlockedClassIds: ReadonlySet<string> | readonly string[]): ReadonlySet<string>` — starts with `PYRAMID_CORNER_IDS` (`['warrior', 'thief', 'wizard']`) representing the permanent Novice origin that no Wayfarer ever loses, then adds each unlocked class ID (if present in the pyramid) and all of its physical edge-neighbors.
  3. `getReachableTriangles(board: PyramidBoardState, rosterOrUnlocked: readonly Unit[] | ReadonlySet<string>): readonly string[]` (and `isTriangleReachable`) — filters the frontier to tiles with `getTileStarRank(tile) < 3`, returning class IDs in deterministic catalog order.
- **Rationale**:
  - Treating Novice as a permanent implicit class matches the additive Constellation model (a company whose starting Novices all ascended to Warrior never loses access to `thief` or `wizard`).
  - Separating `getCompanyFrontier` from `getReachableTriangles` allows Phase 2B's `Pyramid Lens` to display a company's total opened frontier independently of `3★` Ascendant Sanctuary or round-level Rival Bout lockouts.

### 5. Save Version Bump & Import Validation
- **Decision**: Increment `SAVE_VERSION` from `4` to `5` in `src/core/storage/types.ts` and validate that `campaign.pyramidBoard` is an object with a `tiles` record and `stagedTriangleId` (`string | null`) inside `importCampaignJson()`.
- **Rationale**: Cleanly invalidates pre-Living-Pyramid v4 saves without migration glue, matching the project's established strict version-check policy.

## Risks / Trade-offs

- **Existing test fixtures constructing literal `CampaignState` objects** -> Adding required `pyramidBoard` to `CampaignState` will cause compile errors in `src/App.test.tsx`, `src/ui/camp/CampHub.test.tsx`, and `src/ui/camp/HeroProgressionDrawer.test.tsx`. Mitigation: update those mock factories to call `createInitialPyramidBoard()` as part of implementation tasks.
- **v4 IndexedDB saves invalidated on upgrade** -> Players with existing v4 saves will see their slots marked incompatible and clearable, requiring a fresh Company. Mitigation: expected and explicitly requested for Horizon 2; document clearly in `CHANGELOG.md` under `0.31.0`.
