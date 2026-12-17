# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Company-Colored Territory Rendering
In `Territory` lens, the system SHALL tint every claimed (`1★`, `2★`, and `3★`) Living Pyramid triangle using its current owning company's signature color palette—gold/amber for the player's company and each rival company's assigned `crimson`, `teal`, or `violet` banner palette—using clean neutral gridlines without reach/unlock border overlays while preserving clear distinction between `1★` Kindled, `2★` Radiant, and permanently locked `3★` Ascendant Sanctuaries.

#### Scenario: Rendering multi-company claimed territory on the SVG board
- **WHEN** `warrior` is claimed at `1★` by `'player'`, `thief` is claimed at `2★` by `'rival-1'` (`crimson`), and `wizard` is locked at `3★` by `'rival-2'` (`teal`) while `Territory` lens is active
- **THEN** `warrior` renders with the player's gold/amber fill, `thief` renders with `'rival-1'`'s crimson fill, and `wizard` renders with `'rival-2'`'s locked teal sanctuary palette, sanctuary frame, and dark contrast star pips
- **AND** no dashed reach or solid unlock frontier border overlays clutter the `Territory` grid

### Requirement: Compact Pyramid Lens Toggle
The system SHALL provide a compact Lens Toggle bar in the Living Pyramid view offering `Territory` (selected by default), `My Reach`, and one tab for each active Rival Company (`Rival A`, `Rival B`, `Rival C` displayed by company name and banner swatch), switching board highlighting immediately without losing the player's staged ground or pinned tile.

#### Scenario: Defaulting to Territory lens and switching to My Reach and Rival lenses
- **WHEN** the player opens the Living Pyramid view
- **THEN** `Territory` lens is active by default, showing multi-company claimed territory fills, subtle open-corner legibility, and all Intent Banners and lockouts without reach/unlock border clutter
- **AND** selecting `My Reach` switches the board to the player's unified Gold/Amber Company lens (keeping player `3★` sanctuaries lit, tinting reachable non-owned tiles softly, highlighting unlocked solid and open dashed inset borders, and keeping Intent Banners and lockouts visible)
- **AND** selecting a Rival Company lens applies the identical Company lens treatment in that rival's banner palette and spotlights its active Intent Banner target
