# Spec Delta: Campaign Progression

## MODIFIED Requirements

### Requirement: Battle Victory Reconciliation
Upon resolving a combat victory, the system SHALL retain 100% of the accumulated in-battle party XP pool for player distribution (with no synthetic Star Rank XP multiplier), restore all roster units to full maximum HP, credit the player's allocated XP shares to each squad unit's `accumulatedXp`, increment the campaign stage index by 1, record the next escalating Star Rank claim (`currentStarRank + 1`, escalating `0★ -> 1★ -> 2★ -> 3★` and permanently locking at `3★` Ascendant Sanctuary) for `'player'` on `pyramidBoard` when `pyramidBoard.stagedTriangleId` references a triangle below `3★`, clear `pyramidBoard.stagedTriangleId` to `null` and `currentEncounter` to `undefined` for explicit next-ground selection, and log the victory in campaign history.

#### Scenario: Victory transition
- **WHEN** `resolveCampaignVictory` is invoked with a completed combat result and unit XP allocations distributed from the 100% retained party pool while `warrior` (`0★`) is staged on Stage 1
- **THEN** squad HP is fully restored, each squad unit's `accumulatedXp` increases by their allocated share, the campaign stage increments by 1, `warrior` records a `1★` player claim for Stage 1, `pyramidBoard.stagedTriangleId` becomes `null`, `currentEncounter` becomes `undefined`, and history records the win

#### Scenario: Victory transition escalates 1★ to 2★ and locks at 3★ Ascendant Sanctuary
- **WHEN** `resolveCampaignVictory` is invoked after winning a staged `2★` challenge on `warrior` (already `1★`) on Stage 2, and later after winning a staged `3★` challenge on `warrior` (already `2★`) on Stage 3
- **THEN** Stage 2 appends a `2★` player claim (leaving `warrior` open for a `3★` challenge) and Stage 3 appends a `3★` player claim that permanently locks `warrior` as an Ascendant Sanctuary excluded from future staging

#### Scenario: Victory transition with projected threat generation
- **WHEN** `resolveCampaignVictory` is invoked for a victorious squad containing units with pending level ascensions
- **THEN** `currentEncounter` is cleared to `undefined` and `pyramidBoard.stagedTriangleId` resets to `null` rather than pre-generating an encounter before the player allocates XP and explicitly stages their next Living Pyramid ground
