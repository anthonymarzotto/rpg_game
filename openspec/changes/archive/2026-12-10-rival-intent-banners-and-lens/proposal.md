# Proposal

## Why

Phase 2B.1 introduced 3 persistent AI Rival Companies with distinct banner palettes (`crimson`, `teal`, `violet`) and a headless AI Camp Phase, but those rivals are currently invisible on the Living Pyramid board. Players need full-information board visibility before committing to a bout—seeing which triangles each rival intends to contest this round, which triangles are locked out by Rival-vs-Rival clashes, who controls claimed territory, and what each rival's frontier and roster look like—before Phase 2B.3 wires live Head-to-Head Rival Face-Offs and off-screen round resolution.

## What Changes

- **Pure Headless Rival Intent Planner**: Add deterministic per-round Rival Intent planning in `src/core/campaign/` that scores every open triangle in each rival's frontier using natural strategic signals (discipline alignment, tier/depth, star-rank and flip opportunity, roster style lean, seeded jitter, and a neutral-by-default tunable `clashBias`). Clashes are allowed from Round 1 and strictly capped at **1v1 (`<= 2` rivals per triangle)**; 3-way/4-way multi-company clashes are deferred to Phase `2E.9`.
- **Board State & Rival-vs-Rival Lockout Enforcement** (**BREAKING** save schema update): Extend `PyramidBoardState` with per-round `rivalIntents`, roll intents deterministically on `createCampaign` and `resolveCampaignVictory`, expose lockout lookup helpers, and reject staging any triangle locked by 2 clashing rivals in `stagePyramidTriangle`. Bump `SAVE_VERSION` from `6` to `7` and validate `pyramidBoard.rivalIntents` in `importCampaignJson`.
- **Colored Territory Ownership, Intent Banners & Lockout Markers on the Living Pyramid SVG**: Tint claimed `1★`–`3★` tiles by owning company palette (Player gold/amber vs. Rival crimson/teal/violet), render crisp colored Intent Banner pennants for single-rival targets, and render split dual-color crossed-swords lockout markers with a subtle hatch scrim for 2-rival `"Rival Bout: A vs. B"` lockouts.
- **Compact Pyramid Lens Toggle & Rival Scouting Card**: Add a compact Lens Toggle (`Territory` [default] | `My Reach` | `Rival A` | `Rival B` | `Rival C`) to `LivingPyramidView`. Switching to a Rival lens dims tiles outside that rival's frontier, spotlights their unlocked classes, open reach, and active target in their banner color, and displays a Compact Rival Scouting Card (company name, banner, current target, frontier/cleared counts, Active Squad + Reserves without exposing internal AI style tags) in place of the Staged Recon sidebar slot so the sidebar never stacks both cards.
- **Strict 2B.2 vs. 2B.3 Scope Boundary**: This change covers intent telegraphing, 2-rival lockout enforcement, Territory coloring, and Lens/Scouting UI only. Staging a single-rival triangle still stages its class-themed Trial Guardian encounter in `2B.2` (with a truthful Staged Recon card); live Head-to-Head Rival Face-Offs, off-screen Rival bout resolution, AI Camp execution between rounds, the Shared Global Round Clock, and League Points remain scoped to Phase `2B.3`.

## Version Assessment

- **Target Version**: `0.37.0` (Minor bump from `0.36.0`)
- **Rationale**: Adds major new user-facing Living Pyramid board capabilities (Rival Intent Banners, Rival-vs-Rival Lockouts, Territory owner palette rendering, and the 5-mode Pyramid Lens Toggle with Rival Scouting) while keeping pre-`1.0` minor-version cadence for Horizon 2 milestones.

## Capabilities

### New Capabilities
- `rival-intent-and-lockouts`: Deterministic per-round AI Rival Intent scoring, strict 1v1 (2-rival) lockout derivation, tunable neutral-default `clashBias`, and round-start intent refresh.

### Modified Capabilities
- `living-pyramid-board`: Store per-round `rivalIntents` on `PyramidBoardState`, expose rival-lockout helpers, and block `stagePyramidTriangle` on rival-locked triangles.
- `living-pyramid-view`: Render company-colored Territory tiles, SVG/Inspector Intent Banners and `"Rival Bout: A vs. B"` lockouts, the 5-mode Pyramid Lens Toggle (`Territory` default), and the mutually exclusive Compact Rival Scouting Card in the sidebar.
- `campaign-persistence`: Bump `SAVE_VERSION` from `6` to `7` and require valid `pyramidBoard.rivalIntents` during save JSON import validation.

## Impact

- **Core Campaign & Board (`src/core/campaign/`)**: New pure intent planner module (e.g., `rivalIntent.ts`) plus updates to `pyramidBoard.ts`, `campaignFactory.ts`, `transitions.ts`, and comprehensive Vitest unit tests.
- **Persistence (`src/core/storage/`)**: `SAVE_VERSION` bumped to `7` in `types.ts`, `pyramidBoard.rivalIntents` validated in `exportImport.ts`, and storage/export-import tests updated.
- **Living Pyramid UI (`src/ui/pyramid/`, `src/ui/camp/`)**: Updates to `LivingPyramidSvg.tsx`/`.css`, `LivingPyramidView.tsx`/`.css`, and component tests (`LivingPyramidView.test.tsx`).
- **Planning & Release Metadata**: `docs/plans/ACTIVE.md`, `package.json`, and `CHANGELOG.md`.
