# Spec Delta

## MODIFIED Requirements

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
