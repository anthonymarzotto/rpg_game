# Tasks

## 1. Rival Company Catalog & Shared Progression Primitives

- [x] 1.1 Add `RIVAL_COMPANY_CATALOG` (12 named Firmament Rival Companies grouped evenly across `crimson`, `teal`, and `violet` banner color families with signature hex tokens) to `src/data/names.ts` while preserving the exported `RIVAL_COMPANY_NAMES` array, and verify unit tests confirm all 3 families have at least 3 distinct companies with consistent colors.
- [x] 1.2 Extract pure unit-level helpers `advanceUnitArchetypeLevel` and `applyValidatedUnitLoadout` in `src/core/campaign/transitions.ts` (delegated to by `allocateCampArchetypePoint` and `updateCampUnitLoadout`) and add optional `faction?: Faction` override (default `'PLAYER'`, allowing `undefined` for rival company units) to `generateProceduralRecruit` in `src/core/campaign/campaignFactory.ts`, verifying existing campaign transition tests in `src/core/campaign/transitions.test.ts` and `src/core/campaign/campaignFactory.test.ts` pass unchanged.

## 2. Rival Company Model, Drafting & Headless AI Camp Phase

- [x] 2.1 Implement the `RivalCompany`, `RivalPersonality`, `DisciplineLean` (`'FORCE' | 'FINESSE' | 'FOCUS'`), `RivalCampTuning`, `RivalCampResult`, and `draftRivalCompanies` APIs in `src/core/campaign/rivalCompany.ts` (drafting 1 company per color family excluding the player's company name, shuffling `{TALL, BALANCED, WIDE}` and `{FORCE, FINESSE, FOCUS}`, spawning 4 mixed-gender Level-0 Novices with `faction: undefined` and non-colliding first names), and verify deterministic drafting and cross-seed personality shifts in `src/core/campaign/rivalCompany.test.ts`.
- [x] 2.2 Implement the `runRivalCampPhase` pipeline and `estimateStageHarvestXp` helper in `src/core/campaign/rivalCompany.ts` (constellation-aware max-dump Harvest XP distribution, iterative on-node and off-node ascension with Attunement + Domain Ability / compatible Astral Augment Shard picks, Readiness-filling Novice recruiting with default `18`-unit safety ceiling so no roster style is starved below Stage Deployment Budget, validated auto-loadout with authored-class fallback for T5–9 and compatible shard socketing, Stage Budget squad packing, tuning overrides, and structured `campLog`), verifying unit and 15-round headless simulation tests in `src/core/campaign/rivalCompany.test.ts` confirm `validateUnitLoadout`, `resolveUnitLoadout`, Stage Budget compliance and Readiness utilization (`unused < 10`), T5–9 constellation expansion, and distinguishable Tall vs. Wide trajectories.

## 3. CampaignState & Save Persistence Integration

- [x] 3.1 Add required `rivalCompanies: readonly RivalCompany[]` to `CampaignState` in `src/core/campaign/types.ts` and initialize 3 drafted Rival Companies deterministically inside `createCampaign` in `src/core/campaign/campaignFactory.ts`, updating `src/core/campaign/campaignFactory.test.ts` and `src/core/campaign/campaignIntegration.test.ts` to assert rival initialization and seed determinism.
- [x] 3.2 Bump `SAVE_VERSION` from `5` to `6` in `src/core/storage/types.ts` and validate `rivalCompanies` structure in `importCampaignJson` (`src/core/storage/exportImport.ts`), updating storage tests (`src/core/storage/saveManager.test.ts`, `src/core/storage/exportImport.test.ts`) to verify version `5` invalidation, round-trip persistence of `rivalCompanies`, and rejection of imports missing `rivalCompanies`.

## 4. Localhost-Only Rival Camp Lab Debug View

- [x] 4.1 Build `src/ui/dev/RivalCampLab.tsx` and `src/ui/dev/RivalCampLab.css` featuring seed/re-draft and stage reset controls, Harvest XP mode presets (auto-scaled Win, auto-scaled 50% Defeat, custom Force/Finesse/Focus inputs), `+1 Round` and `+5 Rounds` step controls, per-rival tabs with live `rosterStyle`, `disciplineLean`, `coreFocusCount`, optional `maxRosterCap`, and bias lever overrides, full roster/squad/loadout/shard inspection, Camp Phase decision trace log, and a read-only `<LivingPyramidSvg />` previewing the selected rival's unlocked constellations and reachable frontier, verifying component tests in `src/ui/dev/RivalCampLab.test.tsx`.
- [x] 4.2 Wire `'DEV_RIVAL_LAB'` into `AppView` and the localhost-only Dev Modes menu (`isLocalhost()`) in `src/App.tsx` with a clear developer mode banner and exit button that leaves active campaign state untouched, verifying navigation behavior in `src/App.test.tsx` (or adding focused Dev Modes routing assertions).

## 5. Release Notes, Verification & Final Build

- [x] 5.1 Bump `package.json` version from `0.35.1` to `0.36.0` and add a strictly end-user facing `CHANGELOG.md` entry under `0.36.0` (highlighting the arrival of traveling Rival Companies drafted into each Conjunction with distinct guild banners and evolving rosters—without technical implementation details, file names, or internal task IDs), verifying `package.json` parses cleanly and `CHANGELOG.md` follows existing release note conventions.
- [x] 5.2 Run the full test suite (`cmd.exe /c npm test`) and production build (`cmd.exe /c npm run build`), verifying zero test failures and a clean TypeScript + Vite build.
