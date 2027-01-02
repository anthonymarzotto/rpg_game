# Design: Tier 5 Weapon Master (`#06`, `3F, 1R, 1M`)

## Context

See `proposal.md` for motivation, class kit overview, and SemVer rationale (`0.45.0` -> `0.46.0`). Weapon Master (`#06`) is the Living Pyramid's first **Tri-Hybrid** class (`3 Fighter, 1 Rogue, 1 Mage`), built atop the Phase 4 composable combat architecture (`v0.44.0`) and `C5.1` Pugilist (`v0.45.0`). Its all-`1 AP` kit pairs two historical weapon techniques (`Bill-Hook & Cleave`, `Feinting Dirk`) with a self/ally arcane weapon primer (`Aether Temper`) and a cross-turn 3-distinct-attack passive (`Fluid Arsenal`).

**Persistence & Storage Note:** This change does **not** modify `CampaignState` or any persisted storage schema, so **`SAVE_VERSION` does NOT bump** and no `importCampaignJson` migration changes are required. `'weapon-master'` already exists in `CLASS_CATALOG`, and `abilityCycleIds` is ephemeral in-combat `CombatUnit` state serialized optionally by `stateSerializer.ts` (matching `zeroedInStacks` and `consecutiveHitsByTargetThisTurn`).

## Goals / Non-Goals

**Goals:**
- Implement every Weapon Master mechanic as a **generic, data-driven primitive** reusable across future Tier 5–9 martial/hybrid/caster classes (`Sentinel`, `Soldier`, `Martial Artist`, `Samurai`, `Adventurer`, `Dancer`, `Bard`, `Red Mage`), with zero hardcoded `'weapon-master'` or `'bill_hook_and_cleave'` branches in core combat resolvers.
- Keep `Fluid Arsenal` balanced, legible, and distinct from both Pugilist's single-turn `Infighter's Cadence` and Ballistician's stationary `Zeroed In`, while rewarding Resonant wildcard loadout craft.
- Reuse existing `targetType: 'ALLY'` self-or-ally validation (`validator.ts`) and recipient-turn modifier expiration (`turnClock.ts`) so `Aether Temper` cleanly empowers either self or a teammate without duplicate modifier pipelines.
- Provide unmistakable HUD visibility (`Arsenal 1/3` / `Arsenal 2/3` badges, hover ability list, Attack Roll breakdown chips, repeat-break target preview note, and `TEMPO SURGE!` floater).

**Non-Goals:**
- Generating gendered 8-directional pixel sprite PNGs for Weapon Master (`06_human` is deferred to the dedicated class-asset pass; `hasPixelTokens: false` uses the procedural vector fallback cleanly).
- Adding a new Astral Augment Shard (38 shards remain unchanged; every Weapon Master mechanic already has a counterpart in `src/data/shards.ts`—`Aether Shard`, `Starlight Lens`, `Beckoning Shard`, `Cleave Shard`, `Tempo Shard`, `Aegis Shard`, and `Warding Shard`—and no new status condition is introduced).
- Changing `Fluid Arsenal` to count non-attack utilities purely for unequipped 1v1 simulations; instead, 1v1 benchmark coverage equips a baseline Novice attack (`strike`) via `simulation.ts`'s existing `wildcardAbilityIds` support while squad benchmarks automatically use `defaultResonantLoadout`.

## Decisions

### 1. Distance-Gated `AbilityEffect` Bounds (`minDistance` / `maxDistance`)
- **Choice**: Extend `AbilityEffect` (`src/core/types/ability.ts`) with optional `minDistance?: number` and `maxDistance?: number`, and update `cleaveHandler.ts` to honor an explicit `effect.damageProfile` when declared (falling back to the primary `DAMAGE` profile when omitted).
- **Why keep `Ability.minRange` separate**: `Ability.minRange` (used by Ballistician's `minRange: 2`) enforces an **ability-level deadzone** that blocks casting the entire skill inside that range. `AbilityEffect.minDistance` / `maxDistance` solves a different problem: the skill itself is castable across Ranges `1–2`, while individual secondary effects fire only in their declared range band. In particular, `pullHandler.ts` already no-ops at `dist <= 1`, whereas `cleaveHandler.ts` intersects `actorNeighbors ∩ targetNeighbors`—which on a hex grid still matches the intermediate hex at distance `2` unless `CLEAVE` is bounded with `maxDistance: 1`.
- **How it works**:
  - In `resolver.ts`, compute `const targetDist = hexDistance(actorCoord, targetCoord)` once for primary target resolution and skip any `ON_RESOLVE` / `POST_ACTION` / `SECONDARY_GEOMETRY` effect whose `minDistance !== undefined && targetDist < effect.minDistance` or `maxDistance !== undefined && targetDist > effect.maxDistance`.
  - `Bill-Hook & Cleave` (`range: 2`) declares:
    - `{ type: 'DAMAGE', damageProfile: { count: 1, sides: 6, modifierAttribute: 'force' } }`
    - `{ type: 'CLEAVE', magnitude: 1, damageProfile: { count: 1, sides: 4 }, unscaled: true, maxDistance: 1 }`
    - `{ type: 'PULL', magnitude: 1, applyOn: 'HIT_OR_CRIT', minDistance: 2 }`
  - `minDistance: 2` cleanly scales with `Astral Reach` (at distance `3`, `PULL 1` still hooks the enemy `1` hex closer!).
  - `abilityFormatter.ts` appends range-gate prefixes (`At Range 1: ...`, `At Range 2+: ...`) automatically for any bounded effect, and `targetPreview.ts` / `ai/heuristics.ts` filter projected secondary effects by actual target distance.
- **Alternative Considered**: Creating a bespoke `HALBERD_ADAPTIVE` effect type or reworking `Ability.minRange`. Rejected because ability deadzones and per-effect distance bands are distinct concepts, and generic `minDistance` / `maxDistance` guards compose cleanly with `CLEAVE`, `PULL`, `KNOCKBACK`, `CRIT_BOOST`, and future polearm/spear/archer kits.

### 2. Target-Scoped `PRIME_MODIFIER` (`Aether Temper`)
- **Choice**: Update `primeModifierHandler.ts` so `targetUnitId` resolves to `effect.targetScope === 'TARGET' && ctx.targetCu ? ctx.targetCu.unit.id : actorCu.unit.id`, and record the recipient's display name in the modifier outcome note when cast on an ally.
- **Ability definition (`AETHER_TEMPER`)**:
  - `1 AP`, `MAGE`, `range: 2`, `targetType: 'ALLY'`, `defenseTarget: 'NONE'`, `damageType: 'NONE'`, `oncePerTurn: true`.
  - Effect: `{ type: 'PRIME_MODIFIER', targetScope: 'TARGET', applyOn: 'ALWAYS', primeNote: 'Next physical attack', primeModifier: { id: 'aether_temper', name: 'Aether Temper', targetDamageTypes: ['PHYSICAL'], overrides: { damageType: 'MAGICAL', defenseTarget: 'RESOLVE' }, effectPatches: { diceStep: 1 }, consumesOnUse: true, expiresAtTurnEnd: true } }`.
- **Why this works seamlessly with existing engine code**:
  - `validator.ts` already allows `targetType: 'ALLY'` to target either `actorUnitId` (self) or any living same-faction ally within `range`.
  - `modifiers.ts` (`getEffectiveAbility`) already filters by `targetDamageTypes: ['PHYSICAL']`, overrides `damageType` and `defenseTarget` **without** touching `attackModifierAttribute` or `damageProfile.modifierAttribute` (so a `Focus 0` Warrior still attacks with Finesse/Force!), and upgrades dice via `diceStep: 1`.
  - `turnClock.ts` (`endActiveTurn`) only ticks `abilityModifiers` on the **currently ending unit** (`activeCombatUnit`), so an ally tempered on the Weapon Master's turn retains `Aether Temper` until they consume it or finish *their own* next turn.
- **Alternative Considered**: Modeling `Aether Temper` as a new `ConditionType` in `CONDITION_REGISTRY`. Rejected because `AbilityModifier` already powers UI `✦` action-bar indicators, provenance-colored stat strip pills, and tooltip attributions (`Active Augments`) out of the box—meaning a tempered ally immediately sees their physical skills light up as `MAGICAL` / `RESOLVE` / upgraded die on their action bar!

### 3. Declarative Cross-Turn Distinct-Ability Cycle Passives (`PassiveTrait.abilityCycle`)
- **Choice**: Extend `PassiveTrait` (`src/core/types/passive.ts`) with generic, class-agnostic cycle types reusable across future rotation classes (`Dancer`, `Bard`, `Red Mage`, `Adventurer`):
  ```ts
  export interface CycleClimaxReward {
    readonly initiativeBoost?: number;
    readonly statModifiers?: Partial<Record<'armor' | 'ward' | 'speed' | 'move' | 'evasion' | 'resolve' | 'attackRoll', number>>;
    readonly durationTurns?: number;
    readonly shout?: string;
  }

  export interface DistinctAbilityCycleEffect {
    readonly cycleLength: number;
    readonly eligibleFilter: 'ATTACK' | 'SPELL' | 'ANY_ABILITY';
    readonly advanceOn: 'GRAZE_OR_BETTER' | 'SOLID_OR_CRIT' | 'ANY';
    readonly breakOnRepeat: boolean;
    readonly attackRollByStep: readonly number[];
    readonly flatDamageByStep: readonly number[];
    readonly badgeLabel?: string;
    readonly climax: CycleClimaxReward;
  }
  ```
- **State & Persistence**:
  - Add optional `abilityCycleIds?: string[]` on `CombatUnit` (`src/core/combat/types.ts`). Unlike `consecutiveHitsByTargetThisTurn`, it is **not** cleared in `endActiveTurn` (it persists across turns until climax reset or repeat break) and is preserved by `stateSerializer.ts`.
- **Evaluation Contract (pure helpers in `src/core/combat/passives.ts`)**:
  - **Eligibility check**: `isAbilityCycleEligible(ability, filter)` evaluates `'ATTACK'` as `ability.damageType !== 'NONE' && ability.defenseTarget !== 'NONE'` (so `Move`, `Wait`, `Aether Temper`, `Bastion Plant`, `Smoke Veil`, etc. never advance or break an `'ATTACK'` cycle), `'SPELL'` as `ability.damageType === 'MAGICAL' || ability.archetypeTag === 'MAGE'`, and `'ANY_ABILITY'` as any non-Move ability.
  - **Pre-roll evaluation (`evaluateAbilityCycleBonus(actorCu, ability)`)**:
    - Reads `used = actorCu.abilityCycleIds ?? []`.
    - If `used.includes(ability.id)` and `breakOnRepeat`: returns `{ isRepeatBreak: true, stepNumber: 0, attackRollBonus: 0, flatDamageBonus: 0, willTriggerClimax: false }`.
    - Otherwise `stepIndex = Math.min(used.length, cycleLength - 1)`: returns `{ isRepeatBreak: false, stepNumber: stepIndex + 1, attackRollBonus: attackRollByStep[stepIndex] ?? 0, flatDamageBonus: flatDamageByStep[stepIndex] ?? 0, willTriggerClimax: stepIndex + 1 >= cycleLength }`.
    - Wired into `attackRoll.ts` (adding an `AttackModifierComponent` labeled `${passive.name} (2/3)` or `${passive.name} (3/3)`), `damageEngine.ts` (adding `flatDamageBonus` before mitigation on hit/graze), and `targetPreview.ts` (projecting bonuses and surfacing `isRepeatBreak` warning).
  - **Post-resolution update (`applyAbilityCyclePostAction(actorCu, ability, hitOutcome, anyTargetConnected)`)**:
    - Computes `didConnect`: for `'GRAZE_OR_BETTER'`, `hitOutcome === 'GRAZE' || hitOutcome === 'SOLID_HIT' || hitOutcome === 'CRITICAL_HIT' || anyTargetConnected`.
    - For multi-strike abilities (`strikeCount > 1`), updates **once per ability execution** using the aggregate best `hitOutcome` (not per individual strike).
    - **Repeat (`used.includes(ability.id)`)**: resets `abilityCycleIds` to `didConnect ? [ability.id] : []`.
    - **Distinct + Miss (`!didConnect`)**: leaves `abilityCycleIds` untouched.
    - **Distinct + Connect**: appends `ability.id`; if `next.length >= cycleLength`, emits `CTB_DELTA` (`+25` Initiative, `label: 'TEMPO SURGE!'`) and `STAT_MODIFIER` (`+1 Armor, +1 Ward`, `durationTurns: 1`) on `actorCu`, logs structured `INITIATIVE` + `MODIFIER` outcomes, and resets `abilityCycleIds = []`.
- **Alternative Considered**: Tracking the cycle as a `ConditionType` or naming the schema `WeaponCycleEffect`. Rejected because it is attacker-scoped passive state carrying a list of used ability IDs (matching `zeroedInStacks` and `consecutiveHitsByTargetThisTurn`), and generic naming cleanly supports future non-weapon rotation classes.

### 4. Combat HUD Cycle Badges & Tooltips
- **Choice**: Mirror `Zeroed In`'s shared badge architecture (`formatZeroedInBadge` in `src/ui/common/conditionBadges.ts`):
  - Add `formatAbilityCycleBadge(abilityIds: readonly string[], passive: PassiveTrait)` resolving human-readable ability names via the ability catalog (`ALL_ABILITIES_BY_ID`) to produce:
    - Compact label using `badgeLabel ?? passive.name`: `Arsenal 1/3` / `Arsenal 2/3` (e.g. `⚔️ Arsenal 2/3`).
    - Rich hover tooltip: `Fluid Arsenal (2/3) — Used: Bill-Hook & Cleave, Feinting Dirk. Next distinct attack: +2 Attack Roll, +2 Damage, and Tempo Surge (+25 Initiative, +1 Armor, +1 Ward).`
  - Surface via `getUnitStatusBadges` (`HexGridSvg.tsx` standee bubbles, `UnitCard.tsx`), `UnitStatusCard.tsx` (active/hovered buff pills), and `ActionBar.tsx` (passive chip counter + ready highlight when at `2/3`).
  - Include `abilityCycleBreakWarning` in `TargetPreview` so hovering a repeated attack on an enemy clearly notes that it will break `Fluid Arsenal`.

### 5. Package Configuration, AI Heuristics & Benchmarks
- **Package (`src/data/packages/weaponMaster.ts`)**:
  - `classId: 'weapon-master'`, `className: 'Weapon Master'`, `shortCode: 'WPM'`, `aiProfile: 'BRAWLER'`.
  - `badgePalette: { primary: '#7f1d1d', border: '#34d399' }` (Deep Arsenal Crimson / Emerald Harness Trim — distinct from Berserker, Dragoon, Pugilist, Shieldbearer, and Philanderer).
  - `defaultResonantLoadout: { wildcardAbilityIds: ['shield_bash', 'throw_dart'], wildcardPassiveIds: ['momentum'] }` (all Novice starter pool, 100% legal, giving Weapon Master 4 distinct physical attacks across Ranges `1–3` plus Momentum gap-closing Advantage).
  - `hasPixelTokens: false` (procedural vector fallback until `06_human` pixel sprites are authored).
  - Authored `Ability.description` strings remain pure number-free thematic flavor prose per `composable-abilities` spec.
- **AI Heuristics (`src/core/ai/decisionEngine.ts`, `src/core/ai/heuristics.ts`)**:
  - Add `abilityCycle` evaluation to attack scoring: include live `attackRollBonus` / `flatDamageBonus` in expected damage, add progression bonus (`+4` for opening `0->1`, `+8` for `1->2`, `+16` for popping the climax at `2->3`), and apply a repeat-break penalty (`-14` when at `1/3`, `-24` when at `2/3`) unless the attack is a lethal KO.
  - Respect `minDistance` / `maxDistance` when scoring secondary `PULL` and `CLEAVE` effects on `Bill-Hook & Cleave`.
  - Score `Aether Temper` (`ALLY` `PRIME_MODIFIER` with `targetDamageTypes: ['PHYSICAL']`): evaluate candidate targets (self when `remainingAp >= 2` and a physical attack can reach a foe, plus living physical allies within Range `2` who don't already have `aether_temper` and have a visible foe within reach), awarding high utility when the best target foe has `effectiveArmor > effectiveWard` (scaling with `armor - ward` delta plus die-step gain) and zero utility when `effectiveWard >= effectiveArmor + 2`.
- **Benchmarks (`src/benchmarks/`)**:
  - Squad benchmarks (`squadSimulation.ts`) already auto-equip `defaultResonantLoadout` (`shield_bash`, `throw_dart`, `momentum`).
  - For 1v1 benchmarks (`crossClassMatchups.ts` / `tierPeerBenchmarks.test.ts`), add optional `benchmarkWildcardAbilityIds` on `ClassMatchupProfile` (set to `['strike']` for `weapon-master` only) so 1v1 peer matchups test Weapon Master's 3-weapon `Fluid Arsenal` loop using a basic Novice starter attack without distorting pure-kit classes or inventing test-only cloned abilities.

## Risks / Trade-offs

- **[Risk] Two-unit squad synergy (`Aether Temper` cast on a teammate Pugilist)** -> In 3v3/6v6 squad play, a Weapon Master can cast `Aether Temper` (`ALLY`, Range `2`) onto a separate teammate Pugilist, upgrading that teammate's `Flurry of Blows` from `3x 1d4 + Force` Physical to `3x 1d6 + Force` Magical vs Resolve (`+3` avg raw damage + Armor bypass) at the cost of the Weapon Master's `1 AP` + `oncePerTurn: true` and Range `2` positioning. Confirm in `sim:benchmarks` squad results that this team synergy stays fun and balanced.
- **[Risk] `pyramidEncounter.test.ts` assumes `weapon-master` is unauthored** -> Inspect and update `pyramidEncounter.test.ts` so tri-hybrid unauthored-fallback tests still cover an unauthored tri-hybrid (`bard`) while asserting that `weapon-master` now resolves its real authored Level 5 `ClassPackage`.
- **[Risk] `packages.test.ts` / `tokenAssets.test.ts` pixel token assertions** -> Follow the exact `C5.1` pattern (`hasPixelTokens: false` allowed for newly authored classes using procedural vector fallback cleanly).
- **[Risk] `Fluid Arsenal` repeat-break AI loops** -> With `defaultResonantLoadout: ['shield_bash', 'throw_dart']`, the AI has 4 distinct attacks across Ranges 1–3; combined with the repeat-break penalty, Weapon Master AI naturally cycles `Throw Dart / Feinting Dirk -> Bill-Hook -> Shield Bash` without getting trapped repeating a single attack.
