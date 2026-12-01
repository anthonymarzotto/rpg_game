# Tasks

## 1. Pixel Token Asset Resolution & Disk Parity

- [x] 1.1 Update `AVAILABLE_PIXEL_TOKENS`, `resolvePixelTokenBase`, `resolvePixelRotationPath`, and `getUnitTokenUrls` in `src/ui/combat/tokenAssets.ts` to resolve `<classNo>_<race>/<gender>/rotations/<direction>.png` for both `male` and `female` across all 19 authored classes, remove `/Idle/`, preserve `${BASE_URL}` prefixing, and retain the fallback chain (`exact` -> `altGender` -> `human/<gender>` -> `human/male` -> `null`, defaulting missing `unit.gender` to `'male'`); verify by updating `src/ui/combat/tokenAssets.test.ts` (including female resolution, fallback, and exact-case disk parity across all 38 class/gender sets) and running `vitest run src/ui/combat/tokenAssets.test.ts`.
- [x] 1.2 Update pixel token path assertions in class integration tests (`src/core/combat/berserkerIntegration.test.ts`, `src/core/combat/cavalierIntegration.test.ts`, `src/core/combat/highwaymanIntegration.test.ts`, `src/core/combat/tier2Integration.test.ts`) to match the `<no>_human/<gender>/rotations/<dir>.png` format and verify all four test files pass via `vitest run`.

## 2. Female First Names & Gender-Neutral Copy

- [x] 2.1 Add a curated `FEMALE_FIRST_NAMES` catalog (at least 50 unique Firmament everyday-fantasy names) in `src/data/names.ts`, extend `generateProceduralRecruitName(rng, existingNames?, gender = 'male')` to select from the gender-matched pool while avoiding duplicate first names, and update `'Millfield Bannermen'` to `'Millfield Bannerguard'` in `RIVAL_COMPANY_NAMES`; verify by adding unit tests in `src/data/names.test.ts` covering `FEMALE_FIRST_NAMES` integrity and male/female/default name generation and running `vitest run src/data/names.test.ts`.
- [x] 2.2 Update the `Hex Aura` description in `src/data/packages/witch.ts` from `"the Witch and her circle"` to `"the Witch and their circle"` and verify no regressions in `vitest run src/core/combat/witchIntegration.test.ts`.

## 3. Procedural Unit Gender Generation

- [x] 3.1 Update `generateProceduralRecruit` and `createCampaign` in `src/core/campaign/campaignFactory.ts` to deterministically roll unit genders (`'male' | 'female'`), pass gender to `generateProceduralRecruitName`, and guarantee at least one male and one female unit in the starting squad when `initialSquadSize >= 2` (deterministically flipping a random slot if all rolls match); verify by adding determinism, mixed-squad, and gender-matched naming tests in `src/core/campaign/campaignFactory.test.ts` and `src/core/campaign/transitions.test.ts` (`recruitNovice`) and running both test suites.
- [x] 3.2 Update `createEnemyUnit` in `src/core/campaign/encounterGenerator.ts` to deterministically roll 50/50 `'male' | 'female'` gender when an `rng` is supplied (defaulting to `'male'` when omitted) across Novice and all promoted tiers; verify by adding enemy gender distribution and seed-determinism tests in `src/core/campaign/encounterGenerator.test.ts` and running `vitest run src/core/campaign/encounterGenerator.test.ts`.

## 4. Backlog, Release Notes & Full Verification

- [x] 4.1 Record the deferred gender-aware class sprite preview in `HeroProgressionDrawer` under `UX.29` in `docs/plans/ACTIVE.md` and verify the item is cleanly formatted under `UX Updates`.
- [x] 4.2 Bump `package.json` version from `0.28.0` to `0.29.0` and add a strictly end-user facing `0.29.0` entry to `CHANGELOG.md` describing female and male class sprites, female recruit names, mixed-gender starting squads, and copy polish (with no technical implementation details, file paths, or internal identifiers); verify `CHANGELOG.md` renders cleanly via existing changelog parser tests (`vitest run src/ui/start/changelogParser.test.ts`).
- [x] 4.3 Run the full test suite (`npm test`) and verify all tests pass with zero failures.
- [x] 4.4 Run `npm run build` (`tsc && vite build`) and verify the production bundle compiles cleanly with `dist/assets/tokens/pixel/<classNo>_human/{male,female}/rotations/*.png` present and no legacy `*_human_male` or `Idle/` directories in `dist/`.
