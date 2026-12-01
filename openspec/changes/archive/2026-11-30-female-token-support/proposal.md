# Proposal

## Why

All 19 authored class pixel token sets in `public/assets/tokens/pixel/` now include both `male` and `female` 8-directional rotation sprites under a reorganized folder layout (`<classNo>_human/<gender>/rotations/<direction>.png`, removing the legacy `_male` folder suffix and `Idle/` directory). Updating token path resolution, procedural unit generation, and the recruit naming catalog unlocks full male and female visual representation across player squads and rival encounters while restoring exact-case asset parity for GitHub Pages deployments.

## What Changes

- **Pixel token path resolution and whitelist (`src/ui/combat/tokenAssets.ts`)**:
  - Migrate `AVAILABLE_PIXEL_TOKENS` and `resolvePixelTokenBase` to the new `<classNo>_<race>/<gender>` layout covering both `male` and `female` variants for all 19 authored classes (38 token sets / 304 rotation PNGs).
  - Remove the `/Idle/` segment from `resolvePixelRotationPath` and `getUnitTokenUrls` while preserving the `${BASE_URL}` prefix required for GitHub Pages subpath deployment and maintaining the graceful fallback chain (`exact` -> `altGender` -> `human/<gender>` -> `human/male` -> `null`, defaulting missing `unit.gender` to `'male'`).
  - Update the exact-case disk parity test in `src/ui/combat/tokenAssets.test.ts` to verify every whitelisted `<folder>/<gender>/rotations/<direction>.png` file on disk (catching case-sensitivity or missing-subfolder issues before Linux/GitHub Pages deployment).
- **Procedural gender assignment across unit generators**:
  - Update `generateProceduralRecruit` (`src/core/campaign/campaignFactory.ts`) to deterministically roll unit gender (`'male' | 'female'`) and pass it to the name generator, covering both new campaigns and camp recruitment (`recruitNovice`).
  - Guarantee a mixed-gender starting squad in `createCampaign` whenever `initialSquadSize >= 2` (deterministically flipping a random slot if all initial rolls match, avoiding slot-position bias).
  - Update `createEnemyUnit` (`src/core/campaign/encounterGenerator.ts`) to deterministically assign 50/50 `'male' | 'female'` gender when an RNG is supplied (defaulting to `'male'` when omitted).
- **Female recruit naming and gender-neutral copy**:
  - Add a `FEMALE_FIRST_NAMES` catalog in `src/data/names.ts` matching The Firmament's everyday-fantasy tone and extend `generateProceduralRecruitName(rng, existingNames, gender)` to select from the gender-appropriate first-name pool (defaulting to `'male'` for backward compatibility).
  - Update `'Millfield Bannermen'` to `'Millfield Bannerguard'` in `RIVAL_COMPANY_NAMES` (`src/data/names.ts`) and update Witch's `Hex Aura` description (`src/data/packages/witch.ts`) from `"the Witch and her circle"` to `"the Witch and their circle"`.
- **Backlog tracking**:
  - Record the deferred stretch goal (gender-aware class sprite preview in `HeroProgressionDrawer`) under `UX.29` in `docs/plans/ACTIVE.md`.
- **Release versioning**:
  - **Semantic Versioning Assessment**: Minor bump from `0.28.0` to **`0.29.0`**. This introduces backward-compatible, player-visible visual and content features (female sprites across all classes, female recruit names, mixed-gender starting squads, and randomized enemy genders) while remaining fully compatible with existing `SAVE_VERSION` IndexedDB campaign saves.

## Capabilities

### New Capabilities

(None — this change extends existing token asset, naming, campaign progression, and encounter generation capabilities.)

### Modified Capabilities

- `token-assets`: Update pixel token resolution paths and whitelist from `<no>_human_male/Idle/rotations/<dir>.png` to `<no>_<race>/<gender>/rotations/<dir>.png` for both `male` and `female` across all 19 authored classes, preserving `BASE_URL` GitHub Pages subpath prefixing and updating exact-case disk parity checks across both genders.
- `unit-naming-and-customization`: Add `FEMALE_FIRST_NAMES` to the centralized name catalog, make procedural recruit first-name selection gender-aware, and neutralize `'Millfield Bannermen'` to `'Millfield Bannerguard'`.
- `campaign-progression`: Deterministically assign genders to starting recruits with a mixed-gender guarantee for Trial 1 squads (`initialSquadSize >= 2`), and roll 50/50 gender on subsequent camp Novice recruitments.
- `encounter-generation`: Deterministically assign 50/50 `'male' | 'female'` gender to procedurally generated enemy combatants across all classes and tiers.

## Impact

- **Core & Data**: `src/data/names.ts`, `src/data/packages/witch.ts`, `src/core/campaign/campaignFactory.ts`, `src/core/campaign/encounterGenerator.ts`.
- **UI & Assets**: `src/ui/combat/tokenAssets.ts` (all 11 UI consumers automatically inherit the updated URLs without component edits).
- **Tests**: `src/ui/combat/tokenAssets.test.ts`, `src/data/names.test.ts`, `src/core/campaign/campaignFactory.test.ts`, `src/core/campaign/encounterGenerator.test.ts`, `src/core/campaign/transitions.test.ts`, and class integration tests (`berserkerIntegration.test.ts`, `cavalierIntegration.test.ts`, `highwaymanIntegration.test.ts`, `tier2Integration.test.ts`).
- **Build / Deploy**: Vite copies `public/assets/tokens/pixel/` verbatim into `dist/` under `base: './'`; no `vite.config.ts` or `gh-pages` script changes are required, and existing IndexedDB saves remain compatible (`Unit.gender` already persists).
- **Docs & Release**: `docs/plans/ACTIVE.md` (UX.29 stretch goal entry), `CHANGELOG.md`, and `package.json` (`0.29.0`).
