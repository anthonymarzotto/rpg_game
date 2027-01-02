# Tasks

## 1. Branch Setup

- [x] 1.1 Create and check out a new feature branch (e.g. `feat/tier-5-weapon-master`) from up-to-date `main` before implementing code changes, and verify `git branch --show-current` shows the new branch.

## 2. Core Combat Primitives (Distance-Gated Effects, Target-Scoped Primers & Ability Cycle)

- [x] 2.1 Add optional `minDistance?: number` and `maxDistance?: number` to `AbilityEffect` (`src/core/types/ability.ts`), update `src/core/combat/effects/cleaveHandler.ts` to honor an explicit `effect.damageProfile` when provided, enforce distance gating during effect dispatch in `src/core/combat/resolver.ts` and projection in `src/core/combat/targetPreview.ts`, and render explicit range-gate clauses (`At Range 1`, `At Range 2+`) in `src/core/combat/abilityFormatter.ts`; verify with unit tests in `src/core/combat/abilityFormatter.test.ts`, `src/core/combat/targetPreview.test.ts`, and distance-gated resolution tests.
- [x] 2.2 Update `src/core/combat/effects/primeModifierHandler.ts` so `PRIME_MODIFIER` honors `effect.targetScope: 'TARGET'` (emitting `ABILITY_MODIFIER_APPLIED` for `targetCu.unit.id` while defaulting to `actorCu.unit.id` for `'SELF'`/omitted) and annotates recipient scope cleanly in `abilityFormatter.ts`; verify with unit tests confirming self-priming, ally-priming across the caster's turn end, consumption on the ally's matching physical attack, preservation of the ally's martial attributes, and expiry at the ally's turn end.
- [x] 2.3 Add `CycleClimaxReward` / `DistinctAbilityCycleEffect` (`abilityCycle`) to `PassiveTrait` (`src/core/types/passive.ts`) and cross-turn `abilityCycleIds?: string[]` to `CombatUnit` (`src/core/combat/types.ts`, preserved by `src/core/combat/stateSerializer.ts`), implement pure evaluation and post-action update helpers in `src/core/combat/passives.ts`, and wire step accuracy/damage bonuses, repeat-break handling, miss/ineligible-action preservation, and `Tempo Surge` climax (`+25` Initiative, `+1 Armor`, `+1 Ward` for `1` turn, `TEMPO SURGE!` floater) through `attackRoll.ts`, `damageEngine.ts`, `resolver.ts`, and `targetPreview.ts`; verify with unit tests in `src/core/combat/passives.test.ts`, `src/core/combat/stateSerializer.test.ts`, and `src/core/combat/attackRoll.test.ts`.

## 3. Weapon Master Class Package & Campaign Integration

- [x] 3.1 Author `src/data/packages/weaponMaster.ts` (`BILL_HOOK_AND_CLEAVE`, `FEINTING_DIRK`, `AETHER_TEMPER`, `FLUID_ARSENAL`, `WEAPON_MASTER_PACKAGE` with `shortCode: 'WPM'`, `aiProfile: 'BRAWLER'`, distinct `badgePalette`, pure flavor descriptions, `defaultResonantLoadout: { wildcardAbilityIds: ['shield_bash', 'throw_dart'], wildcardPassiveIds: ['momentum'] }`, and `hasPixelTokens: true` backed by exact-case male and female `06_human` pixel sprites) and register it in `src/data/packages/index.ts`; verify package catalog and token parity tests (`src/data/packages/packages.test.ts`, `src/core/units/packages.test.ts`, `src/ui/common/tokenAssets.test.ts`) pass.
- [x] 3.2 Add deterministic seeded combat integration tests in `src/core/combat/weaponMasterIntegration.test.ts` covering `Bill-Hook & Cleave` (Range 1 unscaled `1d4` cleave vs Range 2+ pull), `Feinting Dirk` (`EXPOSED` on Solid/Crit, none on Graze/Miss), `Aether Temper` (self and ally casting against armored low-Ward foes, `oncePerTurn`), and `Fluid Arsenal` (cross-turn 3-weapon `Tempo Surge` pop, Hard Break on repeat connect vs repeat miss, distinct miss/non-attack preservation); verify all new integration tests pass.
- [x] 3.3 Update `src/core/campaign/pyramidEncounter.test.ts` (and any affected campaign tests) so unauthored tri-hybrid fallback coverage targets an unauthored tri-hybrid (`bard`) while asserting that `weapon-master` encounters now field an authored Level 5 `Weapon Master` (`activeClassId: 'weapon-master'`); verify campaign tests pass.

## 4. AI Heuristics & Benchmark Integration

- [x] 4.1 Update `src/core/ai/heuristics.ts` and `src/core/ai/decisionEngine.ts` to evaluate `abilityCycle` bonuses, progression/climax incentives, and non-lethal repeat-break penalties; respect `minDistance` / `maxDistance` on secondary `PULL` / `CLEAVE` scoring; and score `ALLY`-targeted `Aether Temper` on self or nearby physical allies based on target `Armor` vs `Ward` advantage; verify with unit tests in `src/core/ai/heuristics.test.ts` and `src/core/ai/decisionEngine.test.ts`.
- [x] 4.2 Register `weapon-master` in `src/benchmarks/crossClassMatchups.ts` (with an optional `benchmarkWildcardAbilityIds: ['strike']` profile entry wired into `tierPeerBenchmarks.test.ts` / `crossClassMatchups.test.ts` so 1v1 peer matchups exercise the 3-weapon `Fluid Arsenal` cycle alongside resonant squad benchmarks) and verify `npm run sim` passes cleanly.

## 5. Combat HUD Cycle Indicators & Feedback

- [x] 5.1 Add `formatAbilityCycleBadge` in `src/ui/common/conditionBadges.ts` (rendering `Arsenal 1/3` / `Arsenal 2/3` with hover tooltips listing tracked ability names and next-step bonuses) and surface active `abilityCycle` state in `src/ui/combat/UnitStatusCard.tsx`, `src/ui/combat/HexGridSvg.tsx`, and `src/ui/combat/ActionBar.tsx`, plus repeat-break preview notes, `CombatLogPanel.tsx` structured `Tempo Surge` entries, and `TEMPO SURGE!` floaters in `src/ui/combat/useFloatingCombatText.ts`; verify with component/jsdom tests across `UnitStatusCard.test.tsx`, `HexGridSvg.test.tsx`, `ActionBar.test.tsx`, `CombatLogPanel.test.ts`, and `useFloatingCombatText.test.tsx`.

## 6. Documentation, Release & Full Verification

- [x] 6.1 Review and update affected player-facing Field Guide articles in `docs/guide/` (such as Combat & AP / Positioning & Tactics for weapon-cycling passives and ally weapon tempering) and `SpriteHintBanner` copy if affected, and sync canonical terminology (`Fluid Arsenal`, `Tempo Surge`, `Aether Temper`, `Weapon Master`) in `DESIGN.md` and `docs/architecture/GLOSSARY.md`; verify guide and codex loader tests pass.
- [x] 6.2 Bump `package.json` version from `0.45.0` to `0.46.0` and add a strictly end-user-facing `0.46.0` release entry to `CHANGELOG.md` describing the new Tier 5 Weapon Master class, its adaptable arsenal abilities, and HUD cycle indicators; verify `changelogParser.test.ts` passes.
- [x] 6.3 Run full verification suite (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`) and combat balance benchmarks (`npm run sim`, `npm run sim:matrix`, `npm run sim:benchmarks`) confirming zero regressions and healthy Tier 5 Weapon Master balance across 1v1 and squad play.
- [x] 6.4 Commit verified changes on the feature branch, push the branch to `origin`, and open a GitHub Pull Request targeting `main` summarizing the Weapon Master kit, reusable engine primitives, HUD updates, and test/benchmark results; verify `gh pr view` confirms the PR is open and linked.

## Workflow follow-up

- Run `openspec verify` / `openspec-verify-change` before archiving.
- Run `openspec validate "tier-5-weapon-master"` and archive the change once all implementation tasks and review checks pass.
- Remove completed `C5.2: Weapon Master` from `docs/plans/ACTIVE.md` during archive.
