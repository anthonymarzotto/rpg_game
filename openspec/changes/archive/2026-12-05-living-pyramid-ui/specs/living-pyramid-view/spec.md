# Living Pyramid View Specification

## Purpose

Provides the full-page interactive 100-triangle Living Pyramid board interface within Camp Hub, allowing players to inspect constellation trial grounds, read reachability and star-rank status, stage open triangles for upcoming bouts, and review enemy reconnaissance before embarking.

## ADDED Requirements

### Requirement: Full-Page 100-Triangle Interactive Board Rendering
The system SHALL render all 100 constellation triangles as an interactive equilateral SVG board occupying the primary viewport area of the Living Pyramid view, visually distinguishing Beyond Reach, Open (`0★` Dormant), Company-Unlocked, Kindled (`1★`), Radiant (`2★`), Locked Ascendant Sanctuary (`3★`), Currently Staged, and Pinned states, alongside a board summary showing total kindled triangles (`X / 100`) and open reachable ground count.

#### Scenario: Rendering initial all-Novice frontier on a fresh board
- **WHEN** the player opens the Living Pyramid view on a new campaign with only Level-0 Novices and zero claims
- **THEN** all 100 triangles are rendered, the three foundational corners (`Warrior`, `Thief`, `Wizard`) appear as Open reachable grounds with visible labels, all remaining 97 triangles appear visually dimmed as Beyond Reach, and the summary reports `0 / 100` kindled and `3` open grounds

#### Scenario: Rendering mixed star ranks and company-unlocked indicators
- **WHEN** the Living Pyramid board contains `1★` Kindled, `2★` Radiant, and `3★` Ascendant Sanctuary triangles alongside company-unlocked classes and their open 1-step neighbors
- **THEN** each tile visually reflects its derived Star Rank (`1★`, `2★`, `3★`), open non-unlocked grounds display a dashed border while company-unlocked classes display a crisp solid border without competing dot markers, `3★` triangles appear visibly locked and non-stageable, and any currently staged triangle displays a distinct staged target highlight

### Requirement: Hover Preview and Click-to-Pin Node Inspector
The system SHALL display a Node Inspector panel alongside the Living Pyramid board that previews any triangle live on pointer hover and locks inspection onto any triangle on click (including Beyond Reach and `3★` Locked triangles), displaying the class name, tier, `(Force, Finesse, Focus)` discipline recipe, current Star Rank and claim summary if claimed, and reachability status (listing touching neighbor class names that grant access when Beyond Reach). The system SHALL NOT display a separate First-Clear status or bonus indicator and SHALL NOT require or trigger staging on double-click.

#### Scenario: Hovering and pinning a Beyond Reach triangle
- **WHEN** the player hovers over and clicks a Beyond Reach triangle such as `Knight` on an all-Novice board
- **THEN** the Node Inspector pins `Knight`, shows its Tier (`2`), discipline recipe (`Force 2, Finesse 0, Focus 0`), Star Rank (`0★ Dormant`), and indicates that it is Beyond Reach while naming its touching prerequisite neighbor (`Warrior`) without enabling a stage action

#### Scenario: Hovering away returns to the pinned or staged triangle
- **WHEN** the player has pinned `Thief`, hovers temporarily over `Wizard`, and moves the pointer off the board
- **THEN** the Node Inspector previews `Wizard` during hover and restores `Thief` when hover clears

### Requirement: Explicit Triangle Staging Action and Staged Recon Sidebar
The system SHALL provide a `Stage Trial Ground` button inside the Node Inspector whenever the inspected triangle is open and reachable, enabling the player to stage that triangle as the upcoming bout target and freely switch to another open triangle before embarking. Once a triangle is staged, the Living Pyramid sidebar SHALL display a Staged Recon card showing the staged ground name, detected enemy contender token cards, and enemy threat budget; when no triangle is staged, the sidebar SHALL omit explanatory placeholder filler text.

#### Scenario: Staging an open triangle populates Staged Recon
- **WHEN** the player pins an open triangle (`Warrior`) and clicks `Stage Trial Ground`
- **THEN** `Warrior` becomes the staged trial ground on the board, the Staged Recon panel displays the detected hostile contenders and threat budget for `Warrior`, and the persistent header updates to show `Warrior` as the staged target

#### Scenario: Switching staged ground before embarking
- **WHEN** `Warrior` is staged and the player pins another open triangle (`Wizard`) and clicks `Stage Trial Ground`
- **THEN** the staged target switches to `Wizard` and the Staged Recon panel updates to show `Wizard`'s deterministically generated enemy contenders without locking out subsequent switches
