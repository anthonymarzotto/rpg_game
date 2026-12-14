# Proposal

## Why

Phase `2B.3a` (`v0.38.0`) delivered the pure headless Territory League engine—additive `1★/2★/3★` League Points, Claims Won, Head-to-Head ledger, tiebroken Standings with movement arrows, equal-cap Rival Face-Off & Rival-vs-Rival encounter builders, deterministic headless tactical bout resolution, and the reusable `LeagueStandingsPanel`—verified inside the localhost Rival Camp Lab. However, live campaigns still run solo Trial Guardian bouts with a frozen defeat clock, no live Rival Face-Offs, no off-screen rival progression, and no in-campaign League Standings UI. Wiring `2B.3a`'s engine into live campaigns completes Horizon 2 Phase `2B` so all four companies compete in real time across the 100-triangle Living Pyramid.

## What Changes

- **Live Rival Face-Offs with Symmetric Stakes**: Staging an open Living Pyramid triangle bearing a single Rival Company's Intent Banner builds an equal-cap Face-Off encounter against that rival's actual active squad (`buildRivalFaceOffEncounter`) with no `+15% / +30%` Guardian escalation. Winning awards the tile claim, `1/2/3` additive LP, and a Head-to-Head win to the player (feeding 50% of the rival's real combat XP into its AI Camp Phase); losing awards the tile claim (including `3★` Ascendant Sanctuary lock), LP, and Head-to-Head win to the rival (feeding 100% of its real combat XP into its AI Camp Phase while the player retains 50% Harvest XP and `0` LP).
- **Shared Global Round Clock (`Round N`) & Auto-Save**: Both Victory and Defeat advance the shared tournament clock (`Round N -> Round N+1`), clear the staged triangle and pending encounter, resolve all non-Face-Off rival bouts via headless tactical combat, advance all 3 Rival Companies through their AI Camp Phases, refresh next-round Rival Intents, and auto-save the updated campaign to the active save slot while retaining the manual `[ ✦ Save ]` button. Tournament clock labels update from `Trial N` to `Round N`.
- **Frame-Stepped Post-Bout Round Results Modal**: After confirming Harvest XP Distribution, open a Round Results modal over Camp Hub that displays the player's bout outcome, pauses briefly (`1.5s`) on open, and steps through each off-screen rival bout at a `1s` cadence (with an optional instant-reveal skip) before displaying the updated 4-company Standings snapshot (`▲ / ▼ / —`) and `[ Continue to Round N+1 ]`.
- **In-Campaign League Standings UI (No Tab-Bouncing)**:
  - Embed the compact 1-line `LeagueStandingsPanel` strip inside `LivingPyramidView`, opening the full League Table and 4x4 Head-to-Head matrix as a floating dropdown overlay so the 100-triangle SVG never shrinks; clicking company pills switches the Pyramid Lens.
  - Add an interactive `#Rank · X LP` pill (with movement arrow) to the `CampHub` top utility bar alongside `Round N` that opens the expanded League Table and Head-to-Head matrix in an in-place overlay over whichever tab is active.
- **BREAKING Save Schema Bump (`SAVE_VERSION = 8`)**: Persist `leaguePoints`, `h2hLedger`, and `previousRankByCompanyId` on `CampaignState`, bumping `SAVE_VERSION` from `7` to `8` (invalidating pre-league saves per project policy) and validating the new fields in JSON save import.

### Version Assessment

- **Target Version**: `0.39.0` (Minor bump from `0.38.0`).
- **Rationale**: Adds major player-facing gameplay and UI capabilities (live Rival Face-Offs, Shared Global Round Clock, off-screen rival round resolution, Round Results modal, and in-campaign League Standings) plus an intentional pre-1.0 save-version bump (`SAVE_VERSION = 8`).

## Capabilities

### New Capabilities

*(None — extends existing capabilities.)*

### Modified Capabilities

- `territory-league-scoring`: Add live campaign participant/standings helpers and symmetric Player-vs-Rival Face-Off resolution feeding real enemy combat XP (`aggregateFactionInBattleXp`) into the opposing rival's AI Camp Phase.
- `campaign-game-loop`: Transition Victory and Defeat hand-offs to the Shared Global Round Clock (`Round N -> Round N+1`), insert the frame-stepped post-bout Round Results modal (1.5s initial pause + 1s per-bout cadence + instant reveal) resolving off-screen rival bouts and AI Camp Phases, and auto-save to the active slot upon round completion.
- `campaign-persistence`: Bump `SAVE_VERSION` to `8` and persist/validate `leaguePoints`, `h2hLedger`, and `previousRankByCompanyId` on `CampaignState` and portable JSON imports.
- `rival-intent-and-lockouts`: Refresh round-start rival intents deterministically on both campaign Victory and Defeat under the Shared Global Round Clock.
- `living-pyramid-view`: Frame single-rival open triangles as equal-cap Rival Face-Offs with symmetric stakes in the Node Inspector and Staged Recon, embed the 1-line Standings Strip with a floating dropdown overlay and lens-switching pills, and update round labels from `Trial N` to `Round N`.
- `camp-hub`: Display `Round N` and an interactive `#Rank · X LP` pill in the top utility bar that opens an in-place League Standings & H2H overlay over either tab, surface Rival Face-Off details in the Campfire Recon popover, and retain the manual `[ ✦ Save ]` control alongside post-round auto-save.

## Impact

- **Core Campaign & Storage**: `src/core/campaign/types.ts`, `src/core/campaign/campaignFactory.ts`, `src/core/campaign/leagueScoring.ts`, `src/core/campaign/transitions.ts`, `src/core/storage/types.ts`, `src/core/storage/exportImport.ts`, plus unit & integration tests.
- **UI & App Flow**: `src/App.tsx`, new `src/ui/camp/RoundResultsModal.tsx` (+ CSS/tests), `src/ui/camp/LeagueStandingsPanel.tsx` (+ CSS/tests for overlay mode), `src/ui/camp/LivingPyramidView.tsx` (+ CSS/tests), `src/ui/camp/CampHub.tsx` (+ CSS/tests).
- **Save Compatibility**: Existing `SAVE_VERSION = 7` browser saves and JSON exports will be flagged as incompatible and clearable (`SAVE_VERSION = 8`).
- **Release Metadata**: `package.json` (`0.39.0`) and `CHANGELOG.md` (end-user facing entry).
