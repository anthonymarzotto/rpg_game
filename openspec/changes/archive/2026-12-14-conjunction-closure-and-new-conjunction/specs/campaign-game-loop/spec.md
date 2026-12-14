# Spec Delta

## MODIFIED Requirements

### Requirement: Frame-Stepped Post-Bout Round Results Modal
The system SHALL present a Round Results modal over Camp Hub after Harvest Distribution confirmation showing the player's bout summary, stepping through off-screen rival bouts after a `1.5s` initial pause at a `1s` cadence (with an instant-reveal control), displaying updated 4-company League Standings with movement arrows once complete, and enabling `Continue to Round N+1` (or `View Conjunction Finale` when the round concludes the Conjunction).

#### Scenario: Stepping through off-screen rival bouts with initial pause and 1s cadence
- **WHEN** the player confirms Harvest Distribution with 2 off-screen rival bouts scheduled for the round
- **THEN** the Round Results modal opens showing the player's bout result, waits `1.5s` before resolving the first off-screen bout, and resolves each subsequent off-screen bout sequentially at `1s` intervals
- **AND** once all off-screen bouts and rival AI Camp Phases finish, the modal displays the updated 4-company League Standings with `▲ / ▼ / —` movement indicators and enables `[ Continue to Round N+1 ]`

#### Scenario: Skipping directly to full round results
- **WHEN** the player clicks the instant-reveal control while off-screen bouts are still stepping in the Round Results modal
- **THEN** all remaining off-screen bouts and AI Camp Phases resolve immediately, the updated Standings snapshot appears, and the completion button becomes enabled

#### Scenario: Transitioning to the Conjunction Summary on a concluding round
- **WHEN** the final off-screen bout resolves on a round that fulfills the Conjunction Decree or exhausts all `100` Sanctuaries
- **THEN** the Round Results modal displays a Conjunction Concluded callout and replaces `[ Continue to Round N+1 ]` with `[ View Conjunction Finale ]`
- **AND** clicking `[ View Conjunction Finale ]` closes the modal and opens the Conjunction Summary screen

## ADDED Requirements

### Requirement: Concluded Campaign Routing
The system SHALL route any concluded campaign (`conjunctionResult` present) directly to the Conjunction Summary screen upon resuming its save slot from the Start Screen, and SHALL transition back to Camp Hub Round 1 when the player triggers `Begin New Conjunction`.

#### Scenario: Resuming a concluded save slot opens the Conjunction Summary screen
- **WHEN** a player selects and resumes a save slot whose stored campaign has a persisted `conjunctionResult`
- **THEN** the application binds that slot and renders the Conjunction Summary screen instead of Camp Hub

#### Scenario: Beginning a new Conjunction from a concluded slot returns to Camp Hub
- **WHEN** the player clicks `Begin New Conjunction` on the Conjunction Summary screen
- **THEN** the active save slot is overwritten with a fresh Round 1 campaign, slot summaries refresh, and the application transitions to Camp Hub
