# Spec Delta

## ADDED Requirements

### Requirement: Board Rival Intent and Lockout Queries
The system SHALL expose pure board query helpers that return all Rival Company IDs targeting a given triangle in the current round and identify whether a triangle is locked out by a 2-rival Rival-vs-Rival bout (`>= 2` active intents on that triangle).

#### Scenario: Querying single-rival, locked, and uncontested triangles
- **WHEN** `pyramidBoard.rivalIntents` assigns `'rival-1'` and `'rival-2'` to `warrior`, `'rival-3'` to `wizard`, and no rival to `thief`
- **THEN** querying intents for `warrior` returns `['rival-1', 'rival-2']` and reports it as rival-locked
- **AND** querying intents for `wizard` returns `['rival-3']` and reports it as not rival-locked
- **AND** querying intents for `thief` returns `[]` and reports it as not rival-locked

## MODIFIED Requirements

### Requirement: Living Pyramid Board State Initialization and Claim History
The system SHALL represent Living Pyramid board progress as an immutable state containing per-triangle ordered star-claim histories (`claims` of 0 to 3 entries, each recording `starRank` `1 | 2 | 3`, `ownerId`, and `round`) for all 100 catalog classes, a required `stagedTriangleId` (`string | null`) field, and per-round `rivalIntents` (`readonly RivalRoundIntent[]`, mapping each Rival Company to its current-round `triangleId` or `null`), initialized on every newly created campaign. Each triangle's current Star Rank (`0 | 1 | 2 | 3`), current owner (`string | null`), and whether a given company has previously cleared it SHALL be derived directly from its ordered `claims` history.

#### Scenario: Creating an initial Living Pyramid board
- **WHEN** a new campaign is created
- **THEN** `campaign.pyramidBoard` is initialized with all 100 catalog class IDs set to `{ claims: [] }` (deriving Star Rank `0` and owner `null`), `stagedTriangleId` set to `null`, and `rivalIntents` populated deterministically for all 3 drafted Rival Companies

#### Scenario: Deriving Star Rank, current owner, and prior clearers from claim history
- **WHEN** a triangle has ordered claims `[{ starRank: 1, ownerId: 'player', round: 1 }, { starRank: 2, ownerId: 'rival-1', round: 4 }]`
- **THEN** its derived Star Rank is `2`, its derived current owner is `'rival-1'`, and prior-clear queries report `true` for both `'player'` and `'rival-1'` and `false` for `'rival-2'`

### Requirement: Deterministic Triangle Staging and Per-Triangle Seeding
The system SHALL provide a pure campaign transition that stages a specified triangle class identifier on `pyramidBoard.stagedTriangleId` only when that triangle is currently open and reachable for the company roster (inside the company frontier, below `3★`, and not locked by a Rival-vs-Rival bout for the current round). Staging a triangle SHALL derive `challengeStarRank` as `currentStarRank + 1` (`1 | 2 | 3`) and generate `currentEncounter` deterministically from the campaign's current seed, current stage, the selected triangle's class identifier, and `challengeStarRank` using the class-themed Living Pyramid encounter generator anchored to that triangle's class and `(Force, Finesse, Focus)` discipline recipe, so that re-staging the same triangle within the same stage yields identical enemy contenders, Star Rank context, and arena topography, while staging a different triangle yields a distinct class-themed encounter. Attempting to stage an unknown, Beyond Reach, `3★` locked, or Rival-vs-Rival locked triangle SHALL be rejected with an error.

#### Scenario: Staging a reachable triangle deterministically
- **WHEN** a player stages `warrior`, then stages `wizard`, and then re-stages `warrior` during Stage 1 (when neither is rival-locked)
- **THEN** `pyramidBoard.stagedTriangleId` updates each time, `warrior` stages a `1★` Fighter-themed encounter led by a `Warrior` with `pyramidContext` `{ triangleId: 'warrior', starRank: 1 }`, `wizard` stages a `1★` Mage-themed encounter led by a `Wizard`, and re-staging `warrior` reproduces the exact same enemy roster, arena biome, and tile overrides as the first staging of `warrior`

#### Scenario: Staging an already-kindled or radiant triangle targets the next Star Rank
- **WHEN** a player stages `warrior` while `warrior` currently holds `1★` Kindled (and later while it holds `2★` Radiant)
- **THEN** `currentEncounter` is generated at `challengeStarRank: 2` (`pyramidContext.starRank === 2`) on the `1★` ground and `challengeStarRank: 3` (`pyramidContext.starRank === 3`) on the `2★` ground with escalated enemy threat budgets

#### Scenario: Rejecting an unreachable or locked triangle
- **WHEN** staging is requested for a triangle outside the company's open frontier (such as `knight` for an all-Novice company with no clears), for a triangle already locked at `3★`, or for a triangle currently locked by 2 clashing Rival Companies
- **THEN** the staging transition rejects the request with a validation error and does not mutate the board state
