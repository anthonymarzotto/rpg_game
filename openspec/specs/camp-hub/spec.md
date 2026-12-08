# Camp Hub Specification

## Purpose
Provides the tactical Camp Hub interface, Active Vanguard dock, Reserve Barracks tray, Smart Two-Way unit swapping, novice recruitment, and expedition reconnaissance.

## Requirements

### Requirement: Active Vanguard Display
The system SHALL display the currently deployed combat squad (1 to 3 units) in the Active Vanguard dock with individual hero cards indicating name, class, current HP, archetype XP progress bars labeled with canonical discipline names (`Force`, `Finesse`, `Focus`), and high-visibility indicators when a level-up threshold is met.

#### Scenario: Displaying deployed heroes
- **WHEN** the player enters Camp with 3 units assigned to `activeSquadIds`
- **THEN** the Active Vanguard dock renders 3 hero cards displaying their corresponding classes, HP, and XP meters labeled Force, Finesse, and Focus

#### Scenario: Level ready notification
- **WHEN** a deployed hero has accumulated XP in any archetype meeting or exceeding their current level threshold
- **THEN** that hero's card displays a prominent `✦ LEVEL READY` callout badge

### Requirement: Reserve Barracks Tray and Filtering
The system SHALL display all roster units not currently in the active vanguard within a reserve barracks tray (Campfire Commons) arranged as a responsive vertically-wrapping grid with vertical scrolling, supporting uncapped roster scaling and filter toggles for category viewing.

#### Scenario: Viewing reserve units
- **WHEN** the player has units in the campaign roster who are not in `activeSquadIds`
- **THEN** those units appear as hero cards in the reserve barracks tray

#### Scenario: Filtering reserve roster
- **WHEN** the player selects a filter such as `Level Ready` or a specific class tag
- **THEN** the reserve barracks tray displays only the units matching the selected filter criteria

#### Scenario: Wrapping and vertically scrolling large reserve rosters
- **WHEN** the reserve roster contains more Wayfarers than fit across a single row
- **THEN** the mini cards wrap across multiple rows in a vertical grid and scroll vertically rather than horizontally

### Requirement: Smart Two-Way Unit Swapping
The system SHALL support moving units between the reserve tray and active squad: allowing 1-click deployment into open slots when fewer than 3 units are active, allowing units to be benched if at least 1 hero remains active, and supporting direct 1-click slot replacement when the active squad is full.

#### Scenario: Deploying into an empty slot
- **WHEN** the active squad contains fewer than 3 heroes and the player clicks `[ Deploy ]` on a reserve hero
- **THEN** the reserve hero is appended to `activeSquadIds` and appears in the vanguard dock

#### Scenario: Benching an active hero
- **WHEN** the active squad contains 2 or 3 heroes and the player clicks `[ Bench ]` on an active hero
- **THEN** the unit is removed from `activeSquadIds` and returns to the reserve barracks tray

#### Scenario: Direct slot replacement when full
- **WHEN** the active squad contains 3 heroes, the player initiates swap mode on an active hero slot, and clicks a replacement hero in the reserve
- **THEN** the incoming reserve hero replaces the outgoing hero in `activeSquadIds`

### Requirement: Novice Recruitment
The system SHALL allow players to recruit a fresh Level-0 Novice into the campaign roster from the reserve barracks tray.

#### Scenario: Recruiting a new novice
- **WHEN** the player clicks `[ + Recruit Novice ]` in the reserve barracks tray
- **THEN** a new Level-0 Novice unit with generated starter attributes and zeroed XP is appended to the campaign roster and appears in the reserve

### Requirement: Twin-View Navigation Between Campfire and Living Pyramid
The system SHALL organize Camp Hub as a full-page twin-view workspace separated into a thin top utility bar (brand, stage, win/loss summary, Codex, Save, Portal) and a connected underline tab rail flush with the main viewport switching between `Campfire` (the hearth, Active Vanguard Staging Dais, and Campfire Commons reserve tray at full viewport width) and `Living Pyramid` (the full-page interactive 100-triangle constellation board and recon sidebar). Switching to `Living Pyramid` SHALL unmount the animated hearth canvas cleanly, and when no trial ground is staged the `Living Pyramid` tab SHALL show a subtle visual cue indicating selection is needed.

#### Scenario: Switching between Campfire and Living Pyramid views
- **WHEN** the player clicks `Living Pyramid` in the connected workspace tab rail while viewing `Campfire`
- **THEN** the Camp Hub replaces the Campfire workspace with the full-page Living Pyramid view while retaining the persistent utility bar and tab rail, and clicking `Campfire` returns to the full-width hearth and roster views

#### Scenario: Full-width Campfire layout without War Room sidebar
- **WHEN** the player views `Campfire` in Camp Hub
- **THEN** the Campfire workspace renders the Nexus Hearth, Active Vanguard Staging Dais, and Campfire Commons reserve tray across the full content width without an adjacent Expedition War Room sidebar

### Requirement: Expedition Reconnaissance and Deployment
The system SHALL anchor a single unified bout deployment action (`✦ ENTER BOUT`, appending the staged ground name such as `✦ ENTER BOUT · Warrior` when staged) to the right side of the connected workspace tab rail so players can embark from either the `Campfire` or `Living Pyramid` view without duplicating a second navigation button to the Living Pyramid. While viewing `Campfire` with a trial ground staged, a dedicated non-committing recon preview icon cap SHALL slide out to the left of `✦ ENTER BOUT` whose hover or focus reveals a floating Staged Recon popover displaying the staged ground name, staged challenge Star Rank (`1★ Kindled`, `2★ Radiant`, or `3★ Ascendant`), enemy threat budget, and hostile contender token cards (preventing accidental clicks on `✦ ENTER BOUT`); while viewing `Living Pyramid`, detailed reconnaissance SHALL appear in the Living Pyramid Staged Recon sidebar without showing the recon icon cap or popover. The deployment action SHALL be disabled whenever no trial ground is staged, fewer than 1 active hero is assigned, or the active squad exceeds the stage deployment budget (outside localhost dev mode), surfacing the blocking reason via tooltip.

#### Scenario: Viewing stage intel
- **WHEN** the player stages an open triangle on the Living Pyramid view
- **THEN** the Living Pyramid sidebar displays the staged ground name, target challenge Star Rank, enemy threat budget, and visual token chips for each enemy in `currentEncounter.units`, and hovering the left-attached recon icon beside `✦ ENTER BOUT` while on `Campfire` reveals the same staged reconnaissance (including the target challenge Star Rank) in a floating popover without risking an accidental click into combat

#### Scenario: Deploying active squad to combat
- **WHEN** a trial ground is staged, at least 1 active unit is assigned within the stage deployment budget, and the player clicks `✦ ENTER BOUT` on the right side of the workspace tab rail from either `Campfire` or `Living Pyramid`
- **THEN** the application transitions into the Tactical Combat Arena with the active squad and the staged triangle's encounter

#### Scenario: Blocking deployment when no trial ground is staged
- **WHEN** no triangle is currently staged (`stagedTriangleId` is `null`)
- **THEN** `✦ ENTER BOUT` is disabled with a tooltip instructing the player to select a trial ground on the Living Pyramid, no Staged Recon hover popover is rendered, and the `Living Pyramid` tab displays a subtle attention indicator

### Requirement: Manual Campaign Save
The system SHALL provide a manual save action in the Camp Hub header that persists the current campaign state to its bound save slot with immediate visual confirmation.

#### Scenario: Saving campaign from Camp Hub
- **WHEN** the player clicks `[ ✦ Save ]` in the Camp Hub header
- **THEN** the active campaign state is committed to its assigned save slot in IndexedDB

#### Scenario: Save visual feedback
- **WHEN** the save action successfully completes
- **THEN** the button displays a temporary `✦ Saved!` visual confirmation state
