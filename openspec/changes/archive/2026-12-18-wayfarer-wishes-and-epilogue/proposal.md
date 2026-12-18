# Proposal: Procedural Wayfarer Wishes & Falling Star's Favor Epilogue

## Why

Phase `2C.1` closed the Living Pyramid gameplay loop with Conjunction Decrees, final standings, and `Begin New Conjunction`, leaving a dedicated epilogue seam (`conjunction-epilogue-slot`) on the Conjunction Summary screen. Without personal Wayfarer origins, wishes, and a Falling Star's Favor finale, winning or losing a Conjunction feels purely numerical rather than delivering the warm, hopeful Firmament climax established in the worldbuilding—where every band strives for an earnest mortal wish and the world below improves even when a Rival Company finishes `#1`.

## What Changes

- **Mortal Regions & Curated Wish Corpus**: Introduce ~8 additive, lore-aligned `MortalRegion` entries (`src/data/regions.ts`) and a curated offline vertical-slice corpus (`src/data/wishes.ts` containing `~36–48` Wayfarer wishes and `~12–18` collective Rival Company wishes), structured with a future-proof purely narrative contract (`id`, `source: 'corpus' | 'legacy' | 'byok'`, `regionId`, `origin`, `title`, `summary`, `epilogue`, and a generalized 1-line `worldMark` covering landmarks, communal restorations, or personal blessings).
- **Deterministic Wish Assignment**: Attach a unique `WayfarerBackground` to player recruits created in `createCampaign` and `recruitNovice` (omitted on Trial Guardians and rival units to keep payloads lean), and draft one hidden collective `companyWish` per `RivalCompany` matched to its banner tradition and home region. Render epilogues dynamically using each Wayfarer's live `name` so hero renaming carries straight through to the finale.
- **In-Run Hero Drawer Display**: Surface each player Wayfarer's Origin, Mortal Region, and Personal Wish cleanly inside `HeroProgressionDrawer` (purely narrative, keeping `HeroCard` uncluttered and Rival Company wishes hidden during the run).
- **Falling Star's Favor Choice & Epilogue Card**:
  - When the **Player finishes `#1`**, `ConjunctionSummaryView` presents an interactive **"Guide the Falling Star's Favor"** selector where your Cosmic Sprite illuminates one Wayfarer from your roster to receive the Favor. `Begin New Conjunction` remains disabled with a gentle prompt until the Favor is bestowed (while `Inspect Final Board` and `Return to Title` stay available; resuming before choosing brings the selector back). Confirming persists only the canonical `grantedWishUnitId` on `conjunctionResult`, auto-saves the bound slot, and derives the full Falling Star's Favor Epilogue Card from the frozen campaign state.
  - When a **Rival Company finishes `#1`**, the Epilogue Card derives automatically from the winning rival's hidden collective `companyWish` (spotlighting their highest-level unit carrying the Favor home) with zero duplicated prose stored on `conjunctionResult`, immediately revealing how the mortal realm improved below.
- **Firmament Lore Sync**: Update `docs/lore/cosmology/grand_conjunction.md` and `docs/lore/cosmology/cosmic_sprites.md` (which power the in-game Astral Codex) to describe how a company's Cosmic Sprite guides the Falling Star's Favor to the chosen Wayfarer's wish.
- **BREAKING — Save Schema Bump (`SAVE_VERSION` `9 -> 10`)**: Persist player `Unit.background`, `RivalCompany.companyWish`, and optional `ConjunctionResult.grantedWishUnitId`, updating strict JSON import validation in `importCampaignJson` and invalidating pre-`10` save envelopes.

## Version Assessment

- **Target Version**: `0.41.0` (Minor bump from `0.40.1`).
- **Rationale**: Adds a new player-facing narrative feature (Wayfarer origins/wishes in Camp, Sprite-guided Falling Star's Favor selection, and Conjunction Epilogue Cards for both player and rival victories) completing Phase 2C of the Horizon 2 core loop without changing existing combat mechanics.

## Capabilities

### New Capabilities
- `wayfarer-wishes`: Static Mortal Region catalog, curated offline Wayfarer and Rival Company wish corpus, deterministic roster-unique assignment and rename-safe epilogue rendering, Hero Progression Drawer origin/wish display, and Astral Codex lore alignment for Sprite-guided wishes.

### Modified Capabilities
- `conjunction-closure`: Extend `ConjunctionResult` with minimal canonical `grantedWishUnitId`, add the interactive Player `#1` Sprite-guided Wish selector gating `Begin New Conjunction` until bestowed, derive Rival `#1` and Player `#1` Epilogue Cards deterministically from the frozen campaign state, and render the Falling Star's Favor Epilogue Card in `ConjunctionSummaryView`.
- `campaign-persistence`: Bump `SAVE_VERSION` from `9` to `10` and enforce strict validation for player unit backgrounds, rival company wishes, and optional `grantedWishUnitId` across IndexedDB save/load and portable JSON export/import.

## Impact

- **Core Data & Campaign**: `src/data/regions.ts` (new), `src/data/wishes.ts` (new), `src/core/campaign/wishes.ts` (new), `src/core/types/unit.ts`, `src/core/units/unitFactory.ts`, `src/core/campaign/campaignFactory.ts`, `src/core/campaign/rivalCompany.ts`, `src/core/campaign/conjunction.ts`, `src/core/campaign/transitions.ts`.
- **Storage**: `src/core/storage/types.ts` (`SAVE_VERSION = 10`), `src/core/storage/exportImport.ts`, and storage/integration tests.
- **UI**: `src/ui/camp/HeroProgressionDrawer.tsx` (+ CSS), `src/ui/camp/ConjunctionSummaryView.tsx` (+ CSS), `src/App.tsx` (passing `onUpdateCampaign` / auto-save handler into `ConjunctionSummaryView`).
- **Lore & Release Docs**: `docs/lore/cosmology/grand_conjunction.md`, `docs/lore/cosmology/cosmic_sprites.md`, `CHANGELOG.md`, `package.json`.
