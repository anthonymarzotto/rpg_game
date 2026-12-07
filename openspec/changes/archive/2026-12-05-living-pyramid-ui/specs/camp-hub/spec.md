# Camp Hub Specification Delta

## ADDED Requirements

### Requirement: Twin-View Navigation Between Campfire and Living Pyramid
The system SHALL organize Camp Hub as a full-page twin-view workspace separated into a thin top utility bar (brand, stage, win/loss summary, Codex, Save, Portal) and a connected underline tab rail flush with the main viewport switching between `Campfire` (the hearth, Active Vanguard Staging Dais, and Campfire Commons reserve tray at full viewport width) and `Living Pyramid` (the full-page interactive 100-triangle constellation board and recon sidebar). Switching to `Living Pyramid` SHALL unmount the animated hearth canvas cleanly, and when no trial ground is staged the `Living Pyramid` tab SHALL show a subtle visual cue indicating selection is needed.

#### Scenario: Switching between Campfire and Living Pyramid views
- **WHEN** the player clicks `Living Pyramid` in the connected workspace tab rail while viewing `Campfire`
- **THEN** the Camp Hub replaces the Campfire workspace with the full-page Living Pyramid view while retaining the persistent utility bar and tab rail, and clicking `Campfire` returns to the full-width hearth and roster views

#### Scenario: Full-width Campfire layout without War Room sidebar
- **WHEN** the player views `Campfire` in Camp Hub
- **THEN** the Campfire workspace renders the Nexus Hearth, Active Vanguard Staging Dais, and Campfire Commons reserve tray across the full content width without an adjacent Expedition War Room sidebar

## MODIFIED Requirements

### Requirement: Expedition Reconnaissance and Deployment
The system SHALL anchor a single unified bout deployment action (`✦ ENTER BOUT`, appending the staged ground name such as `✦ ENTER BOUT · Warrior` when staged) to the right side of the connected workspace tab rail so players can embark from either the `Campfire` or `Living Pyramid` view without duplicating a second navigation button to the Living Pyramid. While viewing `Campfire` with a trial ground staged, a dedicated non-committing recon preview icon cap SHALL slide out to the left of `✦ ENTER BOUT` whose hover or focus reveals a floating Staged Recon popover displaying the staged ground name, enemy threat budget, and hostile contender token cards (preventing accidental clicks on `✦ ENTER BOUT`); while viewing `Living Pyramid`, detailed reconnaissance SHALL appear in the Living Pyramid Staged Recon sidebar without showing the recon icon cap or popover. The deployment action SHALL be disabled whenever no trial ground is staged, fewer than 1 active hero is assigned, or the active squad exceeds the stage deployment budget (outside localhost dev mode), surfacing the blocking reason via tooltip.

#### Scenario: Viewing stage intel
- **WHEN** the player stages an open triangle on the Living Pyramid view
- **THEN** the Living Pyramid sidebar displays the staged ground name, enemy threat budget, and visual token chips for each enemy in `currentEncounter.units`, and hovering the left-attached recon icon beside `✦ ENTER BOUT` while on `Campfire` reveals the same staged reconnaissance in a floating popover without risking an accidental click into combat

#### Scenario: Deploying active squad to combat
- **WHEN** a trial ground is staged, at least 1 active unit is assigned within the stage deployment budget, and the player clicks `✦ ENTER BOUT` on the right side of the workspace tab rail from either `Campfire` or `Living Pyramid`
- **THEN** the application transitions into the Tactical Combat Arena with the active squad and the staged triangle's encounter

#### Scenario: Blocking deployment when no trial ground is staged
- **WHEN** no triangle is currently staged (`stagedTriangleId` is `null`)
- **THEN** `✦ ENTER BOUT` is disabled with a tooltip instructing the player to select a trial ground on the Living Pyramid, no Staged Recon hover popover is rendered, and the `Living Pyramid` tab displays a subtle attention indicator

## REMOVED Requirements

### Requirement: In-Camp Trial Reroll Control
**Reason**: Random trial rerolling is replaced by deterministic selection across open triangles on the interactive Living Pyramid board.
**Migration**: Players switch matchups by navigating to the `Living Pyramid` view and staging a different open triangle before embarking.
