# Proposal

## Why

With all Tier 1–4 classes authored and the Phase 4 combat architecture refactor complete (`v0.44.0`), the Living Pyramid is ready to open its **Tier 5** roster (`C5.1`). The **Pugilist** (`#04`, `3 Fighter, 2 Rogue, 0 Mage`) anchors the Fighter/Rogue bare-knuckle brawler branch—introducing our first pure-martial multi-strike combo kit (`Flurry of Blows`), walkable tactical footwork (`Bob & Weave`), consecutive-hit combo escalation (`Infighter's Cadence`), and the reusable `STAGGERED` (`-1 AP` next turn) disruption condition.

## Version Assessment

Per Semantic Versioning, this change introduces a new playable and procedurally generated Tier 5 class package (`Pugilist`), a new status condition (`STAGGERED`), reusable combat mechanics (multi-strike execution, walkable tactical step movement, and consecutive-hit combo passives), a rapid 3-beat multi-strike Clash Diorama sequence, and a new Augment Shard (`Knockout Shard`) without breaking existing saves or APIs. This requires a **minor** version bump from `0.44.0` to **`0.45.0`**.

## What Changes

- **New Tier 5 Class Package — Pugilist (`#04`, `3 Fighter, 2 Rogue, 0 Mage`, `Force 3 / Finesse 2 / Focus 0`)**:
  - **Signature Ability — `Flurry of Blows`** (`2 AP`, `FIGHTER`, Range `1`, `SINGLE_TARGET`, `+Finesse vs Evasion`, `PHYSICAL`, `strikeCount: 3`):
    - Unleashes **3 consecutive physical strikes** (`1d4 + Force` each), rolling each attack check and damage roll independently against the target (stopping early if the target reaches `0 HP`).
  - **Domain Ability 1 — `Body Blow`** (`1 AP`, `FIGHTER`, Range `1`, `SINGLE_TARGET`, `+Finesse vs Evasion`, `PHYSICAL`):
    - Deals `1d4 + Force` Physical damage and, on Solid Hit or Critical Hit (`HIT_OR_CRIT`), inflicts **`-2 Armor`** for **2 turns** via `STAT_MODIFIER`.
  - **Domain Ability 2 — `Bob & Weave`** (`1 AP`, `ROGUE`, Range `2`, `HEX`, `intent: 'SELF'`, `damageType: 'NONE'`, `oncePerTurn: true`):
    - Uses a generic walkable movement effect (`WALKABLE_STEP`) to weave up to `2` walkable hexes (respecting obstacles, terrain elevation limits, Rough Terrain `+2` MP cost, Bastion ZOC, and concealed-unit bump detection; clamped to `1` when `BLINDED`) and grants **`+2 Armor` and `+1 Evasion`** for **1 turn** via `STAT_MODIFIER`.
  - **Innate Passive Trait — `Infighter's Cadence`** (`ALWAYS`):
    - Tracks landed **Solid Hits and Critical Hits** (excluding Grazes and Misses) from melee physical attacks against the same target during the unit's turn (resetting at turn end):
      - Grants **`+2 Attack Roll` per landed hit** against that target this turn, capped at **2 stacks** (`+2` after 1 hit, `+4` after 2+ hits).
      - Upon reaching **2 landed hits** against the same target in the same turn, inflicts **`STAGGERED`** on the target.
  - **Badge Palette & Token Fallback**: Registers a distinct Pugilist badge palette, short code (`PUG`), default resonant loadout, and `hasPixelTokens: false` (rendering the procedural vector token fallback until Pugilist gendered pixel sprites are added).
- **Generic Combat Engine Extensions**:
  - **Multi-Strike Execution (`Ability.strikeCount`)**: Loops primary attack/damage/hit-passive resolution per strike (short-circuiting on target defeat), resolves appended shard/secondary effects once post-flurry against aggregate hit outcomes, applies `flatDamage` and extra `diceCount` shard patches once on the first connecting strike while applying `diceStep` and `attackRoll` patches to every strike, and marks `Breath Shard` incompatible with multi-strike abilities.
  - **Walkable Tactical Movement (`WALKABLE_STEP`)**: Adds a reusable walkable-step displacement effect reusing standard `Move` BFS reachability, Rough Terrain, Bastion ZOC, and stealth-bump rules.
  - **Consecutive-Hit Combo Passives (`PassiveTrait.consecutiveHitCombo`)**: Declarative turn-scoped same-target hit tracking on `CombatUnit` driving both attack-roll escalation and threshold condition application.
  - **New Condition — `STAGGERED`**: Declarative `CONDITION_REGISTRY` entry (`tickTiming: 'TURN_START'`, `stackingPolicy: 'REFRESH_DURATION'`, `purgeableByCleanse: true`, `turnStartApDelta: -1`) that reduces the afflicted unit's starting AP by `1` (`3 -> 2 AP`) at turn start and expires immediately.
- **New Augment Shard — `Knockout Shard`**:
  - Adds `knockout_shard` (`AFFLICTION`, compatibility `MELEE_SINGLE_TARGET`) applying `STAGGERED` (`1` turn) strictly on **`CRIT_ONLY`**, bringing the catalog to 38 shards.
- **Multi-Strike Clash & Combat UI**:
  - **Rapid 3-Beat Combo Diorama (`DiceTumblerTray`)**: Runs multi-strike actions inside a single open clash diorama with snappy per-strike beats (~`5s` total), a live strike-pill header strip, step-by-step target HP reduction, Cadence/Stagger indicators, and early KO termination.
  - **Unified Multi-Strike Log Card, Staggered Floating Text, and Target Preview**: Renders one `ATTACK` log card with nested per-strike roll/damage rows and tooltips, staggers floating damage numbers cleanly over the target hex, and previews multi-strike damage range, Cadence bonus, and Stagger threshold in `targetPreview.ts`.
- **Nested Tier-5 Spec Structure**:
  - Establishes the nested `classes/tier-5/<class>` capability path convention starting with `classes/tier-5/pugilist` (leaving existing flat Tier 1–4 specs untouched).

## Capabilities

### New Capabilities
- `classes/tier-5/pugilist`: Defines the Tier 5 Pugilist (`3 Fighter, 2 Rogue, 0 Mage`) class package (`Flurry of Blows`, `Body Blow`, `Bob & Weave`, `Infighter's Cadence`), AI/campaign integration, and vector-fallback token configuration.

### Modified Capabilities
- `combat-conditions`: Add `STAGGERED` (`-1 AP` at turn start, `REFRESH_DURATION`, `purgeableByCleanse: true`) and generic `turnStartApDelta` condition support in `CONDITION_REGISTRY` and `turnClock.ts`.
- `composable-abilities`: Add generic `Ability.strikeCount` multi-strike execution, `WALKABLE_STEP` tactical movement effect, declarative `consecutiveHitCombo` passive escalation, and multi-strike shard application rules.
- `off-node-progression`: Add `Knockout Shard` (`AFFLICTION`, `MELEE_SINGLE_TARGET`, `CRIT_ONLY` `STAGGERED`, 38 total shards) and mark `Breath Shard` incompatible with multi-strike abilities (`strikeCount > 1`).
- `visual-dice-tumbler-tray`: Add rapid multi-beat combo animation inside a single open clash diorama with per-strike breakdown tracking and early-KO short-circuiting.

## Impact

- **Core Types & Combat Engine**: `src/core/types/ability.ts`, `src/core/types/passive.ts`, `src/core/combat/types.ts`, `src/core/combat/conditions.ts`, `src/core/combat/conditionMetadata.ts`, `src/core/combat/turnClock.ts`, `src/core/combat/range.ts`, `src/core/combat/validator.ts`, `src/core/combat/attackRoll.ts`, `src/core/combat/damageEngine.ts`, `src/core/combat/resolver.ts`, `src/core/combat/targetPreview.ts`, `src/core/combat/abilityFormatter.ts`, `src/core/combat/effects/` (`metadata.ts`, `registry.ts`, `walkableStepHandler.ts`).
- **Class Data, Shards, AI & Campaign**: `src/data/packages/pugilist.ts`, `src/data/packages/index.ts`, `src/data/shards.ts`, `src/core/progression/harmonization.ts`, `src/core/ai/decisionEngine.ts`, `src/core/ai/heuristics.ts`, `src/core/campaign/pyramidEncounter.test.ts`.
- **UI**: `src/ui/combat/DiceTumblerTray.tsx`, `src/ui/combat/DiceTumblerTray.css`, `src/ui/combat/CombatLogPanel.tsx`, `src/ui/combat/useCombatSimulation.ts`, `src/ui/combat/useFloatingCombatText.ts`, `src/ui/common/conditionBadges.ts`.
- **Docs & Release**: `package.json`, `CHANGELOG.md`, `docs/guide/`, `docs/architecture/GLOSSARY.md`, `docs/plans/ACTIVE.md`.
