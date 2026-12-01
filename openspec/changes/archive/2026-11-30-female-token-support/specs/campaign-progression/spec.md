# Spec Delta

## MODIFIED Requirements

### Requirement: Campaign Initialization
The system SHALL initialize a new campaign with unique run metadata, an initial stage index of 1, and a roster containing 3 procedurally generated Level-0 Novices with rolled starter kits, unique IDs, zeroed accumulated XP, deterministic gender assignments (`'male' | 'female'`), and gender-matched procedural names. Whenever `initialSquadSize >= 2`, the initial starting squad SHALL deterministically include at least one `'male'` unit and at least one `'female'` unit without biasing a fixed roster slot to a specific gender.

#### Scenario: New campaign creation
- **WHEN** `createCampaign` is called with optional configuration
- **THEN** the returned `CampaignState` has stage 1, an empty history, 3 Novice units in the roster, and all 3 units assigned to `activeSquadIds`

#### Scenario: Mixed-gender Trial 1 starting squad guarantee
- **WHEN** `createCampaign` is called with any seed and an initial squad size of 2 or more (default 3)
- **THEN** the starting roster contains at least one `'male'` unit and at least one `'female'` unit
- **AND** each unit's first name is drawn from the name pool matching its assigned gender
- **AND** repeating `createCampaign` with the same seed reproduces identical unit genders, names, and starter kits

#### Scenario: Camp Novice recruitment gender assignment
- **WHEN** a new Novice is recruited in camp via `recruitNovice`
- **THEN** the recruit is assigned `'male'` or `'female'` with equal 50/50 probability using the provided PRNG and receives a compound name matching that gender
