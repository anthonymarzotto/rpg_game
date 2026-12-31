# Design: Tier 5 Pugilist (`#04`, `3F, 2R, 0M`)

## Context

See `proposal.md` for motivation, class kit details, and SemVer rationale (`0.44.0` -> `0.45.0`). This change builds directly on the Phase 4 combat architecture (`v0.44.0`), which decomposed `executeAbility` into typed phase hooks, unified `STAT_MODIFIER`, centralized `computeEffectiveRange` and `classifyHitOutcome`, and moved `DiceTumblerTray` onto immutable `AbilityPresentationSnapshot` payloads.

**Persistence & Storage Note:** This change does **not** modify `CampaignState` or persisted storage structures, so **`SAVE_VERSION` does NOT bump** and no `importCampaignJson` migration changes are required. `'pugilist'` already exists in `CLASS_CATALOG`, `'knockout_shard'` is a standard string `AstralShardId`, and per-turn combat hit tracking (`consecutiveHitsByTargetThisTurn`) is ephemeral combat state serialized optionally by `stateSerializer.ts` just like `hexesMovedThisTurn` and `abilitiesUsedThisTurn`.

## Goals / Non-Goals

**Goals:**
- Plug every Pugilist mechanic into Phase 4 as a **generic, data-driven primitive** reusable across Tier 5–9 (`Martial Artist`, `Ninja`, `Gunslinger`, `Cutpurse`, `Dancer`, `Bandit`, `Psion`), with zero hardcoded `'pugilist'` or `'flurry_of_blows'` branches in core resolvers.
- Keep `Flurry of Blows` multi-strike math balanced against Level 5 peers (`3x 1d4 + Force` + `+2 Atk` per landed hit, capped at 2 stacks) and prevent Augment Shard multiplication exploits (`Force`, `Fury`, `Impact`, `Breath`).
- Deliver a snappy, readable 3-beat combo presentation in `DiceTumblerTray` (~`5s` total), unified multi-strike log card in `CombatLogPanel`, staggered floating damage text, and accurate `targetPreview` / AI scoring.
- Establish the nested `openspec/specs/classes/tier-5/<class>/spec.md` capability layout starting with `classes/tier-5/pugilist`.

**Non-Goals:**
- Generating gendered 8-directional pixel sprite PNGs for Pugilist (deferred to the dedicated class-asset pass; `hasPixelTokens: false` uses the existing procedural vector fallback cleanly).
- Migrating existing flat `tier-3-*` / `tier-4-*` spec directories into `classes/` (deferred to the standalone nested-capabilities chore in `ACTIVE.md`).
- Full turn-skipping `STUN` (reserved for future dedicated control classes; Pugilist introduces `STAGGERED` `-1 AP`).

## Decisions

### 1. Generic Multi-Strike Pipeline (`Ability.strikeCount`)
- **Choice**: Add optional `strikeCount?: number` (default `1`) on `Ability` (`src/core/types/ability.ts`) and optional `strikeBreakdowns?: readonly DiceRollBreakdown[]` on `AttackResolution` and `CombatLogMetadata` (`type: 'ATTACK'`).
- **How it plugs into Phase 4 `executeAbility` (`src/core/combat/resolver.ts`)**:
  - Inside `resolvePrimaryAttackPhase`, loop `strikeIndex = 0 .. strikeCount - 1`:
    1. Stop early if `targetCu.isDefeated || targetCu.currentHp <= 0`.
    2. Evaluate attack roll via `resolveAttackRoll` (reading live `Infighter's Cadence` stacks from `actorCu`).
    3. Resolve primary `DAMAGE` via `damageEngine.ts` (applying shard `flatDamage` and extra `diceCount` only on the first connecting strike of the flurry — see Decision 4).
    4. Apply per-strike HP loss via `applyCombatEvents`, trigger `ON_HIT` / `ON_CRIT` passives (which updates `consecutiveHitCombo` stacks and can emit `STAGGERED` immediately on hit #2), and record the strike's `DiceRollBreakdown` (including step HP snapshots for UI playback).
  - After the loop, compute aggregate `hitOutcome = pickBestHitOutcome(strikeOutcomes)` and aggregate `damageDealt`.
  - `resolveOnResolvePhase` and `resolvePostActionPhase` remain **outside** the strike loop using that aggregate `hitOutcome` (plus `hadAnyCrit` for `CRIT_ONLY` riders), so appended shard effects (`Impact`, `Recoil`, `Pyre`, `Knockout`, etc.) automatically resolve **once post-flurry**.
- **Alternative Considered**: Modeling `Flurry of Blows` as three separate `DAMAGE` entries in `effects[]` or executing `executeAbility` recursively 3 times. Rejected because recursive execution breaks single-AP/single-log-card/single-diorama semantics and multiple `DAMAGE` entries break `modifiers.ts` patching and preview formatting.

### 2. Walkable Tactical Movement Effect (`WALKABLE_STEP`)
- **Choice**: Add `'WALKABLE_STEP'` to `AbilityEffectType`, register it in `EFFECT_METADATA` (`defaultTiming: 'ON_RESOLVE'`, `role: 'RESOLUTION'`, `deliversTargetEffects: false`), and add `src/core/combat/effects/walkableStepHandler.ts`.
- **How it integrates with `range.ts` and `validator.ts`**:
  - Any ability containing `WALKABLE_STEP` resolves reachable hexes using the **exact same walkable BFS helper as `Move`**, substituting `maxSteps = isBlinded ? Math.min(effectiveAbility.range, 1) : effectiveAbility.range` (so `Astral Reach` cleanly extends `Bob & Weave` from `2` to `3`, `BLINDED` clamps it to `1`, and ranged high-ground vantage does **not** extend walkable step reach).
  - Traversal respects impassable obstacles, `maxClimbElevation` / `maxJumpElevation`, Rough Terrain (`SHRAPNEL_RUBBLE` `+2` MP entry cost), enemy `BASTION_STANCE` front ZOC (stopping movement on entry), and concealed opposing `STEALTH` unit front-arc reveal / bump-and-halt.
  - Because `Bob & Weave` pairs `WALKABLE_STEP` with a standard `STAT_MODIFIER` (`targetScope: 'SELF'`, `statModifiers: { armor: 2, evasion: 1 }`, `durationTurns: 1`, `applyOn: 'ALWAYS'`), the existing effect registry executes both cleanly—even if the Pugilist bumps a stealthed enemy mid-weave.
- **Alternative Considered**: Reusing `TELEPORT` with a flag. Rejected because `TELEPORT` semantically bypasses walls, ZOC, and rough terrain; a first-class `WALKABLE_STEP` effect cleanly serves future agile martial classes (`Cutpurse`, `Dancer`, `Fencer`, `Raider`).

### 3. Declarative Consecutive-Hit Combo Passives (`consecutiveHitCombo`)
- **Choice**: Extend `PassiveTrait` (`src/core/types/passive.ts`) with:
  ```ts
  export interface ConsecutiveHitComboEffect {
    readonly meleeOnly?: boolean;
    readonly damageTypeFilter?: DamageType;
    readonly requireSolidHitOrCrit?: boolean;
    readonly maxStacks: number;
    readonly attackRollPerStack: number;
    readonly flatDamagePerStack?: number;
    readonly thresholdCondition?: {
      readonly atHits: number;
      readonly conditionType: ConditionType;
      readonly durationTurns: number;
    };
  }
  ```
- **State tracking**: Add optional `consecutiveHitsByTargetThisTurn?: Record<string, number>` on `CombatUnit` (cleared in `endActiveTurn` alongside `hexesMovedThisTurn` and `abilitiesUsedThisTurn`).
- **Evaluation**:
  - `attackRoll.ts` and `targetPreview.ts` read `Math.min(maxStacks, hitsOnTarget)` to add `stacks * attackRollPerStack` with a clear `AttackModifierComponent` entry (e.g., `Infighter's Cadence (+2)`).
  - After each qualifying strike resolves in `resolver.ts`, increment `consecutiveHitsByTargetThisTurn[targetId]`, and when the count equals `thresholdCondition.atHits`, emit a `CONDITION_APPLIED` event (`STAGGERED`, `durationTurns: 1`, `sourceUnitId: actorCu.unit.id`) and log the passive trigger.
- **Alternative Considered**: Tracking Cadence as a visible status condition on the target. Rejected because Cadence is strictly attacker-scoped and turn-scoped (only the Pugilist's own strikes that turn benefit, and it clears immediately on `endActiveTurn`).

### 4. Multi-Strike Augment Shard Policy & `Knockout Shard`
- **Choice**:
  - Add `'knockout_shard'` to `src/data/shards.ts` (`category: 'AFFLICTION'`, `compatibility: 'MELEE_SINGLE_TARGET'`, appends `{ type: 'CONDITION', conditionType: 'STAGGERED', durationTurns: 1, applyOn: 'CRIT_ONLY' }`).
  - In `src/core/progression/harmonization.ts`, reject `breath_shard` when `(ability.strikeCount ?? 1) > 1` (`'Cannot convert multi-strike abilities into a cone'`).
  - For damage-patch shards on `strikeCount > 1`:
    - `diceStep` (`Starlight Lens`) and `attackRoll` (`Momentum Shard`) already transform the ability's base die sides / attack roll delta in `modifiers.ts`, so they apply naturally to every strike.
    - Track shard-patched `flatDamage` and extra `diceCount` provenance on the primary `DAMAGE` effect (or pass `applyOnceBonus` into `resolveDamage` on multi-strike), consuming the extra flat damage (`Force`, `Momentum`) and extra die count (`Fury`) **once on the first connecting strike** (`SOLID_HIT`, `CRITICAL_HIT`, or `GRAZE`), then running base dice on remaining strikes.
- **Rationale**: Keeps `Force Shard` (`+2` flat) and `Fury Shard` (`+1` die) equal in power to single-hit abilities without awkward bans, while preserving `Starlight Lens` (`1d4 -> 1d6`, `+3` raw max across 3 hits) as a rewarding build synergy.

### 5. Declarative `turnStartApDelta` on `ConditionDefinition` (`STAGGERED`)
- **Choice**: Add optional `turnStartApDelta?: number` to `ConditionDefinition` in `src/core/combat/conditions.ts`. Register `'STAGGERED'` with `tickTiming: 'TURN_START'`, `stackingPolicy: 'REFRESH_DURATION'`, `purgeableByCleanse: true`, `turnStartApDelta: -1`, and centralized metadata in `conditionMetadata.ts` (icon `⚡` or `💫`, polarity `'NEGATIVE'`, short label `'STAGGERED'`, rule summary `'-1 AP at start of next turn'`).
- **Execution order in `turnClock.ts` (`advanceTurnClock`)**:
  - Compute `apDelta = sum(getConditionDefinition(c.type)?.turnStartApDelta ?? 0)` across `nextActive.activeConditions` **before** `tickUnitConditions(nextActive, 'TURN_START', state)` expires 1-turn `TURN_START` conditions.
  - Grant `nextActive.currentAp = Math.max(0, ACTION_ECONOMY_CONFIG.standardApPerTurn + apDelta)` and emit an `AP_DELTA` event when `apDelta !== 0`.
  - Then `tickUnitConditions` decrements and removes 1-turn `STAGGERED`, so the penalty applies cleanly for one turn and never leaks into the following turn.

### 6. Rapid 3-Beat Clash Diorama & Unified Multi-Strike Combat Log
- **Choice**:
  - Extend `DiceTumblerTray` props with optional `strikeBreakdowns?: readonly StrikeBreakdownEntry[]` (each carrying its `DiceRollBreakdown`, `targetHpBefore`, `targetHpAfter`, `cadenceStacksAfter`, and `triggeredStagger`).
  - When `strikeBreakdowns` has length `> 1`, `DiceTumblerTray` stays open in one diorama instance, renders a compact 3-pill strike header (`Strike 1`..`Strike N`), and steps through each beat using accelerated combo timings (`~400ms` d20 tumble + `~450ms` settle + `~350ms` dmg tumble + `~450ms` settle -> `~1.65s` per beat, `~5s` total for 3 strikes), updating target HP beat-by-beat and immediately finishing on early KO or click/Space skip.
  - `CombatLogPanel` renders a single `ATTACK` card with a compact list of per-strike rows (each retaining hoverable `AttackRollTooltip` / `DamageRollTooltip`) and aggregate total damage.
  - `useFloatingCombatText` staggers multiple `DAMAGE` events targeting the same unit within one action by `~200ms` increments so damage numbers cascade cleanly over the target hex.

### 7. AI Heuristics & Package Configuration
- **Package config (`src/data/packages/pugilist.ts`)**: `aiProfile: 'BRAWLER'`, `shortCode: 'PUG'`, `badgePalette: { primary: '#9a3412', border: '#fb923c' }` (Burnt Knuckle Ochre / Fiery Amber—distinct from Warrior `#ea580c`, Cavalier `#f59e0b`, and Berserker `#b91c1c`), `defaultResonantLoadout: { wildcardAbilityIds: ['shield_bash', 'skirmish'], wildcardPassiveIds: ['momentum'] }`, `hasPixelTokens: false`.
- **AI scoring (`src/core/ai/decisionEngine.ts`, `src/core/ai/heuristics.ts`)**:
  - Multi-strike expected damage accounts for `strikeCount` and live `consecutiveHitCombo` escalation (plus high priority when `Body Blow` can prime `-2 Armor` + `1` Cadence stack before `2 AP` `Flurry of Blows` at `currentAp >= 3`).
  - `WALKABLE_STEP` (`Bob & Weave`) scores destination hexes for closing distance into melee, claiming flank/rear arcs, and gaining `+2 Armor / +1 Evasion`.

## Risks / Trade-offs

- **[Risk] Multi-strike RNG determinism and existing test snapshots** -> Single-strike abilities (`strikeCount` omitted or `1`) keep the exact same code path and RNG draw order, ensuring zero regressions on existing seeded combat tests and benchmarks.
- **[Risk] `Body Blow -> Flurry of Blows` AI turn-sequencing** -> Ensure `Body Blow` declares an `aiHint.primer` (`requiresFollowUp: 'PHYSICAL_ATTACK'`, `minTotalAp: 3`) so the Brawler AI reliably opens with `Body Blow` before unleashing `Flurry of Blows` when starting adjacent with `3 AP`.
- **[Risk] `pyramidEncounter.test.ts` assumes `pugilist` is unauthored** -> Update the unauthored Tier-5 fallback test to target an unauthored Tier-5 class (e.g. `cutpurse`) and add explicit assertions that `pugilist` now fields its real authored `ClassPackage`.
- **[Risk] Class package parity tests checking `hasPixelTokens`** -> Explicitly set `hasPixelTokens: false` on `PUGILIST_PACKAGE` and verify `packages.test.ts` / `tokenAssets.test.ts` allow authored packages with `hasPixelTokens: false` to use the vector fallback cleanly until sprites are added.
