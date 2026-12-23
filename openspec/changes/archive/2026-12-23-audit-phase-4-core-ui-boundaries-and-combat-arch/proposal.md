# Proposal

## Why

Several deep architectural issues remain across `src/core/` and `src/ui/`: 7 runtime circular dependency cycles in `src/core/campaign/`, duplicated combat/campaign math causing `targetPreview.ts` and `decisionEngine.ts` to diverge from live resolution, a 1,461-line `executeAbility` function with inline class-specific branches and inconsistent state mutation vs. event-sourcing, browser/DOM leaks in `src/core/`, live `CombatState` mutation/rollback hacks and duplicated UI primitives in `src/ui/`, asymmetric save/trial structural validation, and SSR-only UI testing forcing 31 test-only `initial*` props. Resolving these structural boundaries makes core combat headless-pure, eliminates preview/AI drift, and ensures the combat engine scales cleanly through Tier 5–9 classes.

## What Changes

- **Break campaign circular dependencies & purge DOM/Vite leaks from `src/core/`**:
  - Extract shared leaf helpers (`unitProgression.ts`, `recruitFactory.ts`) out of `transitions.ts` and `campaignFactory.ts` to break all 7 runtime circular value-import cycles across `rivalCompany.ts`, `transitions.ts`, `campaignFactory.ts`, `rivalBoutResolver.ts`, and `rivalIntent.ts`.
  - Relocate browser DOM and Vite bundler concerns out of `src/core/`: move `triggerSaveDownload` (`exportImport.ts`), `onboardingHints.ts`, hex colors in `leagueScoring.ts`, and `import.meta.glob` loaders in `codexLoader.ts`/`guideLoader.ts` into `src/ui/` or `src/data/` while keeping pure parsers in `src/core/`.
- **Deduplicate core algorithms, centralize balance constants & fix Preview/AI divergence**:
  - Extract shared pure calculators (`computeEffectiveRange`, `computeConditionalDamageBonuses`, `computeExpectedDamage`, `computeHitOutcome`, `computePullDestination`) used jointly by `validator.ts`, `damageEngine.ts`, `attackRoll.ts`, `targetPreview.ts`, and `decisionEngine.ts`; add typed error codes on `ValidationResult` (retiring brittle English prefix matching).
  - Fix all `targetPreview.ts` mismatches (hardcoded `'Wyrmflame Breath'` cone label, `p.id === 'momentum'`, omitted conditional bonuses, `LINE_PIERCE` hardcoded `1d4 + Force` / `getEffectiveArmor`, `DISTRIBUTIVE_PROOF` hardcoded `getEffectiveWard` / omitted `clusteredFlatDamage`).
  - Fix `decisionEngine.ts` and `heuristics.ts` to evaluate `effectiveAbility` (handling in-combat `abilityModifiers` like `Spell Sculpt`, `Zeroed In`, `Blood Frenzy`), respect `CHARMED` combat faction overrides, unify self-cast `CLEANSE`/`HENOSIS` across immediate and move-and-act paths, use `getEffectiveMove`/`getEffectiveArmor`, and replace hardcoded ability/passive string IDs (`'bastion_plant'`, `'witchs_talisman'`, `'Lance Charge'`, `'Dragon Dive'`).
  - Deduplicate encounter assembly (`encounterBuilder.ts`), enemy unit construction, FNV-1a seed hashing (`prng.ts:hashSeed`), threat cost helpers, archetype/discipline maps, and `rivalBoutResolver.ts` (calling `executeAiTurn`), and centralize scattered magic constants (`AP_REFUND_INITIATIVE`, `CTB_THRESHOLD`, `FALL_HAZARD_ELEVATION_DELTA`, elevation `+2/-2`, Bastion cover `0.5`, wild-surge parameters) in `src/core/config/balance.ts`.
- **Decompose `executeAbility` & unify combat effect/event semantics**:
  - Decompose `executeAbility` (`src/core/combat/resolver.ts`) into phase-hook pipelines (`PRE_ACTION`, `ZONE_DEPLOY`, `PRIMARY_ATTACK`, `SECONDARY_GEOMETRY`, `ON_RESOLVE`, `POST_ACTION`) dispatching through handler hooks rather than inline class-specific branches.
  - Collapse `ARMOR_BUFF`/`WARD_BUFF`/`SLOW` into `STAT_MODIFIER` (removing unused `magnitude` fields on `STAT_MODIFIER`), unify `SPELL_SCULPT`/`BLOOD_FRENZY` into declarative `PRIME_MODIFIER`, replace the `move: -99` magic sentinel with an explicit move-lock flag, align `unspentApVirtualHeight` JSDoc (`max +1`), remove double `attackRoll` declarations on `HENOSIS`/`MORTAL_EBB`, and enforce consistent event-sourced mutation across `conditionHandler.ts`, `wildSurgeHandler.ts`, and `battlefieldZones.ts`.
- **Clean Core/UI boundaries & deduplicate UI primitives**:
  - Return immutable pre/post presentation snapshots (with resolved XP and end-of-turn passive triggers) from combat resolution to remove the copy-pasted `CombatState` rollback/replay and `initiativeGauge` mutation hacks in `useCombatSimulation.ts`.
  - Move `asyncTurnSequencer.ts` AI execution loop into `src/core/ai/`, and move `renameCampHero`, `grantDevHeroXp`, `focusLevelUpPool`, round-results stepper, `canDeployCampaignSquad`, and level-readiness calculation into `src/core/campaign/` & `src/core/progression/`.
  - Break the `camp <-> combat <-> common` UI cycle by moving shared asset/badge/hero helpers into `src/ui/common/`, and deduplicate the 4x Portal Tooltip engine (`<PortalTooltip>`), 4x `BASE_URL` helper, rematch/reset handlers, clipboard/export helpers, nebula/apex SVG backdrop, staged recon panel, standings table, and `App.tsx` wish/victory handlers. (Large files that remain easy to edit are not split purely for line count.)
- **Storage validation parity & UI testing/tooling upgrades**:
  - Share one structural schema validator across `loadCampaignSlot` and `importCampaignJson` and add version + arena shape checks to `importTrialJson` (preserving strict `SAVE_VERSION` invalidation with **no** migrations).
  - Add `jsdom` + `@testing-library/react` to migrate interactive UI tests off `renderToStaticMarkup` and retire the 31 test-only `initial*` props; replace the `-c vite.config.ts` benchmark script workaround with a Vitest env/config toggle; add `typecheck` and `lint` scripts and `tsconfig.build.json` excluding test files.

### Version Assessment

- **Target Version**: `0.44.0` (Minor bump from `0.43.2`)
- **Rationale**: Fixes player-visible combat preview accuracy and AI runtime-modifier awareness (such as AI respecting `Spell Sculpt` / `Zeroed In` / `Blood Frenzy` and `CHARMED` allegiance) alongside major combat/UI architectural hardening without breaking saves (`SAVE_VERSION` unchanged).

## Capabilities

### New Capabilities
<!-- None — hardens and aligns existing combat, AI, preview, and persistence capabilities. -->

### Modified Capabilities
- `attack-roll-context`: Share pure effective-range, conditional-damage, and hit-outcome calculators between combat resolution and target previews, with typed validation error codes.
- `hybrid-ai-heuristics`: Evaluate `effectiveAbility` (including runtime `abilityModifiers`), `CHARMED` combat faction, `getEffectiveMove`/`getEffectiveArmor`, and consistent self-cast utility rules, with AI turn sequencing owned by `src/core/ai/`.
- `composable-abilities`: Decompose ability execution into phase-hook pipelines, unify `STAT_MODIFIER` and `PRIME_MODIFIER` effects, replace magic movement sentinels, unify event-sourced mutation, and emit immutable pre/post presentation snapshots for UI animation.
- `campaign-persistence`: Enforce symmetric structural validation across IndexedDB load, JSON import, and trial JSON import while retaining strict `SAVE_VERSION` invalidation without migrations.

## Impact

- **Core**: `src/core/campaign/*`, `src/core/combat/{resolver.ts,attackRoll.ts,damageEngine.ts,validator.ts,targetPreview.ts,conditions.ts,turnClock.ts,battlefieldZones.ts,eventApplication.ts,stateSerializer.ts,effects/*}`, `src/core/ai/{decisionEngine.ts,heuristics.ts}`, `src/core/config/balance.ts`, `src/core/prng.ts`, `src/core/storage/*`, `src/core/lore/*`
- **UI**: `src/App.tsx`, `src/ui/common/*`, `src/ui/combat/{useCombatSimulation.ts,asyncTurnSequencer.ts,*Tooltip*.tsx,HarvestDistributionModal.tsx,TrialExportModal.tsx,TrialErrorBoundary.tsx}`, `src/ui/camp/{CampHub.tsx,HeroProgressionDrawer.tsx,RoundResultsModal.tsx,ConstellationSvg.tsx}`, `src/ui/pyramid/{LivingPyramidView.tsx,LivingPyramidSvg.tsx}`
- **Tooling**: `package.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `CHANGELOG.md`
