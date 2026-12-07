# Campaign Progression Specification Delta

## MODIFIED Requirements

### Requirement: Campaign Initialization
The system SHALL initialize a new campaign with unique run metadata, an initial stage index of 1, a roster containing 3 procedurally generated Level-0 Novices with rolled starter kits, unique IDs, zeroed accumulated XP, deterministic gender assignments (`'male' | 'female'`), and gender-matched procedural names, an initial all-Dormant Living Pyramid board with `stagedTriangleId` set to `null`, and `currentEncounter` set to `undefined` until the player explicitly stages an open triangle. Whenever `initialSquadSize >= 2`, the initial starting squad SHALL deterministically include at least one `'male'` unit and at least one `'female'` unit without biasing a fixed roster slot to a specific gender.

#### Scenario: New campaign creation
- **WHEN** `createCampaign` is called with optional configuration
- **THEN** the returned `CampaignState` has stage 1, an empty history, 3 Novice units in the roster, all 3 units assigned to `activeSquadIds`, `pyramidBoard.stagedTriangleId` equal to `null`, and `currentEncounter` equal to `undefined`

#### Scenario: Mixed-gender Trial 1 starting squad guarantee
- **WHEN** `createCampaign` is called with any seed and an initial squad size of 2 or more (default 3)
- **THEN** the starting roster contains at least one `'male'` unit and at least one `'female'` unit
- **AND** each unit's first name is drawn from the name pool matching its assigned gender
- **AND** repeating `createCampaign` with the same seed reproduces identical unit genders, names, and starter kits

#### Scenario: Camp Novice recruitment gender assignment
- **WHEN** a new Novice is recruited in camp via `recruitNovice`
- **THEN** the recruit is assigned `'male'` or `'female'` with equal 50/50 probability using the provided PRNG and receives a compound name matching that gender

### Requirement: Battle Victory Reconciliation
Upon resolving a combat victory, the system SHALL retain 100% of the accumulated in-battle party XP pool for player distribution, restore all roster units to full maximum HP, credit the player's allocated XP shares to each squad unit's `accumulatedXp`, increment the campaign stage index by 1, record a `1★` player claim on `pyramidBoard` if the staged triangle is currently `0★` Dormant, clear `pyramidBoard.stagedTriangleId` to `null` and `currentEncounter` to `undefined` for explicit next-ground selection, and log the victory in campaign history.

#### Scenario: Victory transition
- **WHEN** `resolveCampaignVictory` is invoked with a completed combat result and unit XP allocations distributed from the 100% retained party pool while `warrior` (`0★`) is staged
- **THEN** squad HP is fully restored, each squad unit's `accumulatedXp` increases by their allocated share, the campaign stage increments by 1, `warrior` records a `1★` player claim for the completed stage, `pyramidBoard.stagedTriangleId` becomes `null`, `currentEncounter` becomes `undefined`, and history records the win

#### Scenario: Victory transition with projected threat generation
- **WHEN** `resolveCampaignVictory` is invoked for a victorious squad containing units with pending level ascensions
- **THEN** `currentEncounter` is cleared to `undefined` and `pyramidBoard.stagedTriangleId` resets to `null` rather than pre-generating an encounter before the player allocates XP and explicitly stages their next Living Pyramid ground

### Requirement: Battle Defeat Reconciliation
Upon resolving a combat defeat, the system SHALL retain 50% (`Math.floor(pool * 0.5)`) of the accumulated in-battle party XP pool for player distribution, restore all roster units to full maximum HP, credit the player's allocated XP shares to each squad unit's `accumulatedXp`, preserve the current stage index, `pyramidBoard.stagedTriangleId`, and `currentEncounter` (without mutating tile claims), and log the defeat in campaign history.

#### Scenario: Defeat transition
- **WHEN** `resolveCampaignDefeat` is invoked with a failed combat result and unit XP allocations distributed from the 50% retained party pool while `warrior` is staged
- **THEN** squad HP is fully restored, each squad unit's `accumulatedXp` increases by their allocated share of the halved pool, the stage index does not advance, `pyramidBoard.stagedTriangleId` and `currentEncounter` remain intact for retry or re-staging, no claim is added to `warrior`, and the defeat is recorded in history

### Requirement: Camp Roster and Loadout Management
In Camp, the system SHALL allow players to change a unit's active class from their unlocked constellation, configure wildcard ability and passive slots, and assign which roster units are deployed in the active combat squad.
The system SHALL strictly restrict wildcard ability slots to Domain Pool abilities from unlocked constellation classes and off-node milestone unlocked abilities. Signature Abilities of any class SHALL be exclusive to that class when active, and SHALL NOT be equipable in wildcard or resonant slots.
The system SHALL allow players to reconfigure the active combat squad (attuning, withdrawing, or swapping wayfarers) in Camp regardless of whether the intermediate squad threat exceeds the stage deployment point budget.
The system SHALL enforce the stage deployment threat point budget and staged triangle requirement at trial embarkation, deactivating deployment into combat in the Camp Hub header whenever no trial ground is staged, active squad threat exceeds the stage deployment budget, or the active squad has fewer than the minimum required units.
When reconfiguring the active combat squad in Camp while a trial ground is staged, the system SHALL preserve the existing generated enemy incursion and arena layout, updating only the deployed player units and their deployment coordinates; when no trial ground is staged, `currentEncounter` SHALL remain `undefined`.

#### Scenario: Updating equipped class and wildcards
- **WHEN** a player configures a unit's loadout with an unlocked active class and valid wildcard abilities
- **THEN** the unit's loadout is updated in the campaign roster and validated against constellation constraints, successfully accepting valid domain abilities and rejecting any class's signature ability with a validation error

#### Scenario: Setting active combat squad
- **WHEN** a player assigns units from the roster to `activeSquadIds` whose combined threat points do not exceed the stage deployment budget while an encounter is staged
- **THEN** the campaign state updates its active squad for the next battle deployment, synchronizing placed player units in `currentEncounter` while preserving the existing enemy roster and arena topography

#### Scenario: Setting active combat squad within stage deployment budget
- **WHEN** a player assigns units from the roster whose combined threat points do not exceed the stage's deployment point budget (e.g. 115 points deployed under a 120-point cap) while an encounter is staged
- **THEN** the campaign state updates `activeSquadIds` and updates placed player units in `currentEncounter` while preserving the existing enemy roster and arena topography

#### Scenario: Setting active combat squad before staging a triangle
- **WHEN** a player updates `activeSquadIds` while `stagedTriangleId` is `null` and `currentEncounter` is `undefined`
- **THEN** the campaign state updates `activeSquadIds` cleanly and keeps `currentEncounter` as `undefined`

#### Scenario: Rejecting active combat squad exceeding stage deployment budget
- **WHEN** a player attempts to embark on a combat trial with an active combat squad whose combined threat points exceed the stage deployment point budget
- **THEN** combat embarkation is rejected with the Camp Hub header deactivating the deployment action and displaying the budget overage details via the button's tooltip until the squad is within budget

#### Scenario: Permitting active combat squad configuration exceeding stage deployment budget in Camp
- **WHEN** a player withdraws, swaps, or configures units in Camp such that the resulting active squad threat exceeds the stage deployment point budget
- **THEN** the campaign state successfully updates `activeSquadIds` (and placed player units in `currentEncounter` if staged) without throwing a budget validation error

#### Scenario: Stable incursion recon on squad swap
- **WHEN** a player swaps a deployed unit for a reserve recruit in Camp while a triangle is staged
- **THEN** the enemy hostiles, enemy count, and arena terrain in the Living Pyramid Staged Recon remain identical, with only the player's deployed units updated
