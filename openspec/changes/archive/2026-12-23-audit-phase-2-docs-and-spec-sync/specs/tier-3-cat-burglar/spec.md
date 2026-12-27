# Spec Delta

## MODIFIED Requirements

### Requirement: Global Catalog and Campaign Integration
The system SHALL register the Cat-burglar package in the global class catalog, include Cat-burglar in Stage 5+ enemy generation pools with dynamic threat budgeting, and map gendered pixel token assets (`83_human/<gender>`) with dedicated class badge palette colors.

#### Scenario: Spawning Cat-burglar in campaign encounters
- **WHEN** an encounter is generated at Stage 5 or higher with sufficient threat budget (55+ points)
- **THEN** enemy units can be instantiated as `cat-burglar` with full progression constellation `['thief', 'infiltrator', 'cat-burglar']`

#### Scenario: Resolving Cat-burglar badge styling
- **WHEN** `getClassBadgePalette('cat-burglar')` is resolved
- **THEN** it returns dedicated non-default theme colors matching the Rogue/Mage hybrid aesthetic
