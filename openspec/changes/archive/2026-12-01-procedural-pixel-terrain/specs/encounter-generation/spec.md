# Encounter Generation Delta Specification

## ADDED Requirements

### Requirement: Deterministic Biome Assignment
The encounter generation system SHALL deterministically select one of the 4 playable combat biomes (`meadow`, `volcanic`, `desert`, `glacier`) from the encounter PRNG when generating a stage encounter, require `biome` on `EncounterDefinition`, and propagate it into the constructed arena and serialized trial state. Legacy serialized trial payloads or saved campaign encounters that predate `biome` SHALL default to `meadow` during deserialization/hydration. Obstacle tiles SHALL remain represented by `isWalkable: false` and obstacle labels (such as `RUINS`) without storing obstacle markers in `terrainType`. Phase 1 biome assignment SHALL NOT spawn water or lava gameplay tiles or alter obstacle placement and traversability guarantees.

#### Scenario: Deterministic biome roll across encounter seeds
- **WHEN** `generateStageEncounter` is invoked twice with the same stage index and seed
- **THEN** both generated encounters receive the exact same biome from `['meadow', 'volcanic', 'desert', 'glacier']`

#### Scenario: Varied biome distribution across distinct seeds
- **WHEN** `generateStageEncounter` is invoked across multiple distinct seeds
- **THEN** all 4 playable biomes (`meadow`, `volcanic`, `desert`, `glacier`) are eligible to be selected, including `volcanic` rendered as rocky highlands without lava tiles

#### Scenario: Legacy serialized payload fallback
- **WHEN** a legacy serialized trial payload or saved encounter without a `biome` field is deserialized
- **THEN** the reconstructed arena defaults cleanly to the `meadow` biome without breaking loading

#### Scenario: Biome preserved across trial state serialization
- **WHEN** an active `CombatState` in a non-default biome (such as `desert` or `volcanic`) is serialized and deserialized
- **THEN** the reconstructed arena retains the original biome metadata
