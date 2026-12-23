# Spec Delta

## MODIFIED Requirements

### Requirement: Dragoon Package Registration and Wildcard Integration
The system SHALL register the Dragoon package in the global class package catalog, map gendered `07_human/<gender>` pixel token assets (`male` and `female`), configure the class badge palette with Deep Dragon Violet and Radiant Crimson, and allow eligible units to equip the package or equip `Piercing Thrust` and `Wyrmflame Breath` as wildcard abilities.

#### Scenario: Equipping Dragoon abilities as wildcards
- **WHEN** a unit has unlocked the Dragoon node in their celestial constellation
- **THEN** the unit can equip `Piercing Thrust` or `Wyrmflame Breath` into active wildcard ability slots
- **THEN** combat validation confirms the loadout as valid
