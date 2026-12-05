# Tasks

## 1. Core Pyramid Grid Coordinates, Adjacency Graph & Shared Geometry

- [x] 1.1 Implement `src/core/campaign/pyramidBoard.ts` with single-source-of-truth 10-row tessellation coordinate mapping (`getPyramidGridPosition`, `PYRAMID_TILES`, `PYRAMID_TILES_BY_ID`), `PYRAMID_CORNER_IDS`, and static precomputed physical shared-edge adjacency lookup (`getPyramidNeighbors`), and verify graph invariants (100 nodes, 135 undirected edges, symmetry, bipartiteness, degree distribution 3/24/73, full connectivity, unknown-ID fallback, and corner chains) via `src/core/campaign/pyramidBoard.test.ts`.
- [x] 1.2 Update `src/ui/pyramid/geometry.ts` to import `getPyramidGridPosition` from `src/core/campaign/pyramidBoard.ts` instead of duplicating `row`/`col`/`isUpright` calculations, and verify exact `(row, col, orientation)` and shared-vertex geometric edge parity across all 100 `STAR_POINTS` triangles in `src/core/campaign/pyramidBoard.test.ts` and `src/ui/pyramid/geometry.test.ts`.

## 2. Board State Model & Additive Reachability Engine

- [x] 2.1 Implement `PyramidStarRank`, `PyramidStarClaim`, `PyramidTileState` (`{ claims }`), `PyramidBoardState` (including required `stagedTriangleId: string | null`), `createInitialPyramidBoard()`, tile derivation helpers (`getTileStarRank`, `getTileOwner`, `hasCompanyClearedTile`), and pure reachability queries (`getCompanyUnlockedClasses`, `getCompanyFrontier`, `getReachableTriangles`, `isTriangleReachable`) in `src/core/campaign/pyramidBoard.ts`, and verify unit tests covering initial 100-tile `{ claims: [] }` state, derived Star Rank/owner/prior-clearer queries across multi-company claim histories, Novice baseline corners (including after all units ascend), company-wide rested/staged `constellation` reach, invariance under `activeClassId` swaps, and `3★` Ascendant Sanctuary lockout exclusion.

## 3. CampaignState & Save Persistence Integration

- [x] 3.1 Add required `pyramidBoard: PyramidBoardState` to `CampaignState` in `src/core/campaign/types.ts`, initialize it via `createInitialPyramidBoard()` in `src/core/campaign/campaignFactory.ts`, and update existing mock `CampaignState` fixtures (`src/App.test.tsx`, `src/ui/camp/CampHub.test.tsx`, `src/ui/camp/HeroProgressionDrawer.test.tsx`); verify with `cmd.exe /c npx vitest run src/core/campaign/ src/App.test.tsx src/ui/camp/`.
- [x] 3.2 Bump `SAVE_VERSION` from `4` to `5` in `src/core/storage/types.ts`, validate `campaign.pyramidBoard` presence and structure in `importCampaignJson()` (`src/core/storage/exportImport.ts`), and add/update Vitest tests in `src/core/storage/saveManager.test.ts` and `src/core/storage/exportImport.test.ts` confirming v4 save invalidation, v5 round-trip persistence of `pyramidBoard`, and rejection of v5 JSON imports missing `pyramidBoard`.

## 4. Release Metadata & Full Verification

- [x] 4.1 Bump `package.json` version to `0.31.0` and add an end-user-facing `0.31.0` entry in `CHANGELOG.md` noting groundwork for the Living Pyramid and that older pre-update campaign saves are retired for the new format (strictly avoiding internal file/type/task names); verify `CHANGELOG.md` and `package.json` versions match.
- [x] 4.2 Run the full Vitest test suite (`cmd.exe /c npm test`) and production build (`cmd.exe /c npm run build`) and verify both exit with code `0`.
