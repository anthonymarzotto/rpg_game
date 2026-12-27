# Spec Delta

## ADDED Requirements

### Requirement: Dynamic Tier 1-9 Enemy Pool and Formation Role Resolution
The encounter generator SHALL derive eligible enemy class pools for every tier (`1..9`) dynamically by grouping `CLASS_CATALOG` entries that have a registered `ClassPackage` by `totalPoints`, and SHALL resolve frontline/anchor placement preferences from declarative `ClassPackage.formationRole` metadata rather than hardcoded `TIER1..4_CLASSES` arrays or class-ID conditionals (`'knight'`, `'shield-bearer'`).

#### Scenario: Newly authored Tier 5 class enters procedural encounter pools automatically
- **WHEN** a Tier 5 class package is added to `CLASS_PACKAGES` and `assembleEnemySquad` generates an encounter with sufficient budget (`>= 85` threat)
- **THEN** the Tier 5 class is automatically eligible for selection without modifying `src/core/campaign/encounterGenerator.ts`

#### Scenario: Frontline anchor formation uses declarative formationRole metadata
- **WHEN** `placeSquadTactically` places an enemy unit whose `ClassPackage` declares `formationRole: 'frontline_anchor'`
- **THEN** the placer applies frontline anchor scoring based on `formationRole` rather than matching literal class IDs
