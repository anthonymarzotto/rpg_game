# Proposal

## Why

Authoring each new class toward the 100-class pyramid (18 authored today, 82 remaining) currently requires manual edits across 7–10 parallel hardcoded registries (`packages/index.ts`, `encounterGenerator.ts`, `squadSimulation.ts`, `crossClassMatchups.ts`, `tokenAssets.ts`, `geometry.ts`), while adding a new combat condition touches 6–7 separate presentation switches and `src/core/` embeds ~800 LOC of static shard/attunement catalogs and 2.1k LOC of offline benchmarks. Consolidating class, condition, and obstacle registries into single data-driven sources of truth makes Tier 5–9 class authoring a 1-file + sprite-folder workflow verified automatically by tests.

## What Changes

- **Single-source `ClassPackage` registry & dynamic derivation**:
  - Extend `ClassPackage` (`src/core/types/classPackage.ts`) with optional declarative metadata (`badgePalette`, `shortCode`, `formationRole`, `defaultResonantLoadout`, `hasPixelTokens`) and populate it across all 18 authored packages (`src/data/packages/*.ts`) plus Novice.
  - Auto-discover or centrally register packages in `src/data/packages/index.ts` and remove legacy hyphenless alias keys (`'catburglar'`, `'shieldbearer'`).
  - Derive enemy tier pools across Tiers 1–9 dynamically from `CLASS_CATALOG` + `CLASS_PACKAGES` in `src/core/campaign/encounterGenerator.ts` (replacing hardcoded `EnemyTier1..4Class`, `TIER1..4_CLASSES`, and `'knight'`/`'shield-bearer'` ID checks with `formationRole` metadata).
  - Derive `PIXEL_TOKEN_CLASSES` and `CLASS_BADGE_PALETTES` in `src/ui/combat/tokenAssets.ts`, off-node geometry anchors in `src/ui/pyramid/geometry.ts` and `ConstellationSvg.tsx`, and benchmark rosters/resonant loadouts in `squadSimulation.ts` and `crossClassMatchups.ts` directly from `CLASS_CATALOG` + `CLASS_PACKAGES`.
  - Add a Vitest parity suite verifying every authored `ClassPackage` has a valid `defaultResonantLoadout`, badge palette, and all 16 exact-case gendered pixel PNGs on disk.
- **Single-source `CONDITION_REGISTRY` presentation metadata**:
  - Add `displayName`, `icon`, `polarity` (`'BUFF' | 'DEBUFF' | 'DOT'`), `badgeClass`, `shortMnemonic`, and `ruleSummary` onto `ConditionDefinition` in `src/core/combat/conditions.ts`.
  - Refactor `conditionBadges.ts`, `abilityFormatter.ts`, `combatLogger.ts`, `CombatLogPanel.tsx`, and `useFloatingCombatText.ts` to read directly from `CONDITION_REGISTRY` (deriving stat modifier prose from `statModifiers`) instead of maintaining 6 separate switches.
- **Move static content & offline benchmarks out of `src/core/`**:
  - Move `WAYFARER_ATTUNEMENTS` and the 37 `ASTRAL_AUGMENT_SHARDS` out of `src/core/progression/harmonization.ts` into `src/data/attunements.ts` and `src/data/shards.ts` (keeping pure logic in `harmonization.ts` and relaxing `AstralShardId` in core contracts).
  - Move offline balance benchmark harnesses (`simulation.ts`, `squadSimulation.ts`, `crossClassMatchups.ts`, `supportSynergy.ts` and their benchmark tests) out of `src/core/combat/` into `src/benchmarks/`, updating `package.json` `sim*` scripts and removing `rivalCompany.ts`'s runtime import of `squadSimulation.ts`.
- **Data-driven obstacle assets, typed IDs, naming & dead-leftover cleanup**:
  - Replace hardcoded `'ruins' | 'pillar' | 'obstacle'` checks in `src/ui/combat/obstacleAssets.ts` with a declarative obstacle art registry map.
  - Export literal unions `ClassId` (`src/data/classes.ts`) and `MortalRegionId` (`src/data/regions.ts`); replace 15+ raw `'novice'` literals with `NOVICE_CLASS_ID` and unify stat labels into `STAT_METADATA`.
  - Normalize the 7 hyphenated lowercase display names in `src/data/classes.ts` (`Shield-Bearer`, `Cat-Burglar`, `Blade-Singer`, `Battle-Priest`, `Trap-Master`, `Dream-Walker`, `Shadow-Mancer`) and rewrite Highwayman's past-tense blurb to present tense.
  - Remove confirmed refactor leftovers (`EFFECT_HANDLERS['CONDITION_APPLIED']`, `PassiveTrait.targetArmorBonus`, `NOVICE_PACKAGE_ID`, `CLASSES_BY_COORD`/`CLASSES_BY_TIER`, unused `_options` parameter in `encounterGenerator.ts`), deduplicate `WishSource` and `ValidationResult`, and derive `ClassDefinition.totalPoints` / eliminate duplicate `ClassPackage.className` drift.

### Version Assessment

- **Target Version**: `0.43.2` (Patch bump from `0.43.1`; or no bump if merged strictly as an internal refactor)
- **Rationale**: Almost entirely internal architectural consolidation for 100-class extensibility with zero breaking save or gameplay rule changes; the minor polish to 7 hyphenated class display titles (`Shield-Bearer`, `Cat-Burglar`, etc.) and Highwayman's description warrants a patch bump when released.

## Capabilities

### New Capabilities
<!-- None — refactors existing capabilities onto single-source data registries. -->

### Modified Capabilities
- `token-assets`: Derive pixel token availability and class badge palettes from `ClassPackage` metadata instead of hardcoded parallel whitelists, and remove legacy hyphenless alias keys.
- `encounter-generation`: Dynamically derive enemy tier pools across Tiers 1–9 from `CLASS_CATALOG` + `CLASS_PACKAGES` and class `formationRole` metadata instead of hardcoded Tier 1–4 lists and class-ID checks.
- `combat-conditions`: Co-locate presentation metadata on `CONDITION_REGISTRY` as the single authoritative source for badges, formatting, combat logs, and floating combat text.
- `obstacle-tokens`: Resolve obstacle sprite folders through a data-driven obstacle art registry map rather than hardcoded `'ruins'` conditionals.
- `normalized-squad-benchmarks`: Derive benchmark class rosters and resonant loadouts dynamically from `CLASS_PACKAGES` and house benchmark harnesses outside `src/core/combat/`.

## Impact

- **Core**: `src/core/types/{classPackage.ts,passive.ts,unit.ts}`, `src/core/combat/{conditions.ts,abilityFormatter.ts,combatLogger.ts,damageEngine.ts,effects/registry.ts,types.ts}`, `src/core/campaign/{encounterGenerator.ts,rivalCompany.ts}`, `src/core/progression/harmonization.ts`, `src/core/units/loadout.ts`
- **Data & Benchmarks**: `src/data/{classes.ts,regions.ts,wishes.ts,attunements.ts,shards.ts}`, `src/data/packages/*.ts`, `src/benchmarks/*`
- **UI**: `src/ui/combat/{tokenAssets.ts,obstacleAssets.ts,conditionBadges.ts,CombatLogPanel.tsx,useFloatingCombatText.ts}`, `src/ui/pyramid/geometry.ts`, `src/ui/camp/ConstellationSvg.tsx`
- **Tooling**: `package.json`, `vitest.config.ts`, `CHANGELOG.md`
