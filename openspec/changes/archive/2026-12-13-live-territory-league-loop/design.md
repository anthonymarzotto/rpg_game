# Design

## Context

See `proposal.md` for motivation and scope. Phase `2B.3a` (`v0.38.0`) already implemented the pure headless Territory League engine:
- `src/core/campaign/leagueScoring.ts`: `getStarRankLeaguePoints`, `computeCompanyClaimsWon`, `computeCompanyTerritoryCounts`, `recordHeadToHeadResult`, `computeLeagueStandings`, `extractStandingsRankMap`.
- `src/core/campaign/rivalBoutResolver.ts`: `buildRivalFaceOffEncounter`, `buildRivalVsRivalEncounter`, `simulateHeadlessBout`, `planOffscreenRivalBouts`, `resolveSingleOffscreenBout`, `finalizeOffscreenRivalCampPhases`.
- `src/core/combat/resolver.ts`: per-combatant `inBattleXp` tracking for all factions + `aggregateFactionInBattleXp(state, faction)` (keeping `partyXpPool` strictly `PLAYER`-only).
- `src/ui/camp/LeagueStandingsPanel.tsx`: compact 1-line Standings Strip + expandable League/Claims Won table and 4x4 Head-to-Head matrix.

Currently, `src/core/campaign/transitions.ts` only supports solo Guardian staging (`generatePyramidEncounter`), advances `stage` and `rivalIntents` solely on Victory while freezing Defeat, and does not track player LP, H2H records, or prior ranks. `src/App.tsx` returns straight to `CampHub` after `HarvestDistributionModal` without simulating off-screen rival bouts or auto-saving.

## Goals / Non-Goals

**Goals:**
- Keep all round-resolution math, Face-Off reconciliation, standings projection, and save validation pure and deterministic in `src/core/campaign/` and `src/core/storage/`.
- Wire stepwise off-screen rival resolution into a frame-stepped `RoundResultsModal` (`1.5s` initial pause + `1s` per bout with instant-reveal skip) so the main thread stays responsive and players can read each rival clash.
- Provide instant access to League Standings & H2H from both `LivingPyramidView` (floating dropdown overlay over the SVG) and `CampHub` (in-place modal/popover from the `#Rank · X LP` top-bar pill) without tab-bouncing or shrinking the 100-triangle SVG.
- Transition cleanly to the Shared Global Round Clock (`Round N`), auto-saving to the active slot on round completion while preserving manual `[ ✦ Save ]`.

**Non-Goals:**
- Per-unit post-bout lineups, yield-flag unit strips, or animated HP tick-down mini-replays in `RoundResultsModal` (explicitly deferred to a later polish pass).
- Conjunction end conditions, Wish epilogues, Handicap Dares, or Festival Bylaws (Phases `2C` / `2D`).
- Backward migration of `SAVE_VERSION = 7` saves (strict version invalidation per project convention).

## Decisions

### 1. CampaignState League Fields & Save Schema (`SAVE_VERSION = 8`)

Extend `CampaignState` (`src/core/campaign/types.ts`) with:
- `leaguePoints: number` (initialized to `0` in `createCampaign`)
- `h2hLedger: HeadToHeadLedger` (initialized via `createEmptyHeadToHeadLedger()`)
- `previousRankByCompanyId?: Readonly<Record<string, number>>` (initialized to `undefined` on Round 1 so initial movement shows `—`)

Add a pure projection helper `computeCampaignStandings(state: CampaignState)` in `src/core/campaign/leagueScoring.ts` (or `transitions.ts`) that assembles the 4 `LeagueParticipant` entries (`'player'` using gold/amber `#d97706` / `#fbbf24` + the 3 `rivalCompanies`) and calls `computeLeagueStandings(participants, state.pyramidBoard, state.h2hLedger, state.previousRankByCompanyId)`.

**Save Version & Validation Requirements:**
- Bump `SAVE_VERSION` from `7` to `8` in `src/core/storage/types.ts`.
- Update `importCampaignJson` in `src/core/storage/exportImport.ts` to validate:
  - `typeof campaign.leaguePoints === 'number' && Number.isFinite(campaign.leaguePoints) && campaign.leaguePoints >= 0`
  - `campaign.h2hLedger` is a non-null plain object (`!Array.isArray(...)`) whose nested entries are objects containing finite non-negative integer `wins` and `losses`
  - `campaign.previousRankByCompanyId` is either `undefined` or a plain object mapping company IDs to positive finite numbers
- Update storage test suites (`saveManager.test.ts`, `exportImport.test.ts`) to assert version `8` envelopes pass, version `7` envelopes are flagged incompatible/corrupted, and imports missing `leaguePoints` or `h2hLedger` are rejected cleanly.

*Alternative considered*: Deriving player LP exclusively from `board.tiles` instead of storing `leaguePoints`. Rejected because `RivalCompany` already stores `leaguePoints` symmetrically, storing it on `CampaignState` keeps `LeagueParticipant` construction uniform, and unit tests verify the invariant `campaign.leaguePoints === computeCompanyClaimsWon(board, 'player').totalLp`.

### 2. Pure Two-Phase Round Resolution API in `src/core/campaign/transitions.ts`

Split live round advancement into pure headless steps so both synchronous tests and the frame-stepped UI modal share the exact same deterministic logic:

1. **Player Bout Reconciliation (`applyPlayerBoutOutcome`)**:
   - Captures `previousRankByCompanyId = extractStandingsRankMap(computeCampaignStandings(state))` prior to applying the round's changes.
   - Applies player `unitXpGains` to `roster`, updates `history` (`victories` or `defeats`, appending a `CampaignHistoryRecord`).
   - Detects whether the staged encounter was a live Rival Face-Off via `state.currentEncounter?.pyramidContext?.rivalCompanyId` (falling back to single-rival intent lookup on `stagedTriangleId`).
   - **Guardian Bout**:
     - Victory: `recordStarClaim(board, triangleId, 'player', stage)`, `leaguePoints += starRank`.
     - Defeat: board unchanged, `leaguePoints += 0`.
   - **Rival Face-Off Bout** (symmetric stakes):
     - Reads rival's real combat XP passed via `CampaignBattleResult.rivalEnemyXp` (computed in `App.tsx` using `aggregateFactionInBattleXp(combatState, 'ENEMY')`).
     - Victory: player claims `triangleId` at `starRank`, `player.leaguePoints += starRank`, `rival.record.defeats += 1`, `recordHeadToHeadResult(h2h, 'player', rival.id)`, rival retained XP = `calculateRetainedPartyXp(enemyXp, 'DEFEAT')` (50%).
     - Defeat: rival claims `triangleId` at `starRank` (locking Sanctuary if `3★`), `rival.leaguePoints += starRank`, `rival.record.victories += 1`, `recordHeadToHeadResult(h2h, rival.id, 'player')`, rival retained XP = `calculateRetainedPartyXp(enemyXp, 'VICTORY')` (100%).
   - Plans remaining off-screen rival bouts via `planOffscreenRivalBouts(updatedBoard, updatedRivals, faceOffRivalId)` and returns a `PendingRoundResolution` payload containing the intermediate state, player bout summary, planned `OffscreenBoutDescriptor[]`, and seeded `earnedXpByRivalId` (pre-populated with the Face-Off rival's retained XP if applicable).
2. **Per-Bout Off-Screen Step (`resolveSingleOffscreenBout` — reused directly from `2B.3a`)**:
   - Executed one descriptor at a time on each timed tick (`1.5s` initial pause, then `1s` per bout) inside `RoundResultsModal` (or synchronously in a loop when instant-reveal is clicked or in headless `resolveCampaignVictory` / `resolveCampaignDefeat`).
3. **Round Finalization (`finalizeCampaignRound`)**:
   - Increments `stage` (`Round N -> Round N+1`) and `currentSeed` (`seed + 1`).
   - Runs `finalizeOffscreenRivalCampPhases(rivals, nextStage, roundSeed, earnedXpByRivalId)` for all 3 rivals.
   - Plans next-round intents via `planRivalRoundIntents(board, campedRivals, nextStage, nextSeed)`.
   - Clears `stagedTriangleId = null` and `currentEncounter = undefined`, sets `previousRankByCompanyId`, and returns the finalized `CampaignState` for `Round N+1`.

Keep `resolveCampaignVictory` and `resolveCampaignDefeat` exported as thin synchronous wrappers over `beginCampaignRoundResolution -> resolve all descriptors -> finalizeCampaignRound` so existing integration tests and headless callers continue working cleanly while reflecting the new Shared Global Round Clock.

*Alternative considered*: Running all off-screen bouts inside `App.tsx` synchronously before opening the modal and merely animating cached outcomes. Rejected because running 3 late-game headless bouts synchronously on click can block paint for 100–250ms, whereas stepping 1 bout per timer/frame keeps every click responsive while producing the exact same deterministic result.

### 3. Live Face-Off Staging & Recon Framing

In `stagePyramidTriangle(state, triangleId)`:
- Keep reachability, `3★` lock, and 2-rival lockout checks.
- Query `getTriangleRivalIntentIds(state.pyramidBoard, triangleId)`:
  - If `ids.length === 1` and the rival exists in `state.rivalCompanies`, call `buildRivalFaceOffEncounter(state.stage, triangleId, activeSquad, rival, encounterSeed, { challengeStarRank })`.
  - Otherwise call `generatePyramidEncounter(state.stage, triangleId, activeSquad, encounterSeed, { challengeStarRank })`.

In UI (`LivingPyramidView` and `CampHub`):
- When an open triangle has 1 Rival Intent (or `currentEncounter.pyramidContext?.rivalCompanyId` is set):
  - Node Inspector replaces `+15% / +30% Enemy Threat` with `⚔ Rival Face-Off vs. <Rival Name>` (`Equal-cap clash · Winner claims N★ (+N LP)` and `Locks Sanctuary` on `3★`), and updates the stage button to `✦ Stage N★ Rival Face-Off`.
  - Staged Recon (Living Pyramid sidebar & Campfire hover popover) renders a rival-colored Face-Off header (`⚔ Rival Face-Off · <Rival Name>`) alongside the rival's actual squad contenders.
  - Tournament clock labels update from `Trial N` to `Round N` across `CampHub`, `LivingPyramidView` claim history (`Round X`), and Staged Recon.

### 4. Frame-Stepped `RoundResultsModal` & Auto-Save Flow in `App.tsx`

```text
CombatArena ends -> HarvestDistributionModal confirms
   -> App.tsx builds PendingRoundResolution (applyPlayerBoutOutcome)
   -> Switches currentView to 'CAMP' and opens RoundResultsModal over CampHub
   -> RoundResultsModal pauses 1.5s on open, then ticks 1 off-screen bout every 1s (with "Reveal All" skip button)
   -> After last bout, runs finalizeCampaignRound -> updates standings snapshot
   -> App.tsx commits finalized CampaignState and auto-saves to activeSlotId (if bound)
   -> Player clicks [ Continue to Round N+1 ] -> modal closes cleanly onto CampHub
```

- **Auto-Save Timing**: Auto-save triggers automatically as soon as `finalizeCampaignRound` produces the finalized `Round N+1` `CampaignState` (before or upon clicking Continue, once per completed round) using `saveCampaignSlot(activeSlotId, finalized)` + `refreshSlots()`, so even closing the tab while viewing the finished recap never loses the round. Manual `[ ✦ Save ]` remains unchanged in `CampHub`.
- **Skip / Instant Reveal**: If the player clicks `Reveal All` (or `Skip`) while bouts are still stepping, any remaining descriptors resolve immediately in order and finalize the round.
- **No Bout-Unit Details**: Each off-screen bout row displays concise summary metadata only (bout kind icon `⚔` or `⚑`, participants, triangle & star rank, winner, `+X LP`, `3★ Sanctuary Locked` badge when applicable, and turn count).

### 5. Standings UI Without Tab-Bouncing

- **In `LeagueStandingsPanel.tsx`**: Add an optional `expandMode?: 'inline' | 'overlay'` prop (default `'inline'` so `RivalCampLab` is unaffected). In `'overlay'` mode, the expanded `.ls-expanded-body` renders as an absolutely positioned floating dropdown anchored beneath `.ls-strip` (`z-index` above the SVG) with solid dark styling, `Escape` key handling, and click-outside dismissal—preventing any layout shift or shrinking of `.lp-svg-stage`.
- **In `LivingPyramidView.tsx`**: Render `<LeagueStandingsPanel expandMode="overlay" ... />` inside `.lp-board-column` right below `.lp-board-summary-bar`. Clicking a Rival pill switches `activeLens` to that rival; clicking the player pill toggles between `'my-reach'` and `'territory'`.
- **In `CampHub.tsx`**: Replace `Trial {campaign.stage}` with `Round {campaign.stage}` and place an interactive `#Rank · X LP` pill (including `▲ / ▼ / —` movement indicator) directly beside it in `.camp-header-left`. Clicking the pill toggles an in-place modal/overlay rendering the expanded League Table + H2H Matrix over whichever tab (`Campfire` or `Living Pyramid`) is active—no tab switch required.

## Risks / Trade-offs

- **Risk**: `setTimeout` timers inside `RoundResultsModal` can leak or fire after unmount in Vitest or fast navigation → **Mitigation**: Clean up timer handles in `useEffect` teardown, guard against duplicate finalization with a ref/state guard, and support deterministic fake timers (`vi.useFakeTimers()`) in component tests.
- **Risk**: Existing tests assert `Trial 1` text or expect `resolveCampaignDefeat` to keep `stage` frozen → **Mitigation**: Update affected unit/UI tests explicitly as part of the task list so all assertions match the new Shared Global Round Clock (`Round N`) and `SAVE_VERSION = 8` contract.
- **Risk**: Long off-screen late-game bouts could take >100ms even when stepped individually → **Mitigation**: Yield a frame (`requestAnimationFrame` / `setTimeout`) before executing each descriptor so the `Simulating...` state always paints cleanly before the synchronous simulation runs.
- **Risk**: Auto-saving when `activeSlotId` is `null` (e.g., localhost Dev Mode jumping straight to `The Nexus` without starting a slot) could unexpectedly overwrite a real save slot → **Mitigation**: Only auto-save on round completion when `activeSlotId` is non-null.
