# Spec Delta

## REMOVED Requirements

### Requirement: Round-Start Intent Lifecycle Refresh
**Reason**: Superseded by the Shared Global Round Clock where both Victory and Defeat advance the round and refresh rival intents (retiring Phase 2B.2's temporary frozen-on-defeat intent behavior).
**Migration**: Replaced by `Shared Global Round Clock Intent Refresh`.

## ADDED Requirements

### Requirement: Shared Global Round Clock Intent Refresh
The system SHALL initialize round-start rival intents when creating a new campaign and SHALL refresh rival intents deterministically for `Round N+1` after both campaign Victory and campaign Defeat, excluding any newly locked `3★` Ascendant Sanctuaries.

#### Scenario: Refreshing intents after campaign victory
- **WHEN** a campaign resolves a victorious bout advancing from Round 1 to Round 2
- **THEN** `pyramidBoard.rivalIntents` is refreshed deterministically for Round 2 against the updated board, post-camp rival rosters, and next seed, excluding any newly locked `3★` triangles

#### Scenario: Refreshing intents after campaign defeat
- **WHEN** a campaign resolves a defeat advancing from Round 1 to Round 2
- **THEN** `pyramidBoard.rivalIntents` is refreshed deterministically for Round 2 against the updated board, post-camp rival rosters, and next seed, excluding any newly locked `3★` triangles
