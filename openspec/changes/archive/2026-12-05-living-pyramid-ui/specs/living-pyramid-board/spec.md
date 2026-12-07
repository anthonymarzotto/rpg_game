# Living Pyramid Board Specification Delta

## ADDED Requirements

### Requirement: Deterministic Triangle Staging and Per-Triangle Seeding
The system SHALL provide a pure campaign transition that stages a specified triangle class identifier on `pyramidBoard.stagedTriangleId` only when that triangle is currently open and reachable for the company roster (inside the company frontier and below `3★`). Staging a triangle SHALL generate `currentEncounter` deterministically from the campaign's current seed, current stage, and the selected triangle's class identifier so that re-staging the same triangle within the same stage yields identical enemy contenders and arena topography, while staging a different triangle yields a distinct deterministic encounter. Attempting to stage an unknown, Beyond Reach, or `3★` locked triangle SHALL be rejected with an error.

#### Scenario: Staging a reachable triangle deterministically
- **WHEN** a player stages `warrior`, then stages `wizard`, and then re-stages `warrior` during the same stage
- **THEN** `pyramidBoard.stagedTriangleId` updates each time, `warrior` and `wizard` produce distinct encounters, and re-staging `warrior` reproduces the exact same enemy roster, arena biome, and tile overrides as the first staging of `warrior`

#### Scenario: Rejecting an unreachable or locked triangle
- **WHEN** staging is requested for a triangle outside the company's open frontier (such as `knight` for an all-Novice company) or for a triangle already locked at `3★`
- **THEN** the staging transition rejects the request with a validation error and does not mutate the board state

### Requirement: Basic First-Star Claim Recording on Victory
Upon resolving a victorious bout when `pyramidBoard.stagedTriangleId` references a `0★` Dormant triangle (`claims.length === 0`), the system SHALL append a `1★` player claim (`{ starRank: 1, ownerId: 'player', round: currentStage }`) to that triangle's claim history and clear `stagedTriangleId` to `null`. If the staged triangle already holds `1★` or higher, victory SHALL preserve its existing claim history unchanged (reserving `2★`/`3★` escalation for a subsequent phase) while clearing `stagedTriangleId` to `null`.

#### Scenario: Kindling a Dormant triangle on victory
- **WHEN** the player wins a bout staged on a `0★` Dormant `warrior` triangle during stage 1
- **THEN** `pyramidBoard.tiles['warrior'].claims` contains `[{ starRank: 1, ownerId: 'player', round: 1 }]` (deriving Star Rank `1` and owner `'player'`) and `pyramidBoard.stagedTriangleId` resets to `null`

#### Scenario: Winning on an already-kindled triangle preserves claim rank
- **WHEN** the player wins a bout staged on a `warrior` triangle that already has a `1★` claim
- **THEN** `pyramidBoard.tiles['warrior'].claims` retains its existing `1★` claim without escalating to `2★`, and `pyramidBoard.stagedTriangleId` resets to `null`
