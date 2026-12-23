# Design

## Context

See `proposal.md` for motivation. This phase is the deeper architectural refactor that builds on Phase 1 (bugfixes), Phase 2 (clean specs/docs), and Phase 3 (single-source class/condition/obstacle registries). It eliminates circular dependencies and browser/Vite leaks in `src/core/`, aligns combat resolution with previews and AI heuristics via shared pure calculators, decomposes `executeAbility` into phase hooks, removes live `CombatState` mutation hacks from `src/ui/`, and upgrades the UI test runner and build config.

**Persistence Note:** No `CampaignState` field changes or `SAVE_VERSION` bumps are introduced. Per project decision, strict `SAVE_VERSION` invalidation without data migrations is intentionally preserved; only structural validation parity is added to `loadCampaignSlot` and `importTrialJson`.

## Goals / Non-Goals

**Goals:**
- Achieve zero circular runtime imports in `src/core/campaign/` and zero DOM/Vite imports inside `src/core/`.
- Eliminate combat preview and AI scoring drift by sharing pure calculators and always evaluating `effectiveAbility`, `cu.faction`, and `getEffective*`.
- Decompose `executeAbility` into readable, testable phase hooks so new Tier 5–9 mechanics plug into effect/condition hooks instead of editing a 1,461-line switchboard.
- Decouple UI animations from `CombatState` mutation via immutable pre/post presentation snapshots, move camp/XP/round-stepper/AI rules into `src/core/`, and eliminate cross-screen UI duplication.
- Enable interactive DOM UI testing via `jsdom` + `@testing-library/react` and retire test-only `initial*` props.

**Non-Goals:**
- Do NOT introduce `SAVE_VERSION` migration pipelines.
- Do NOT artificially split large UI/CSS files (`CombatArena.css`, `HeroProgressionDrawer.tsx`, etc.) purely for line count when they remain easy to edit — only extract genuinely duplicated primitives (`<PortalTooltip>`, `BASE_URL` helper, shared camp/pyramid widgets) and core domain logic.
- Do NOT bulk-tokenize bespoke hex/rgba literals in CSS or SVG terrain rendering.

## Decisions

1. **Breaking the 7 `src/core/campaign/` circular cycles:**
   - *Choice:* Extract shared unit-level leaf helpers (`advanceUnitArchetypeLevel`, `applyValidatedUnitLoadout`, `calculateRetainedPartyXp`) into `src/core/campaign/unitProgression.ts` and recruit generation into `src/core/campaign/recruitFactory.ts`, enforce `import type` on cross-module type references, and ensure a strict DAG: `types -> unitProgression / recruitFactory -> rivalCompany / rivalIntent -> rivalBoutResolver -> transitions / campaignFactory`.

2. **Purging browser DOM & Vite bundler leaks from `src/core/`:**
   - *Choice:* Move `triggerSaveDownload` to `src/ui/common/downloadUtils.ts`, `onboardingHints.ts` to `src/ui/common/onboardingHints.ts`, player league hex colors to `src/ui/common/leagueColors.ts`, and Vite `import.meta.glob` loaders (`codexLoader.ts`, `guideLoader.ts`) to `src/data/loaders/` while retaining pure markdown parsers (`codexParser.ts`) in `src/core/lore/`.

3. **Shared pure combat math modules (`src/core/combat/`):**
   - *Choice:* Extract `range.ts` (`computeEffectiveRange`), `hitOutcome.ts` (`classifyHitOutcome`), and shared conditional damage/pull helpers consumed by `validator.ts`, `attackRoll.ts`, `damageEngine.ts`, `targetPreview.ts`, and `decisionEngine.ts`/`heuristics.ts`. Add typed `ValidationErrorCode` (`'LOS_BLOCKED' | 'OUT_OF_RANGE' | 'MIN_RANGE' | 'INVALID_TARGET' | ...`) to `ValidationResult`.

4. **`executeAbility` phase pipeline & unified effect/event model:**
   - *Choice:* Split `executeAbility` into typed internal phase functions (`resolvePreActionPhase`, `resolveZoneDeployPhase`, `resolvePrimaryAttackPhase`, `resolveSecondaryGeometryPhase`, `resolveOnResolvePhase`, `resolvePostActionPhase`) dispatching via handler hooks. Migrate `ARMOR_BUFF`/`WARD_BUFF`/`SLOW` to `STAT_MODIFIER` (dropping unused `magnitude`), merge `SPELL_SCULPT`/`BLOOD_FRENZY` into `PRIME_MODIFIER` carrying `AbilityModifier`, replace `move: -99` with `locksMovement: true`, remove duplicate `attackRoll` hooks on `HENOSIS`/`MORTAL_EBB` (reading `statModifiers.attackRoll` in one place), and make `conditionHandler` / `wildSurgeHandler` / `battlefieldZones` emit pure combat events applied uniformly via `eventApplication.ts`.

5. **Immutable combat presentation snapshots (`useCombatSimulation.ts`):**
   - *Choice:* Have `executeAbility` and `endTurn` return an explicit `presentation` payload alongside the resulting state (containing pre-action unit vitals/positions, awarded XP, and end-of-turn passive triggers like `Coiled Apex`, `Zeroed In`, and AP-refund Initiative). `useCombatSimulation.ts` displays the pre-action visual snapshot while `DiceTumblerTray` animates, then swaps to the resolved state upon completion/skip — zero in-place `CombatState` mutation or rollback hacks.

6. **Interactive UI test runner & build scripts:**
   - *Choice:* Add `jsdom` and `@testing-library/react` as `devDependencies`, configure Vitest per-file `@vitest-environment jsdom` (keeping fast Node default for all `src/core/` tests), add a Vitest `RUN_BENCHMARKS=1` toggle in `vitest.config.ts` to retire `-c vite.config.ts`, and add `tsconfig.build.json` (`exclude: ["**/*.test.ts", "**/*.test.tsx"]`) plus `typecheck` and `lint` scripts in `package.json`.

## Risks / Trade-offs

- [Phase-hook refactoring of `executeAbility` touches every combat mechanic] → Execute incrementally behind the existing comprehensive combat test suite (Tier 1–4 integration tests + `npm run sim`), preserving exact seeded RNG consumption order so deterministic combat tests remain 100% reproducible.
- [Switching `conditionHandler` from direct mutation + identity dedup to pure event application] → Audit any handlers that inspect newly applied conditions within the same action (e.g., `CHALLENGED` -> `EXPOSED`) to ensure events apply at the right phase boundary.
- [Migrating 30 SSR UI test files to `jsdom` + `@testing-library/react`] → Migrate incrementally starting with the 12 components carrying `initial*` test props so existing tests stay green throughout the transition.
