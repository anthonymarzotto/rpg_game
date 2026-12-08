# Spec Delta: Living Pyramid Board

## ADDED Requirements

### Requirement: Escalating Star Rank Claim Recording and Complete 3-Star Lockout
The system SHALL expose the next challenge Star Rank (`1 | 2 | 3`, or `null` when locked at `3★`) for any Living Pyramid triangle as `currentStarRank + 1` whenever `currentStarRank < 3`. Upon resolving a victorious bout on a staged or targeted triangle below `3★`, the system SHALL append an escalating claim `{ starRank: currentStarRank + 1, ownerId, round }` to that triangle's ordered `claims` history (escalating `0★ -> 1★ -> 2★ -> 3★` identically whether upgrading a company's own triangle or flipping and upgrading another company's triangle) and clear `stagedTriangleId` to `null`. Once a triangle holds 3 recorded claims (`3★` Ascendant Sanctuary), its ownership SHALL be permanently locked, subsequent claim attempts SHALL be rejected without mutating `claims`, and the triangle SHALL remain excluded from open reachable grounds for the rest of the Conjunction.

#### Scenario: Escalating a triangle from 0★ through 3★ Ascendant Sanctuary
- **WHEN** the player wins staged bouts on `warrior` during Trial 1 (`0★`), Trial 4 (`1★`), and Trial 7 (`2★`)
- **THEN** `pyramidBoard.tiles['warrior'].claims` records `[{ starRank: 1, ownerId: 'player', round: 1 }, { starRank: 2, ownerId: 'player', round: 4 }, { starRank: 3, ownerId: 'player', round: 7 }]`
- **AND** after Trial 7, `warrior` has derived Star Rank `3`, next challenge rank `null`, and is excluded from open reachable triangles while `stagedTriangleId` resets to `null`

#### Scenario: Flipping and upgrading a rival-held triangle atomically
- **WHEN** a `1★` triangle held by `'rival-1'` (`[{ starRank: 1, ownerId: 'rival-1', round: 2 }]`) is won by `'player'` on Trial 5
- **THEN** the triangle appends `{ starRank: 2, ownerId: 'player', round: 5 }`, deriving Star Rank `2`, current owner `'player'`, and prior-clear status `true` for both `'rival-1'` and `'player'`

#### Scenario: Rejecting additional claims on a 3★ Ascendant Sanctuary
- **WHEN** a claim recording is attempted on a triangle that already has 3 recorded claims (`3★` Ascendant Sanctuary)
- **THEN** the triangle's 3-claim history and owner remain unchanged and no 4th claim is appended

## MODIFIED Requirements

### Requirement: Additive Company-Wide Reachability Engine
The system SHALL compute a company's Living Pyramid frontier strictly additively as the union of:
1. The permanent Novice origin (always opening the three foundational corners `warrior`, `thief`, and `wizard`),
2. All permanently unlocked classes in `unit.progression.constellation` across the entire company roster (ignoring equipped `activeClassId` and regardless of whether a unit is staged or rested) plus all of their physical shared-edge neighbors, and
3. All triangles that the specified company has ever cleared (`hasCompanyClearedTile(tile, ownerId)`, defaulting to `'player'`) plus all of their physical shared-edge neighbors.

#### Scenario: All-Novice starting company reach
- **WHEN** evaluating reachability for a company whose roster consists only of Level-0 Novices with empty constellations on a fresh board
- **THEN** the company's reachable triangles are exactly `warrior`, `thief`, and `wizard`

#### Scenario: Permanent Novice origin after all units ascend
- **WHEN** all units on a company roster have ascended to `warrior` (leaving zero Level-0 Novices on the roster)
- **THEN** `thief` and `wizard` remain reachable alongside `warrior` and its edge-neighbor `knight` because no Wayfarer ever loses the Novice origin

#### Scenario: Constellation-driven reach across rested and active roster units
- **WHEN** a rested unit in Campfire Commons has unlocked `knight` in its constellation while actively equipping `warrior`, and no staged unit has unlocked `knight`
- **THEN** `knight` and its touching edge-neighbors (`warrior`, `cavalier`, and `berserker`) are included in the company's frontier and reachable triangles

#### Scenario: Reachability ignores equipped active class changes
- **WHEN** a unit with `['warrior', 'knight']` in its constellation switches its equipped `activeClassId` between `warrior` and `knight`
- **THEN** the company's frontier and reachable triangle set remain unchanged

#### Scenario: Claiming a triangle opens its touching edge-neighbors without unlocking its class
- **WHEN** a company whose roster has unlocked `thief` (but not `infiltrator`) wins and claims `infiltrator` (`1★`) on the board
- **THEN** `infiltrator` and its touching edge-neighbors (`thief`, `highwayman`, and `cat-burglar`) are included in that company's frontier and open reachable triangles

#### Scenario: Company-cleared reach stays strictly additive after a rival flips a tile
- **WHEN** `'player'` clears `infiltrator` at `1★` and `'rival-1'` later flips `infiltrator` to `2★`
- **THEN** `'player'` retains `infiltrator`, `highwayman`, and `cat-burglar` in its frontier because `'player'` previously cleared `infiltrator`
- **AND** another company `'rival-2'` that has neither unlocked `infiltrator` nor cleared `infiltrator` does not gain reach to `highwayman` or `cat-burglar` from `'player'` or `'rival-1'` clearing it

### Requirement: Deterministic Triangle Staging and Per-Triangle Seeding
The system SHALL provide a pure campaign transition that stages a specified triangle class identifier on `pyramidBoard.stagedTriangleId` only when that triangle is currently open and reachable for the company roster (inside the company frontier and below `3★`). Staging a triangle SHALL derive `challengeStarRank` as `currentStarRank + 1` (`1 | 2 | 3`) and generate `currentEncounter` deterministically from the campaign's current seed, current stage, the selected triangle's class identifier, and `challengeStarRank` using the class-themed Living Pyramid encounter generator anchored to that triangle's class and `(Force, Finesse, Focus)` discipline recipe, so that re-staging the same triangle within the same stage yields identical enemy contenders, Star Rank context, and arena topography, while staging a different triangle yields a distinct class-themed encounter. Attempting to stage an unknown, Beyond Reach, or `3★` locked triangle SHALL be rejected with an error.

#### Scenario: Staging a reachable triangle deterministically
- **WHEN** a player stages `warrior`, then stages `wizard`, and then re-stages `warrior` during Stage 1
- **THEN** `pyramidBoard.stagedTriangleId` updates each time, `warrior` stages a `1★` Fighter-themed encounter led by a `Warrior` with `pyramidContext` `{ triangleId: 'warrior', starRank: 1 }`, `wizard` stages a `1★` Mage-themed encounter led by a `Wizard`, and re-staging `warrior` reproduces the exact same enemy roster, arena biome, and tile overrides as the first staging of `warrior`

#### Scenario: Staging an already-kindled or radiant triangle targets the next Star Rank
- **WHEN** a player stages `warrior` while `warrior` currently holds `1★` Kindled (and later while it holds `2★` Radiant)
- **THEN** `currentEncounter` is generated at `challengeStarRank: 2` (`pyramidContext.starRank === 2`) on the `1★` ground and `challengeStarRank: 3` (`pyramidContext.starRank === 3`) on the `2★` ground with escalated enemy threat budgets

#### Scenario: Rejecting an unreachable or locked triangle
- **WHEN** staging is requested for a triangle outside the company's open frontier (such as `knight` for an all-Novice company with no clears) or for a triangle already locked at `3★`
- **THEN** the staging transition rejects the request with a validation error and does not mutate the board state

## REMOVED Requirements

### Requirement: Basic First-Star Claim Recording on Victory
**Reason**: Replaced by full `0★ -> 1★ -> 2★ -> 3★` escalating claim recording and permanent `3★` Ascendant Sanctuary lockout in Phase `2A.4`.
**Migration**: Use the `Escalating Star Rank Claim Recording and Complete 3-Star Lockout` requirement and `recordStarClaim`.
