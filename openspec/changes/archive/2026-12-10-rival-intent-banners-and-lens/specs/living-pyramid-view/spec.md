# Spec Delta

## ADDED Requirements

### Requirement: Company-Colored Territory Rendering
The system SHALL tint every claimed (`1★`, `2★`, and `3★`) Living Pyramid triangle using its current owning company's signature color palette—gold/amber for the player's company and each rival company's assigned `crimson`, `teal`, or `violet` banner palette—while preserving clear visual distinction between `1★` Kindled, `2★` Radiant, and permanently locked `3★` Ascendant Sanctuaries.

#### Scenario: Rendering multi-company claimed territory on the SVG board
- **WHEN** `warrior` is claimed at `1★` by `'player'`, `thief` is claimed at `2★` by `'rival-1'` (`crimson`), and `wizard` is locked at `3★` by `'rival-2'` (`teal`)
- **THEN** `warrior` renders with the player's gold/amber fill, `thief` renders with `'rival-1'`'s crimson fill, and `wizard` renders with `'rival-2'`'s locked teal sanctuary palette and dark contrast star pips

### Requirement: Telegraphed Intent Banners and Rival-vs-Rival Lockout Indicators
The system SHALL render a colored Intent Banner marker in the targeting rival's banner color on every triangle targeted by a single Rival Company this round, and SHALL render a dual-color Rival-vs-Rival lockout emblem and scrim on any triangle targeted by 2 Rival Companies alongside a `"Rival Bout: <Rival A> vs. <Rival B>"` lockout indicator in the Node Inspector.

#### Scenario: Rendering a single-rival Intent Banner and a 2-rival lockout on the SVG
- **WHEN** `'rival-1'` and `'rival-2'` both target `warrior` while `'rival-3'` targets `wizard`
- **THEN** `warrior` displays a dual-color Rival-vs-Rival lockout indicator on the SVG board and reports `data-rival-locked="true"`
- **AND** `wizard` displays `'rival-3'`'s single-rival colored Intent Banner marker and reports `data-rival-locked="false"`

#### Scenario: Inspecting a Rival-vs-Rival locked triangle disables staging
- **WHEN** the player hovers or pins `warrior` while `'rival-1'` and `'rival-2'` both target `warrior`
- **THEN** the Node Inspector displays `"Rival Bout: <Rival 1 Name> vs. <Rival 2 Name>"` indicating the ground is locked for this round
- **AND** the staging button is not enabled for `warrior`

### Requirement: Compact Pyramid Lens Toggle
The system SHALL provide a compact Lens Toggle bar in the Living Pyramid view offering `Territory` (selected by default), `My Reach`, and one tab for each active Rival Company (`Rival A`, `Rival B`, `Rival C` displayed by company name and banner swatch), switching board highlighting immediately without losing the player's staged ground or pinned tile.

#### Scenario: Defaulting to Territory lens and switching to My Reach and Rival lenses
- **WHEN** the player opens the Living Pyramid view
- **THEN** `Territory` lens is active by default, showing company-colored claimed territory, all Intent Banners and lockouts, and outlined player open grounds
- **AND** selecting `My Reach` dims tiles outside the player's open frontier while keeping Intent Banners and lockouts visible
- **AND** selecting a Rival Company lens dims tiles outside that rival's frontier, highlights that rival's unlocked classes and open reach in its banner color, and spotlights its active Intent Banner target

### Requirement: Compact Rival Scouting Card in Sidebar
When a Rival Company lens is active, the system SHALL render a Compact Rival Scouting Card in the lower sidebar slot (in place of the Staged Recon card so both cards are never stacked simultaneously), displaying the rival's company name, banner badge, current round target, unlocked and claimed tile counts, Active Squad, and Reserves without exposing internal AI style or discipline-lean tags.

#### Scenario: Inspecting a Rival Company lens shows Scouting Card without stacking Staged Recon
- **WHEN** the player has staged `wizard` and switches the Lens Toggle from `Territory` to `'rival-1'`
- **THEN** the sidebar renders the Node Inspector and `'rival-1'`'s Compact Rival Scouting Card (showing active squad units, reserve units, and target intent, with no internal `TALL`/`BALANCED`/`WIDE` or `FORCE`/`FINESSE`/`FOCUS` AI tags)
- **AND** the Staged Recon card is hidden until the player switches back to `Territory` or `My Reach`

#### Scenario: Jumping to a Rival lens from a single-rival Intent indicator
- **WHEN** the player pins a triangle targeted by a single Rival Company in `Territory` lens and clicks that rival's intent chip in the Node Inspector
- **THEN** the active lens switches to that Rival Company's lens so the player can immediately scout their frontier and roster

## MODIFIED Requirements

### Requirement: Hover Preview and Click-to-Pin Node Inspector
The system SHALL display a Node Inspector panel alongside the Living Pyramid board that previews any triangle live on pointer hover and locks inspection onto any triangle on click (including Beyond Reach, `3★` Locked, and Rival-vs-Rival Locked triangles), displaying the class name, tier, `(Force, Finesse, Focus)` discipline recipe, current Star Rank, full chronological `1★ -> 2★ -> 3★` claim history when claimed (resolving owner labels to `'Your Company'` or the Rival Company's display name and Trial number for each claimed star), current-round Rival Intent or `"Rival Bout: A vs. B"` lockout status when present, upcoming challenge Star Rank and threat escalation note when open and not rival-locked (`1★ Kindled`, `2★ Radiant · +15% Threat`, or `3★ Ascendant · +30% Threat · Locks Sanctuary`), and reachability status (listing touching neighbor class names that can be unlocked or claimed to grant access when Beyond Reach). The system SHALL NOT display a separate First-Clear status or bonus indicator and SHALL NOT require or trigger staging on double-click.

#### Scenario: Hovering and pinning a Beyond Reach triangle
- **WHEN** the player hovers over and clicks a Beyond Reach triangle such as `Knight` on an all-Novice board
- **THEN** the Node Inspector pins `Knight`, shows its Tier (`2`), discipline recipe (`Force 2, Finesse 0, Focus 0`), Star Rank (`0★ Dormant`), and indicates that it is Beyond Reach while naming its touching prerequisite neighbor (`Warrior`) that can be unlocked or claimed without enabling a stage action

#### Scenario: Inspecting a multi-star claimed triangle shows full claim history and next challenge rank
- **WHEN** the player pins `Warrior` while `Warrior` holds `2★` Radiant with claims by `'player'` on Trial 1 and `'rival-1'` on Trial 4
- **THEN** the Node Inspector displays `2★ Radiant`, lists both historical claims (`1★` Trial 1 for `'Your Company'` and `2★` Trial 4 for `'rival-1'`'s company name), and previews the next challenge as `3★ Ascendant` (`+30%` Enemy Threat, locks Ascendant Sanctuary)

#### Scenario: Hovering away returns to the pinned or staged triangle
- **WHEN** the player has pinned `Thief`, hovers temporarily over `Wizard`, and moves the pointer off the board
- **THEN** the Node Inspector previews `Wizard` during hover and restores `Thief` when hover clears

### Requirement: Explicit Triangle Staging Action and Staged Recon Sidebar
The system SHALL provide an explicit staging button inside the Node Inspector whenever the inspected triangle is open, reachable by the player, and not locked by a Rival-vs-Rival bout for the current round, labeling the target challenge Star Rank (`1★`, `2★`, or `3★`) and enabling the player to stage that triangle as the upcoming bout target and freely switch to another open triangle before embarking. Once a triangle is staged and the active lens is `Territory` or `My Reach`, the Living Pyramid sidebar SHALL display a Staged Recon card showing the staged ground name, target challenge Star Rank (`1★ Kindled`, `2★ Radiant`, or `3★ Ascendant`), actual detected enemy contender token cards, and enemy threat budget; when no triangle is staged, the sidebar SHALL omit explanatory placeholder filler text.

#### Scenario: Staging an open triangle populates Staged Recon
- **WHEN** the player pins an open `1★` Kindled triangle (`Warrior`) and clicks the `2★` staging button while in `Territory` or `My Reach` lens
- **THEN** `Warrior` becomes the staged trial ground on the board at `2★` Radiant, the Staged Recon panel displays the `2★ Radiant` challenge badge alongside the detected hostile contenders and escalated enemy threat budget for `Warrior`, and the persistent header updates to show `Warrior` as the staged target

#### Scenario: Switching staged ground before embarking
- **WHEN** `Warrior` is staged and the player pins another open, non-rival-locked triangle (`Wizard`) and clicks the staging button
- **THEN** the staged target switches to `Wizard` and the Staged Recon panel updates to show `Wizard`'s deterministically generated enemy contenders and target Star Rank without locking out subsequent switches
