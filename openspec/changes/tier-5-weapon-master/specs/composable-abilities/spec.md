# Spec Delta

## ADDED Requirements

### Requirement: Distance-Gated Ability Effects
`AbilityEffect` SHALL support optional `minDistance?: number` and `maxDistance?: number` bounds evaluated against actor-to-target hex distance at resolution time (complementing ability-level `Ability.minRange` deadzones), and `CLEAVE` SHALL honor an explicit `effect.damageProfile` when provided. Out-of-band effects SHALL be skipped during resolution and preview, and the formatter SHALL render range-gate labels.

#### Scenario: Distance-gated effects dispatch exclusively in their declared range band
- **WHEN** an ability declares a `CLEAVE` effect with `maxDistance: 1` and explicit unscaled `1d4` `damageProfile`, plus a `PULL` effect with `minDistance: 2`
- **THEN** resolving the ability at distance `1` executes the unscaled `1d4` `CLEAVE` and skips `PULL`
- **THEN** resolving the ability at distance `2` or greater executes `PULL` and skips `CLEAVE`

#### Scenario: Ability formatter renders distance-gated clauses clearly
- **WHEN** the deterministic ability formatter formats effects declaring `maxDistance: 1` or `minDistance: 2`
- **THEN** generated effect clauses annotate their distance condition (e.g. `At Range 1` / `At Range 2+`) without exposing raw enum fields

### Requirement: Target-Scoped Primer Modifiers
`PRIME_MODIFIER` effect resolution SHALL honor `effect.targetScope`: `'SELF'` (default) applies the primed `AbilityModifier` to the acting unit, while `'TARGET'` applies it to the targeted unit (self or ally). Target-scoped primers with `expiresAtTurnEnd: true` SHALL remain active on an allied recipient until consumed or until the recipient's own turn ends.

#### Scenario: Ally-targeted PRIME_MODIFIER attaches modifier to recipient unit
- **WHEN** an actor executes an `ALLY`-targeted ability whose `PRIME_MODIFIER` effect declares `targetScope: 'TARGET'` against an allied unit
- **THEN** the engine emits `ABILITY_MODIFIER_APPLIED` targeting `targetCu.unit.id` rather than `actorCu.unit.id`
- **THEN** ending the actor's turn does not expire the modifier on the ally, and ending the ally's turn (or consuming it on a matching ability) clears it

#### Scenario: Self-targeted PRIME_MODIFIER preserves existing caster behavior
- **WHEN** an actor executes a `SELF` or `ALLY` ability with `PRIME_MODIFIER` targeting themselves (or omitting `targetScope`)
- **THEN** the primed `AbilityModifier` is applied to `actorCu.unit.id` and expires at the end of the actor's turn if unconsumed

### Requirement: Declarative Cross-Turn Distinct-Ability Cycle Passives
`PassiveTrait` SHALL support an optional declarative `abilityCycle` configuration (`cycleLength`, `eligibleFilter`, `advanceOn`, `breakOnRepeat`, `attackRollByStep`, `flatDamageByStep`, and `climax` reward). `CombatUnit` SHALL persist `abilityCycleIds?: string[]` across turns (serialized in combat state snapshots), evaluating step bonuses on eligible abilities and triggering climax events and reset upon completing `cycleLength` distinct qualifying uses.

#### Scenario: Distinct eligible attacks escalate step bonuses and pop climax
- **WHEN** a combat unit with an `abilityCycle` passive (`eligibleFilter: 'ATTACK'`) executes distinct contested attacks (`damageType !== 'NONE'` and `defenseTarget !== 'NONE'`) across one or more turns
- **THEN** each new step applies its configured `attackRollByStep` and `flatDamageByStep` bonuses in `attackRoll`, `damageEngine`, and `targetPreview`
- **THEN** connecting (`advanceOn: 'GRAZE_OR_BETTER'`) on the final step emits the configured climax `CTB_DELTA` and `STAT_MODIFIER` events and resets `abilityCycleIds` to `[]`

#### Scenario: Repeat breaks cycle while ineligible actions and distinct misses preserve state
- **WHEN** a unit with an `abilityCycle` passive (`breakOnRepeat: true`, `advanceOn: 'GRAZE_OR_BETTER'`) repeats an ability ID already stored in `abilityCycleIds`
- **THEN** the repeated ability receives no cycle bonus and resets `abilityCycleIds` to `[ability.id]` on connect or `[]` on miss
- **WHEN** the unit executes an ineligible utility or misses with a distinct eligible ability ID
- **THEN** `abilityCycleIds` remains unchanged
