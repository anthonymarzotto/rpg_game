# Campaign Game Loop Specification

## Purpose
Coordinates top-level application navigation across Start Screen, Camp Hub, Combat Arena, victory/defeat reconciliation, and developer testing modes.

## Requirements

### Requirement: Start Screen Navigation
The system SHALL provide a root Start Screen presenting options to begin a new company across 3 save slots (`✦ Start New Company`), resume existing saved journeys (`✦ Resume Journey`), or manage archives via export/import.

#### Scenario: Starting a new game
- **WHEN** the player clicks `✦ Start New Company` on the Start Screen with at least one open save slot
- **THEN** a new campaign is initialized in the first available slot and the system transitions to the Camp Hub with that slot actively bound

#### Scenario: Continue game placeholder
- **WHEN** all 3 save slots are empty and the player views the Start Screen
- **THEN** `✦ Resume Journey` is presented in a disabled state indicating no saved journeys exist to resume

#### Scenario: Starting a new game when all slots are full
- **WHEN** all 3 save slots are occupied
- **THEN** `✦ Start New Company` is disabled and guidance prompts the player to manage or delete an existing slot

#### Scenario: Resuming an existing campaign
- **WHEN** at least one save slot is occupied and the player clicks `✦ Resume Journey`
- **THEN** the slot selection drawer opens displaying occupied slots with round, squad, and win/loss stats, allowing the player to resume their chosen journey

#### Scenario: Managing archives on Start Screen
- **WHEN** the player views the save slots in the archives drawer
- **THEN** the player can export an occupied slot as a JSON file, import a valid JSON save into an empty slot, or delete an existing slot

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

### Requirement: Concluded Campaign Routing
The system SHALL route any concluded campaign (`conjunctionResult` present) directly to the Conjunction Summary screen upon resuming its save slot from the Start Screen, and SHALL transition back to Camp Hub Round 1 when the player triggers `Begin New Conjunction`.

#### Scenario: Resuming a concluded save slot opens the Conjunction Summary screen
- **WHEN** a player selects and resumes a save slot whose stored campaign has a persisted `conjunctionResult`
- **THEN** the application binds that slot and renders the Conjunction Summary screen instead of Camp Hub

#### Scenario: Beginning a new Conjunction from a concluded slot returns to Camp Hub
- **WHEN** the player clicks `Begin New Conjunction` on the Conjunction Summary screen
- **THEN** the active save slot is overwritten with a fresh Round 1 campaign, slot summaries refresh, and the application transitions to Camp Hub

### Requirement: Developer Scaffolding Access
The system SHALL provide an unobtrusive localhost-only navigation toggle allowing developers to bypass the campaign loop and test isolated views including the Standalone Bout sandbox and the Rival Camp Lab AI progression workbench (supporting both Camp-only XP stepping and full Live League Sim mode).

#### Scenario: Switching to sandbox mode
- **WHEN** a developer selects the standalone bout sandbox option from the Dev Modes menu on localhost
- **THEN** the application displays the standalone combat arena sandbox without disrupting the active campaign state

#### Scenario: Opening and stepping the Rival Camp Lab
- **WHEN** a developer selects the Rival Camp Lab option from the Dev Modes menu on localhost
- **THEN** the application displays an isolated Rival Camp Lab view with 3 drafted Rival Companies, seed/re-draft and stage reset controls, Harvest XP mode presets (auto-scaled Win, auto-scaled 50% Defeat, and custom Force/Finesse/Focus inputs), per-company personality and tuning lever controls (`rosterStyle`, `disciplineLean`, `coreFocusCount`, optional `maxRosterCap`, and bias weights), step controls (`+1 Round`, `+5 Rounds`), roster/loadout/shard inspection, a Camp Phase decision trace log, and a read-only Living Pyramid reach visualization for the selected rival
- **AND** advancing rounds in the Rival Camp Lab updates the simulated rival companies in place without mutating any active player campaign save

#### Scenario: Running Live League Sim mode in Rival Camp Lab
- **WHEN** a developer switches Rival Camp Lab to Live League Sim mode and steps one or more rounds
- **THEN** the lab plans per-round rival intents on an isolated 100-triangle Living Pyramid board, resolves uncontested Rival-vs-Guardian and locked Rival-vs-Rival bouts via actual headless tactical combat, feeds each rival's real combat XP (100% on win, 50% on defeat) into its AI Camp Phase, and displays updated League Standings (with rank movement arrows, `1★/2★/3★` Claims Won, and Head-to-Head win/loss matrix), bout results, and per-bout execution timing in milliseconds without mutating any active player campaign save
