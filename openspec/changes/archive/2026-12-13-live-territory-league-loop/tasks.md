# Tasks

## 1. Campaign State, Standings Projection & Save Schema (`SAVE_VERSION = 8`)

- [x] 1.1 Extend `CampaignState` (`src/core/campaign/types.ts`) with `leaguePoints: number`, `h2hLedger: HeadToHeadLedger`, and `previousRankByCompanyId?: Readonly<Record<string, number>>`, initialize them in `createCampaign` (`src/core/campaign/campaignFactory.ts`), and add `computeCampaignStandings(state)` in `src/core/campaign/leagueScoring.ts`; verify with updated `campaignFactory.test.ts` and `leagueScoring.test.ts` assertions.
- [x] 1.2 Bump `SAVE_VERSION` from `7` to `8` (`src/core/storage/types.ts`), add strict validation for `leaguePoints`, `h2hLedger`, and optional `previousRankByCompanyId` in `importCampaignJson` (`src/core/storage/exportImport.ts`), and update `saveManager.test.ts` and `exportImport.test.ts` to verify version `8` round-trips, version `7` invalidation, and rejection of missing/malformed league fields.

## 2. Live Face-Off Staging & Shared Global Round Clock Engine

- [x] 2.1 Update `stagePyramidTriangle` (`src/core/campaign/transitions.ts`) so single-rival open triangles build an equal-cap Face-Off via `buildRivalFaceOffEncounter` (retaining `generatePyramidEncounter` for uncontested tiles and lockout enforcement for 2-rival tiles); verify deterministic Face-Off vs. Guardian staging in `transitions.test.ts`.
- [x] 2.2 Implement the pure two-phase round resolution API (`beginCampaignRoundResolution` / `applyPlayerBoutOutcome`, per-bout off-screen stepping via `resolveSingleOffscreenBout`, and `finalizeCampaignRound`) and wire `resolveCampaignVictory` / `resolveCampaignDefeat` as synchronous wrappers in `src/core/campaign/transitions.ts`—enforcing symmetric Win/Defeat Face-Off territory/LP/H2H/real-enemy-XP stakes, advancing `stage` and `rivalIntents` on both Victory and Defeat, and clearing staged ground/encounter; verify full multi-round Guardian and Face-Off scenarios in `transitions.test.ts` and `campaignIntegration.test.ts`.

## 3. Expandable Standings Overlay, Living Pyramid & Camp Hub Integration

- [x] 3.1 Add `expandMode?: 'inline' | 'overlay'` (default `'inline'`) with floating dropdown styling, `Escape` key handling, and outside-click dismissal to `LeagueStandingsPanel` (`src/ui/camp/LeagueStandingsPanel.tsx` and `.css`); verify inline and overlay modes in `LeagueStandingsPanel.test.tsx`.
- [x] 3.2 Update `LivingPyramidView` (`src/ui/camp/LivingPyramidView.tsx` and `.css`) to embed `<LeagueStandingsPanel expandMode="overlay" />` with lens-switching company pills, frame single-rival open tiles as equal-cap Rival Face-Offs with symmetric stakes in the Node Inspector and Staged Recon, and update `Trial N` copy to `Round N`; verify with `LivingPyramidView.test.tsx`.
- [x] 3.3 Update `CampHub` (`src/ui/camp/CampHub.tsx` and `.css`) to show `Round N`, add an interactive `#Rank · X LP` pill (with `▲ / ▼ / —` movement) in the top utility bar that opens an in-place League Standings & H2H overlay over whichever tab is active, surface Rival Face-Off callouts and `Round N` in the Campfire Recon popover, and retain manual `[ ✦ Save ]`; verify with `CampHub.test.tsx`.

## 4. Frame-Stepped Round Results Modal & App Auto-Save Loop

- [x] 4.1 Build `RoundResultsModal` (`src/ui/camp/RoundResultsModal.tsx` and `.css`) displaying the player's bout summary, waiting `1.5s` on open and stepping through off-screen rival bouts at a `1s` cadence (with an instant-reveal skip button), finalizing `Round N+1`, and rendering the updated 4-company Standings snapshot (`▲ / ▼ / —`) with `[ Continue to Round N+1 ]`; verify timed stepping, instant reveal, and unmount timer cleanup with `RoundResultsModal.test.tsx`.
- [x] 4.2 Wire `src/App.tsx` so combat Victory and Defeat extract `rivalEnemyXp` via `aggregateFactionInBattleXp(combatState, 'ENEMY')`, open `RoundResultsModal` over `CampHub` immediately after `HarvestDistributionModal` confirmation, commit the finalized `Round N+1` `CampaignState`, and auto-save to `activeSlotId` when bound (without creating or overwriting a slot when `activeSlotId` is `null`); verify end-to-end flow in `App.test.tsx` (or new campaign round integration tests).

## 5. Release Metadata & Full Verification

- [x] 5.1 Bump `package.json` version to `0.39.0` and add a strictly end-user facing `CHANGELOG.md` entry summarizing live Rival Face-Offs, the Shared Global Round Clock, the Round Results recap modal, and in-campaign League Standings; verify `package.json` version and `CHANGELOG.md` formatting.
- [x] 5.2 Run `cmd.exe /c npm test` and `cmd.exe /c npm run build` and confirm all unit/UI test suites and the TypeScript + Vite production build pass cleanly.
