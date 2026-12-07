# Proposal: Living Pyramid Interactive Board View & Twin-View Camp Hub (2A.2)

## Why

Phase 2A.1 established the headless 100-triangle Living Pyramid board engine and persisted `pyramidBoard` inside `CampaignState`, but players still have no way to view or interact with the board—campaigns still advance through an automatic linear stage encounter inside Campfire's `ExpeditionWarRoom` sidebar. Introducing the interactive Living Pyramid as a full-page twin view alongside Campfire gives the 100-triangle board full viewport breathing room, creates natural real estate for upcoming Phase 2B–2D tournament layers (League Standings, Rival Intent Banners, Lens Toggle, Festival Bylaws), frees Campfire from duplicate readiness/stage clutter, and makes picking a constellation trial ground the core driver of every round.

## What Changes

- **Full-Page Twin-View Camp Hub (`Campfire` <-> `Living Pyramid`)**:
  - Add a persistent view switcher (`Campfire` | `Living Pyramid`) to the Camp Hub header alongside a compact staged-ground target indicator and the primary **`✦ ENTER BOUT`** action so players can embark from either view.
  - **BREAKING (UI layout)**: Remove `ExpeditionWarRoom` from the Campfire view so `NexusHearth`, `The Staging Dais` (`ActiveSquadDock`, which already displays Readiness Points), and `Campfire Commons` (`ReserveBarracksTray`) expand to full width.
  - **BREAKING (UI removal)**: Retire the in-camp `Re-roll Trial` control (`reroll-trial-btn`); switching between open triangles on the Living Pyramid replaces random encounter rerolling.
- **Interactive Full-Page Living Pyramid View (`LivingPyramidView`)**:
  - Render all 100 constellation triangles in a full-height SVG reusing `STAR_POINTS` geometry, visually encoding `Beyond Reach`, `Open / 0★ Dormant`, `Company-Unlocked`, `1★ Kindled`, `2★ Radiant`, `3★ Ascendant Sanctuary (Locked)`, `Staged`, and `Pinned` states with isolated hover state for smooth 60fps interaction.
  - Provide a right-hand **Node Inspector** (hover previews live, click pins any triangle without double-click shortcuts) displaying class name, tier, `(Force, Finesse, Focus)` recipe, current Star Rank / claim history, reachability status (or neighboring classes that unlock it), and a **`Stage Trial Ground`** button for open triangles (omitting any separate "First-Clear" status or bonus).
  - Display a **Staged Recon** panel in the Living Pyramid sidebar showing detected enemy contenders and enemy threat budget once a triangle is staged.
- **Explicit Triangle Staging & Basic `1★` Victory Claim**:
  - **BREAKING (Campaign flow)**: `createCampaign()` and `resolveCampaignVictory()` now leave `pyramidBoard.stagedTriangleId = null` and `currentEncounter = undefined`, requiring the player to explicitly stage an open triangle before embarking (`Enter Bout` disabled until staged and within squad budget).
  - Add pure deterministic staging transition (`stagePyramidTriangle`) validating reachability via `isTriangleReachable` and seeding `generateStageEncounter` deterministically from `(campaign.currentSeed, campaign.stage, triangleId)`.
  - Update `resolveCampaignVictory()` to record a basic `1★` claim (`{ starRank: 1, ownerId: 'player', round: state.stage }`) when winning on a `0★` Dormant staged triangle, while preserving `2★`/`3★` escalation and `3★` lockout rules for Phase 2A.4.
  - Preserve `stagedTriangleId` and `currentEncounter` on `resolveCampaignDefeat()` so players can retry or pick a different open triangle.
- **Version Bump (Semantic Versioning)**:
  - **Target Version**: `0.31.0` -> **`0.32.0`** (**minor**).
  - **Rationale**: Delivers a major new player-facing feature (interactive 100-triangle Living Pyramid board, twin-view Camp Hub, explicit triangle selection, and `1★` territory kindling) without breaking persisted `SAVE_VERSION = 5` compatibility (`pyramidBoard` and `stagedTriangleId` already exist on `CampaignState` and `currentEncounter` is already optional).

## Capabilities

### New Capabilities
- `living-pyramid-view`: Interactive full-page 100-triangle Living Pyramid board UI (`LivingPyramidView`), SVG tile visual states, hover/pin Node Inspector, triangle staging CTA, and Staged Recon sidebar.

### Modified Capabilities
- `living-pyramid-board`: Add deterministic triangle staging (`stagePyramidTriangle`), per-triangle seed derivation, and basic `1★` Dormant claim recording on victory.
- `camp-hub`: Replace Campfire's `ExpeditionWarRoom` sidebar with full-page twin-view navigation (`Campfire` <-> `Living Pyramid`), elevate staged target status and `ENTER BOUT` to the persistent Camp Hub header, and remove `In-Camp Trial Reroll Control`.
- `campaign-progression`: Update `Campaign Initialization`, `Battle Victory Reconciliation`, `Battle Defeat Reconciliation`, and `Camp Roster and Loadout Management` for Explicit Pick staging, `1★` victory claiming, and persistent-header embarkation gating.
- `campaign-game-loop`: Update `Combat Victory Transition Hand-off` and `Combat Defeat Transition Hand-off` to reflect explicit triangle selection after victory and staged-ground preservation on defeat.

## Impact

- **Core Campaign**: `src/core/campaign/pyramidBoard.ts`, `src/core/campaign/campaignFactory.ts`, `src/core/campaign/transitions.ts`, plus unit/integration tests (`pyramidBoard.test.ts`, `campaignFactory.test.ts`, `transitions.test.ts`, `campaignIntegration.test.ts`).
- **UI**: New `src/ui/camp/LivingPyramidView.tsx` (+ `.css`, `.test.tsx`) and optional extracted `src/ui/pyramid/LivingPyramidSvg.tsx` (+ `.css`); updated `src/ui/camp/CampHub.tsx` (+ `.css`, `.test.tsx`) and `src/App.tsx` (+ `.test.tsx`); retirement/removal of Campfire's `ExpeditionWarRoom.tsx` (+ `.css`, `.test.tsx`) or replacement by the Pyramid's Staged Recon panel.
- **Persistence**: No `SAVE_VERSION` bump required (`SAVE_VERSION = 5` already includes `pyramidBoard` and optional `currentEncounter`).
- **Docs**: `docs/plans/ACTIVE.md` (2A.2 already moved to In Progress; update description to reflect full-page view), `CHANGELOG.md` (v0.32.0 player-facing notes), and `package.json` (`0.32.0`).
