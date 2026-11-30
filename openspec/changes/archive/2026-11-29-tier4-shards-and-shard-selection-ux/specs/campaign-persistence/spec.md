# Spec Delta: Campaign Persistence

## MODIFIED Requirements

### Requirement: Save Invalidation on Incompatible Version
The system SHALL enforce a strict save version check (`SAVE_VERSION = 4`), marking any save envelope with a mismatched or incompatible version (including pre-v0.28.0 version `3` saves that may reference removed Astral Augment Shard identifiers) as invalid and offering slot deletion rather than attempting data migration.

#### Scenario: Detecting an incompatible save version
- **WHEN** a save slot contains an envelope whose version does not match the current supported save version (`4`)
- **THEN** the system rejects loading the campaign and flags the slot as invalid and clearable
