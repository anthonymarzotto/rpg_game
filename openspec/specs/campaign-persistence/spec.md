# Campaign Persistence Specification

## Purpose
Provides persistent client-side multi-slot campaign storage backed by IndexedDB, structured save envelopes, invalidation on version mismatch, slot metadata extraction, and portable JSON export/import contracts.

## Requirements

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

### Requirement: Slot Summary Metadata Extraction
The system SHALL derive lightweight read-time summary metadata for all slots without storing duplicated summary records or requiring full roster deserialization, including derived Conjunction completion metadata when a slot holds a concluded campaign.

#### Scenario: Inspecting slot summaries
- **WHEN** the system queries the status of the 3 save slots
- **THEN** each slot returns metadata indicating whether it is occupied, the campaign name, stage number, roster count, triumph count, eclipse count, and last saved timestamp

#### Scenario: Inspecting concluded slot summary metadata
- **WHEN** a save slot contains a concluded campaign with a persisted `conjunctionResult`
- **THEN** that slot's derived summary additionally reports `isConcluded: true`, `isPlayerWinner`, and the crowned `winnerName` resolved from `winnerCompanyId` so the save drawer can badge concluded slots without storing extra fields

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

### Requirement: Symmetric Structural Validation Across Load, Import, and Trial Payloads
The storage and trial serialization layers SHALL share a single structural validator executed during both IndexedDB slot loading (`loadCampaignSlot`) and JSON import (`importCampaignJson`), and `importTrialJson` SHALL validate `payload.version`, `arena.tiles`, and `arena.unitPositions` before hydrating `CombatState`, while preserving strict `SAVE_VERSION` invalidation without data migrations.

#### Scenario: Malformed IndexedDB campaign envelope is rejected safely
- **WHEN** `loadCampaignSlot` reads a version-matching IndexedDB record with missing or malformed campaign structure
- **THEN** the shared structural validator rejects the record as invalid rather than returning an unvalidated object cast

#### Scenario: Malformed or mismatched trial JSON payload is rejected cleanly
- **WHEN** `importTrialJson` receives a payload with an unsupported `version` or invalid `arena.tiles`/`unitPositions`
- **THEN** `importTrialJson` returns a descriptive validation error without throwing during arena hydration
