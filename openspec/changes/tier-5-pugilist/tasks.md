# Tasks

## 1. Branch Setup

- [x] 1.1 Create and check out a new feature branch (e.g. `feat/tier-5-pugilist`) from up-to-date `main` before implementing code changes, and verify `git branch --show-current` shows the new branch.

## 2. Staggered Condition & Turn-Start AP Reduction

- [x] 2.1 Add `'STAGGERED'` to `ConditionType` (`src/core/types/ability.ts`), register its presentation metadata in `src/core/combat/conditionMetadata.ts`, add declarative `turnStartApDelta?: number` to `ConditionDefinition` in `src/core/combat/conditions.ts` (`tickTiming: 'TURN_START'`, `stackingPolicy: 'REFRESH_DURATION'`, `purgeableByCleanse: true`, `turnStartApDelta: -1`), and verify unit tests in `src/core/combat/conditions.test.ts` confirm `STAGGERED` metadata, refresh semantics, and cleanse eligibility.
- [x] 2.2 Update `advanceTurnClock` in `src/core/combat/turnClock.ts` to evaluate `turnStartApDelta` before ticking `TURN_START` conditions (clamping starting AP at `>= 0` and emitting an `AP_DELTA` event), and verify unit tests in `src/core/combat/turnClock.test.ts` confirm a `STAGGERED` unit starts with `2 AP`, clears `STAGGERED`, recovers `3 AP` on the following turn, and keeps `3 AP` if cleansed before turn start.
- [x] 2.3 Wire `STAGGERED` condition badge styling and tooltip formatting in `src/ui/common/conditionBadges.ts` and `src/ui/combat/CombatLogPanel.tsx`, verifying presentation via unit/jsdom tests.

## 3. Generic Multi-Strike, Walkable Step & Combo Passive Engine

- [x] 3.1 Add optional `strikeCount?: number` on `Ability`, `WALKABLE_STEP` on `AbilityEffectType` and `EFFECT_METADATA` (`deliversTargetEffects: false`), `ConsecutiveHitComboEffect` (`consecutiveHitCombo`) on `PassiveTrait`, `consecutiveHitsByTargetThisTurn` on `CombatUnit` (reset in `endActiveTurn` and preserved by `stateSerializer.ts`), and `strikeBreakdowns` on `AttackResolution` and `CombatLogMetadata`; verify `npm run typecheck` passes cleanly.
- [x] 3.2 Implement `src/core/combat/effects/walkableStepHandler.ts`, register it in `src/core/combat/effects/registry.ts`, and extend `src/core/combat/validator.ts` and `src/core/combat/range.ts` so `WALKABLE_STEP` abilities compute reachable hexes via standard walkable BFS capped at `effectiveAbility.range` (respecting walls, climb limits, Rough Terrain `+2` MP cost, Bastion ZOC halt, concealed-unit reveal/bump, `BLINDED` range-1 clamp, and ignoring ranged high-ground vantage); verify with dedicated unit tests covering each terrain/ZOC/stealth edge case.
- [x] 3.3 Implement sequential `1..strikeCount` resolution inside `resolvePrimaryAttackPhase` in `src/core/combat/resolver.ts` (short-circuiting on target defeat, updating live `consecutiveHitCombo` hit counts on Solid/Crit only, triggering `STAGGERED` at threshold hits, applying `flatDamage` and extra `diceCount` shard bonuses once on the first connecting strike, and running `ON_RESOLVE`/`POST_ACTION` shard riders once post-flurry against aggregate hit outcomes), and update `src/core/combat/attackRoll.ts` and `src/core/combat/abilityFormatter.ts`; verify with deterministic seeded combat tests in `src/core/combat/pugilistIntegration.test.ts`.
- [x] 3.4 Update `src/core/combat/targetPreview.ts` and `src/core/ai/` (`decisionEngine.ts`, `heuristics.ts`) to evaluate multi-strike expected damage, live `consecutiveHitCombo` hit bonuses, `Body Blow` primer sequencing into `Flurry of Blows`, and `WALKABLE_STEP` gap-closing/flanking hex scoring; verify with `targetPreview.test.ts` and AI heuristic unit tests.

## 4. Pugilist Class Package, Knockout Shard & Campaign Integration

- [x] 4.1 Author `src/data/packages/pugilist.ts` (`FLURRY_OF_BLOWS`, `BODY_BLOW`, `BOB_AND_WEAVE`, `INFIGHTERS_CADENCE`, `PUGILIST_PACKAGE` with `shortCode: 'PUG'`, `aiProfile: 'BRAWLER'`, distinct `badgePalette`, legal `defaultResonantLoadout`, and `hasPixelTokens: false`) and register it in `src/data/packages/index.ts`; verify package catalog parity tests (`src/data/packages/packages.test.ts`, `src/core/units/packages.test.ts`, `src/ui/common/tokenAssets.test.ts`) pass with vector fallback cleanly supported for `hasPixelTokens: false`.
- [x] 4.2 Add `'knockout_shard'` (`Knockout Shard`, `AFFLICTION`, `MELEE_SINGLE_TARGET`, `STAGGERED` for `1` turn on `CRIT_ONLY`) to `src/data/shards.ts`, reject `breath_shard` on multi-strike abilities (`strikeCount > 1`) in `src/core/progression/harmonization.ts`, and update shard catalog/compatibility tests (`src/core/progression/harmonization.test.ts`, `src/ui/camp/OffNodeChoiceModal.test.tsx`) to verify 38 total shards, `CRIT_ONLY` Knockout execution, and multi-strike `Breath Shard` rejection.
- [x] 4.3 Update `src/core/campaign/pyramidEncounter.test.ts` (and any affected campaign tests) so the unauthored Tier-5 normalized-ancestor test targets an unauthored Tier-5 class (e.g. `cutpurse`) while adding coverage confirming `pugilist` encounters now field an authored Level 5 `Pugilist` anchor (`activeClassId: 'pugilist'`); verify campaign tests pass.

## 5. Multi-Strike Clash Diorama, Unified Log Card & Staggered Floaters

- [x] 5.1 Implement the rapid multi-beat combo sequence in `src/ui/combat/DiceTumblerTray.tsx` and `src/ui/combat/DiceTumblerTray.css` (single open diorama, live per-strike pill header strip, accelerated ~`1.65s`/beat timings, beat-by-beat target HP transitions, Cadence/Stagger callouts, early-KO termination, and click/Space skip) wired through `src/ui/combat/useCombatSimulation.ts`; verify with jsdom tests in `src/ui/combat/DiceTumblerTray.test.tsx` and `src/ui/combat/useCombatSimulation.test.tsx`.
- [x] 5.2 Render unified multi-strike `ATTACK` cards with nested per-strike hoverable roll/damage rows in `src/ui/combat/CombatLogPanel.tsx` and stagger multiple same-target `DAMAGE` floaters in `src/ui/combat/useFloatingCombatText.ts`; verify with `src/ui/combat/CombatLogPanel.test.ts`, `src/ui/combat/CombatLogPanel.interactive.test.tsx`, and `src/ui/combat/useFloatingCombatText.test.tsx`.

## 6. Documentation, Verification & Pull Request

- [x] 6.1 Review and update affected player-facing Field Guide articles in `docs/guide/` (such as Combat & AP / Conditions for `STAGGERED` and multi-strike combos) and `SpriteHintBanner` copy if affected, and sync canonical terminology (`STAGGERED`, `Infighter's Cadence`, Pugilist) in `DESIGN.md` and `docs/architecture/GLOSSARY.md`; verify guide/codex loader tests pass.
- [x] 6.2 Bump `package.json` version from `0.44.0` to `0.45.0` and add a strictly end-user-facing `0.45.0` release entry to `CHANGELOG.md` describing the new Tier 5 Pugilist class, `STAGGERED` condition, `Knockout Shard`, and multi-strike clash presentation; verify `changelogParser.test.ts` passes.
- [x] 6.3 Run full verification suite (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`) and combat balance benchmarks (`npm run sim`, `npm run sim:matrix`, `npm run sim:benchmarks`) confirming zero regressions and healthy Tier 5 Pugilist win rates and damage output.
- [x] 6.4 Commit verified changes on the feature branch, push the branch to `origin`, and open a GitHub Pull Request targeting `main` summarizing the Pugilist kit, engine extensions, and test/benchmark results; verify `gh pr view` confirms the PR is open and linked.

## Workflow follow-up

- Run `openspec verify` / `openspec-verify-change` before archiving.
- Run `openspec validate "tier-5-pugilist"` and archive the change once all implementation tasks and review checks pass.
- Remove completed `C5.1: Pugilist` from `docs/plans/ACTIVE.md` during archive.
