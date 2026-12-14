# Spec Delta

## MODIFIED Requirements

### Requirement: Combat Victory Transition Hand-off
The system SHALL transition from Combat Arena victory through Harvest Distribution into the post-bout Round Results modal, applying allocated player XP, recording the player's triangle claim and additive League Points, resolving off-screen rival bouts and AI Camp Phases, advancing the Shared Global Round Clock (`Round N -> Round N+1`), clearing the staged ground, refreshing rival intents, and auto-saving to the active slot when bound.

#### Scenario: Returning to Camp on victory
- **WHEN** the player completes an encounter with all enemies defeated, distributes 100% of the earned party XP pool in Harvest Distribution, and finishes the Round Results modal
- **THEN** allocated XP is credited to unit `accumulatedXp`, squad HP is fully restored, the staged triangle records the player's next Star Rank claim and additive LP (plus Head-to-Head win on Rival Face-Offs), off-screen rival bouts and AI Camp Phases resolve, `stage` advances by `1`, `stagedTriangleId` and `currentEncounter` clear, fresh next-round rival intents are planned, the campaign auto-saves to its bound slot, and the view returns to Camp Hub

### Requirement: Combat Defeat Transition Hand-off
The system SHALL transition from Combat Arena defeat through Harvest Distribution (50% retained party XP) into the post-bout Round Results modal, awarding `0` player League Points (and symmetric claim, LP, and Head-to-Head stakes to the rival on a Face-Off), resolving off-screen rival bouts and AI Camp Phases, advancing the Shared Global Round Clock (`Round N -> Round N+1`), clearing the staged ground, refreshing rival intents, and auto-saving when bound.

#### Scenario: Retreating to Camp on defeat
- **WHEN** the player's active squad yields against Trial Guardians, distributes 50% retained party XP in Harvest Distribution, and finishes the Round Results modal
- **THEN** allocated XP is credited to unit `accumulatedXp`, squad HP is restored to maximum, the player's triangle claims remain unchanged with `0` LP gained, off-screen rival bouts and AI Camp Phases resolve, `stage` advances by `1`, `stagedTriangleId` and `currentEncounter` clear, fresh next-round rival intents are planned, the campaign auto-saves to its bound slot, and the view returns to Camp Hub

#### Scenario: Returning to Camp on Rival Face-Off defeat awards symmetric rival stakes
- **WHEN** the player's active squad yields in a live Rival Face-Off and completes Harvest Distribution and Round Results
- **THEN** the opposing rival claims the contested triangle at `currentStarRank + 1` with additive LP and a Head-to-Head win, all remaining off-screen rival bouts and AI Camp Phases resolve, `stage` advances by `1`, and the updated campaign auto-saves to its bound slot

## ADDED Requirements

### Requirement: Frame-Stepped Post-Bout Round Results Modal
The system SHALL present a Round Results modal over Camp Hub immediately after Harvest Distribution confirmation that displays the player's bout summary, pauses briefly (`1.5s`) before resolving the first off-screen rival bout and steps through each subsequent bout at a `1s` cadence (with an instant-reveal skip control), displays the updated 4-company League Standings snapshot with rank movement arrows once all bouts finish, and enables continuing to `Round N+1`.

#### Scenario: Stepping through off-screen rival bouts with initial pause and 1s cadence
- **WHEN** the player confirms Harvest Distribution with 2 off-screen rival bouts scheduled for the round
- **THEN** the Round Results modal opens showing the player's bout result, waits `1.5s` before resolving the first off-screen bout, and resolves each subsequent off-screen bout sequentially at `1s` intervals
- **AND** once all off-screen bouts and rival AI Camp Phases finish, the modal displays the updated 4-company League Standings with `▲ / ▼ / —` movement indicators and enables `[ Continue to Round N+1 ]`

#### Scenario: Skipping directly to full round results
- **WHEN** the player clicks the instant-reveal control while off-screen bouts are still stepping in the Round Results modal
- **THEN** all remaining off-screen bouts and AI Camp Phases resolve immediately, the updated Standings snapshot appears, and `[ Continue to Round N+1 ]` becomes enabled
