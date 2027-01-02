# Proposal

## Why

With Tier 5 open (`C5.1` Pugilist shipped in `v0.45.0`), the Living Pyramid is ready for `C5.2`: the **Weapon Master** (`#06`, `3 Fighter, 1 Rogue, 1 Mage`) — the roster's **first Tri-Hybrid class**. Sitting at the intersection of Shieldbearer (`3/1/0`), Dragoon (`3/0/1`), and Pugilist (`3/2/0`), Weapon Master delivers a distinct, adaptable all-`1 AP` historical-weapons cyclist kit (`Bill-Hook & Cleave`, `Feinting Dirk`, `Aether Temper`, and `Fluid Arsenal`) that rewards weaving multiple armaments across turns—including Resonant wildcard attacks—and introduces reusable engine primitives for distance-gated effects, ally-targeted `PRIME_MODIFIER` primers, and cross-turn distinct-weapon cycling passives.

## Version Assessment

Per Semantic Versioning, this change introduces a new playable and procedurally generated Tier 5 class package (`Weapon Master`), reusable combat engine extensions (distance-gated `AbilityEffect` bounds, target-scoped `PRIME_MODIFIER`, and declarative `abilityCycle` passives), HUD passive cycle indicators, and AI/benchmark support without breaking existing saves or APIs. This requires a **minor** version bump from `0.45.0` to **`0.46.0`**.

## What Changes

- **New Tier 5 Class Package — Weapon Master (`#06`, `3 Fighter, 1 Rogue, 1 Mage`, `Force 3 / Finesse 1 / Focus 1`)**:
  - **Signature Ability — `Bill-Hook & Cleave`** (`1 AP`, `FIGHTER`, Range `1–2`, `SINGLE_TARGET`, `+Force vs Evasion`, `PHYSICAL`):
    - Deals `1d6 + Force` physical damage with distance-adaptive halberd secondary effects: at **Range `1`**, triggers `CLEAVE` (`1d4` unscaled to an adjacent frontal foe); at **Range `2+`**, triggers `PULL 1` on Solid Hit or Critical Hit (`HIT_OR_CRIT`), hooking foes into melee reach.
  - **Domain Ability 1 — `Feinting Dirk`** (`1 AP`, `ROGUE`, Range `2`, `SINGLE_TARGET`, `+Finesse vs Evasion`, `PHYSICAL`):
    - Deals `1d4 + Force` physical damage and inflicts `EXPOSED` (`1 turn`) on `HIT_OR_CRIT`, opening targets to Advantaged follow-up strikes from the Weapon Master or allies.
  - **Domain Ability 2 — `Aether Temper`** (`1 AP`, `MAGE`, Range `2`, `ALLY` [self or ally], `damageType: 'NONE'`, `oncePerTurn: true`):
    - Primes a target-scoped `PRIME_MODIFIER` (`consumesOnUse: true`, expires at recipient's turn end) on self or an allied unit within Range `2`, converting their next `PHYSICAL` attack to `MAGICAL` damage vs `RESOLVE` with `+1` damage die step (`diceStep: +1`) while preserving the attacker's original martial attack and damage attribute scaling.
  - **Innate Passive Trait — `Fluid Arsenal`** (`ALWAYS`, `abilityCycle`):
    - Persists across turns and tracks distinct **attack abilities** that connect (`GRAZE`, `SOLID_HIT`, or `CRITICAL_HIT`) across a 3-weapon cycle:
      - **1st distinct attack**: opens the cycle (`1/3`).
      - **2nd distinct attack**: gains **`+1 Attack Roll` and `+1` flat damage** (`2/3`).
      - **3rd distinct attack**: gains **`+2 Attack Roll` and `+2` flat damage**; on connect (`Graze+`), pops **`Tempo Surge`** (`+25 Initiative`, `+1 Armor`, and `+1 Ward` for `1 turn`, floater `TEMPO SURGE!`) and resets the cycle to `0/3`.
      - **Hard Break on Repeat**: executing an attack ability already recorded in the current cycle grants no bonus and breaks the cycle (resetting to `1/3` with that repeated attack if it connects, or `0/3` if it misses).
      - **Preserved Progress**: `MISS` outcomes on a new attack and non-attack actions (`Move`, `Aether Temper`, buffs) leave the current cycle intact.
      - Because the base kit contains 2 attack abilities and 1 utility (`Aether Temper`), completing the 3-weapon cycle naturally rewards equipping at least one Resonant attack ability (and Weapon Master's `defaultResonantLoadout` equips `shield_bash` and `throw_dart` alongside `momentum`).
  - **Badge Palette & Gendered Pixel Tokens**: Registers `WEAPON_MASTER_PACKAGE` (`shortCode: 'WPM'`, `aiProfile: 'BRAWLER'`, distinct tri-hybrid crimson/emerald badge palette, `defaultResonantLoadout: { wildcardAbilityIds: ['shield_bash', 'throw_dart'], wildcardPassiveIds: ['momentum'] }`, and `hasPixelTokens: true` backed by exact-case male and female `06_human` 8-directional rotation sprites).
- **Generic Combat Engine Extensions**:
  - **Distance-Gated `AbilityEffect` Bounds (`minDistance` / `maxDistance`)**: Adds optional `minDistance?: number` and `maxDistance?: number` on `AbilityEffect` evaluated during effect dispatch, target preview, deterministic ability formatting, and AI scoring (complementing ability-level `Ability.minRange` deadzones), and updates `cleaveHandler.ts` to honor an explicit `effect.damageProfile` when provided.
  - **Target-Scoped `PRIME_MODIFIER`**: Extends `primeModifierHandler.ts` so `PRIME_MODIFIER` effects declaring `targetScope: 'TARGET'` apply the primed `AbilityModifier` to `targetCu` (allowing ally or self weapon tempering, with turn-end expiration already governed by the recipient's own turn in `turnClock.ts`).
  - **Declarative Distinct-Ability Cycle Passives (`PassiveTrait.abilityCycle`)**: Adds generic `DistinctAbilityCycleEffect` / `CycleClimaxReward` on `PassiveTrait` (with `eligibleFilter`) and persistent `abilityCycleIds?: string[]` on `CombatUnit` (serialized in `stateSerializer.ts`), wired into `attackRoll.ts`, `damageEngine.ts`, `resolver.ts`, and `targetPreview.ts`.
- **Combat HUD, Preview & AI Support**:
  - **HUD Cycle Visibility**: Surfaces `Arsenal 1/3` and `Arsenal 2/3` status badges and hover tooltips (listing tracked ability names and next-step bonus) across `conditionBadges.ts`, `UnitStatusCard.tsx`, `HexGridSvg.tsx`, and `ActionBar.tsx`, plus Attack Roll breakdown chips (`+1 Fluid Arsenal (2/3)` / `+2 Fluid Arsenal (3/3)`), target preview repeat-break indicators, and `TEMPO SURGE!` floating combat text.
  - **AI & Benchmarks**: Updates `decisionEngine.ts` and `heuristics.ts` to value distinct-ability cycling progression (and penalize cycle-breaking repeats), evaluate distance-gated effects (`PULL` vs `CLEAVE`), and cast `Aether Temper` on self or physical allies facing high-Armor / low-Ward targets. Updates `pyramidEncounter.test.ts` for authored `weapon-master` and configures 1v1 benchmark coverage with a baseline Novice Resonant attack (`strike`) so Weapon Master's 3-weapon passive is exercised in 1v1 peer matchups as well as resonant squad benchmarks.

## Capabilities

### New Capabilities
- `classes/tier-5/weapon-master`: Defines the Tier 5 Weapon Master (`#06`, `3 Fighter, 1 Rogue, 1 Mage`) class package (`Bill-Hook & Cleave`, `Feinting Dirk`, `Aether Temper`, `Fluid Arsenal`), HUD cycle feedback, campaign encounter integration, and gendered `06_human` pixel token registration.

### Modified Capabilities
- `composable-abilities`: Add target-scoped `PRIME_MODIFIER` (`targetScope: 'TARGET'`), distance-gated `AbilityEffect` bounds (`minDistance` / `maxDistance`) with explicit `CLEAVE` `damageProfile` support and formatter clauses, and declarative cross-turn distinct-ability cycle passives (`abilityCycle`).
- `hybrid-ai-heuristics`: Add AI evaluation for `abilityCycle` distinct-attack sequencing (rewarding cycle progression and climax pops, penalizing repeat breaks), distance-gated effect evaluation, and self/ally `Aether Temper` priming against high-Armor / low-Ward targets.

## Impact

- **Core Types & Combat Engine**: `src/core/types/ability.ts`, `src/core/types/passive.ts`, `src/core/combat/types.ts`, `src/core/combat/passives.ts`, `src/core/combat/attackRoll.ts`, `src/core/combat/damageEngine.ts`, `src/core/combat/resolver.ts`, `src/core/combat/stateSerializer.ts`, `src/core/combat/targetPreview.ts`, `src/core/combat/abilityFormatter.ts`, `src/core/combat/effects/primeModifierHandler.ts`, `src/core/combat/effects/cleaveHandler.ts`.
- **Class Data, AI, Campaign & Benchmarks**: `src/data/packages/weaponMaster.ts`, `src/data/packages/index.ts`, `src/core/ai/decisionEngine.ts`, `src/core/ai/heuristics.ts`, `src/core/campaign/pyramidEncounter.test.ts`, `src/benchmarks/crossClassMatchups.ts`, `src/benchmarks/tierPeerBenchmarks.test.ts`.
- **UI**: `src/ui/common/conditionBadges.ts`, `src/ui/combat/UnitStatusCard.tsx`, `src/ui/combat/HexGridSvg.tsx`, `src/ui/combat/ActionBar.tsx`, `src/ui/combat/CombatLogPanel.tsx`, `src/ui/combat/useFloatingCombatText.ts`.
- **Docs & Release**: `package.json`, `CHANGELOG.md`, `docs/guide/`, `docs/architecture/GLOSSARY.md`, `docs/plans/ACTIVE.md`.
