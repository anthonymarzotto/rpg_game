# Design: Living Pyramid Interactive Board View & Twin-View Camp Hub (2A.2)

## Context

See `proposal.md` for motivation and scope. Phase 2A.1 introduced `src/core/campaign/pyramidBoard.ts` (100-tile grid mapping, physical edge-adjacency graph, `PyramidBoardState` with ordered `claims` and `stagedTriangleId`, and company-wide reachability queries), shared its coordinate math with `src/ui/pyramid/geometry.ts` (`STAR_POINTS`), and persisted `pyramidBoard` in `CampaignState` at `SAVE_VERSION = 5` (`currentEncounter?: EncounterDefinition` is already optional).

Currently, `createCampaign()` and `resolveCampaignVictory()` still auto-generate a generic `currentEncounter`, and `CampHub` displays `ExpeditionWarRoom` as a 360px right sidebar beside `NexusHearth` and `ActiveSquadDock`—duplicating the Readiness Points readout that `ActiveSquadDock` already renders.

## Goals / Non-Goals

**Goals:**
- Deliver the interactive 100-triangle Living Pyramid as a full-page twin view (`LivingPyramidView`) peer to `Campfire` inside `CampHub`, with a persistent header switcher and top-bar `✦ ENTER BOUT` action accessible from both views.
- Remove `ExpeditionWarRoom` from Campfire so `NexusHearth`, `ActiveSquadDock`, and `ReserveBarracksTray` use full viewport width, and retire `Re-roll Trial`.
- Introduce pure, deterministic per-triangle staging (`stagePyramidTriangle`) and basic `1★` Dormant victory claim recording (`recordFirstStarClaim`) in core campaign transitions.
- Maintain smooth 60fps hover performance across all 100 SVG triangles and preserve `SAVE_VERSION = 5` compatibility without schema migration.

**Non-Goals:**
- No class-themed enemy squad composition, T5–9 normalized scaling, or First-Clear Bonus rewards (`2A.3` — and separate First-Clear status/bonuses are intentionally omitted).
- No `1★ -> 2★ -> 3★` escalation or `3★` lockout mutation on victory (`2A.4`; the SVG still renders `0★..3★` states faithfully from `claims`).
- No Rival Companies, Intent Banners, Rival-vs-Rival lockouts, Pyramid Lens toggles, or League Points (`2B`).
- No Festival Bylaws or Handicap Dares (`2D`).

## Decisions

### 1. Full-Page Twin View Inside `CampHub` (vs. Modal Overlay or Top-Level `AppView`)
- **Decision**: Add `activeTab: 'camp' | 'pyramid'` (with optional `initialTab` prop for deterministic tests) inside `CampHub.tsx`, structured as a two-tier persistent chrome above the workspace:
  - **Tier 1 (Thin Utility Bar)**: Left has brand (`✦ THE NEXUS`), `Trial {stage}` badge, and Triumphs/Yields stats; right has uniform-height utility buttons (`Codex`, `Save`, `Portal`).
  - **Tier 2 (Connected Workspace Tab Rail)**: Flush against the top of the main viewport (`max-width: 1440px`), left-aligned underline tabs (`Campfire` | `Living Pyramid`, with a subtle pulsing attention dot when `stagedTriangleId === null`), and a single right-anchored unified **`✦ ENTER BOUT`** button (`✦ ENTER BOUT · {ClassName}` when staged). On `Campfire` with a staged ground, a dedicated non-committing recon eye-icon cap slides out cleanly to the left of `✦ ENTER BOUT` whose hover/focus reveals the pure-CSS floating Staged Recon popover directly underneath (preventing accidental clicks on `✦ ENTER BOUT`, and suppressed on `Living Pyramid` where the full Staged Recon sidebar is already visible).
- When `activeTab === 'camp'`, render `NexusHearth`, `ActiveSquadDock`, and `ReserveBarracksTray` at full width (no `ExpeditionWarRoom` sidebar).
- When `activeTab === 'pyramid'`, render `LivingPyramidView` at full viewport height; `NexusHearth` cleanly unmounts rather than idling in the background.
- **Rationale**: The Living Pyramid is a co-equal game board that will absorb League Standings, Rival Intent Banners, Lens Toggles, and Festival Bylaws in Phases 2B–2D. Putting it inside `CampHub` shares the persistent header, Save/Codex modals, and `HeroProgressionDrawer` cleanly while avoiding modal overlay sizing compromises and nested `backdrop-filter` overhead.
- **Alternatives Considered**:
  - *Full-size modal (`LivingPyramidModal`)*: Rejected because cramming upcoming 2B–2D tournament chrome into an overlay dialog forces either visual clutter or a full rewrite in 2B.
  - *Separate `AppView` (`'PYRAMID'`)*: Rejected because it would duplicate Camp Hub header state, save status feedback, and `AstralCodexModal` wiring across `App.tsx`.

### 2. Dedicated `LivingPyramidSvg` Component Reusing `STAR_POINTS`
- **Decision**: Create a dedicated `src/ui/pyramid/LivingPyramidSvg.tsx` (+ `.css`) consuming `STAR_POINTS` (`src/ui/pyramid/geometry.ts`) and board helpers (`getTileStarRank`, `getTileOwner`, `getCompanyUnlockedClasses`, `getReachableTriangles`), rendered inside `src/ui/camp/LivingPyramidView.tsx`.
- **Visual State Precedence**:
  1. `Beyond Reach`: dimmed archetype tint (low fill opacity), subtle border, no inline text label.
  2. `Open (non-unlocked)`: vivid archetype tint, crisp **dashed** border (`4.5 2.8`), visible class label.
  3. `Company-Unlocked`: crisp **solid** luminous border (no dot/pip competing with star marks) so players immediately distinguish unlocked classes from their dashed 1-step neighbors.
  4. `1★ Kindled` / `2★ Radiant`: warm amber/gold territory fill with `★` / `★★` star marks near centroid.
  5. `3★ Ascendant Sanctuary (Locked)`: bright sealed gold/ivory treatment with `★★★` and non-stageable cursor.
  6. `Staged Target`: bright cyan (`#38bdf8`) highlight stroke + target beacon ring.
  7. `Pinned (Inspected)`: crisp white focus stroke.
- **Performance**: Isolate pointer hover updates in local state (matching 2A.1's `ConstellationSvg` optimization) and avoid `backdrop-filter` on inner cards inside `LivingPyramidView` so rapid hovering across 100 SVG polygons stays responsive.
- **Alternative Considered**: Extending `ConstellationSvg.tsx` with a `mode="board"` prop. Rejected because single-hero constellation traversal paths, off-node diamond waypoints, and eligibility rules have completely different visual semantics from company territory and future 2B rival overlays.

### 3. Pure Deterministic Per-Triangle Seeding & Core Board Transitions
- **Decision**:
  - Add `derivePyramidEncounterSeed(campaignSeed: number, stage: number, triangleId: string): number` in `src/core/campaign/pyramidBoard.ts` (mixing `campaignSeed`, `stage`, and `PYRAMID_TILES_BY_ID.get(triangleId)!.index` via a deterministic 32-bit hash/mix returning a positive integer).
  - Add `recordFirstStarClaim(board: PyramidBoardState, triangleId: string, ownerId: string, round: number): PyramidBoardState` in `src/core/campaign/pyramidBoard.ts`:
    - Always clears `stagedTriangleId` to `null`.
    - When `board.tiles[triangleId]` exists and `claims.length === 0`, appends `{ starRank: 1, ownerId, round }`.
    - When `claims.length >= 1`, preserves existing claims unchanged (leaving `2★`/`3★` escalation and `3★` lockout to Phase 2A.4).
  - Add `stagePyramidTriangle(state: CampaignState, triangleId: string): CampaignState` in `src/core/campaign/transitions.ts`:
    - Validates `isTriangleReachable(state.pyramidBoard, state.roster, triangleId)`; throws a descriptive error if invalid, Beyond Reach, or `3★` locked.
    - Computes deterministic seed via `derivePyramidEncounterSeed(state.currentSeed, state.stage, triangleId)`.
    - Generates `currentEncounter = generateStageEncounter(state.stage, activeSquad, encounterSeed)` with current active squad placed tactically.
    - Returns immutable `CampaignState` with `pyramidBoard: { ...state.pyramidBoard, stagedTriangleId: triangleId }` and `currentEncounter`.
  - Update `createCampaign()` (`src/core/campaign/campaignFactory.ts`) and `resolveCampaignVictory()` (`src/core/campaign/transitions.ts`):
    - `createCampaign()` initializes `currentEncounter: undefined` and `pyramidBoard: createInitialPyramidBoard()` (`stagedTriangleId: null`).
    - `resolveCampaignVictory()` calls `recordFirstStarClaim(state.pyramidBoard, state.pyramidBoard.stagedTriangleId, 'player', state.stage)` when a triangle is staged (otherwise simply clears `stagedTriangleId: null`), increments `stage` and `currentSeed`, and sets `currentEncounter: undefined`.
  - `resolveCampaignDefeat()` preserves `stage`, `pyramidBoard` (including `stagedTriangleId` and untouched claims), and `currentEncounter`.
  - Remove `regenerateCurrentStageEncounter` from `transitions.ts` (retiring `Re-roll Trial`) and retire `ExpeditionWarRoom.tsx` (+ `.css`, `.test.tsx`), moving enemy contender token rendering cleanly into `LivingPyramidView`'s Staged Recon card.
- **Rationale**: Keeps all board state transitions pure and unit-testable in `src/core/campaign/` (`ui -> core -> data`), prevents free reroll-scumming when toggling between triangles during the same stage, and keeps `SAVE_VERSION = 5` untouched.
- **Alternative Considered**: Generating encounters lazily on triangle click/pin before clicking `Stage Trial Ground`. Rejected because `generateStageEncounter` executes procedural terrain BFS connectivity attempts; generating only on explicit staging keeps pin/browsing instantaneous while staging itself remains freely reversible before embarking.

### 4. Hover Preview, Click-to-Pin Inspector & Embarkation Gating
- **Decision**:
  - Inside `LivingPyramidView`, maintain `hoveredClassId: string | null` and `pinnedClassId: string | null` (supporting optional `initialHoveredClassId` / `initialPinnedClassId` props for static tests). The active inspected class resolves as `hoveredClassId ?? pinnedClassId ?? campaign.pyramidBoard.stagedTriangleId`.
  - Clicking any triangle (open, Beyond Reach, or `3★` locked) updates `pinnedClassId`. No double-click staging handler.
  - Node Inspector displays: Class name & Tier, `(Force / Finesse / Focus)` recipe, Star Rank label (`0★ Dormant`, `1★ Kindled`, `2★ Radiant`, `3★ Ascendant Sanctuary`) plus claim owner/round when claimed, Reachability status (listing physical neighbor class names via `getPyramidNeighbors` when Beyond Reach), and a `✦ Stage Trial Ground` button when open (showing `Staged for Bout` state when already staged). No First-Clear status or bonus label.
  - Staged Recon card appears in the Living Pyramid sidebar below the Node Inspector when `stagedTriangleId` and `currentEncounter` are present, listing detected enemy contenders (token avatar, name, level/class) and total enemy threat budget; when unstaged, the sidebar stays clean with no filler explanation copy.
  - Both `CampHub`'s header `✦ ENTER BOUT` button and `App.tsx`'s `handleDeploySquad` gate embarkation on: `stagedTriangleId !== null && currentEncounter !== undefined && activeSquad.length >= 1 && (isDevEnvironment || activeSquadThreat <= deploymentBudget)`.

## Risks / Trade-offs

- **Existing test suite expectations (`createCampaign` & `resolveCampaignVictory` auto-generating `currentEncounter`, Campfire `ExpeditionWarRoom`, `reroll-trial-btn`)** → Mitigation: Update `campaignFactory.test.ts`, `transitions.test.ts`, `campaignIntegration.test.ts`, and `CampHub.test.tsx` to stage an open triangle explicitly via `stagePyramidTriangle` where encounters are exercised, remove obsolete `ExpeditionWarRoom.test.tsx`, and add comprehensive `LivingPyramidView.test.tsx` + `pyramidBoard.test.ts` coverage.
- **Pre-2A.2 `SAVE_VERSION = 5` saves with `stagedTriangleId: null` and a legacy `currentEncounter`** → Mitigation: Embarkation checks `Boolean(stagedTriangleId && currentEncounter)`, so legacy v5 saves cleanly require staging an open triangle on the Living Pyramid without crashing or needing a save wipe.
- **Top header density on ~1280px viewports** → Mitigation: Keep `Triumphs/Yields` compact and use concise button styling in `CampHub.css` with clean flex wrapping at narrow breakpoints (`<= 1100px`) so the view switcher and `✦ ENTER BOUT` stay prominent and unclipped.
