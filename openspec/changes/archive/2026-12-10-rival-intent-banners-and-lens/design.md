# Design: Telegraphed Intent Banners, Rival-vs-Rival Lockouts & Pyramid Lens Toggle (Phase 2B.2)

## Context

Phase `2B.1` (`rival-company-camp-phase`, v0.36.0) added 3 persistent `RivalCompany` records to `CampaignState`—each with a unique banner palette (`crimson`, `teal`, `violet`), `roster`, `activeSquadIds`, and `personality`—and `pyramidBoard.ts` already supports company-scoped reachability via `getReachableTriangles(board, roster, ownerId)`. However, rivals do not yet telegraph targets on the Living Pyramid, `LivingPyramidSvg` paints all `1★`–`3★` tiles gold regardless of `ownerId`, and players have no UI to inspect rival frontiers or rosters.

See `proposal.md` for motivation and scope boundaries.

## Goals / Non-Goals

**Goals:**
- Provide a pure, deterministic headless Rival Intent Planner (`src/core/campaign/rivalIntent.ts`) that scores each rival's open frontier using natural strategic weights, caps overlaps strictly at 1v1 (`<= 2` rivals per triangle), and exposes a neutral-by-default tunable `clashBias` lever (`0`).
- Store per-round `rivalIntents` on `PyramidBoardState`, enforce Rival-vs-Rival lockouts in `stagePyramidTriangle`, and keep persistence strictly validated (`SAVE_VERSION = 7`).
- Render company-colored Territory fills, crisp SVG Intent Banners, dual-color Rival-vs-Rival lockout badges/scrims, a 5-mode Pyramid Lens Toggle (`Territory` default), and a mutually exclusive Compact Rival Scouting Card in `LivingPyramidView`.

**Non-Goals:**
- Live Head-to-Head Rival Face-Off encounter generation (staging a single-rival triangle still stages class-themed Trial Guardians in `2B.2`; Face-Offs wire up in `2B.3`).
- Off-screen resolution of uncontested or Rival-vs-Rival bouts, inter-round AI Camp Phase execution, Shared Global Round Clock on defeat, or additive League Points (all `2B.3`).
- 3-way or 4-way multi-company Battle Royale clashes (deferred to `2E.9`).
- Exposing internal AI personality tags (`TALL`/`BALANCED`/`WIDE` or `FORCE`/`FINESSE`/`FOCUS`) in player-facing scouting cards.

## Decisions

### 1. Store `rivalIntents` on `PyramidBoardState`
- **Decision**: Add `readonly rivalIntents: readonly RivalRoundIntent[]` directly to `PyramidBoardState` alongside `tiles` and `stagedTriangleId`, where `RivalRoundIntent` is `{ readonly rivalId: string; readonly triangleId: string | null }`.
- **Rationale**: Both `stagedTriangleId` and `rivalIntents` represent current-round targeting state on the 100-triangle board. Keeping them on `PyramidBoardState` allows pure board query helpers (`getTriangleRivalIntentIds`, `isTriangleRivalLocked`, `getRivalLockedTriangleIds`) and `LivingPyramidSvg` to inspect board lockouts from a single cohesive object without plumbing parallel maps.
- **Alternative Considered**: Adding a top-level `rivalIntents` field to `CampaignState`. Rejected because every board-level transition (`recordStarClaim`, `stagePyramidTriangle`, `LivingPyramidSvg`) already takes `PyramidBoardState`.

### 2. Pure Headless Emergent Intent Scoring (`src/core/campaign/rivalIntent.ts`)
- **Decision**: Implement `planRivalRoundIntents(board, rivalCompanies, stage, seed, options?)` using a deterministic FNV-1a seeded PRNG derived from `(seed, stage)` and an optional `{ clashBias?: number }` tuning option defaulting to `0`.
- **Ordering & Strict 1v1 Cap**: Shuffle the rival planning order deterministically each round so `rival-1` does not permanently get priority. For each rival, compute eligible triangles via `getReachableTriangles(board, rival.roster, rival.id)` and filter out any triangle that already has `2` assigned intents (`MAX_RIVALS_PER_TRIANGLE = 2`). If no eligible triangle remains, assign `triangleId: null`.
- **Natural Scoring Formula**: For each eligible candidate triangle `cls`:
  - **Discipline Alignment**: `+3.0 * (leanPoints / totalPoints)` where `leanPoints` is the triangle's requirement matching `rival.personality.disciplineLean` (`FORCE -> fighter`, `FINESSE -> rogue`, `FOCUS -> mage`). On Round 1, each rival's matching corner gets `+3.0` while the other two corners get `0`.
  - **Tier Depth Value**: `cls.totalPoints * tierWeight` (`TALL: 0.65`, `BALANCED: 0.45`, `WIDE: 0.25`) so advancing rivals naturally push inward toward higher-tier grounds.
  - **Star Rank & Ownership Opportunity**:
    - `0★` Dormant: `WIDE: +1.4`, `BALANCED: +0.9`, `TALL: +0.5`
    - `1★` owned by self (`1★ -> 2★`): `+0.8`; owned by another company (flip to `2★`): `+1.2`
    - `2★` owned by self (lock `3★` Sanctuary): `TALL: +2.2`, others `+1.8`; owned by another company (steal & lock `3★`): `+2.0`
  - **Clash Sensitivity (`clashBias`, default `0`)**: Added when `existingIntentCount === 1` on that triangle, allowing post-`2B.3` tuning without rewriting scoring.
- **Weighted Selection**: Sample among the top candidates via temperature-scaled softmax (`temperature = 1.2`) using the round PRNG. On Round 1 (`+3.0` lean gap -> `exp(2.5) ~ 12.2x` weight per rival), each rival favors its matching corner ~86% of the time, keeping Round 1 clashes possible yet uncommon while allowing natural clashes on contested inner triangles later in a Conjunction.
- **Alternative Considered**: Artificial fixed-probability clash forcing (e.g., rolling a 30% coin to copy another rival's tile). Rejected per user preference for natural scoring-driven clashes with an explicit `clashBias` tuning knob.

### 3. Round Lifecycle Integration (`campaignFactory.ts` & `transitions.ts`)
- **Decision**:
  - `createInitialPyramidBoard()` returns `{ tiles, stagedTriangleId: null, rivalIntents: [] }`.
  - `createCampaign()` populates `pyramidBoard.rivalIntents` via `planRivalRoundIntents(initialBoard, rivalCompanies, 1, seed)` so Round 1 starts telegraphed immediately.
  - `resolveCampaignVictory()` records the player's star claim and recomputes `rivalIntents` for `(nextStage, nextSeed)` against `updatedBoard` so newly locked `3★` tiles are never targeted on the next round.
  - `resolveCampaignDefeat()` leaves `pyramidBoard.rivalIntents` unchanged (consistent with `2A`'s static `Trial N` on defeat until `2B.3` introduces the Shared Global Round Clock).
  - `stagePyramidTriangle()` validates `!isTriangleRivalLocked(state.pyramidBoard, triangleId)` and throws a descriptive error if 2 rivals locked the triangle this round.

### 4. Save Schema Bump & Import Validation (`SAVE_VERSION = 7`)
- **Decision**: Bump `SAVE_VERSION` from `6` to `7` in `src/core/storage/types.ts` (invalidating pre-intent v6 saves without legacy migration, matching `2A.1` and `2B.1` policy).
- **Validation Updates**: Update `importCampaignJson` in `src/core/storage/exportImport.ts` to verify that `pyramidBoard.rivalIntents` is an array where every entry is an object with `typeof rivalId === 'string'` and `(triangleId === null || typeof triangleId === 'string')`. Update `src/core/storage/exportImport.test.ts` and `src/core/storage/saveManager.test.ts` to cover v7 acceptance, v6 rejection, and missing/malformed `rivalIntents` rejection.

### 5. Territory Palette Coloring, SVG Intent Overlays & Lens Toggle UI
- **Owner Palette Mapping**: Add a small pure UI helper resolving any `ownerId` against `rivalCompanies` to its fill/stroke tokens:
  - `'player'` -> existing gold/amber (`1★` `#d97706`, `2★` `#f59e0b`, `3★` `#fef3c7`, locked star ink `#b45309`, dark text `#451a03`).
  - Rival company -> `bannerColor` tokens (`1★` `darkHex` / `primaryHex` blend at `0.78`, `2★` `primaryHex` at `0.86`, `3★` `lightHex` at `0.92` with `darkHex` star ink & text for crisp readability matching the player's `3★` sanctuary look).
- **SVG Intent & Lockout Layer**: Render a dedicated `<g className="lp-intents-layer lp-pointer-none">` above the tile mosaic so markers are never clipped by neighboring triangles:
  - **Single Rival Intent**: Compact pennant/flag polygon anchored near the triangle's outer tip (`up` tiles near upper apex; `down` tiles near lower apex, avoiding the centroid label and star pips) filled with `rival.bannerColor.primaryHex` and stroked with `lightHex`, plus a crisp tinted polygon accent.
  - **2-Rival Lockout**: SVG `<pattern id="lp-rival-lock-hatch">` diagonal hatch scrim over the triangle + centered/tip dual-color split badge showing both rivals' `primaryHex` colors with a crossed-swords glyph (`⚔`).
- **5-Mode Lens Toggle**: `type PyramidLens = 'territory' | 'my-reach' | string` (default `'territory'`). Rendered as a compact segmented pill bar above the SVG board (`Territory`, `My Reach`, plus 3 rival company pills with colored swatches).
  - `territory`: Vivid owner fills on all claimed tiles + subtle outlines on player open reach + all Intent Banners & Lockouts.
  - `my-reach`: Strongly dims tiles outside player open reach (including out-of-reach rival territory) while highlighting player unlocked (solid) & open (dashed) tiles + Intent Banners & Lockouts.
  - `rivalId`: Computes that rival's unlocked & open sets via `getCompanyUnlockedClasses(rival.roster)` and `getReachableTriangles(board, rival.roster, rival.id)`, dims tiles outside that rival's frontier, outlines their frontier in their banner palette, and spotlights their active Intent target.
- **Sidebar Mutual Exclusivity**:
  - Top card: `Node Inspector` (always visible; resolves owner labels to `'Your Company'` or `rival.name`; shows clickable Rival Intent chip jumping to that rival's lens on single-rival tiles; shows `"Rival Bout: <A> vs. <B>"` lockout box disabling staging on 2-rival locked tiles).
  - Bottom card: When `activeLens` is a Rival ID, render the **Compact Rival Scouting Card** (company name, banner badge, clickable current target triangle, unlocked & claimed tile counts, Active Squad unit rows with token sprite/name/Lv/class/threat, and compact Reserves section — zero internal personality tags). When `activeLens` is `'territory'` or `'my-reach'` and a ground is staged, render **Staged Recon** showing the actual staged encounter contenders. Never render both cards simultaneously.

## Risks / Trade-offs

- **Live Campaign Variety During `2B.2` Playtesting**: Because rivals do not run off-screen bouts or `runRivalCampPhase` until `2B.3`, live campaigns in `2B.2` will only have rivals targeting the 3 starting corners (`warrior`, `thief`, `wizard`). → **Mitigation**: Cover mid-board multi-tier rival frontiers, rival-owned `1★–3★` territory rendering, and interior `A vs. B` lockouts thoroughly in Vitest unit and component tests so `2B.3` drops directly onto a verified board layer.
- **SVG Visual Density on 100 Small Triangles**: Triangles are ~71.6 SVG units wide and already show stars + class names. → **Mitigation**: Anchor single-rival pennants toward the unused apex tip (`yTop + 14` for upright, `yBot - 14` for inverted) and render overlays in a top non-interactive layer so labels and star pips remain unobstructed.
- **Save Invalidation**: Bumping `SAVE_VERSION` from `6` to `7` invalidates existing v6 local saves. → **Mitigation**: Expected and documented under Horizon 2 non-migration policy; `CampHub`/Title slot loader already displays clear invalidation & slot reset controls.
