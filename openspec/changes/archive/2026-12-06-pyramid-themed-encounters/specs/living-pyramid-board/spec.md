# Spec Delta

## MODIFIED Requirements

### Requirement: Deterministic Triangle Staging and Per-Triangle Seeding
The system SHALL provide a pure campaign transition that stages a specified triangle class identifier on `pyramidBoard.stagedTriangleId` only when that triangle is currently open and reachable for the company roster (inside the company frontier and below `3★`). Staging a triangle SHALL generate `currentEncounter` deterministically from the campaign's current seed, current stage, and the selected triangle's class identifier using the class-themed Living Pyramid encounter generator anchored to that triangle's class and `(Force, Finesse, Focus)` discipline recipe, so that re-staging the same triangle within the same stage yields identical enemy contenders and arena topography, while staging a different triangle yields a distinct class-themed encounter. Attempting to stage an unknown, Beyond Reach, or `3★` locked triangle SHALL be rejected with an error.

#### Scenario: Staging a reachable triangle deterministically
- **WHEN** a player stages `warrior`, then stages `wizard`, and then re-stages `warrior` during Stage 1
- **THEN** `pyramidBoard.stagedTriangleId` updates each time, `warrior` stages a Fighter-themed encounter led by a `Warrior`, `wizard` stages a Mage-themed encounter led by a `Wizard`, and re-staging `warrior` reproduces the exact same enemy roster, arena biome, and tile overrides as the first staging of `warrior`

#### Scenario: Rejecting an unreachable or locked triangle
- **WHEN** staging is requested for a triangle outside the company's open frontier (such as `knight` for an all-Novice company) or for a triangle already locked at `3★`
- **THEN** the staging transition rejects the request with a validation error and does not mutate the board state
