# Spec Delta

## MODIFIED Requirements

### Requirement: Ballistician Package Registration and Wildcard Integration
The system SHALL register the Ballistician package in the global class package catalog, map gendered `65_human/<gender>` pixel token assets (`male` and `female`), configure the class badge palette with Engineer Emerald and Safety Crimson, and allow eligible units to equip the package or equip `Shrapnel Canister` and `Sighting Bolt` as wildcard abilities.

#### Scenario: Equipping Ballistician abilities as wildcards
- **WHEN** a unit has unlocked the Ballistician node in their celestial constellation
- **THEN** the unit can equip `Shrapnel Canister` or `Sighting Bolt` into active wildcard ability slots
- **THEN** combat validation confirms the loadout as valid
