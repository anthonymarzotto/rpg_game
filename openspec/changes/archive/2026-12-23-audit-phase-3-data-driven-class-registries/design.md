# Design

## Context

See `proposal.md` for motivation. With 82 pyramid classes still to be authored (Tiers 5–9), the primary architectural bottleneck is parallel manual registration across data, campaign, benchmark, and UI files. This phase establishes single-source data registries for classes, conditions, obstacles, attunements, and shards, and cleanly separates offline benchmarks from `src/core/combat/`. No `CampaignState` or `SAVE_VERSION` changes are introduced.

## Goals / Non-Goals

**Goals:**
- Reduce "add a new class" from 7–10 file edits to 1 package file under `src/data/packages/` + its sprite folder, backed by an automated Vitest parity test.
- Reduce "add a new condition" from 6–7 switch edits to 1 compile-time-checked `CONDITION_REGISTRY` entry.
- Relocate static content catalogs (`WAYFARER_ATTUNEMENTS`, `ASTRAL_AUGMENT_SHARDS`) into `src/data/` and offline benchmarks into `src/benchmarks/`, severing the `rivalCompany.ts -> squadSimulation.ts` layer inversion.
- Enforce canonical kebab-case `ClassId` and `MortalRegionId` types, consistent Title Case class names, and clean schema types without confirmed refactor leftovers.

**Non-Goals:**
- Do NOT change the numeric folder naming convention (`00_human`..`99_human` + `000_human`) used by the external pixel token export tool.
- Do NOT remove wired-up future engine hooks (`PassiveTrait.ignoresElevationPenalty`, `Ability.reachElevationDelta`, `AbilityEffect.grantsDisadvantage`/`grantsAdvantage`/`attackRollPenalty`) — only remove confirmed dead refactor leftovers (`EFFECT_HANDLERS['CONDITION_APPLIED']`, `PassiveTrait.targetArmorBonus`, `NOVICE_PACKAGE_ID`, `CLASSES_BY_COORD`/`CLASSES_BY_TIER`).
- Do NOT refactor `executeAbility` or combat preview/AI pipelines yet (covered in Phase 4).

## Decisions

1. **Co-located `ClassPackage` metadata + explicit or globbed index (`src/data/packages/`):**
   - *Choice:* Add optional fields on `ClassPackage`: `badgePalette: { primary: string; border: string }`, `shortCode: string`, `formationRole?: 'frontline_anchor' | 'skirmisher' | 'backline'`, `defaultResonantLoadout?: { wildcardAbilityIds: readonly string[]; wildcardPassiveIds: readonly string[] }`, and `hasPixelTokens?: boolean`. Keep `camelCase` filenames (`catBurglar.ts`, `shieldBearer.ts`) matching `src/` conventions while enforcing canonical `kebab-case` `ClassId` keys (`'cat-burglar'`, `'shield-bearer'`). Auto-register via `import.meta.glob('./*.ts', { eager: true })` (or explicit barrel export if Vitest/Node portability prefers zero Vite-glob reliance — **preferring explicit pure TS array in `src/data/packages/index.ts`**, which is a single 1-line import + array entry and stays 100% bundler-agnostic in Node/Vitest while still eliminating all 7 downstream registries).
   - *Alternative considered:* Using `import.meta.glob` in `src/data/packages/index.ts`. Rejected to preserve bundler-agnostic pure TS imports under `src/data/` and keep static tree-shaking/type checking crystal clear.

2. **Dynamic tier grouping in `encounterGenerator.ts`:**
   - *Choice:* Replace `EnemyTier1Class`..`EnemyTier4Class` and `TIER1..4_CLASSES` with `getAuthoredClassesByTier(packageProvider): Map<number, ClassDefinition[]>` computed from `CLASS_CATALOG` + `packageProvider`, scaling smoothly across Tiers 1–9. Replace `classId === 'knight'` / `activeClassId === 'shield-bearer'` checks with `pkg.formationRole === 'frontline_anchor'`.

3. **Presentation metadata on `CONDITION_REGISTRY`:**
   - *Choice:* Extend `ConditionDefinition` in `src/core/combat/conditions.ts` with `displayName`, `icon`, `polarity` (`'BUFF' | 'DEBUFF' | 'DOT'`), `badgeClass`, `shortMnemonic`, and `ruleSummary` (plus a helper generating stat-delta clauses directly from `statModifiers`). Refactor `conditionBadges.ts`, `abilityFormatter.ts`, `combatLogger.ts`, `CombatLogPanel.tsx`, and `useFloatingCombatText.ts` to read from `CONDITION_REGISTRY`.

4. **Relocating shards/attunements & benchmarks out of `src/core/`:**
   - *Choice:* Move `WAYFARER_ATTUNEMENTS` to `src/data/attunements.ts` and `ASTRAL_AUGMENT_SHARDS` to `src/data/shards.ts`; keep pure harmonization/compatibility logic in `src/core/progression/harmonization.ts` (relaxing `AstralShardId` in core types to `string` while exporting the literal union from `src/data/shards.ts`). Move `simulation.ts`, `squadSimulation.ts`, `crossClassMatchups.ts`, `supportSynergy.ts`, and their benchmark `*.test.ts` files to `src/benchmarks/`, updating `package.json` `sim*` scripts and `vitest.config.ts`.

5. **Obstacle art registry (`src/ui/combat/obstacleAssets.ts`):**
   - *Choice:* Replace hardcoded `if (normalizedType !== 'ruins' ...)` checks with `OBSTACLE_ART_SETS: Record<string, { folder: string; rotations: readonly string[] }>` plus `OBSTACLE_TYPE_ALIASES: Record<string, string>` (`pillar -> ruins`, `obstacle -> ruins`).

## Risks / Trade-offs

- [Removing `'catburglar'` and `'shieldbearer'` alias keys from `CLASS_PACKAGES` and `CLASS_BADGE_PALETTES`] → Grep all `src/` and tests for `'catburglar'`/`'shieldbearer'` before deletion; existing saves already store canonical kebab-case `'cat-burglar'`/`'shield-bearer'`.
- [Normalizing the 7 hyphenated class display names (`Shield-Bearer`, `Cat-Burglar`, etc.) in `src/data/classes.ts`] → Update any exact-string assertions in unit tests (e.g., `classes.test.ts`, `pyramidEncounter.test.ts`, `packages.test.ts`).
- [Moving benchmark files from `src/core/combat/` to `src/benchmarks/`] → Update import paths in `package.json` (`sim`, `sim:matrix`, `sim:support`, `sim:benchmarks`) and `vitest.config.ts` excludes, and verify `npm test` skips benchmarks while `npm run sim` executes them cleanly.
