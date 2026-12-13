# Campaign Game Loop Specification

## Purpose
Coordinates top-level application navigation across Start Screen, Camp Hub, Combat Arena, victory/defeat reconciliation, and developer testing modes.

## Requirements

### Requirement: Start Screen Navigation
The system SHALL provide a root Start Screen presenting options to begin a new campaign expedition across 3 save slots, resume existing saved expeditions, or manage archives via export/import.

#### Scenario: Starting a new game
- **WHEN** the player clicks `[ New Astral Expedition ]` on the Start Screen with at least one open save slot
- **THEN** a new campaign is initialized in the first available slot and the system transitions to the Camp Hub with that slot actively bound

#### Scenario: Continue game placeholder
- **WHEN** all 3 save slots are empty and the player views the Start Screen
- **THEN** `[ Resume Expedition ]` is presented in a disabled state indicating no saved expeditions exist to resume

#### Scenario: Starting a new game when all slots are full
- **WHEN** all 3 save slots are occupied
- **THEN** `[ New Astral Expedition ]` is disabled and guidance prompts the player to manage or delete an existing slot

#### Scenario: Resuming an existing campaign
- **WHEN** at least one save slot is occupied and the player clicks `[ Resume Expedition ]`
- **THEN** the slot selection drawer opens displaying occupied slots with sector, squad, and win/loss stats, allowing the player to resume their chosen expedition

#### Scenario: Managing archives on Start Screen
- **WHEN** the player views the save slots in the archives drawer
- **THEN** the player can export an occupied slot as a JSON file, import a valid JSON save into an empty slot, or delete an existing slot

### Requirement: Combat Victory Transition Hand-off
The system SHALL provide a transition from the Combat Arena victory screen back to Camp that routes through the Harvest Distribution modal, applies campaign victory reconciliation with the distributed party XP allocations, advances the campaign stage index, records a `1★` claim on a `0★` Dormant staged triangle, and clears the staged triangle and pending encounter so the player selects their next trial ground on the Living Pyramid.

#### Scenario: Returning to Camp on victory
- **WHEN** the player completes an encounter with all enemies defeated, distributes 100% of the earned party XP pool to deployed squad members in the harvest dialog, and clicks `[ Proceed to Camp ]`
- **THEN** allocated XP is credited to unit `accumulatedXp`, squad HP is fully restored, the stage index advances by 1, the staged `0★` triangle records a `1★` claim, `stagedTriangleId` and `currentEncounter` clear, and the view switches to Camp Hub

### Requirement: Combat Defeat Transition Hand-off
The system SHALL provide a transition from the Combat Arena defeat screen back to Camp that routes through the Harvest Distribution modal with 50% retained party XP, applies campaign defeat reconciliation with the distributed party XP allocations, fully restores squad HP, and preserves the current stage index, staged triangle, and pending encounter for retry or re-staging.

#### Scenario: Retreating to Camp on defeat
- **WHEN** the player's active squad is wiped, distributes the 50% retained party XP pool to deployed squad members in the harvest dialog, and clicks `[ Retreat to Camp ]`
- **THEN** allocated XP is credited to unit `accumulatedXp`, squad HP is restored to maximum, the stage index, `stagedTriangleId`, and `currentEncounter` do not change, and the view switches to Camp Hub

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
