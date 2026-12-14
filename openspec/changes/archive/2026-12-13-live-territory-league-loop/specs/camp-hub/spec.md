# Spec Delta

## MODIFIED Requirements

### Requirement: Twin-View Navigation Between Campfire and Living Pyramid
The system SHALL organize Camp Hub as a full-page twin-view workspace with a thin top utility bar (brand, `Round N` clock badge, interactive League `#Rank · X LP` pill, win/loss summary, Codex, Save, Portal) and a connected underline tab rail switching between `Campfire` and `Living Pyramid`, unmounting the animated hearth canvas cleanly on `Living Pyramid` and highlighting the `Living Pyramid` tab when no trial ground is staged.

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

## ADDED Requirements

### Requirement: Camp Hub League Rank Pill and In-Place Standings Overlay
The system SHALL display an interactive `#Rank · X LP` pill (with `▲ / ▼ / —` rank movement indicator) in the Camp Hub top utility bar that opens an in-place overlay displaying the full 4-company League Table and 4x4 Head-to-Head matrix over whichever tab (`Campfire` or `Living Pyramid`) is currently active without switching tabs.

#### Scenario: Opening League Standings in place from Campfire
- **WHEN** the player clicks the `#Rank · X LP` pill in the Camp Hub top utility bar while viewing `Campfire`
- **THEN** an in-place Standings overlay opens displaying the League Table (`Pos | Move | Company | LP | W-L | Tiles | 1★ | 2★ | 3★`) and 4x4 Head-to-Head matrix while keeping `Campfire` active behind it
- **AND** dismissing the overlay (close button, backdrop click, or `Escape`) returns cleanly to `Campfire`
