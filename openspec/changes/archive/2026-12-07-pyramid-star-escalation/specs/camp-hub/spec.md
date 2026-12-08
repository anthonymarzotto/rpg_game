# Spec Delta: Camp Hub

## MODIFIED Requirements

### Requirement: Expedition Reconnaissance and Deployment
The system SHALL anchor a single unified bout deployment action (`✦ ENTER BOUT`, appending the staged ground name such as `✦ ENTER BOUT · Warrior` when staged) to the right side of the connected workspace tab rail so players can embark from either the `Campfire` or `Living Pyramid` view without duplicating a second navigation button to the Living Pyramid. While viewing `Campfire` with a trial ground staged, a dedicated non-committing recon preview icon cap SHALL slide out to the left of `✦ ENTER BOUT` whose hover or focus reveals a floating Staged Recon popover displaying the staged ground name, staged challenge Star Rank (`1★ Kindled`, `2★ Radiant`, or `3★ Ascendant`), enemy threat budget, and hostile contender token cards (preventing accidental clicks on `✦ ENTER BOUT`); while viewing `Living Pyramid`, detailed reconnaissance SHALL appear in the Living Pyramid Staged Recon sidebar without showing the recon icon cap or popover. The deployment action SHALL be disabled whenever no trial ground is staged, fewer than 1 active hero is assigned, or the active squad exceeds the stage deployment budget (outside localhost dev mode), surfacing the blocking reason via tooltip.

#### Scenario: Viewing stage intel
- **WHEN** the player stages an open triangle on the Living Pyramid view
- **THEN** the Living Pyramid sidebar displays the staged ground name, target challenge Star Rank, enemy threat budget, and visual token chips for each enemy in `currentEncounter.units`, and hovering the left-attached recon icon beside `✦ ENTER BOUT` while on `Campfire` reveals the same staged reconnaissance (including the target challenge Star Rank) in a floating popover without risking an accidental click into combat

#### Scenario: Deploying active squad to combat
- **WHEN** a trial ground is staged, at least 1 active unit is assigned within the stage deployment budget, and the player clicks `✦ ENTER BOUT` on the right side of the workspace tab rail from either `Campfire` or `Living Pyramid`
- **THEN** the application transitions into the Tactical Combat Arena with the active squad and the staged triangle's encounter

#### Scenario: Blocking deployment when no trial ground is staged
- **WHEN** no triangle is currently staged (`stagedTriangleId` is `null`)
- **THEN** `✦ ENTER BOUT` is disabled with a tooltip instructing the player to select a trial ground on the Living Pyramid, no Staged Recon hover popover is rendered, and the `Living Pyramid` tab displays a subtle attention indicator
