# Design

## Context

Phase `2A.1`–`2A.3` established `PyramidTileState` with ordered `claims: readonly PyramidStarClaim[]` (`starRank: 1 | 2 | 3`, `ownerId`, `round`), derived helpers (`getTileStarRank`, `getTileOwner`, `hasCompanyClearedTile`), class-themed encounter generation (`generatePyramidEncounter`), and the full-page Living Pyramid UI (`LivingPyramidView` + `LivingPyramidSvg`). See `proposal.md` for motivation and scope.

Two constraints shape this design:
1. **Pure headless core first**: Every reachability rule, Star Rank escalation transition, and encounter budget/weighting calculation lives in `src/core/campaign/` with deterministic Vitest coverage before touching React components.
2. **Zero save-format breakage & Phase 2B readiness**: `PyramidTileState.claims` already supports 0–3 claims across multiple company `ownerId`s, so Phase `2A.4` must work identically for `'player'` now and `'rival-1' | 'rival-2' | 'rival-3'` in Phase `2B` without bumping `SAVE_VERSION`.

## Goals / Non-Goals

**Goals:**
- Generalize claim recording from `1★`-only to full `0★ -> 1★ -> 2★ -> 3★` escalation with permanent `3★` Ascendant Sanctuary lockout.
- Extend `getCompanyFrontier` / `getReachableTriangles` / `isTriangleReachable` with strictly additive Company-Cleared Adjacency (`hasCompanyClearedTile`) so winning any triangle opens its touching edge-neighbors for that company.
- Escalate `2★` Radiant and `3★` Ascendant encounter difficulty via threat budget scaling (`1.00x` / `1.15x` / `1.30x`, rounded to `5`-pt steps) and stronger elite-tier squad weighting while keeping `challengeStarRank` cleanly parameterized on `EncounterDefinition`.
- Surface `3★` locked counts, full chronological claim history, and target challenge Star Rank previews across Living Pyramid and Camp Hub recon UI.

**Non-Goals:**
- No synthetic Star Rank Harvest XP multiplier (retains `100%` Victory / `50%` Defeat usage-based `partyXpPool`; explicit `2★` / `3★` reward curves belong to `2B.3` League Points).
- No multi-hex `3★` boss mechanics yet (recorded as a future track; `challengeStarRank` and `pyramidContext` provide the clean extension hook).
- No Rival Company AI turns, Intent Banners, or Conjunction closure triggers (Phase `2B` / `2C`).

## Decisions

### 1. Unified Escalating Claim Transition (`recordStarClaim` & `getNextChallengeStarRank`)
- **Decision**: Introduce `getNextChallengeStarRank(tile: PyramidTileState): 1 | 2 | 3 | null` (returning `(rank + 1) as 1 | 2 | 3` when `rank < 3`, else `null`) and `recordStarClaim(board, triangleId, ownerId, round): PyramidBoardState` in `src/core/campaign/pyramidBoard.ts`. Retain `recordFirstStarClaim` only if needed nowhere else—replace its sole production call site in `transitions.ts` with `recordStarClaim` and update unit tests directly (keeping code minimal per simplicity principles).
- **Behavior**:
  - When `triangleId` is `null` or unknown: returns board with `stagedTriangleId: null`.
  - When `getTileStarRank(tile) >= 3`: leaves `tile.claims` untouched (cannot append a 4th claim) and clears `stagedTriangleId: null`.
  - Otherwise: appends `{ starRank: nextRank, ownerId, round }` immutably and clears `stagedTriangleId: null`.
- **Rationale**: One atomic claim-append rule handles `0★ -> 1★` kindling, `1★ -> 2★` / `2★ -> 3★` self-upgrades, AND Phase `2B` rival flipping + upgrading without branching on prior owner.

### 2. Strictly Additive Company-Cleared Adjacency (`getCompanyFrontier`)
- **Decision**: Extend `getCompanyFrontier`, `getReachableTriangles`, and `isTriangleReachable` to accept optional `board` / `ownerId` (defaulting `ownerId = 'player'`):
  - `getCompanyFrontier(unlockedClassIds, board?, ownerId = 'player')`:
    1. Always seeds `PYRAMID_CORNER_IDS` (`warrior`, `thief`, `wizard`).
    2. Adds every `classId` in `unlockedClassIds` plus `getPyramidNeighbors(classId)`.
    3. When `board` is provided, scans `board.tiles` and for every `classId` where `hasCompanyClearedTile(tile, ownerId)` is `true`, adds `classId` plus `getPyramidNeighbors(classId)`.
  - `getReachableTriangles(board, rosterOrUnlocked, ownerId = 'player')` and `isTriangleReachable(board, rosterOrUnlocked, classId, ownerId = 'player')` pass `board` and `ownerId` into `getCompanyFrontier` and exclude any tile where `getTileStarRank(tile) >= 3`.
- **Alternatives Considered**:
  - *Global any-company kindled adjacency (`getTileStarRank(tile) >= 1`)*: Rejected because in Phase `2B` a rival clearing one corner would teleport the player across the board without earning local territory.
  - *Current-owner-only adjacency (`getTileOwner(tile) === ownerId`)*: Rejected because a rival flipping a bridge tile could shrink a company's map reach mid-Conjunction. Using `hasCompanyClearedTile` preserves strict additivity and directly leverages the claim-history primitive designed in `2A.1`.
- **Graph Guarantee**: Because all 100 triangles form one connected component and winning a corner clears it (opening its neighbor), a solo player can never soft-lock at `0` open reachable tiles before all `100` tiles reach `3★`.

### 3. Star-Rank Encounter Scaling (Option B: Threat Multiplier + Elite Bias)
- **Decision**: Add `PyramidChallengeStarRank = 1 | 2 | 3` and pure helper `getPyramidStarThreatBudget(stage: number, challengeStarRank: PyramidChallengeStarRank = 1): number` in `src/core/campaign/pyramidEncounter.ts`:
  - `STAR_RANK_THREAT_MULTIPLIERS = { 1: 1.0, 2: 1.15, 3: 1.30 }`.
  - Formula: `stageBase = getStageDeploymentBudget(stage) + getStageHostileBonusThreat(stage)`. For `1★`, return `stageBase` unchanged; for `2★` / `3★`, return `Math.round((stageBase * multiplier) / 5) * 5`.
- **Elite-Tier Weighting Bias in `assemblePyramidEnemySquad`**:
  - Pass `challengeStarRank` (`1 | 2 | 3`, default `1`) through `PyramidEncounterOptions`.
  - When `challengeStarRank === 1`, preserve exact `2A.3` squad assembly logic so existing `1★` seeds and tests remain bit-for-bit stable.
  - When `challengeStarRank >= 2`:
    - Lower the secondary high-impact anchor threshold (`200` at `2★`, `160` at `3★` vs. `240` at `1★`) and high-tier elite promotion threshold (`220` at `2★`, `180` at `3★` vs. `280` at `1★`), and bump the tier bias exponent (`1.35` -> `1.6` at `2★`, `1.85` at `3★`) and `preferTier2Plus` / `preferTier3Plus` thresholds so extra threat concentrates into tougher champions rather than extra Novice filler.
- **Encounter Metadata Hook (`EncounterDefinition`)**:
  - Add optional `readonly pyramidContext?: { readonly triangleId: string; readonly starRank: 1 | 2 | 3 }` to `EncounterDefinition` in `src/core/combat/encounter.ts`, populated by `generatePyramidEncounter`.
  - **Rationale**: Optional field preserves 100% compatibility with standalone dev sandbox bouts, unit tests, and persisted `SAVE_VERSION = 5` saves, while giving UI (`LivingPyramidView`, `CampHub`) and future `3★` boss hooks direct access to the staged Star Rank.

### 4. UI Presentation Across `LivingPyramidView` and `CampHub`
- **Board Summary Bar**: Add a `✦ Locked: Y / 100` metric pill alongside `★ Kindled: X / 100` and `◇ Open Reach: N`, derived from a small pure helper `getPyramidBoardStats(board)` in `pyramidBoard.ts`. When `lockedCount === PYRAMID_TILE_COUNT`, show a subtle `All Sanctuaries Sealed` completion badge.
- **Node Inspector**:
  - Replace the single-line latest-claim string with a compact chronological Claim History list (`1★`, `2★`, `3★` rows showing star pips, owner label, and `Trial N`).
  - For open reachable tiles (`nextRank = getNextChallengeStarRank(tile)`):
    - Show a concise Next Challenge callout (`1★ Kindled`, `2★ Radiant · +15% Threat`, `3★ Ascendant · +30% Threat · Locks Sanctuary`).
    - Label the CTA button `✦ Stage 1★ Ground` / `✦ Stage 2★ Radiant Ground` / `✦ Stage 3★ Ascendant Ground` (and `✓ Staged (2★) for Trial N` when currently staged).
  - For Beyond Reach tiles: update prerequisite text to `Unlock or claim adjacent: <names>`.
- **Staged Recon (Living Pyramid Sidebar & CampHub Campfire Popover)**:
  - Derive staged challenge rank from `currentEncounter.pyramidContext?.starRank ?? getNextChallengeStarRank(stagedTile) ?? 1` so even older saves staged before `0.34.0` render a valid Star Rank label cleanly.
  - Display the rank inline in the Staged Ground badge (`Staged · 2★ Radiant · Trial 4`).

## Risks / Trade-offs

- **[Risk] Early-stage `3★` challenge spike if a player re-stages `Warrior` three times in a row (Trials 1–3)** -> **Mitigation**: Stage 3 base budget is `160`, so `3★` is `210` (`+50` pts over `1★`)—challenging for a `120`-pt Stage 3 player squad, yet fair and telegraphed clearly in the Node Inspector (`+30% Threat · Locks Sanctuary`) and Staged Recon before embarking, and players can freely switch to any other open ground before entering combat.
- **[Risk] Existing unit tests for `pyramidBoard` or `transitions` asserting `1★`-only non-escalation behavior** -> **Mitigation**: Update those explicit `2A.1` placeholder tests (which asserted `1★` stayed `1★` until `2A.4`) to verify full `0★ -> 1★ -> 2★ -> 3★` escalation and `3★` lockout, while keeping `1★` encounter determinism tests unchanged.
- **[Risk] Existing saved campaigns in IndexedDB with a staged encounter created on `0.33.0` lacking `pyramidContext`** -> **Mitigation**: Keep `pyramidContext` optional on `EncounterDefinition` and fall back to `getNextChallengeStarRank(pyramidBoard.tiles[stagedTriangleId])` in UI views.

## Migration Plan

No `SAVE_VERSION` bump or save wipe is required. Campaigns saved on `0.33.0` (`SAVE_VERSION = 5`) load seamlessly: previously claimed tiles immediately open their touching neighbors under Company-Cleared Adjacency, and re-challenging any `1★` or `2★` tile escalates cleanly to `2★` / `3★`.
