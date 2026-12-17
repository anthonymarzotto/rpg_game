# Living Pyramid View Specification

## Purpose

Provides the full-page interactive 100-triangle Living Pyramid board interface within Camp Hub, allowing players to inspect constellation trial grounds, read reachability and star-rank status, stage open triangles for upcoming bouts, and review enemy reconnaissance before embarking.

## Requirements

### Requirement: Full-Page 100-Triangle Interactive Board Rendering
The system SHALL render all 100 constellation triangles as an interactive equilateral SVG board occupying the primary viewport area of the Living Pyramid view, visually distinguishing Beyond Reach, Open (`0★` Dormant), Kindled (`1★`), Radiant (`2★`), Locked Ascendant Sanctuary (`3★`), Currently Staged, and Pinned states (with company-unlocked solid and open-reach dashed borders rendered in Company lenses), alongside a board summary showing kindled (`X / 100`), locked (`Y / 100`), and open reach counts.

#### Scenario: Rendering initial all-Novice frontier on a fresh board
- **WHEN** the player opens the Living Pyramid view on a new campaign with only Level-0 Novices and zero claims
- **THEN** all 100 triangles are rendered, the three foundational corners (`Warrior`, `Thief`, `Wizard`) appear as Open reachable grounds with visible labels, all remaining 97 triangles appear visually dimmed as Beyond Reach, and the summary reports `0 / 100` kindled, `0 / 100` locked, and `3` open grounds

#### Scenario: Rendering mixed star ranks and company-unlocked indicators
- **WHEN** the Living Pyramid board contains `1★` Kindled, `2★` Radiant, and `3★` Ascendant Sanctuary triangles alongside company-unlocked classes and their open 1-step neighbors
- **THEN** each tile visually reflects its derived Star Rank (`1★`, `2★`, `3★`), `3★` triangles appear visibly locked and non-stageable, the summary bar reports the exact kindled and `3★` locked counts, and any currently staged triangle displays a distinct staged target highlight
- **AND** in `My Reach` lens, open non-unlocked grounds display a dashed inset border while company-unlocked classes display a crisp solid inset border without competing dot markers

#### Scenario: Rendering board summary when all 100 sanctuaries are locked
- **WHEN** every one of the 100 Living Pyramid triangles holds `3★` Ascendant Sanctuary status
- **THEN** the board summary reports `100 / 100` kindled, `100 / 100` locked, `0` open reach, and displays an all-sanctuaries-locked completion indicator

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

### Requirement: Company-Colored Territory Rendering
In `Territory` lens, the system SHALL tint every claimed (`1★`, `2★`, and `3★`) Living Pyramid triangle using its current owning company's signature color palette—gold/amber for the player's company and each rival company's assigned `crimson`, `teal`, or `violet` banner palette—using clean neutral gridlines without reach/unlock border overlays while preserving clear distinction between `1★` Kindled, `2★` Radiant, and permanently locked `3★` Ascendant Sanctuaries.

#### Scenario: Rendering multi-company claimed territory on the SVG board
- **WHEN** `warrior` is claimed at `1★` by `'player'`, `thief` is claimed at `2★` by `'rival-1'` (`crimson`), and `wizard` is locked at `3★` by `'rival-2'` (`teal`) while `Territory` lens is active
- **THEN** `warrior` renders with the player's gold/amber fill, `thief` renders with `'rival-1'`'s crimson fill, and `wizard` renders with `'rival-2'`'s locked teal sanctuary palette, sanctuary frame, and dark contrast star pips
- **AND** no dashed reach or solid unlock frontier border overlays clutter the `Territory` grid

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
- **THEN** `Territory` lens is active by default, showing multi-company claimed territory fills, subtle open-corner legibility, and all Intent Banners and lockouts without reach/unlock border clutter
- **AND** selecting `My Reach` switches the board to the player's unified Gold/Amber Company lens (keeping player `3★` sanctuaries lit, tinting reachable non-owned tiles softly, highlighting unlocked solid and open dashed inset borders, and keeping Intent Banners and lockouts visible)
- **AND** selecting a Rival Company lens applies the identical Company lens treatment in that rival's banner palette and spotlights its active Intent Banner target

### Requirement: Unified Company Lens Frontier Rendering
When `My Reach` or any Rival Company lens is active, the board SHALL render tiles using that focused company's banner palette—solid fills for its claimed tiles (including `3★` locked sanctuaries), a soft translucent reach tint for reachable non-owned tiles, and uniform muted dark fills for out-of-reach tiles—while coloring `★`/`★★` pips on foreign-held reachable tiles in their current holder's accent color and drawing non-overlapping inset frontier borders above the tile mosaic.

#### Scenario: Viewing My Reach keeps player 3★ sanctuaries lit and unifies frontier fills
- **WHEN** the player switches the active lens to `My Reach` on a board where the player owns a `3★` Ascendant Sanctuary on `wizard`, holds `1★` on `warrior`, `'rival-1'` holds `2★` on `thief` (reachable by the player), and `'rival-2'` holds `1★` on an out-of-reach interior triangle
- **THEN** `wizard` (`3★`) and `warrior` (`1★`) render in the player's gold/amber banner fills at full focus
- **AND** `thief` renders with the player's soft reach tint fill rather than `'rival-1'`'s crimson fill, while `thief`'s `★★` star pips render in `'rival-1'`'s crimson accent color
- **AND** `'rival-2'`'s out-of-reach triangle drops its rival fill to a uniform muted dark slate

#### Scenario: Viewing a Rival Company lens uses identical fill, star-pip, and inset border rules
- **WHEN** the player switches the active lens to `'rival-1'` (`crimson`) while `'rival-1'` has unlocked `warrior`, owns a `3★` sanctuary on `knight`, and can reach a `1★` player-owned `thief` and a `0★` dormant `infiltrator`
- **THEN** `knight` renders in `'rival-1'`'s locked crimson sanctuary fill
- **AND** `thief` and `infiltrator` render in `'rival-1'`'s soft crimson reach tint, with `thief`'s `★` pip colored in the player's gold accent
- **AND** frontier borders render in a dedicated non-interactive inset border layer above the tile mosaic so `warrior`'s solid crimson unlocked border and `infiltrator`'s dashed crimson open-reach border never clip or overpaint each other on shared edges

### Requirement: Lens-Aware Board Legend
The Living Pyramid summary bar SHALL render a compact legend tailored to the active lens: displaying territory ownership, `3★` lock, staged target, and Rival Bout cues in `Territory` lens, and displaying focused-company Owned, Open Reach (dashed), Unlocked (solid), Foreign Holder `★`, and active-lens target cues dynamically tinted to the focused company's banner color in `My Reach` and Rival lenses.

#### Scenario: Legend displays Territory cues in Territory lens
- **WHEN** the player views the Living Pyramid board in `Territory` lens
- **THEN** the legend displays Territory-specific cues (`0★ Open`, `1★–2★ Claimed`, `3★ Locked`, `Staged`, and `Rival Bout`) and omits company reach/unlock border swatches

#### Scenario: Legend displays dynamically tinted Company cues in My Reach and Rival lenses
- **WHEN** the player switches to `My Reach` or a Rival Company lens
- **THEN** the legend updates to display Company-lens cues (`Owned`, `Open Reach`, `Unlocked`, `Holder ★`, plus `Staged` for `My Reach` or `Intent` for a Rival lens) tinted in the focused company's banner color

### Requirement: Compact Rival Scouting Card in Sidebar
When a Rival Company lens is active, the system SHALL render a Compact Rival Scouting Card in the lower sidebar slot (in place of the Staged Recon card so both cards are never stacked simultaneously), displaying the rival's company name, banner badge, current round target, unlocked and claimed tile counts, Active Squad, and Reserves without exposing internal AI style or discipline-lean tags.

#### Scenario: Inspecting a Rival Company lens shows Scouting Card without stacking Staged Recon
- **WHEN** the player has staged `wizard` and switches the Lens Toggle from `Territory` to `'rival-1'`
- **THEN** the sidebar renders the Node Inspector and `'rival-1'`'s Compact Rival Scouting Card (showing active squad units, reserve units, and target intent, with no internal `TALL`/`BALANCED`/`WIDE` or `FORCE`/`FINESSE`/`FOCUS` AI tags)
- **AND** the Staged Recon card is hidden until the player switches back to `Territory` or `My Reach`

#### Scenario: Jumping to a Rival lens from a single-rival Intent indicator
- **WHEN** the player pins a triangle targeted by a single Rival Company in `Territory` lens and clicks that rival's intent chip in the Node Inspector
- **THEN** the active lens switches to that Rival Company's lens so the player can immediately scout their frontier and roster

### Requirement: Embedded Standings Strip and Floating League Overlay
The system SHALL embed a compact Territory League Standings Strip in the Living Pyramid board column showing the active Conjunction Decree LP goal (`Goal: 45 LP`) alongside all 4 companies' `#Rank`, movement, banner color, name, and LP, where clicking a company pill switches the active Pyramid Lens and clicking `Details ▾` opens the expanded League Table and 4x4 Head-to-Head matrix as a floating overlay without shrinking the 100-triangle SVG.

#### Scenario: Expanding Standings opens a floating overlay over the board
- **WHEN** the player clicks `Details ▾` on the Standings Strip inside the Living Pyramid view
- **THEN** the Standings Strip displays the active Conjunction Decree LP goal (`Goal: 45 LP`)
- **AND** the League Table and Head-to-Head matrix open in an overlay anchored beneath the strip without collapsing the SVG stage
- **AND** pressing `Escape`, clicking outside the overlay, or clicking `Hide ▴` closes the overlay

#### Scenario: Clicking a company pill in the Standings Strip switches the Pyramid Lens
- **WHEN** the player clicks `'rival-2'`'s pill in the Standings Strip while viewing `Territory` lens
- **THEN** the active Pyramid Lens switches to `'rival-2'` and the sidebar shows `'rival-2'`'s Rival Scouting Card
- **AND** clicking the player's own pill toggles `My Reach` lens
