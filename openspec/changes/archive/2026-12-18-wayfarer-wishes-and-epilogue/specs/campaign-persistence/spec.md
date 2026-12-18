# Spec Delta

## MODIFIED Requirements

### Requirement: Multi-Slot Campaign Persistence
The system SHALL persist campaign states into IndexedDB across 3 fixed save slots (`slot-1`, `slot-2`, `slot-3`), saving and loading complete campaign state including roster and Wayfarer backgrounds, active squad, history, stage, pending encounter, `pyramidBoard`, `rivalCompanies` with company wishes, Territory League scoring, `conjunctionDecree`, and optional `conjunctionResult` with any persisted `grantedWishUnitId`.

#### Scenario: Saving a campaign to a slot
- **WHEN** the system saves a campaign state to a designated slot
- **THEN** the campaign state is wrapped in a versioned save envelope and stored in IndexedDB under that slot identifier

#### Scenario: Loading a campaign from a slot
- **WHEN** the system loads a campaign from an occupied slot
- **THEN** the stored campaign state is returned with its full roster (including Wayfarer backgrounds), progression, history, active encounter, `pyramidBoard`, `rivalCompanies` (including collective company wishes), `leaguePoints`, `h2hLedger`, `previousRankByCompanyId`, `conjunctionDecree`, and any persisted `conjunctionResult` and `grantedWishUnitId` intact

#### Scenario: Deleting a campaign slot
- **WHEN** the player requests deletion of a designated save slot
- **THEN** the slot is cleared from IndexedDB and subsequent queries report the slot as empty

### Requirement: Save Invalidation on Incompatible Version
The system SHALL enforce a strict save version check (`SAVE_VERSION = 10`), marking any save envelope with a mismatched or incompatible version (including pre-wish version `9` and earlier saves) as invalid and offering slot deletion rather than attempting data migration.

#### Scenario: Detecting an incompatible save version
- **WHEN** a save slot contains an envelope whose version does not match the current supported save version (`10`)
- **THEN** the system rejects loading the campaign and flags the slot as invalid and clearable

### Requirement: Portable Save JSON Export and Import
The system SHALL support exporting a save slot to downloadable JSON and importing valid version `10` JSON into a designated slot, verifying required campaign fields including `pyramidBoard`, `rivalCompanies` (and their `companyWish` records), `leaguePoints`, `h2hLedger`, `conjunctionDecree`, any present player `background` payloads, and any present `conjunctionResult` (including `grantedWishUnitId`) before accepting the import.

#### Scenario: Exporting a save slot
- **WHEN** the player exports an occupied save slot
- **THEN** a formatted JSON string containing the versioned save envelope is produced for download

#### Scenario: Importing a valid save file
- **WHEN** the player imports a version `10` JSON string matching the current save envelope schema (including valid `pyramidBoard`, `rivalCompanies` with `companyWish`, `leaguePoints`, `h2hLedger`, `conjunctionDecree`, optional valid unit `background` records, and optional valid `conjunctionResult` with or without `grantedWishUnitId`) into an empty slot
- **THEN** the envelope is validated, written to IndexedDB for that slot, and immediately made available to resume

#### Scenario: Importing an invalid save file
- **WHEN** the player attempts to import a JSON string with missing or malformed fields (such as missing or invalid `companyWish` on a rival, malformed unit `background`, unknown or invalid `conjunctionResult.grantedWishUnitId`, missing or invalid `conjunctionDecree`, or an unsupported save version)
- **THEN** the import is rejected with an error message and the target slot remains unchanged
