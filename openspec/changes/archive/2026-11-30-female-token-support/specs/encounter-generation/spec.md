# Spec Delta

## ADDED Requirements

### Requirement: Procedural Enemy Gender Assignment
The encounter generation system SHALL deterministically assign `'male'` or `'female'` gender with equal 50/50 probability to every procedurally generated enemy combatant across all classes and tiers when an RNG is supplied, defaulting to `'male'` when no RNG is provided.

#### Scenario: Deterministic mixed enemy genders across encounters
- **WHEN** enemy units are created via `createEnemyUnit` or `assembleEnemySquad` with a seeded PRNG
- **THEN** each enemy unit is deterministically assigned `'male'` or `'female'` with a 50/50 distribution across seeds
- **AND** regenerating an encounter with the same stage and seed reproduces identical enemy genders

#### Scenario: Backward-compatible default when RNG is omitted
- **WHEN** `createEnemyUnit` is called without an RNG function
- **THEN** the created enemy unit defaults to `gender: 'male'`
