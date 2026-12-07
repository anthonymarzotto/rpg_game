# Tasks

## 1. Stage 1 Readiness & Starting Squad Calibration

- [x] 1.1 Update `STAGE_DEPLOYMENT_BUDGETS[1]` (`30 -> 40`) and `getStageHostileBonusThreat(1)` (`0 -> 5`) in `src/core/campaign/threatBudget.ts`, and update `src/core/campaign/threatBudget.test.ts` to verify Stage 1 deployment budget (`40`), hostile bonus (`+5`), and monotonic budget progression (`40 -> 80 -> 120 -> 160 -> 200`).
- [x] 1.2 Update `createCampaign` default `initialSquadSize` from `3` to `4` in `src/core/campaign/campaignFactory.ts`, and update `src/core/campaign/campaignFactory.test.ts` plus affected Stage-1 campaign/UI test suites (`src/core/campaign/encounterGenerator.test.ts`, `src/core/campaign/threatEncounter.test.ts`, `src/core/campaign/campaignIntegration.test.ts`, `src/core/campaign/offNodeProgressionIntegration.test.ts`, `src/core/campaign/tier2ProgressionIntegration.test.ts`, `src/core/storage/exportImport.test.ts`, `src/core/storage/saveManager.test.ts`, `src/ui/camp/CampHub.test.tsx`, `src/ui/camp/LivingPyramidView.test.tsx`, `src/App.test.tsx`) and verify they pass via `cmd.exe /c npm test`.

## 2. Class-Themed Living Pyramid Encounter Engine & Normalized T5–9 Scaling

- [x] 2.1 Implement dynamic authored-class discovery, closest authored ancestor resolution (`ancestor.requirements <= target.requirements`), node-preserving lineage stepping, and level-scaled Tier 5–9 enemy unit construction (keeping real authored `activeClassId` and class display name, zero injected Augment Shards, and true level-scaled vitals/threat/wildcards) in `src/core/campaign/pyramidEncounter.ts` (reusing shared helpers from `src/core/campaign/encounterGenerator.ts`), with unit tests in `src/core/campaign/pyramidEncounter.test.ts` verifying authored T1–4, unauthored T5–9 (e.g., `pugilist`, `weapon-master`, `paladin`, `bard`), and dynamic adoption when a Tier 5+ package is present.
- [x] 2.2 Implement strict discipline purity classification (pure dominant-branch, dual-discipline zero-exclusion, tri-hybrid ratio weighting), themed Novice starter kit generation, three-layer budget drafting (Anchor(s) + Thematic Retinue + On-Theme Filler, `<= 18` enemy cap, `>= 3` enemies when `budget >= 45`), and `generatePyramidEncounter(stage, triangleId, playerSquad, seed)` reusing existing arena radius, terrain topography, tactical placement, bout title, and deterministic random biome helpers; verify via comprehensive unit tests in `src/core/campaign/pyramidEncounter.test.ts` covering Stage 1 corners (`1 T1 + 2 themed Novices`), dual-discipline zero-exclusion, late-stage outer-tile elite scaling, all 100 catalog triangles building cleanly into `CombatState`, determinism, and uncoupled 4-biome distribution.

## 3. Campaign Transition Integration

- [x] 3.1 Wire `stagePyramidTriangle` in `src/core/campaign/transitions.ts` to call `generatePyramidEncounter(state.stage, triangleId, activeSquad, encounterSeed)` instead of `generateStageEncounter`, and update/add tests in `src/core/campaign/transitions.test.ts` verifying that staging `warrior`, `thief`, `wizard`, dual-discipline, and T5–9 triangles produces deterministic class-themed encounters while preserving `stagedTriangleId` and reachability guards.

## 4. Release Notes, Version Bump & Build Verification

- [x] 4.1 Bump `package.json` version from `0.32.0` to `0.33.0` and add an end-user-facing `0.33.0` entry to `CHANGELOG.md` describing class-themed Living Pyramid encounters, high-tier trial scaling across all 100 triangles, and the 4-wayfarer opening squad / Trial 1 captain bout (strictly player-facing, no file/script names or internal IDs); verify `src/ui/start/changelogParser.test.ts` passes.
- [x] 4.2 Run the full test suite (`cmd.exe /c npm test`) and production build (`cmd.exe /c npm run build`), and verify both complete with zero errors.
