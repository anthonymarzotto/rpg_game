# Proposal

## Why

Phase 2B brought the 4-company Living Pyramid Territory League live with Rival Face-Offs, a Shared Global Round Clock, and additive Star-Rank League Points, but campaigns currently run indefinitely with no finish line, no crowned winner, and no clean way to close a Conjunction and start fresh. Implementing Phase 2C.1 completes the end-to-end playable game loop from first Novice bout through Conjunction closure, final standings celebration, and starting a New Conjunction—while establishing an extensible Conjunction Decree model for future victory conditions and `2C.2`'s Wish epilogue.

## What Changes

- **Conjunction Decree Model & End-of-Round Evaluation (`src/core/campaign/conjunction.ts`)**: Introduce a discriminated-union `ConjunctionDecree` model starting with an LP-threshold decree (`{ type: 'LP_TARGET', targetLp: 45 }`, defaulting to `45 LP`) and an end-of-round evaluator (`evaluateConjunctionEnd`) executed in `finalizeCampaignRound` once the player bout and all off-screen rival bouts finish. Also close the Conjunction safely if all 100 triangles ever lock at `3★` (`BOARD_EXHAUSTED`).
- **Deterministic N-Way Starlight Lot Tiebreaker (`src/core/campaign/leagueScoring.ts`)**: Require a `tiebreakSeed` on `computeLeagueStandings` so any 2-, 3-, or 4-way dead tie across LP, tied-group H2H, total H2H, `3★` Sanctuaries, and owned tiles resolves deterministically via per-company FNV-1a seeded Starlight Lot rolls instead of favoring index `0` (`'player'`), and record `decidedByLot` on `ConjunctionResult` when a Starlight Lot separates `#1` from other tied contenders.
- **Conjunction Closure State & Persistence (**BREAKING** Save Format `SAVE_VERSION = 9`)**: Add `conjunctionDecree` and optional minimal `conjunctionResult` (`concludedAtRound`, `concludedAt`, `reason`, `winnerCompanyId`, `decidedByLot`) to `CampaignState`—deriving final standings, winner display name, and player-winner status deterministically from the frozen campaign state rather than duplicating derived data in storage. Bump `SAVE_VERSION` from `8` to `9` (invalidating pre-closure v8 saves without migration), derive concluded-slot metadata at read time in `SlotSummary` for Start Screen save slot cards, and extend `importCampaignJson` validation.
- **Active Decree Goal HUD (`CampHub`, `LivingPyramidView`, `RoundResultsModal`)**: Display progress toward the active LP target (`X / 45 LP` / `Goal: 45 LP`) in Camp Hub and the Living Pyramid Standings strip. On a concluding round, `finalizeCampaignRound` keeps `stage` at the concluding round with empty `rivalIntents`, and `RoundResultsModal` transitions its completion CTA from `Continue to Round N+1` to `View Conjunction Finale`.
- **Conjunction Summary Screen & Begin New Conjunction (`src/ui/camp/ConjunctionSummaryView.tsx`, `src/App.tsx`)**: Present a celebratory end-of-Conjunction summary screen crowning the `#1` company (warmly framing both player and rival victories with a layout seam ready for `2C.2`'s Wish epilogue), displaying the final 4-company League Table and H2H matrix (reusing `LeagueStandingsPanel`), Conjunction stats, an optional read-only Final Board inspector, **`Begin New Conjunction`** (overwriting the active save slot with a fresh Round 1 run), and **`Return to Title`** (preserving the concluded slot so resuming it re-opens the summary screen).

## Version Bump Assessment

- **Target Version**: `0.39.0` -> **`0.40.0`** (Minor bump per Semantic Versioning).
- **Rationale**: Completes the end-to-end playable Territory League game loop with new player-facing Conjunction Decree goals, Conjunction closure detection, final standings summary screen, and Begin New Conjunction flow (paired with an intentional `SAVE_VERSION` increment during pre-1.0 development).

## Capabilities

### New Capabilities
- `conjunction-closure`: Defines the extensible Conjunction Decree model (initial `LP_TARGET` decree defaulting to `45 LP` plus `100/100` `3★` board-exhaustion fallback), end-of-round closure evaluation, minimal `ConjunctionResult` record, Conjunction Summary screen (derived final standings, highlights, read-only final board peek), and same-slot Begin New Conjunction restart flow.

### Modified Capabilities
- `territory-league-scoring`: Makes a deterministic seeded N-way Starlight Lot the mandatory final tiebreaker in `computeLeagueStandings` (and detects all `#1` Starlight Lot contenders across 2-, 3-, or 4-way ties) so full ties across all 5 criteria never favor `'player'` at index `0`.
- `campaign-game-loop`: Transitions `RoundResultsModal` into the Conjunction Summary screen when a round closes the Conjunction, routes resumed concluded save slots directly to the Conjunction Summary screen, and handles Begin New Conjunction in the active save slot.
- `campaign-persistence`: Bumps `SAVE_VERSION` from `8` to `9`, persists `conjunctionDecree` and optional minimal `conjunctionResult` on `CampaignState`, derives concluded-run metadata at read time in `SlotSummary`, and validates these fields in `importCampaignJson`.
- `camp-hub`: Displays the active Conjunction Decree LP goal alongside the player's rank and League Points in the Camp Hub utility bar and Standings overlay.
- `living-pyramid-view`: Displays the active Conjunction Decree LP goal in the Living Pyramid Standings strip / header alongside live company standings.

## Impact

- **Core Campaign & League**: New `src/core/campaign/conjunction.ts` (+ unit tests); updates to `src/core/campaign/types.ts`, `src/core/campaign/campaignFactory.ts`, `src/core/campaign/leagueScoring.ts`, `src/core/campaign/transitions.ts`, and related unit/integration tests.
- **Storage & Export/Import**: Updates to `src/core/storage/types.ts` (`SAVE_VERSION = 9`, `SlotSummary`), `src/core/storage/saveManager.ts`, `src/core/storage/exportImport.ts`, and storage tests.
- **UI Layer**: New `src/ui/camp/ConjunctionSummaryView.tsx` (+ `.css` and `.test.tsx`); updates to `src/App.tsx`, `src/ui/camp/RoundResultsModal.tsx`, `src/ui/camp/CampHub.tsx`, `src/ui/camp/LivingPyramidView.tsx`, `src/ui/camp/LeagueStandingsPanel.tsx`, `src/ui/start/SaveSlotDrawer.tsx`, and component tests.
- **Release Metadata**: `package.json` (`0.40.0`) and `CHANGELOG.md` (strictly end-user facing notes).
