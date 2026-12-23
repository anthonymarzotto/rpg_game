# Spec Delta

## MODIFIED Requirements

### Requirement: Philanderer Package Registration and Wildcard Integration
The system SHALL register the Philanderer package in the global class package catalog, map gendered `84_human/<gender>` pixel token assets (`male` and `female`), configure the class badge palette with Velvet Rose (`#9f1239` / `#f43f5e`), include `philanderer` in Stage 6+ Tier-4 enemy encounter generation, and allow eligible units to equip the package or equip `Beckoning Glance`, `Looking-Glass Glare`, and `Captivating Presence` as wildcards.

#### Scenario: Equipping Philanderer domain abilities as wildcards
- **WHEN** a unit has unlocked the Philanderer node in their celestial constellation
- **THEN** the unit can equip `Beckoning Glance` or `Looking-Glass Glare` into active wildcard ability slots and `Captivating Presence` into an active wildcard passive slot
- **THEN** combat validation confirms the loadout as valid
