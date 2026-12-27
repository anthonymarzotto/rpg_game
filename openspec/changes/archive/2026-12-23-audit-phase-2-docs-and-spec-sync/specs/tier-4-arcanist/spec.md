# Spec Delta

## MODIFIED Requirements

### Requirement: Arcanist Package Registration and Wildcard Integration
The system SHALL register the Arcanist package in the global class package catalog, map gendered `96_human/<gender>` pixel token assets (`male` and `female`), configure the class badge palette with Deep Arcane Violet (`#5b21b6`) and Geometric Emerald (`#10b981`), include `arcanist` in Stage 6+ Tier-4 enemy encounter generation, and allow eligible units to equip the package or equip `Adaptive Formula`, `Distributive Proof`, and `Exclusion Matrix` as wildcards.

#### Scenario: Equipping Arcanist domain abilities and passive as wildcards
- **WHEN** a unit has unlocked the Arcanist node in their celestial constellation
- **THEN** the unit can equip `Adaptive Formula` or `Distributive Proof` into active wildcard ability slots and `Exclusion Matrix` into an active wildcard passive slot
- **THEN** combat validation confirms the loadout as valid
