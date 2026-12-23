# Spec Delta

## ADDED Requirements

### Requirement: Symmetric Structural Validation Across Load, Import, and Trial Payloads
The storage and trial serialization layers SHALL share a single structural validator executed during both IndexedDB slot loading (`loadCampaignSlot`) and JSON import (`importCampaignJson`), and `importTrialJson` SHALL validate `payload.version`, `arena.tiles`, and `arena.unitPositions` before hydrating `CombatState`, while preserving strict `SAVE_VERSION` invalidation without data migrations.

#### Scenario: Malformed IndexedDB campaign envelope is rejected safely
- **WHEN** `loadCampaignSlot` reads a version-matching IndexedDB record with missing or malformed campaign structure
- **THEN** the shared structural validator rejects the record as invalid rather than returning an unvalidated object cast

#### Scenario: Malformed or mismatched trial JSON payload is rejected cleanly
- **WHEN** `importTrialJson` receives a payload with an unsupported `version` or invalid `arena.tiles`/`unitPositions`
- **THEN** `importTrialJson` returns a descriptive validation error without throwing during arena hydration
