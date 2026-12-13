# Spec Delta

## MODIFIED Requirements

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
