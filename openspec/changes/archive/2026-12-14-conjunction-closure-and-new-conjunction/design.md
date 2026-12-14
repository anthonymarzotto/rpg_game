# Design

## Context

See [proposal.md](proposal.md) for motivation and capability scope. Currently, `CampaignState` tracks a 100-triangle `pyramidBoard`, 3 persistent `rivalCompanies`, `leaguePoints`, `h2hLedger`, and `previousRankByCompanyId` (`SAVE_VERSION = 8`). After each live bout, `beginCampaignRoundResolution` -> `RoundResultsModal` -> `finalizeCampaignRound` resolves off-screen rival bouts, runs rival AI Camp Phases, advances `stage` by `1`, plans new `rivalIntents`, and auto-saves to the bound slot. `computeLeagueStandings` breaks 5-way ties using stable input index (`a.originalIndex - b.originalIndex`), which always favors `'player'` (index `0`).

## Goals / Non-Goals

**Goals:**
- Keep all Conjunction Decree definition, closure evaluation, N-way Starlight Lot tiebreaking, and summary projection logic pure and deterministic under `src/core/campaign/`.
- Design `ConjunctionDecree` as a discriminated union (`LP_TARGET` first, defaulting to `45 LP`) so Phase `2E.10` decrees (*Receding Starlight*, *Three Seals & The Heart*, board/spatial goals) drop in cleanly.
- Keep `ConjunctionResult` strictly canonical with zero redundant/derived fields stored in saves, deriving final standings, winner display name, and player-winner status directly from the frozen `CampaignState`.
- Guarantee zero soft-locks (board exhaustion fallback at `100/100` `3★` Sanctuaries) and zero dead-end UI states when reloading or resuming a concluded save slot.

**Non-Goals:**
- Multi-Conjunction history arrays, account-wide chronicles, Master Atlas tracking (`2E.1`), or persistent Home Registry / Elder Mentors (`2E.3`).
- Procedural Wayfarer/Rival Wishes or the Falling Star's Favor epilogue text (`2C.2`).
- Stepladder Gauntlet playoff tournaments (`2E.11`) or alternate Conjunction Decrees (`2E.10`).
- Backwards compatibility with `SAVE_VERSION = 8` or legacy `computeLeagueStandings` call signatures.

## Decisions

### 1. Dedicated Pure Module: `src/core/campaign/conjunction.ts`
Create a focused domain module for Conjunction Decree types, defaults, formatting, and closure evaluation:

```ts
export const DEFAULT_CONJUNCTION_TARGET_LP = 45;

export type ConjunctionDecree = {
  readonly type: 'LP_TARGET';
  readonly targetLp: number;
};

export type ConjunctionEndReason = 'DECREE_FULFILLED' | 'BOARD_EXHAUSTED';

export interface ConjunctionResult {
  readonly concludedAtRound: number;
  readonly concludedAt: number;
  readonly reason: ConjunctionEndReason;
  readonly winnerCompanyId: string;
  readonly decidedByLot: boolean;
}
```

- **Why keep `ConjunctionResult` minimal without `isPlayerWinner`, `winnerCompanyName`, or `finalStandings`?**
  - `isPlayerWinner` is trivially `result.winnerCompanyId === 'player'`.
  - `winnerCompanyName` and banner colors are already canonical on `CampaignState` (`campaign.name` / `campaign.rivalCompanies`) and in computed standings.
  - Because a concluded campaign freezes `pyramidBoard`, `rivalCompanies`, `leaguePoints`, `h2hLedger`, `previousRankByCompanyId`, and `currentSeed`, calling `computeCampaignStandings(campaign)` deterministically reproduces the exact 4-company final standings without duplicating derived structs into JSON saves or risking save-import drift.
- **Why a discriminated union for `ConjunctionDecree`?** Zero extra runtime cost today, yet cleanly accommodates future Phase `2E.10` decrees (`RECEDING_STARLIGHT`, `THREE_SEALS`, `SANCTUARY_COUNT`, etc.) and clean UI label formatting (`formatConjunctionDecreeGoal(decree)`).
- **Why no multi-Conjunction history array yet?** Cross-era storage boundaries (per-slot lineage vs. account-wide IndexedDB alongside `2E.1` Master Atlas) are undecided and `SAVE_VERSION` will bump again in `2C.2`/`2D.1`.

### 2. Deterministic N-Way Starlight Lot Tiebreaker in `leagueScoring.ts`
Make `tiebreakSeed: number` a **required** parameter on `computeLeagueStandings(participants, board, h2hLedger, tiebreakSeed, previousRankByCompanyId?)` (forwarded from `state.currentSeed` in `computeCampaignStandings`), updating existing callers and unit tests directly for clean architecture:
- When 2, 3, or all 4 companies remain tied after all 5 canonical criteria (`leaguePoints`, `tiedGroupH2hWins`, `h2hWinsTotal`, `sanctuariesLocked`, `ownedTiles`), sort descending by a deterministic 32-bit FNV-1a hash `computeStarlightLotRoll(tiebreakSeed, participant.id)` (using a dedicated domain salt; if two 32-bit hashes ever collide, apply a secondary salted hash round so every company gets an unbiased order).
- Export `getFirstPlaceLotContenders(standings, h2hLedger): readonly LeagueStandingEntry[]`, returning all entries tied with `standings[0]` across all 5 canonical criteria. Whenever `contenders.length > 1` (2-, 3-, or 4-way tie), `decidedByLot` is `true` and the UI can display the exact N-way tie count (e.g., `"Decided by Starlight Lot (3-way tie)"`).
- **Alternative considered**: Passing a mutable `rng()` into `computeLeagueStandings` or retaining an optional `tiebreakSeed` fallback. Rejected because `Array.prototype.sort` comparison order is engine-dependent, and an optional fallback silently preserves index-0 player bias.

### 3. End-of-Round Evaluation Seam in `finalizeCampaignRound`
Evaluate Conjunction closure inside `finalizeCampaignRound` (`src/core/campaign/transitions.ts`) **after** all off-screen rival bouts finish updating `resolvedBoard`, `resolvedRivals`, and `resolvedH2h`:
1. Compute post-round 4-company standings using `pending.roundSeed` as `tiebreakSeed` and `pending.previousRankByCompanyId` for final movement arrows.
2. Call `evaluateConjunctionEnd({ board: resolvedBoard, standings, h2hLedger: resolvedH2h, decree: pending.baseCampaign.conjunctionDecree, round: pending.round })`:
   - If `standings[0].leaguePoints >= decree.targetLp` -> return `ConjunctionResult` with `reason: 'DECREE_FULFILLED'`.
   - Else if `getPyramidBoardStats(resolvedBoard).lockedCount >= PYRAMID_TILE_COUNT` -> return `ConjunctionResult` with `reason: 'BOARD_EXHAUSTED'`.
   - Else -> return `null`.
3. **Branch on closure**:
   - **If concluded**: Do **not** run next-round rival AI Camp Phases for a phantom `Round N+1`, freeze `stage: pending.round` and `currentSeed: pending.roundSeed` (ensuring `computeCampaignStandings(campaign)` always reproduces the exact same Starlight Lot result on reload/resume), set `pyramidBoard: { ...resolvedBoard, stagedTriangleId: null, rivalIntents: [] }`, `currentEncounter: undefined`, `previousRankByCompanyId: pending.previousRankByCompanyId`, and attach `conjunctionResult`.
   - **If still active**: Proceed identically to today (run AI Camp Phases for `pending.nextRound`, plan fresh next-round `rivalIntents`, advance `stage: pending.nextRound` and `currentSeed: pending.nextSeed`, clear `stagedTriangleId` and `currentEncounter`).

### 4. Persistence (`SAVE_VERSION = 9`), Read-Time `SlotSummary` & Validation Contract
Because `CampaignState` adds required `conjunctionDecree` and optional `conjunctionResult`, **`SAVE_VERSION` MUST bump from `8` to `9`** in `src/core/storage/types.ts` (invalidating pre-closure v8 saves without migration).

- **Read-Time Derived `SlotSummary` (`src/core/storage/types.ts` & `src/core/storage/saveManager.ts`)**:
  - `SlotSummary` is never stored in IndexedDB—it is a pure read-time DTO derived in `getSlotSummaries()` from each `SaveEnvelope`.
  - Add optional derived fields `readonly isConcluded?: boolean`, `readonly isPlayerWinner?: boolean`, and `readonly winnerName?: string`, computed directly in `O(3)` inside `getSlotSummaries()` from `campaign.conjunctionResult?.winnerCompanyId`, `campaign.name`, and `campaign.rivalCompanies` (zero extra stored data, zero board scan).
- **`importCampaignJson` (`src/core/storage/exportImport.ts`)**:
  - Validate `campaign.conjunctionDecree`: must be an object with `type === 'LP_TARGET'` and positive finite integer `targetLp >= 1`.
  - Validate `campaign.conjunctionResult` when `!== undefined`: must be an object with positive finite integer `concludedAtRound >= 1`, finite `concludedAt`, `reason` in `['DECREE_FULFILLED', 'BOARD_EXHAUSTED']`, `winnerCompanyId` matching `'player'` or one of `campaign.rivalCompanies`'s IDs, and boolean `decidedByLot`.
- **Storage & Import Test Updates**:
  - Update `src/core/storage/saveManager.test.ts` and `src/core/storage/exportImport.test.ts` to test `SAVE_VERSION = 9` round-tripping (both active and concluded campaigns), v8 rejection, read-time derived `SlotSummary` concluded metadata, and rejection of missing/malformed `conjunctionDecree` or malformed `conjunctionResult` (including unknown `winnerCompanyId`).

### 5. UI Architecture & Navigation Flow
- **`AppView` (`src/App.tsx`)**: Add `'CONJUNCTION_SUMMARY'` to `AppView`.
  - `handleRoundResultsContinue`: When `campaignState?.conjunctionResult` is present, clear `pendingRound` and transition to `'CONJUNCTION_SUMMARY'` instead of remaining in `'CAMP'`.
  - `handleResumeSlot`: When `loaded.conjunctionResult` is present, transition directly to `'CONJUNCTION_SUMMARY'` (otherwise `'CAMP'`).
  - `handleBeginNewConjunction`: Create `fresh = createCampaign()`, determine `targetSlot = activeSlotId ?? (await getFirstOpenSlot()) ?? 'slot-1'`, call `await saveCampaignSlot(targetSlot, fresh)`, update `activeSlotId`, `campaignState`, clear `pendingRound`, refresh slots, and transition to `'CAMP'`.
- **`RoundResultsModal` (`src/ui/camp/RoundResultsModal.tsx`)**:
  - When `stepper.finalizedCampaign?.conjunctionResult` is present, resolve the winner's name from the computed standings, show a golden Conjunction Concluded banner naming the crowned winner, and render `[ View Conjunction Finale ]` in place of `[ Continue to Round N+1 ]`.
- **`ConjunctionSummaryView` (`src/ui/camp/ConjunctionSummaryView.tsx`)**:
  - Derives `finalStandings = computeCampaignStandings(campaign)` and `lotContenders = getFirstPlaceLotContenders(finalStandings, campaign.h2hLedger)`, plus winner entry from `conjunctionResult.winnerCompanyId`.
  - Full-page celebratory Firmament panel with:
    1. **Champion Banner** (crowned company name and banner accent, warm Firmament messaging for either player victory or rival victory, optional `"Decided by Starlight Lot (N-way tie)"` badge when `decidedByLot` is true, and clean structural space below the subtitle for `2C.2`'s Wish epilogue card).
    2. **Conjunction Highlights Strip** (Rounds Played, Decree Goal / Closure Reason, Kindled Stars `X / 100`, Locked `3★` Sanctuaries `Y / 100`, Player W-L record & final rank).
    3. **Final Standings & Head-to-Head Matrix** (reusing `LeagueStandingsPanel` directly against derived `finalStandings` and `campaign.h2hLedger`).
    4. **Inspect Final Board Overlay** (button opening a modal containing the read-only `LivingPyramidSvg` with final company territory colors and star ranks, plus tile hover tooltip — zero staging/embark actions).
    5. **Action Footer**: Primary `[ ✦ Begin New Conjunction ]` and secondary `[ Return to Title ]`.
- **Active Decree Visibility (`CampHub`, `LivingPyramidView`, `LeagueStandingsPanel`)**:
  - Update Camp Hub's `#Rank · X LP` pill to `#Rank · X / 45 LP` (using `campaign.conjunctionDecree.targetLp`) and pass `decreeGoalLabel` (e.g., `First to 45 LP`) into the Camp Hub Standings overlay and `LivingPyramidView`'s Standings Strip.

## Risks / Trade-offs

- **Player clicks browser reload while `RoundResultsModal` is open on the concluding round** → `handleRoundResultsResolved` already auto-saves `finalizedCampaign` (including `conjunctionResult` and frozen `currentSeed`) as soon as the final off-screen bout resolves, so reloading and resuming that slot opens `ConjunctionSummaryView` cleanly with identical standings and winner.
- **Overwriting the active save slot on `Begin New Conjunction` by mistake** → The Conjunction is already over, and players who want to keep it can click `Return to Title` (or export JSON from the Start Screen archives drawer).
- **`45 LP` pacing feels too fast or slow after live playtesting** → Isolated in `DEFAULT_CONJUNCTION_TARGET_LP = 45` (and stored per-campaign in `conjunctionDecree.targetLp`), making future tuning or preset selection a 1-line change.
