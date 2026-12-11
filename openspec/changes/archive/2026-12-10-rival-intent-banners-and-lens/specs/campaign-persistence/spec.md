# Spec Delta

## MODIFIED Requirements

### Requirement: Save Invalidation on Incompatible Version
The system SHALL enforce a strict save version check (`SAVE_VERSION = 7`), marking any save envelope with a mismatched or incompatible version (including pre-Rival-Intent version `6` and earlier saves) as invalid and offering slot deletion rather than attempting data migration.

#### Scenario: Detecting an incompatible save version
- **WHEN** a save slot contains an envelope whose version does not match the current supported save version (`7`)
- **THEN** the system rejects loading the campaign and flags the slot as invalid and clearable

### Requirement: Portable Save JSON Export and Import
The system SHALL support exporting a save slot to a downloadable JSON file and importing a valid JSON file into a designated slot, verifying that required campaign fields including `pyramidBoard` (with `tiles`, `stagedTriangleId`, and `rivalIntents`) and `rivalCompanies` are present before accepting the import.

#### Scenario: Exporting a save slot
- **WHEN** the player exports an occupied save slot
- **THEN** a formatted JSON string containing the versioned save envelope is produced for download

#### Scenario: Importing a valid save file
- **WHEN** the player imports a JSON string matching the current save envelope schema (including valid `pyramidBoard` with `rivalIntents` and `rivalCompanies`) into an empty slot
- **THEN** the envelope is validated, written to IndexedDB for that slot, and immediately made available to resume

#### Scenario: Importing an invalid save file
- **WHEN** the player attempts to import a JSON string with missing fields (such as a missing `pyramidBoard`, missing `pyramidBoard.rivalIntents`, or missing `rivalCompanies`) or an unsupported version
- **THEN** the import is rejected with an error message and the target slot remains unchanged
