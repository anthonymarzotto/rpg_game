# combat-conditions Specification Delta

## ADDED Requirements

### Requirement: Staggered Condition and Turn-Start AP Delta
`ConditionDefinition` SHALL support an optional declarative `turnStartApDelta` number evaluated during turn-start AP granting in `turnClock.ts` (clamped to a minimum of `0` AP). The system SHALL register `'STAGGERED'` in `ConditionType` and `CONDITION_REGISTRY` with `tickTiming: 'TURN_START'`, `stackingPolicy: 'REFRESH_DURATION'`, `purgeableByCleanse: true`, `turnStartApDelta: -1`, and centralized presentation metadata.

#### Scenario: Staggered unit starts turn with 2 AP and clears condition
- **WHEN** a unit afflicted with `STAGGERED` (`durationTurns: 1`) begins its combat turn
- **THEN** `advanceTurnClock` applies `turnStartApDelta: -1` so the unit starts with `2 AP` instead of `3 AP` (emitting an `AP_DELTA` event)
- **THEN** `STAGGERED` decrements at `TURN_START` and is removed so the unit receives full `3 AP` on its following turn

#### Scenario: Repeated Stagger applications refresh rather than stacking AP loss
- **WHEN** a unit already afflicted with `STAGGERED` receives another application of `STAGGERED` before its next turn
- **THEN** the condition refreshes its duration without duplicating entries and reduces next-turn starting AP by only `1` (`2 AP` remaining)

#### Scenario: Cleanse purges Staggered before the unit's turn
- **WHEN** an ally executes `Absolution` or a `Purifying Shard`-augmented support ability targeting a `STAGGERED` ally before that ally's turn begins
- **THEN** `STAGGERED` is purged by `CLEANSE` and the ally begins its next turn with full `3 AP`
