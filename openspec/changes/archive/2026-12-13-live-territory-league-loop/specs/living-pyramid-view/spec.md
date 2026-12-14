# Spec Delta

## MODIFIED Requirements

### Requirement: Hover Preview and Click-to-Pin Node Inspector
The system SHALL display a Node Inspector panel alongside the Living Pyramid board that previews any triangle on hover and pins any triangle on click, showing class name, tier, discipline recipe, Star Rank, full `1★ -> 2★ -> 3★` claim history labeled with `Round` numbers, current-round Rival Intent or Rival-vs-Rival lockout, reachability prerequisites when Beyond Reach, and next-challenge stakes (Guardian escalation when uncontested, or equal-cap Rival Face-Off symmetric stakes when targeted by 1 rival).

#### Scenario: Hovering and pinning a Beyond Reach triangle
- **WHEN** the player hovers over and clicks a Beyond Reach triangle such as `Knight` on an all-Novice board
- **THEN** the Node Inspector pins `Knight`, shows its Tier (`2`), discipline recipe (`Force 2, Finesse 0, Focus 0`), Star Rank (`0★ Dormant`), and indicates that it is Beyond Reach while naming its touching prerequisite neighbor (`Warrior`) that can be unlocked or claimed without enabling a stage action

#### Scenario: Inspecting a multi-star claimed triangle shows full claim history and next challenge rank
- **WHEN** the player pins `Warrior` while `Warrior` holds `2★` Radiant with claims by `'player'` on Round 1 and `'rival-1'` on Round 4 and no active rival intent
- **THEN** the Node Inspector displays `2★ Radiant`, lists both historical claims (`1★` Round 1 for `'Your Company'` and `2★` Round 4 for `'rival-1'`'s company name), and previews the next challenge as `3★ Ascendant` (`+30%` Enemy Threat, locks Ascendant Sanctuary)

#### Scenario: Inspecting an open single-rival triangle previews Rival Face-Off stakes
- **WHEN** the player pins an open `1★` Kindled triangle bearing `'rival-1'`'s Intent Banner
- **THEN** the Node Inspector identifies the next challenge as a `2★` Rival Face-Off against `'rival-1'` with equal-cap squad clash stakes (no `+15%` Guardian threat boost) and symmetric `2 LP` / Head-to-Head stakes

#### Scenario: Hovering away returns to the pinned or staged triangle
- **WHEN** the player has pinned `Thief`, hovers temporarily over `Wizard`, and moves the pointer off the board
- **THEN** the Node Inspector previews `Wizard` during hover and restores `Thief` when hover clears

### Requirement: Explicit Triangle Staging Action and Staged Recon Sidebar
The system SHALL provide an explicit staging button inside the Node Inspector for any open, reachable, non-rival-locked triangle—building a Trial Guardian encounter when uncontested or an equal-cap Rival Face-Off encounter against the targeting rival's active squad when 1 rival holds intent—and SHALL display Staged Recon in the sidebar (`Territory` or `My Reach` lens) showing the ground name, Star Rank, `Round N`, Rival Face-Off badge when applicable, contender cards, and threat budget.

#### Scenario: Staging an open triangle populates Staged Recon
- **WHEN** the player pins an open uncontested `1★` Kindled triangle (`Warrior`) and clicks the `2★` staging button while in `Territory` or `My Reach` lens
- **THEN** `Warrior` becomes the staged trial ground on the board at `2★` Radiant, the Staged Recon panel displays `2★ Radiant` and `Round <N>` alongside the detected hostile contenders and escalated enemy threat budget for `Warrior`, and the persistent header updates to show `Warrior` as the staged target

#### Scenario: Staging a single-rival triangle populates Rival Face-Off Staged Recon
- **WHEN** the player pins an open `1★` triangle targeted by `'rival-1'` and clicks the Face-Off staging button
- **THEN** the encounter is assembled with `'rival-1'`'s exact active squad as `'ENEMY'` (`pyramidContext.rivalCompanyId === 'rival-1'`)
- **AND** the Staged Recon sidebar displays a Rival Face-Off indicator naming `'rival-1'` alongside `Round <N>`, `2★ Radiant`, and `'rival-1'`'s staged Wayfarers

#### Scenario: Switching staged ground before embarking
- **WHEN** `Warrior` is staged and the player pins another open, non-rival-locked triangle (`Wizard`) and clicks the staging button
- **THEN** the staged target switches to `Wizard` and the Staged Recon panel updates to show `Wizard`'s deterministically generated contenders and target Star Rank without locking out subsequent switches

## ADDED Requirements

### Requirement: Embedded Standings Strip and Floating League Overlay
The system SHALL embed a compact 1-line Territory League Standings Strip in the Living Pyramid board column showing all 4 companies' `#Rank`, `▲ / ▼ / —` movement, banner color, name, and LP, where clicking a company pill switches the active Pyramid Lens and clicking `Details ▾` opens the expanded League Table (`Pos | Move | Company | LP | W-L | Tiles | 1★ | 2★ | 3★`) and 4x4 Head-to-Head matrix as a floating dropdown overlay without shrinking the 100-triangle SVG.

#### Scenario: Expanding Standings opens a floating overlay over the board
- **WHEN** the player clicks `Details ▾` on the Standings Strip inside the Living Pyramid view
- **THEN** the League Table and Head-to-Head matrix open in an overlay anchored beneath the strip without collapsing the SVG stage
- **AND** pressing `Escape`, clicking outside the overlay, or clicking `Hide ▴` closes the overlay

#### Scenario: Clicking a company pill in the Standings Strip switches the Pyramid Lens
- **WHEN** the player clicks `'rival-2'`'s pill in the Standings Strip while viewing `Territory` lens
- **THEN** the active Pyramid Lens switches to `'rival-2'` and the sidebar shows `'rival-2'`'s Rival Scouting Card
- **AND** clicking the player's own pill toggles `My Reach` lens
