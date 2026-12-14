# Spec Delta

## MODIFIED Requirements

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
