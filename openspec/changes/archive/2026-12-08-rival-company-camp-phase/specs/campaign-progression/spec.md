# Spec Delta

## MODIFIED Requirements

### Requirement: Campaign Initialization
The system SHALL initialize a new campaign with unique run metadata, an initial stage index of 1, a roster containing 4 procedurally generated Level-0 Novices (`40/40` Stage 1 deployment readiness) with rolled starter kits, unique IDs, zeroed accumulated XP, deterministic gender assignments (`'male' | 'female'`), and gender-matched procedural names, an initial all-Dormant Living Pyramid board with `stagedTriangleId` set to `null`, 3 deterministically drafted Rival Companies (`rivalCompanies`) with distinct banner color families, distinct names excluding the player's company name, and starting 4-Novice rosters, and `currentEncounter` set to `undefined` until the player explicitly stages an open triangle. Whenever `initialSquadSize >= 2`, the initial starting squad SHALL deterministically include at least one `'male'` unit and at least one `'female'` unit without biasing a fixed roster slot to a specific gender.

#### Scenario: New campaign creation
- **WHEN** `createCampaign` is called with optional configuration
- **THEN** the returned `CampaignState` has stage 1, an empty history, 4 Novice units in the roster, all 4 units assigned to `activeSquadIds`, `pyramidBoard.stagedTriangleId` equal to `null`, 3 initialized `rivalCompanies` each with 4 Level-0 Novices and distinct banner color families, and `currentEncounter` equal to `undefined`

#### Scenario: Mixed-gender Trial 1 starting squad guarantee
- **WHEN** `createCampaign` is called with any seed and an initial squad size of 2 or more (default 4)
- **THEN** the starting roster contains at least one `'male'` unit and at least one `'female'` unit
- **AND** each unit's first name is drawn from the name pool matching its assigned gender
- **AND** repeating `createCampaign` with the same seed reproduces identical unit genders, names, starter kits, and drafted `rivalCompanies`

#### Scenario: Camp Novice recruitment gender assignment
- **WHEN** a new Novice is recruited in camp via `recruitNovice`
- **THEN** the recruit is assigned `'male'` or `'female'` with equal 50/50 probability using the provided PRNG and receives a compound name matching that gender
