# Tasks

## 1. Break Core Circular Dependencies & Purge DOM/Vite Leaks

- [ ] 1.1 Extract shared leaf helpers (`unitProgression.ts`, `recruitFactory.ts`) out of `src/core/campaign/transitions.ts` and `campaignFactory.ts`, enforce `import type` where appropriate, and verify zero runtime circular dependency cycles remain in `src/core/campaign/` (add a lightweight import-graph check or verify with `madge`/script + `campaign` tests).
- [ ] 1.2 Relocate browser DOM and Vite bundler dependencies out of `src/core/`: move `triggerSaveDownload` (`exportImport.ts`), `onboardingHints.ts`, hex colors (`leagueScoring.ts`), and `import.meta.glob` loaders (`codexLoader.ts`, `guideLoader.ts`) into `src/ui/common/` or `src/data/loaders/`; verify zero `window`/`document`/`import.meta.glob` references remain under `src/core/` and all storage/lore/guide tests pass.

## 2. Deduplicate Core Algorithms, Centralize Constants & Fix Preview/AI Drift

- [ ] 2.1 Centralize scattered magic constants (`AP_REFUND_INITIATIVE`, `CTB_THRESHOLD`, `FALL_HAZARD_ELEVATION_DELTA`, elevation `+2/-2`, Bastion `0.5` cover, wild-surge tuning, loadout slot/shard limits) in `src/core/config/balance.ts`, remove unused `xpPerAction` import in `resolver.ts`, fix `unspentApVirtualHeight` JSDoc (`max +1`), extract `hashSeed` into `src/core/prng.ts`, unify encounter assembly (`encounterBuilder.ts`), enemy unit creation, threat cost helpers, and archetype/discipline maps; verify all campaign & combat tests pass.
- [ ] 2.2 Extract shared pure combat calculators (`computeEffectiveRange`, `computeConditionalDamageBonuses`, `classifyHitOutcome`, `computePullDestination`) and typed `ValidationErrorCode` on `ValidationResult`; refactor `targetPreview.ts` to use them, fixing hardcoded `'Wyrmflame Breath'`, `p.id === 'momentum'`, omitted conditional bonuses, `LINE_PIERCE` profile/defense, and `DISTRIBUTIVE_PROOF` ward/clustered damage; add regression tests in `targetPreview.test.ts` covering shard-augmented cones, `skewer_shard`, and `fractal_shard`.
- [ ] 2.3 Fix `src/core/ai/decisionEngine.ts` and `heuristics.ts` to inspect `effectiveAbility` (for in-combat `abilityModifiers`), active `cu.faction` (`CHARMED` allegiance), `getEffectiveMove`/`getEffectiveArmor`, symmetric self-cast `CLEANSE`/`HENOSIS`, and declarative ability metadata instead of hardcoded `'bastion_plant'`/`'witchs_talisman'`/`'Lance Charge'`/`'Dragon Dive'`; update `rivalBoutResolver.ts` to call `executeAiTurn`; verify with new AI unit tests for `Spell Sculpt`, 3-stack `Zeroed In`, and `CHARMED`.

## 3. Decompose `executeAbility` & Unify Effect/Event Semantics

- [ ] 3.1 Decompose `executeAbility` in `src/core/combat/resolver.ts` into phase-hook functions (`PRE_ACTION`, `ZONE_DEPLOY`, `PRIMARY_ATTACK`, `SECONDARY_GEOMETRY`, `ON_RESOLVE`, `POST_ACTION`) dispatching through typed handler hooks and immutable `AbilityModifier.durationTurns` updates; verify all Tier 1–4 combat integration tests remain deterministically green.
- [ ] 3.2 Collapse `ARMOR_BUFF`/`WARD_BUFF`/`SLOW` into `STAT_MODIFIER` (removing unused `magnitude` fields on `STAT_MODIFIER` data entries), merge `SPELL_SCULPT`/`BLOOD_FRENZY` into declarative `PRIME_MODIFIER`, replace `move: -99` sentinel (`shieldBearer.ts` + `abilityFormatter.ts`) with `locksMovement: true`, remove double `attackRoll` hooks on `HENOSIS`/`MORTAL_EBB`, and unify event-sourced mutation in `conditionHandler.ts`, `wildSurgeHandler.ts`, and `battlefieldZones.ts`; verify all combat effect and formatter tests pass.

## 4. Core/UI Boundaries, Snapshot Animations & UI Deduplication

- [ ] 4.1 Return immutable pre/post presentation snapshots (including resolved XP and end-of-turn passive triggers) from combat resolution and `endTurn`, then remove the `CombatState` rollback/replay and `initiativeGauge` mutation hacks from `src/ui/combat/useCombatSimulation.ts` and move `asyncTurnSequencer.ts` AI execution logic into `src/core/ai/`; verify combat animation/XP floater tests pass.
- [ ] 4.2 Move domain logic out of Camp/App components (`renameCampHero`, `grantDevHeroXp`, `focusLevelUpPool`, round-results stepper, `canDeployCampaignSquad`, level-readiness) into `src/core/campaign/` & `src/core/progression/`, and break the `camp <-> combat <-> common` UI folder cycle by moving shared primitives (`tokenAssets`, `conditionBadges`, `heroUtils`, `BASE_URL` helper) into `src/ui/common/`; verify camp & combat UI tests pass.
- [ ] 4.3 Consolidate direct UI duplicates without gratuitously splitting easy-to-edit files: extract `<PortalTooltip>` (replacing 4 copied tooltip engines), share clipboard/JSON download helper (`TrialExportModal` + `TrialErrorBoundary`), merge duplicate rematch/reset handlers (`useCombatSimulation.ts`), share SVG nebula/apex backdrop (`ConstellationSvg` + `LivingPyramidSvg`), share staged recon panel (`CampHub` + `LivingPyramidView`) and standings table (`RoundResultsModal` + `LeagueStandingsPanel`), and deduplicate `App.tsx` wish/victory handlers; verify all UI component tests pass.

## 5. Validation Parity, UI Test Infrastructure & Tooling

- [ ] 5.1 Unify structural validation across `loadCampaignSlot` and `importCampaignJson` (preserving strict `SAVE_VERSION` invalidation without migrations) and add `version`, `arena.tiles`, and `arena.unitPositions` validation to `importTrialJson` (`stateSerializer.ts`); add negative storage/serializer tests verifying malformed records fail cleanly.
- [ ] 5.2 Add `jsdom` and `@testing-library/react` to `package.json`, migrate interactive tests for the 12 components carrying `initial*` test props off `renderToStaticMarkup`, and remove the 31 test-only `initial*` props; verify all migrated UI tests pass under `npm test`.
- [ ] 5.3 Replace the `-c vite.config.ts` benchmark script workaround with a `RUN_BENCHMARKS=1` toggle in `vitest.config.ts`, add `tsconfig.build.json` (excluding `*.test.ts(x)`) plus `typecheck` and `lint` scripts in `package.json`; verify `npm run typecheck`, `npm test`, `npm run build`, and `npm run sim` all pass cleanly.

## 6. Release Notes & End-to-End Verification

- [ ] 6.1 Bump `package.json` version to `0.44.0` and add a strictly end-user-facing `CHANGELOG.md` entry highlighting improved attack preview accuracy and smarter AI tactical awareness for augmented abilities and charmed units.
- [ ] 6.2 Run `npm run typecheck`, `npm test`, `npm run build`, and `npm run sim` end-to-end and verify zero regressions across core, UI, and balance simulations.
