# Tasks

## 1. Pure Conjunction Decree Model & N-Way Starlight Lot Tiebreaker

- [x] 1.1 Create `src/core/campaign/conjunction.ts` defining `DEFAULT_CONJUNCTION_TARGET_LP = 45`, `ConjunctionDecree`, `ConjunctionEndReason`, minimal canonical `ConjunctionResult` (`concludedAtRound`, `concludedAt`, `reason`, `winnerCompanyId`, `decidedByLot`), `createDefaultConjunctionDecree`, `formatConjunctionDecreeGoal`, and `evaluateConjunctionEnd` (covering `DECREE_FULFILLED` at `targetLp` and `BOARD_EXHAUSTED` when all `100` tiles lock at `3★`), and verify with unit tests in `src/core/campaign/conjunction.test.ts`
- [x] 1.2 Make `tiebreakSeed: number` required on `computeLeagueStandings` in `src/core/campaign/leagueScoring.ts` (forwarded from `state.currentSeed` in `computeCampaignStandings`) using deterministic FNV-1a `(tiebreakSeed, companyId)` Starlight Lot rolls to rank any 2-, 3-, or 4-way full tie without index bias, and export `getFirstPlaceLotContenders` for N-way `#1` tie detection; update callers and verify 2-, 3-, and 4-way tie fairness and determinism in `src/core/campaign/leagueScoring.test.ts`

## 2. Campaign State, Factory & End-of-Round Closure Integration

- [x] 2.1 Add `conjunctionDecree` and optional `conjunctionResult` to `CampaignState` (plus optional `conjunctionDecree` override on `CreateCampaignOptions`) in `src/core/campaign/types.ts` and initialize the default `45 LP` decree in `createCampaign` (`src/core/campaign/campaignFactory.ts`), verifying in `src/core/campaign/campaignFactory.test.ts`
- [x] 2.2 Wire end-of-round `evaluateConjunctionEnd` into `finalizeCampaignRound` in `src/core/campaign/transitions.ts` so a concluding round freezes `stage` at `pending.round` and `currentSeed` at `pending.roundSeed`, skips next-round AI Camp Phases and `rivalIntents`, persists minimal `conjunctionResult`, and clears `stagedTriangleId`/`currentEncounter`; verify both `DECREE_FULFILLED` (including multi-company same-round crossings and N-way Starlight Lot ties) and `BOARD_EXHAUSTED` paths in `src/core/campaign/transitions.test.ts` and `src/core/campaign/campaignIntegration.test.ts`

## 3. Persistence (`SAVE_VERSION = 9`), Read-Time `SlotSummary` & Export/Import Validation

- [x] 3.1 Bump `SAVE_VERSION` from `8` to `9` and add read-time derived `isConcluded`, `isPlayerWinner`, and `winnerName` fields to `SlotSummary` in `src/core/storage/types.ts`, deriving them directly in `getSlotSummaries` (`src/core/storage/saveManager.ts`) from `conjunctionResult.winnerCompanyId` + company names without persisting extra fields; verify v9 save/load round-trips (active and concluded), v8 invalidation, and derived slot metadata in `src/core/storage/saveManager.test.ts`
- [x] 3.2 Extend `importCampaignJson` in `src/core/storage/exportImport.ts` to validate required `conjunctionDecree` and optional minimal `conjunctionResult` (including verifying `winnerCompanyId` matches `'player'` or a valid rival company ID), and verify valid/invalid import cases in `src/core/storage/exportImport.test.ts`

## 4. Active Decree HUD & Round Results Finale Handoff

- [x] 4.1 Surface the active Conjunction Decree LP goal (`#Rank · X / 45 LP` and `First to 45 LP`) in `src/ui/camp/CampHub.tsx`, `src/ui/camp/LivingPyramidView.tsx`, and `src/ui/camp/LeagueStandingsPanel.tsx` (with supporting CSS), and verify rendering in `CampHub.test.tsx`, `LivingPyramidView.test.tsx`, and `LeagueStandingsPanel.test.tsx`
- [x] 4.2 Update `src/ui/camp/RoundResultsModal.tsx` (and `.css`) so concluding rounds display a Conjunction Concluded banner naming the crowned winner (derived from final standings) and switch the completion CTA from `Continue to Round N+1` to `View Conjunction Finale`, verifying in `src/ui/camp/RoundResultsModal.test.tsx`

## 5. Conjunction Summary Screen, Final Board Inspection & App Routing

- [x] 5.1 Build `src/ui/camp/ConjunctionSummaryView.tsx` and `ConjunctionSummaryView.css` deriving final 4-company standings and champion details via `computeCampaignStandings(campaign)` and `getFirstPlaceLotContenders`, crowning the `#1` company (for both player and rival victories, with a layout seam for future Wish epilogues and a Starlight Lot N-way tie badge when `decidedByLot` is true), displaying Conjunction highlights, reusing `LeagueStandingsPanel`, providing a read-only `Inspect Final Board` modal rendering `LivingPyramidSvg`, and exposing `Begin New Conjunction` and `Return to Title` actions; verify all states and interactions in `src/ui/camp/ConjunctionSummaryView.test.tsx`
- [x] 5.2 Add `'CONJUNCTION_SUMMARY'` to `AppView` in `src/App.tsx`, wire Round Results finale handoff, route resumed concluded slots directly to `ConjunctionSummaryView`, implement `Begin New Conjunction` overwriting and auto-saving the bound active save slot into Camp Round 1, and display a Concluded badge (`winnerName` / `isPlayerWinner`) on slot cards in `src/ui/start/SaveSlotDrawer.tsx`; verify end-to-end routing and slot behavior in `src/App.test.tsx` and `src/ui/start/StartScreen.test.tsx`

## 6. Release Metadata & Full Verification

- [x] 6.1 Bump version in `package.json` from `0.39.0` to `0.40.0` and add a strictly end-user facing `0.40.0` release entry to `CHANGELOG.md` describing the Conjunction LP goal, Conjunction Finale summary screen, final board view, and Begin New Conjunction loop, verifying the entry contains no internal/technical jargon
- [x] 6.2 Run full `cmd.exe /c npm test` and `cmd.exe /c npm run build` and verify all unit/component tests pass and the production TypeScript + Vite build succeeds cleanly
