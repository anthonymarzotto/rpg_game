# composable-abilities Specification Delta

## ADDED Requirements

### Requirement: Generic Multi-Strike Attack Resolution
`Ability` SHALL support an optional `strikeCount?: number` property (defaulting to `1`). When `strikeCount > 1`, `resolvePrimaryAttackPhase` SHALL execute up to `strikeCount` sequential independent attack and primary damage checks against the target, stopping early if the target reaches `0 HP`, recording per-strike `DiceRollBreakdown` entries on `AttackResolution`, and emitting one unified `ATTACK` combat log entry with nested per-strike details.

#### Scenario: Multi-strike ability runs independent rolls and short-circuits on defeat
- **WHEN** an actor executes an ability with `strikeCount: 3` against a living target
- **THEN** each strike rolls its own d20 attack check, evaluates live modifiers/passives, rolls damage on hit/graze, and appends its breakdown to `AttackResolution.strikeBreakdowns`
- **THEN** if strike 2 defeats the target (`currentHp <= 0`), strike 3 is not executed and `strikeBreakdowns` contains exactly 2 entries

#### Scenario: Unified combat log entry and target preview for multi-strike abilities
- **WHEN** a multi-strike ability is previewed or executed
- **THEN** `targetPreview` projects multi-strike expected damage and hit odds, and `CombatLogPanel` renders a single `ATTACK` card containing inspectable per-strike roll/damage rows and aggregate damage

### Requirement: Walkable Tactical Movement Effect (WALKABLE_STEP)
`AbilityEffectType` SHALL support `'WALKABLE_STEP'` (registered in `EFFECT_METADATA` with `deliversTargetEffects: false`). Abilities containing `WALKABLE_STEP` SHALL compute valid target hexes via standard walkable BFS traversal capped at `effectiveAbility.range` (clamped to `1` when `BLINDED`, unaffected by ranged high-ground vantage), honoring obstacles, elevation climb limits, Rough Terrain cost, Bastion ZOC halt rules, and concealed-unit bump detection.

#### Scenario: Walkable step traverses open terrain without phasing through obstacles
- **WHEN** a unit targets an open hex within `effectiveAbility.range` using an ability with `WALKABLE_STEP`
- **THEN** validation accepts the hex only if a legal walkable path within the movement budget exists, rejecting tiles blocked by walls, impassable cliffs, or excessive Rough Terrain cost

#### Scenario: Walkable step bumps concealed opposing Stealth unit along path
- **WHEN** a `WALKABLE_STEP` path enters or passes adjacent to a concealed opposing `STEALTH` unit
- **THEN** front-arc detection or occupancy bump reveals the `STEALTH` unit and halts movement prior to overlapping, while still resolving unconditional (`ALWAYS`) self-buff effects on the ability

### Requirement: Declarative Consecutive-Hit Combo Passives
`PassiveTrait` SHALL support an optional declarative `consecutiveHitCombo` configuration specifying `meleeOnly`, `damageTypeFilter`, `requireSolidHitOrCrit`, `maxStacks`, `attackRollPerStack`, optional `flatDamagePerStack`, and optional `thresholdCondition` (`atHits`, `conditionType`, `durationTurns`). `CombatUnit` SHALL track per-turn landed hits per target ID and reset that tracker on `endActiveTurn`.

#### Scenario: Consecutive hit combo escalates attack rolls and triggers threshold condition
- **WHEN** a unit with a `consecutiveHitCombo` passive lands qualifying hits on the same target within one turn
- **THEN** subsequent qualifying attacks against that target receive `stacks * attackRollPerStack` (capped at `maxStacks`) in both `attackRoll` resolution and `targetPreview`
- **THEN** when landed hits on that target reach `thresholdCondition.atHits`, the declared condition is applied to the target via standard condition events

### Requirement: Multi-Strike Augment Shard Application Policy
When resolving a multi-strike ability (`strikeCount > 1`) augmented by Astral Augment Shards, `diceStep` (`Starlight Lens`) and `attackRoll` (`Momentum Shard`) patches SHALL apply to every strike; `flatDamage` (`Force Shard`, `Momentum Shard`) and extra `diceCount` (`Fury Shard`) patches SHALL apply once on the first connecting strike; and appended `ON_RESOLVE` / `POST_ACTION` effects SHALL resolve once post-flurry against the aggregate best hit outcome.

#### Scenario: Force and Fury shards apply once on first connecting strike of a multi-strike ability
- **WHEN** `Flurry of Blows` is socketed with `Force Shard` (`+2` flat damage) or `Fury Shard` (`+1` die) and strike 1 misses while strikes 2 and 3 score Solid Hits
- **THEN** strike 2 receives the `+2` flat damage or `+1` bonus die once, and strike 3 resolves with base dice only

#### Scenario: Appended displacement and status shards resolve once after all strikes finish
- **WHEN** `Flurry of Blows` is socketed with `Impact Shard` (`KNOCKBACK 1`) or `Knockout Shard` (`STAGGERED` on `CRIT_ONLY`)
- **THEN** all 3 melee strikes resolve before `Impact Shard` knocks the target back once (provided at least one strike was Solid Hit or Crit), and `Knockout Shard` triggers once post-flurry if any strike was a Critical Hit
