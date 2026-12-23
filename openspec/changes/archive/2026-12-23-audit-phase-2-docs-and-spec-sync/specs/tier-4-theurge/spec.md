# Spec Delta

## MODIFIED Requirements

### Requirement: Theurge Package Registration and Wildcard Integration
The system SHALL register the Theurge package in the global class package catalog, map gendered `79_human/<gender>` pixel token assets (`male` and `female`), configure the class badge palette with Empyrean Azure (`#1e3a8a`) and Celestial Gold (`#f59e0b`), include `theurge` in Stage 6+ Tier-4 enemy encounter generation, and allow eligible units to equip the package or equip `Absolution`, `Empyrean Pillar`, and `Theurgic Synergy` as wildcards.

#### Scenario: Equipping Theurge domain abilities and passive as wildcards
- **WHEN** a unit has unlocked the Theurge node in their celestial constellation
- **THEN** the unit can equip `Absolution` or `Empyrean Pillar` into active wildcard ability slots and `Theurgic Synergy` into an active wildcard passive slot
- **THEN** combat validation confirms the loadout as valid
