# Conjunction Closure Specification

## Purpose

Defines the extensible Conjunction Decree model and end-of-round closure evaluation, immutable Conjunction result snapshots, the celebratory Conjunction Summary screen with read-only final board inspection, and the Begin New Conjunction same-slot restart flow.

## Requirements

### Requirement: Extensible Conjunction Decree Model
The system SHALL assign every new Conjunction a typed Conjunction Decree defining its closure condition, starting with an LP-threshold decree defaulting to `45` League Points (`LP_TARGET`).

#### Scenario: Initializing a new Conjunction with the default LP-threshold decree
- **WHEN** a new campaign is created without a custom decree override
- **THEN** the campaign initializes with an `LP_TARGET` Conjunction Decree targeting `45` League Points and no concluded Conjunction result

#### Scenario: Supporting custom LP targets for future presets and tests
- **WHEN** a campaign is initialized with an `LP_TARGET` decree specifying a custom positive integer target (such as `25` League Points)
- **THEN** the campaign persists that custom target and evaluates Conjunction closure against it

### Requirement: End-of-Round Conjunction Closure Evaluation
The system SHALL evaluate Conjunction closure once per round only after the player bout and all off-screen rival bouts finish resolving, concluding the Conjunction when any company meets or exceeds the active LP target or when all `100` Living Pyramid triangles reach `3★` Ascendant Sanctuary lockout.

#### Scenario: Concluding when a company reaches the LP target at round end
- **WHEN** Round 27 finishes with `'player'` at `45` League Points and `'rival-1'` at `46` League Points under a `45` LP decree
- **THEN** closure evaluates only after all Round 27 rival bouts complete
- **AND** the Conjunction concludes with reason `DECREE_FULFILLED`, `concludedAtRound: 27`, and `'rival-1'` crowned as `#1` winner

#### Scenario: Concluding via board exhaustion safety fallback
- **WHEN** a round finishes with all `100` Living Pyramid triangles permanently locked at `3★` while every company remains below the active LP target
- **THEN** the Conjunction concludes with reason `BOARD_EXHAUSTED` and crowns the `#1` company from the final tiebroken League Standings

#### Scenario: Freezing round progression upon Conjunction closure
- **WHEN** a round concludes the Conjunction
- **THEN** the campaign retains `stage` at the concluding round number and freezes `currentSeed` at the concluding round seed, clears `stagedTriangleId`, `currentEncounter`, and `rivalIntents`, and persists a canonical `conjunctionResult` (`concludedAtRound`, `concludedAt`, `reason`, `winnerCompanyId`, and `decidedByLot`) from which final standings and champion display details derive deterministically

### Requirement: Conjunction Summary Screen and Final Board Inspection
The system SHALL display a celebratory Conjunction Summary screen when a Conjunction concludes, deriving final 4-company standings and champion identity from the frozen campaign state, rendering the League Table and 4x4 Head-to-Head matrix, summarizing rounds and board totals, noting when a Starlight Lot broke an N-way tie for `#1`, and offering read-only inspection of the final Living Pyramid board.

#### Scenario: Rendering the Conjunction Summary for a player or rival victory
- **WHEN** the Conjunction concludes with either `'player'` or a Rival Company ranked `#1`
- **THEN** the Conjunction Summary screen displays the crowned champion's name and banner color in a warm celebratory header (leaving layout space for future Wish epilogues), the derived 4-company League Standings and Head-to-Head matrix, rounds completed, total kindled tiles, and total locked `3★` Sanctuaries

#### Scenario: Displaying the Starlight Lot tiebreaker indicator
- **WHEN** the Conjunction concludes with `decidedByLot: true` after a 2-, 3-, or 4-way full tie for `#1`
- **THEN** the Conjunction Summary screen displays an indicator noting that the `#1` crown was decided by a Starlight Lot among the tied companies

#### Scenario: Inspecting the final Living Pyramid board in read-only mode
- **WHEN** the player activates `Inspect Final Board` on the Conjunction Summary screen
- **THEN** a read-only view of the finished 100-triangle Living Pyramid opens showing final company territory colors and star ranks with no triangle staging or bout deployment actions enabled

### Requirement: Begin New Conjunction and Preserve Concluded Slot
The system SHALL provide `Begin New Conjunction` and `Return to Title` actions on the Conjunction Summary screen, allowing the player either to launch a fresh Round 1 Conjunction directly in the active save slot or to return to the Start Screen while preserving the concluded Conjunction record in that slot.

#### Scenario: Starting a fresh Conjunction in the active save slot
- **WHEN** the player clicks `Begin New Conjunction` from the Conjunction Summary screen while bound to `slot-2`
- **THEN** a brand-new Round 1 campaign (fresh 4-Novice roster, fresh 3 Rival Companies, fresh `0★` Living Pyramid board, fresh seed, and cleared `conjunctionResult`) overwrites `slot-2`, auto-saves immediately, and transitions to Camp Hub

#### Scenario: Returning to Title preserves the concluded Conjunction slot
- **WHEN** the player clicks `Return to Title` from the Conjunction Summary screen
- **THEN** the application navigates to the Start Screen without overwriting the active save slot, leaving the concluded Conjunction available to view again on resume
