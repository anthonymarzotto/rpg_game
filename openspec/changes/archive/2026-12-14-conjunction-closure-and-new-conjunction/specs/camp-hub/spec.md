# Spec Delta

## MODIFIED Requirements

### Requirement: Camp Hub League Rank Pill and In-Place Standings Overlay
The system SHALL display an interactive `#Rank · X / Y LP` pill (showing current League Points against the active Conjunction Decree target `Y`, with `▲ / ▼ / —` rank movement) in the Camp Hub top utility bar that opens an in-place Standings overlay showing the active Decree goal, 4-company League Table, and 4x4 Head-to-Head matrix over whichever tab (`Campfire` or `Living Pyramid`) is active without switching tabs.

#### Scenario: Opening League Standings in place from Campfire
- **WHEN** the player clicks the `#Rank · X / 45 LP` pill in the Camp Hub top utility bar while viewing `Campfire`
- **THEN** an in-place Standings overlay opens displaying the active Conjunction Decree goal (`First to 45 LP`), the League Table (`Pos | Move | Company | LP | W-L | Tiles | 1★ | 2★ | 3★`), and the 4x4 Head-to-Head matrix while keeping `Campfire` active behind it
- **AND** dismissing the overlay (close button, backdrop click, or `Escape`) returns cleanly to `Campfire`
