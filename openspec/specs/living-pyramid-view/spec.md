# Living Pyramid View Specification

## Purpose

Provides the full-page interactive 100-triangle Living Pyramid board interface within Camp Hub, allowing players to inspect constellation trial grounds, read reachability and star-rank status, stage open triangles for upcoming bouts, and review enemy reconnaissance before embarking.

## Requirements

### Requirement: Full-Page 100-Triangle Interactive Board Rendering
The system SHALL render all 100 constellation triangles as an interactive equilateral SVG board occupying the primary viewport area of the Living Pyramid view, visually distinguishing Beyond Reach, Open (`0★` Dormant), Company-Unlocked, Kindled (`1★`), Radiant (`2★`), Locked Ascendant Sanctuary (`3★`), Currently Staged, and Pinned states, alongside a board summary showing total kindled triangles (`X / 100`), permanently locked `3★` Ascendant Sanctuaries (`Y / 100`), and open reachable ground count (displaying an all-sanctuaries-locked status when all 100 triangles reach `3★`).

#### Scenario: Rendering initial all-Novice frontier on a fresh board
- **WHEN** the player opens the Living Pyramid view on a new campaign with only Level-0 Novices and zero claims
- **THEN** all 100 triangles are rendered, the three foundational corners (`Warrior`, `Thief`, `Wizard`) appear as Open reachable grounds with visible labels, all remaining 97 triangles appear visually dimmed as Beyond Reach, and the summary reports `0 / 100` kindled, `0 / 100` locked, and `3` open grounds

#### Scenario: Rendering mixed star ranks and company-unlocked indicators
- **WHEN** the Living Pyramid board contains `1★` Kindled, `2★` Radiant, and `3★` Ascendant Sanctuary triangles alongside company-unlocked classes and their open 1-step neighbors
- **THEN** each tile visually reflects its derived Star Rank (`1★`, `2★`, `3★`), open non-unlocked grounds display a dashed border while company-unlocked classes display a crisp solid border without competing dot markers, `3★` triangles appear visibly locked and non-stageable, the summary bar reports the exact kindled and `3★` locked counts, and any currently staged triangle displays a distinct staged target highlight

#### Scenario: Rendering board summary when all 100 sanctuaries are locked
- **WHEN** every one of the 100 Living Pyramid triangles holds `3★` Ascendant Sanctuary status
- **THEN** the board summary reports `100 / 100` kindled, `100 / 100` locked, `0` open reach, and displays an all-sanctuaries-locked completion indicator

### Requirement: Hover Preview and Click-to-Pin Node Inspector
The system SHALL display a Node Inspector panel alongside the Living Pyramid board that previews any triangle live on pointer hover and locks inspection onto any triangle on click (including Beyond Reach and `3★` Locked triangles), displaying the class name, tier, `(Force, Finesse, Focus)` discipline recipe, current Star Rank, full chronological `1★ -> 2★ -> 3★` claim history when claimed (owner and Trial number for each claimed star), upcoming challenge Star Rank and threat escalation note when open (`1★ Kindled`, `2★ Radiant · +15% Threat`, or `3★ Ascendant · +30% Threat · Locks Sanctuary`), and reachability status (listing touching neighbor class names that can be unlocked or claimed to grant access when Beyond Reach). The system SHALL NOT display a separate First-Clear status or bonus indicator and SHALL NOT require or trigger staging on double-click.

#### Scenario: Hovering and pinning a Beyond Reach triangle
- **WHEN** the player hovers over and clicks a Beyond Reach triangle such as `Knight` on an all-Novice board
- **THEN** the Node Inspector pins `Knight`, shows its Tier (`2`), discipline recipe (`Force 2, Finesse 0, Focus 0`), Star Rank (`0★ Dormant`), and indicates that it is Beyond Reach while naming its touching prerequisite neighbor (`Warrior`) that can be unlocked or claimed without enabling a stage action

#### Scenario: Inspecting a multi-star claimed triangle shows full claim history and next challenge rank
- **WHEN** the player pins `Warrior` while `Warrior` holds `2★` Radiant with claims on Trial 1 and Trial 4
- **THEN** the Node Inspector displays `2★ Radiant`, lists both historical claims (`1★` Trial 1 and `2★` Trial 4 with owner labels), and previews the next challenge as `3★ Ascendant` (`+30%` Enemy Threat, locks Ascendant Sanctuary)

#### Scenario: Hovering away returns to the pinned or staged triangle
- **WHEN** the player has pinned `Thief`, hovers temporarily over `Wizard`, and moves the pointer off the board
- **THEN** the Node Inspector previews `Wizard` during hover and restores `Thief` when hover clears

### Requirement: Explicit Triangle Staging Action and Staged Recon Sidebar
The system SHALL provide an explicit staging button inside the Node Inspector whenever the inspected triangle is open and reachable, labeling the target challenge Star Rank (`1★`, `2★`, or `3★`) and enabling the player to stage that triangle as the upcoming bout target and freely switch to another open triangle before embarking. Once a triangle is staged, the Living Pyramid sidebar SHALL display a Staged Recon card showing the staged ground name, target challenge Star Rank (`1★ Kindled`, `2★ Radiant`, or `3★ Ascendant`), detected enemy contender token cards, and enemy threat budget; when no triangle is staged, the sidebar SHALL omit explanatory placeholder filler text.

#### Scenario: Staging an open triangle populates Staged Recon
- **WHEN** the player pins an open `1★` Kindled triangle (`Warrior`) and clicks the `2★` staging button
- **THEN** `Warrior` becomes the staged trial ground on the board at `2★` Radiant, the Staged Recon panel displays the `2★ Radiant` challenge badge alongside the detected hostile contenders and escalated enemy threat budget for `Warrior`, and the persistent header updates to show `Warrior` as the staged target

#### Scenario: Switching staged ground before embarking
- **WHEN** `Warrior` is staged and the player pins another open triangle (`Wizard`) and clicks the staging button
- **THEN** the staged target switches to `Wizard` and the Staged Recon panel updates to show `Wizard`'s deterministically generated enemy contenders and target Star Rank without locking out subsequent switches
