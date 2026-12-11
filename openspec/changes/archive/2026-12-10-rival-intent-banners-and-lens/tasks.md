# Tasks

## 1. Board State & Headless Rival Intent Engine (`src/core/campaign/`)

- [x] 1.1 Extend `PyramidBoardState` in `src/core/campaign/pyramidBoard.ts` with `RivalRoundIntent` (`{ rivalId, triangleId }`), `rivalIntents: readonly RivalRoundIntent[]`, and pure lockout query helpers (`getTriangleRivalIntentIds`, `isTriangleRivalLocked`, `getRivalLockedTriangleIds`), updating `createInitialPyramidBoard` and `recordStarClaim` to preserve `rivalIntents`; verify with unit tests in `src/core/campaign/pyramidBoard.test.ts` covering single-rival, 2-rival lockout, and uncontested queries.
- [x] 1.2 Create `src/core/campaign/rivalIntent.ts` implementing deterministic `planRivalRoundIntents(board, rivalCompanies, stage, seed, options?)` with natural emergent frontier scoring (discipline lean alignment, tier depth, Star Rank/flip/lock value, roster style weight, softmax sampling), strict 2-rival-per-triangle cap, neutral-default tunable `clashBias` (`0`), and graceful `null` fallback when no non-locked reachable ground exists; verify with unit tests in `src/core/campaign/rivalIntent.test.ts` covering determinism, Round 1 discipline lean preference, strict 1v1 lockout cap, `clashBias` sensitivity, and exhausted-frontier edge cases.
- [x] 1.3 Wire round-start intent planning into `createCampaign` (`src/core/campaign/campaignFactory.ts`) and `resolveCampaignVictory` (`src/core/campaign/transitions.ts`), keep intents static in `resolveCampaignDefeat`, and reject staging any rival-locked triangle in `stagePyramidTriangle`; verify with updated unit tests in `src/core/campaign/campaignFactory.test.ts` and `src/core/campaign/transitions.test.ts`.

## 2. Save Schema Bump & Import Validation (`src/core/storage/`)

- [x] 2.1 Bump `SAVE_VERSION` from `6` to `7` in `src/core/storage/types.ts` and validate `pyramidBoard.rivalIntents` structure in `importCampaignJson` (`src/core/storage/exportImport.ts`); verify by updating and passing `src/core/storage/exportImport.test.ts` and `src/core/storage/saveManager.test.ts` (including v6 invalidation and missing/malformed `rivalIntents` rejection).

## 3. Living Pyramid SVG Overlays & Territory Owner Coloring (`src/ui/pyramid/`)

- [x] 3.1 Update `LivingPyramidSvg.tsx` and `LivingPyramidSvg.css` to accept `rivalCompanies` and `activeLens` (plus active rival frontier sets), tint claimed `1★`–`3★` tiles using each owning company's palette (Player gold/amber vs. Rival `crimson`/`teal`/`violet` banner tokens with dark contrast `3★` locked styling), apply lens-specific dimming/highlighting (`territory`, `my-reach`, or specific rival frontier), and render a non-interactive top overlay layer with single-rival colored Intent Banner pennants and dual-color `"Rival Bout"` crossed-swords lockout emblems + diagonal hatch scrims (`data-rival-locked`, `data-intent-rivals`); verify rendering attributes and visual states via Vitest component tests in `src/ui/camp/LivingPyramidView.test.tsx`.

## 4. Pyramid Lens Toggle, Node Inspector Updates & Rival Scouting Card (`src/ui/camp/`)

- [x] 4.1 Add the compact 5-mode Lens Toggle bar (`Territory` [default] | `My Reach` | `Rival A` | `Rival B` | `Rival C` with banner swatches) to `LivingPyramidView.tsx` and `LivingPyramidView.css`, preserving pinned/staged selection across lens switches; verify default `Territory` state and lens switching in `src/ui/camp/LivingPyramidView.test.tsx`.
- [x] 4.2 Update the Node Inspector in `LivingPyramidView.tsx` to resolve claim owner names against `rivalCompanies`, display clickable single-rival Intent chips (jumping directly to that rival's lens), and display `"Rival Bout: <Rival A> vs. <Rival B>"` lockout notes with staging disabled whenever 2 rivals clash on the inspected tile; verify all three states (`0`, `1`, `2` rival intents) in `src/ui/camp/LivingPyramidView.test.tsx`.
- [x] 4.3 Add the Compact Rival Scouting Card in `LivingPyramidView.tsx` (rendered in the lower sidebar slot when a Rival lens is active, mutually exclusive with Staged Recon so both never stack), displaying company name, banner badge, clickable current round target, unlocked/claimed counts, Active Squad, and Reserves without exposing internal AI style/lean tags; verify mutual exclusivity with Staged Recon and absence of internal AI tags in `src/ui/camp/LivingPyramidView.test.tsx`.

## 5. Release Metadata & Full Verification

- [x] 5.1 Bump `package.json` version from `0.36.0` to `0.37.0` and add a strictly end-user-facing `0.37.0` entry to `CHANGELOG.md` summarizing telegraphed Rival Intent Banners, Rival-vs-Rival lockouts, company-colored territory ownership, and the Living Pyramid Lens Toggle & Rival Scouting view; verify formatting matches existing `CHANGELOG.md` entries.
- [x] 5.2 Run the full test suite (`npm test`), production TypeScript/Vite build (`npm run build`), and `openspec validate "rival-intent-banners-and-lens"` and verify all checks exit cleanly with zero errors.
