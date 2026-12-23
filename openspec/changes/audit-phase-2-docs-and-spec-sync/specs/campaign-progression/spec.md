# Spec Delta

## MODIFIED Requirements

### Requirement: Battle Defeat Reconciliation
Upon resolving a combat defeat, the system SHALL retain 50% (`Math.floor(pool * 0.5)`) of the in-battle party XP pool, restore all roster units to full HP, credit allocated XP shares, advance the campaign stage by 1, clear `pyramidBoard.stagedTriangleId` and `currentEncounter`, resolve off-screen rival bouts and symmetric Rival Face-Off stakes, refresh next-round rival intents, and log the defeat in history.

#### Scenario: Defeat transition
- **WHEN** `resolveCampaignDefeat` is invoked with a failed combat result and unit XP allocations distributed from the 50% retained party pool while `warrior` is staged
- **THEN** squad HP is fully restored, each squad unit's `accumulatedXp` increases by their allocated share of the halved pool, the stage index advances by 1, `pyramidBoard.stagedTriangleId` resets to `null`, `currentEncounter` clears to `undefined`, off-screen rival bouts and any Face-Off rival stakes resolve, and the defeat is recorded in history
