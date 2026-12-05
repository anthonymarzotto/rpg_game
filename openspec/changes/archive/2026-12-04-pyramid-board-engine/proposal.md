# Proposal: Living Pyramid Adjacency Graph & Reachability Engine

## Why

Horizon 2 transitions Astral Tactics from linear stage progression to **The Living Pyramid**, a 100-triangle territory league board shared across the player's Company and Rival Companies. Before building the interactive Living Pyramid dialog (`2A.2`), class-themed encounters (`2A.3`), star-rank escalation (`2A.4`), or AI Rival Companies (`2B`), we need a verified, deterministic, pure-TypeScript headless board engine in `src/core/` that defines physical shared-edge adjacency across all 100 triangles, persists per-triangle board state on `CampaignState`, and computes company-wide reachability.

## What Changes

- Introduce a pure headless module `src/core/campaign/pyramidBoard.ts` defining:
  - Single-source-of-truth 10-row equilateral grid coordinates (`row`, `col`, `orientation`) for all 100 classes in `CLASS_CATALOG`, imported by `src/ui/pyramid/geometry.ts` so UI rendering and core graph math never drift.
  - The static 100-node physical shared-edge adjacency graph (`135` undirected edges, `3` degree-1 corners, `24` degree-2 perimeter tiles, `73` degree-3 interior/inverted tiles).
  - Immutable board state types (`PyramidStarRank`, `PyramidStarClaim`, `PyramidTileState` storing ordered `claims` for `1★ -> 2★ -> 3★`, `PyramidBoardState` with all 100 initialized tiles and required `stagedTriangleId: string | null`), `createInitialPyramidBoard()`, and pure tile derivation helpers (`getTileStarRank`, `getTileOwner`, `hasCompanyClearedTile`).
  - Pure additive reachability queries (`getCompanyUnlockedClasses`, `getCompanyFrontier`, `getReachableTriangles`, `isTriangleReachable`) where every Wayfarer's permanent Novice origin opens the 3 corners (`warrior`, `thief`, `wizard`), company-wide unlocked `progression.constellation` (never `loadout.activeClassId`) opens those classes plus their physical shared-edge neighbors, and `3★` Ascendant Sanctuary tiles are excluded from open reach.
- Integrate required `pyramidBoard: PyramidBoardState` onto `CampaignState` and initialize it in `createCampaign()`.
- **BREAKING (Save Schema)**: Bump `SAVE_VERSION` from `4` to `5` in `src/core/storage/types.ts` (invalidating pre-Living-Pyramid v4 IndexedDB saves and v4 JSON imports) and require `pyramidBoard` validation in `importCampaignJson()`.
- Add comprehensive Vitest unit tests covering graph invariants, corner opening chains, geometric shared-edge parity with `STAR_POINTS`, reachability semantics, `3★` lockouts, and v5 save invalidation/persistence.

## Capabilities

### New Capabilities
- `living-pyramid-board`: Pure headless 100-triangle Living Pyramid grid mapping, physical edge-adjacency graph, immutable board state (`PyramidBoardState`), and additive company-wide reachability engine.

### Modified Capabilities
- `campaign-persistence`: Persist required `pyramidBoard` state inside `CampaignState`, bump `SAVE_VERSION` from `4` to `5` to invalidate incompatible v4 saves, and validate `pyramidBoard` presence during portable JSON save import.

## Version Bump Assessment

- **Target Version**: `0.31.0` (Minor bump from `0.30.0`)
- **Rationale**: Under pre-1.0 Semantic Versioning, this introduces the foundational Living Pyramid board capability and increments the persistent campaign save schema (`SAVE_VERSION` `4 -> 5`), invalidating older campaign saves ahead of Horizon 2 gameplay.

## Impact

- **Core Campaign**: `src/core/campaign/pyramidBoard.ts` (new), `src/core/campaign/pyramidBoard.test.ts` (new), `src/core/campaign/types.ts`, `src/core/campaign/campaignFactory.ts`.
- **UI Geometry**: `src/ui/pyramid/geometry.ts` imports `(row, col, orientation)` grid math from `src/core/campaign/pyramidBoard.ts` instead of duplicating it.
- **Storage & Persistence**: `src/core/storage/types.ts`, `src/core/storage/exportImport.ts`, and persistence tests (`saveManager.test.ts`, `exportImport.test.ts`).
- **Existing Test Fixtures**: Mock `CampaignState` literals in `src/App.test.tsx`, `src/ui/camp/CampHub.test.tsx`, and `src/ui/camp/HeroProgressionDrawer.test.tsx` updated to include `pyramidBoard: createInitialPyramidBoard()`.
- **Out of Scope**: Interactive Living Pyramid modal UI (`2A.2`), class-themed triangle encounters (`2A.3`), victory-triggered `starRank` escalation (`2A.4`), and Rival Company AI (`2B`).
