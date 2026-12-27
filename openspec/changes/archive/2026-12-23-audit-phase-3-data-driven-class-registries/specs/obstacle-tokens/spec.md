# Spec Delta

## MODIFIED Requirements

### Requirement: Obstacle Token Asset Resolution
The system SHALL resolve obstacle token asset URLs through a data-driven obstacle art registry mapping obstacle types/aliases to asset set directories and rotation filenames, supporting Vite `BASE_URL` normalization and returning `null` for unmapped obstacle types.

#### Scenario: Resolving ruins token sprite path
- **WHEN** the system resolves the asset path for an obstacle with type `ruins` and rotation `north-west`
- **THEN** it looks up `ruins` in the obstacle art registry and returns the asset URL pointing to `${BASE_URL}assets/objects/ruins/rotations/north-west.png`

#### Scenario: Fallback for unmapped obstacle types
- **WHEN** the system resolves an asset path for an obstacle type absent from the obstacle art registry
- **THEN** it returns `null`, enabling procedural vector fallback rendering

#### Scenario: Adding a new obstacle art set via registry entry
- **WHEN** a new obstacle set (such as `boulders`) is registered in the obstacle art registry
- **THEN** `resolveObstacleAssetPath` and `getObstacleTokenUrls` resolve and preload its 8 rotation URLs without editing conditional branches
