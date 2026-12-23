# Camp Hub Specification

## Purpose
Provides the tactical Camp Hub interface, Active Vanguard dock, Reserve Barracks tray, Smart Two-Way unit swapping, novice recruitment, and expedition reconnaissance.

## Requirements

### Requirement: Active Vanguard Display
The system SHALL display the deployed combat squad on The Staging Dais with unified hero cards showing name, portrait token, class, level, squad weight (`Pts`), compact HP readout, passive-inclusive combat stats (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`), equipped passives, and `✦ ASCENSION READY!` when level-ready, omitting per-archetype XP bars.

#### Scenario: Displaying deployed heroes
- **WHEN** the player enters Camp with heroes staged on The Staging Dais
- **THEN** each Dais hero card renders the hero's avatar token, name, level and class title, squad weight (`Pts`), a compact HP readout (without a full-width HP bar), a 6-column derived stat strip (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) incorporating equipped passive stat bonuses, and equipped passive chips
- **AND** the Dais hero card SHALL NOT render per-archetype Force, Finesse, and Focus XP progress bars

#### Scenario: Passive stat bonuses reflected on Dais hero card
- **WHEN** a staged hero equips a passive with static combat stat bonuses (such as *Unyielding* `+1 ARM` or *Quickstep* `+2 SPD`)
- **THEN** the Dais hero card's derived stat strip SHALL include those passive bonuses so the displayed values match the hero's turn-1 stats in combat

#### Scenario: Level ready notification
- **WHEN** a deployed hero has accumulated XP in any archetype meeting or exceeding their current level threshold
- **THEN** that hero's card displays a prominent `✦ ASCENSION READY!` callout badge and highlights the primary action button as `✦ Ascend`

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
The system SHALL support moving units between the Campfire Commons reserve tray and The Staging Dais without a fixed 3-hero slot cap: allowing 1-click staging into the active squad, allowing active heroes to be withdrawn while preserving roster integrity, and supporting direct 1-click swap replacement between active and reserve heroes while validating the round Trial Budget at embarkation.

#### Scenario: Deploying into an empty slot
- **WHEN** the player clicks `[ Stage ]` (or deploy) on a reserve hero in Campfire Commons
- **THEN** the reserve hero is appended to `activeSquadIds` and appears on The Staging Dais

#### Scenario: Benching an active hero
- **WHEN** the active squad contains 2 or more heroes and the player withdraws an active hero
- **THEN** the unit is removed from `activeSquadIds` and returns to the Campfire Commons reserve tray

#### Scenario: Direct slot replacement when full
- **WHEN** the player initiates swap mode on an active hero on The Staging Dais and selects a replacement hero from Campfire Commons
- **THEN** the incoming reserve hero replaces the outgoing hero in `activeSquadIds`

### Requirement: Novice Recruitment
The system SHALL allow players to welcome a fresh Level-0 Novice into the campaign roster from the Campfire Commons reserve tray.

#### Scenario: Recruiting a new novice
- **WHEN** the player clicks `[ ✦ Welcome Novice ]` in Campfire Commons
- **THEN** a new Level-0 Novice unit with generated starter attributes and zeroed XP is appended to the campaign roster and appears in the reserve

### Requirement: Twin-View Navigation Between Campfire and Living Pyramid
The system SHALL organize Camp Hub as a full-page twin-view workspace with a thin top utility bar (brand, `Round N` clock badge, interactive League `#Rank · X LP` pill, win/loss summary, Field Guide, Astral Codex, Save, Portal) and a connected underline tab rail switching between `Campfire` and `Living Pyramid`, unmounting the hearth canvas cleanly on `Living Pyramid` and highlighting `Living Pyramid` when no ground is staged.

#### Scenario: Switching between Campfire and Living Pyramid views
- **WHEN** the player clicks `Living Pyramid` in the connected workspace tab rail while viewing `Campfire`
- **THEN** the Camp Hub replaces the Campfire workspace with the full-page Living Pyramid view while retaining the persistent utility bar (including `Round N` and the `#Rank · X LP` pill) and tab rail, and clicking `Campfire` returns to the full-width hearth and roster views

#### Scenario: Full-width Campfire layout without War Room sidebar
- **WHEN** the player views `Campfire` in Camp Hub
- **THEN** the Campfire workspace renders the Nexus Hearth, Active Vanguard Staging Dais, and Campfire Commons reserve tray across the full content width without an adjacent Expedition War Room sidebar

### Requirement: Expedition Reconnaissance and Deployment
The system SHALL anchor a unified bout deployment action (`✦ ENTER BOUT · <Ground>`) on the right side of the tab rail and, while on `Campfire` with a staged ground, slide out a non-committing recon preview cap whose hover or focus reveals a floating Staged Recon popover showing ground name, Star Rank, `Round N`, Rival Face-Off callout when facing a Rival Company, threat budget, and contender cards. Deployment SHALL be disabled when no ground is staged, active squad is empty, or squad threat exceeds the round budget (outside localhost dev mode).

#### Scenario: Viewing stage intel
- **WHEN** the player stages an open triangle on the Living Pyramid view
- **THEN** the Living Pyramid sidebar displays the staged ground name, target challenge Star Rank, `Round N`, enemy threat budget, and contender token chips, and hovering the left-attached recon icon beside `✦ ENTER BOUT` while on `Campfire` reveals the same staged reconnaissance (including Rival Face-Off details when staged against a rival) in a floating popover without risking an accidental click into combat

#### Scenario: Deploying active squad to combat
- **WHEN** a trial ground is staged, at least 1 active unit is assigned within the round deployment budget, and the player clicks `✦ ENTER BOUT` on the right side of the workspace tab rail from either `Campfire` or `Living Pyramid`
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

### Requirement: Camp Hub League Rank Pill and In-Place Standings Overlay
The system SHALL display an interactive `#Rank · X / Y LP` pill (showing current League Points against the active Conjunction Decree target `Y`, with `▲ / ▼ / —` rank movement) in the Camp Hub top utility bar that opens an in-place Standings overlay showing the active Decree goal, 4-company League Table, and 4x4 Head-to-Head matrix over whichever tab (`Campfire` or `Living Pyramid`) is active without switching tabs.

#### Scenario: Opening League Standings in place from Campfire
- **WHEN** the player clicks the `#Rank · X / 45 LP` pill in the Camp Hub top utility bar while viewing `Campfire`
- **THEN** an in-place Standings overlay opens displaying the active Conjunction Decree goal (`First to 45 LP`), the League Table (`Pos | Move | Company | LP | W-L | Tiles | 1★ | 2★ | 3★`), and the 4x4 Head-to-Head matrix while keeping `Campfire` active behind it
- **AND** dismissing the overlay (close button, backdrop click, or `Escape`) returns cleanly to `Campfire`
