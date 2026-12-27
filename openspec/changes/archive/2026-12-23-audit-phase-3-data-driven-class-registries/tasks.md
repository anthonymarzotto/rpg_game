# Tasks

## 1. Single-Source `ClassPackage` Metadata & Dynamic Consumers

- [x] 1.1 Extend `ClassPackage` (`src/core/types/classPackage.ts`) with `badgePalette`, `shortCode`, optional `formationRole`, `defaultResonantLoadout`, and `hasPixelTokens`; populate these fields across Novice and all 18 authored packages in `src/data/packages/*.ts` and remove `'catburglar'`/`'shieldbearer'` alias keys from `src/data/packages/index.ts`; verify `packages.test.ts` passes.
- [x] 1.2 Refactor `src/core/campaign/encounterGenerator.ts` to derive Tiers 1–9 enemy pools dynamically from `CLASS_CATALOG` + `CLASS_PACKAGES` and replace `'knight'`/`'shield-bearer'` checks with `formationRole`; update `src/core/campaign/rivalCompany.ts` to read `defaultResonantLoadout` from `CLASS_PACKAGES`; verify `encounterGenerator.test.ts` and `rivalCompany.test.ts` pass.
- [x] 1.3 Refactor `src/ui/combat/tokenAssets.ts` to derive `AVAILABLE_PIXEL_TOKENS` and `CLASS_BADGE_PALETTES` from `CLASS_PACKAGES` + `CLASS_CATALOG` (removing manual whitelists and hyphenless aliases), and derive corner/off-node anchor coordinates in `src/ui/pyramid/geometry.ts` and `src/ui/camp/ConstellationSvg.tsx` from `CLASS_CATALOG`; add a Vitest parity test verifying every authored `ClassPackage` has a valid badge palette, legal resonant loadout (`validateUnitLoadout`), and all 16 gendered pixel PNGs on disk.

## 2. Centralized `CONDITION_REGISTRY` Presentation Metadata

- [x] 2.1 Add `displayName`, `icon`, `polarity`, `badgeClass`, `shortMnemonic`, and `ruleSummary` (plus stat-modifier prose formatter) to `ConditionDefinition` in `src/core/combat/conditions.ts`; verify TypeScript enforces exhaustive metadata for every `ConditionType` and `conditions.test.ts` passes.
- [x] 2.2 Refactor `src/core/combat/abilityFormatter.ts`, `src/core/combat/combatLogger.ts`, `src/ui/combat/conditionBadges.ts`, `src/ui/combat/CombatLogPanel.tsx`, and `src/ui/combat/useFloatingCombatText.ts` to read condition presentation metadata directly from `CONDITION_REGISTRY`; verify all formatter, logger, badge, and floating-text tests pass.

## 3. Relocate Static Content & Offline Benchmarks Out of `src/core/`

- [x] 3.1 Move `WAYFARER_ATTUNEMENTS` and the 37 `ASTRAL_AUGMENT_SHARDS` from `src/core/progression/harmonization.ts` into `src/data/attunements.ts` and `src/data/shards.ts`, keeping pure harmonization/compatibility logic in `src/core/progression/harmonization.ts`; verify `harmonization.test.ts` and `offNode` UI tests pass.
- [x] 3.2 Move offline benchmark harnesses (`simulation.ts`, `squadSimulation.ts`, `crossClassMatchups.ts`, `supportSynergy.ts` and their benchmark `*.test.ts` files) from `src/core/combat/` into `src/benchmarks/`, derive `ALL_AUTHORED_CLASS_IDS` and `MATCHUP_CLASSES` dynamically from `CLASS_PACKAGES` + `CLASS_CATALOG`, and update `package.json` `sim*` scripts and `vitest.config.ts`; verify `npm test` excludes benchmarks and `npm run sim` runs cleanly.

## 4. Data-Driven Obstacles, Typed IDs, Naming & Leftover Cleanup

- [x] 4.1 Convert `src/ui/combat/obstacleAssets.ts` from hardcoded `'ruins'` conditionals to a declarative `OBSTACLE_ART_SETS` + `OBSTACLE_TYPE_ALIASES` registry; verify `obstacleAssets.test.ts` covers standard lookup, alias lookup, and adding a custom obstacle set.
- [x] 4.2 Export `ClassId` (`src/data/classes.ts`) and `MortalRegionId` (`src/data/regions.ts`) literal unions, replace 15+ raw `'novice'` literals across `src/` with `NOVICE_CLASS_ID`, centralize `STAT_METADATA`, normalize the 7 hyphenated lowercase display names (`Shield-Bearer`, `Cat-Burglar`, `Blade-Singer`, `Battle-Priest`, `Trap-Master`, `Dream-Walker`, `Shadow-Mancer`) and Highwayman's blurb in `src/data/classes.ts`, and update affected test snapshots.
- [x] 4.3 Remove confirmed dead refactor leftovers (`EFFECT_HANDLERS['CONDITION_APPLIED']`, `PassiveTrait.targetArmorBonus` + `damageEngine.ts:84-95`, `NOVICE_PACKAGE_ID`, `CLASSES_BY_COORD`/`CLASSES_BY_TIER`, unused `_options` in `encounterGenerator.ts`), deduplicate `WishSource` (`src/data/wishes.ts` importing from `src/core/types/unit.ts`) and `ValidationResult` (`src/core/types/`), and clean redundant `ClassPackage.className` / `totalPoints` duplication; verify all tests and `tsc` compile cleanly.

## 5. Release Notes & Integration Verification

- [x] 5.1 Bump `package.json` version to `0.43.2` and add a concise end-user-facing `CHANGELOG.md` entry noting polished class titles/descriptions (if released standalone).
- [x] 5.2 Run `npm test`, `npm run build`, and `npm run sim` end-to-end and verify zero regressions across all suites and class-package parity checks.
