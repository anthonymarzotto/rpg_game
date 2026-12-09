# Proposal

## Why

Phase `2A` established the interactive 100-triangle Living Pyramid board, class-themed encounters, and escalating `0★ -> 3★` Star Ranks, but the player currently competes alone on the board. To enable Phase `2B`'s 4-company Territory League (`2B.2` Intent Banners and `2B.3` Head-to-Head Rival Face-Offs), the engine first needs a pure-TS model of persistent AI Rival Companies that authentically raise real `Unit[]` Wayfarers from Level-0 Novices across a Conjunction—paired with a localhost-only developer debug workbench so AI progression and tuning levers can be observed and calibrated rapidly without full manual playthroughs.

## What Changes

- **Firmament Rival Company Catalog & Per-Conjunction Drafting (`src/data/names.ts`, `src/core/campaign/rivalCompany.ts`)**:
  - Define a catalog of named Firmament Rival Companies grouped into 3 distinct banner color families (Crimson/Rose, Cyan/Teal, Indigo/Violet—all visually distinct from Player Gold) so each named company preserves a consistent name and signature banner color across Conjunctions while never colliding in color on any single board.
  - Draft 3 Rival Companies per Conjunction (1 per color family, excluding the player's company name), assigning shuffled `{TALL, BALANCED, WIDE}` roster styles and mild `{FORCE, FINESSE, FOCUS}` discipline leans that can shift from Conjunction to Conjunction, each starting with 4 Level-0 Novices (with `faction` left unset on persistent company units so bout-time combat sides are assigned when encounters stage, avoiding `ENEMY`-vs-`ENEMY` collisions in Rival-vs-Rival or Rival-vs-Guardian bouts) whose names do not collide across all 4 companies.
- **Shared Unit-Level Progression Primitives (`src/core/campaign/transitions.ts`, `src/core/campaign/campaignFactory.ts`)**:
  - Extract pure unit/roster progression helpers (single-unit archetype level-up with vitals/attunement/shard updates, faction-aware procedural Novice generation, and validated loadout application) so Player Camp and AI Camp execute identical progression math without duplication.
- **Headless AI Camp Phase Engine (`src/core/campaign/rivalCompany.ts`)**:
  - Implement `runRivalCampPhase` accepting a `RivalCompany`, current `stage`, `earnedPartyXp`, deterministic `rng`, and optional `RivalCampTuning` levers.
  - Execute constellation-aware maximum-dump Harvest XP distribution, multi-level on-node and off-node ascension (including Wayfarer Attunement + Domain Ability or Astral Augment Shard selection), Readiness-filling Novice recruiting (ensuring every company—including `TALL`—can always recruit Novices to fill unused Stage Deployment Budget rather than starving Readiness, while `TALL`/`BALANCED`/`WIDE` diverge via XP concentration and squad-packing strategy), validated auto-loadout construction (keeping `activeClassId` on the highest-tier authored `ClassPackage` so Levels 5–9 remain 100% combat-ready, plus compatible shard socketing), and Stage Budget squad packing (`computeSquadThreat <= getStageDeploymentBudget(stage)`).
  - Return a structured decision trace (`campLog`) alongside the updated `RivalCompany` for test assertions and live inspection.
- **BREAKING — `CampaignState` Integration & Save Schema Bump (`src/core/campaign/types.ts`, `src/core/campaign/campaignFactory.ts`, `src/core/storage/types.ts`, `src/core/storage/exportImport.ts`)**:
  - Add required `rivalCompanies: readonly RivalCompany[]` (3 drafted rival companies) to `CampaignState`, initialized deterministically in `createCampaign`.
  - Bump `SAVE_VERSION` from `5` to `6`, invalidating pre-rival version `5` and earlier saves, and validate `rivalCompanies` on JSON save import.
- **Localhost-Only Rival Camp Lab Debug View (`src/ui/dev/RivalCampLab.tsx`, `src/App.tsx`)**:
  - Add a `DEV_RIVAL_LAB` view accessible from the existing localhost-only Dev Modes menu (`isLocalhost()`).
  - Provide live controls for seed/re-drafting, stage stepping (`+1 Round`, `+5 Rounds`, reset), auto-scaled Win/Defeat (50%) or custom Harvest XP pools, per-rival personality & tuning lever overrides (`rosterStyle`, `disciplineLean`, `coreFocusCount`, optional `maxRosterCap`, bias weights), full roster/squad/loadout/shard inspection, decision log viewer, and an embedded read-only `LivingPyramidSvg` previewing the selected rival's unlocked constellations and reachable frontier.

## Capabilities

### New Capabilities
- `rival-company-ai-camp`: Firmament Rival Company catalog, deterministic per-Conjunction drafting of 3 persistent mixed Rival Companies with distinct banner colors and shifting personalities, shared unit progression helpers, and the pure-TS Headless AI Camp Phase with tunable levers and decision trace logging.

### Modified Capabilities
- `campaign-progression`: Extend `Campaign Initialization` so newly created campaigns deterministically draft and attach 3 starting Rival Companies (`rivalCompanies`) with non-colliding names across all 4 companies.
- `campaign-persistence`: Bump `SAVE_VERSION` from `5` to `6`, persist `rivalCompanies` in `CampaignState`, invalidate pre-version-6 saves, and require valid `rivalCompanies` during JSON save import.
- `campaign-game-loop`: Extend `Developer Scaffolding Access` to include the localhost-only **Rival Camp Lab** (`DEV_RIVAL_LAB`) view in the Dev Modes navigation menu for interactive AI Camp Phase testing and lever tuning.

## Impact

- **Version Assessment (Semantic Versioning)**: Target version **`0.36.0`** (minor bump from `0.35.1`). Introduces the Rival Company domain model, Headless AI Camp Phase engine, `CampaignState` rival roster persistence (`SAVE_VERSION = 6`), and the localhost-only Rival Camp Lab developer workbench.
- **Affected Core Modules**:
  - `src/data/names.ts` (Rival Company catalog with banner color families)
  - `src/core/campaign/rivalCompany.ts` (new module) + `src/core/campaign/rivalCompany.test.ts` (new multi-round headless simulation test suite)
  - `src/core/campaign/types.ts`, `src/core/campaign/campaignFactory.ts`, `src/core/campaign/transitions.ts`
  - `src/core/storage/types.ts`, `src/core/storage/exportImport.ts`, and existing storage/campaign tests updated for `SAVE_VERSION = 6` and `rivalCompanies`
- **Affected UI Modules**:
  - `src/ui/dev/RivalCampLab.tsx` + `src/ui/dev/RivalCampLab.css` (new localhost-only debug page reusing `LivingPyramidSvg`)
  - `src/App.tsx` (add `DEV_RIVAL_LAB` to `AppView` and Dev Modes menu)
- **Out of Scope (Deferred to `2B.2` & `2B.3`)**:
  - Round-start AI triangle targeting, Intent Banners on the player's Living Pyramid dialog, Rival-vs-Rival lockouts, and Pyramid Lens Toggle (`2B.2`).
  - Head-to-Head Rival Face-Off encounters, off-screen Rival bout resolution, Shared Global Round Clock on defeat, and additive League Points scoring/standings (`2B.3`).
