# visual-dice-tumbler-tray Specification Delta

## ADDED Requirements

### Requirement: Rapid Multi-Strike Combo Sequence in Clash Diorama
When an attack ability produces multiple per-strike breakdowns (`AttackResolution.strikeBreakdowns.length > 1`), `DiceTumblerTray` SHALL keep a single clash diorama open and animate each strike in rapid sequential beats (~`5s` total across 3 strikes) with a live per-strike pill header strip, step-by-step target HP transitions, early-KO termination when the target reaches `0 HP`, and immediate skip-to-final support.

#### Scenario: Rapid 3-beat combo ticks HP down per strike inside one diorama
- **WHEN** `Flurry of Blows` executes with 3 strikes while the visual dice tumbler tray is active
- **THEN** a single clash diorama opens displaying a 3-strike header strip (`Strike 1`, `Strike 2`, `Strike 3`)
- **THEN** each beat animates its d20 check and damage roll in accelerated combo pacing, updating the strike pill and stepping the target's HP bar downward after each connecting strike
- **THEN** upon completion or skip, battlefield floating damage numbers cascade cleanly in staggered succession without overlapping

#### Scenario: Early target defeat terminates remaining combo beats
- **WHEN** strike 2 of a 3-strike ability reduces the target to `0 HP` (`strikeBreakdowns.length === 2`)
- **THEN** the diorama plays only the 2 resolved beats, transitions the target sprite to its defeated state on beat 2 settle, and completes cleanly without animating a third beat
