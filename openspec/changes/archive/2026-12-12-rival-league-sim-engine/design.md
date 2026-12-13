# Design

## Context

See [proposal.md](proposal.md) for motivation and why Phase `2B.3` is split into `2B.3a` (headless league engine + Rival Camp Lab Live League Sim) and `2B.3b` (live campaign integration + `SAVE_VERSION = 8` + Camp/Pyramid UI).

Key existing touchpoints:
- `src/core/combat/resolver.ts` currently increments `actorCu.inBattleXp` and `state.partyXpPool` only when `isPlayer === true`.
- `src/core/combat/encounter.ts` defines `EncounterPyramidContext` as `{ triangleId, starRank }`.
- `src/core/campaign/pyramidBoard.ts` already tracks ordered `claims`, `recordStarClaim`, `getNextChallengeStarRank`, `getTriangleRivalIntentIds`, and `isTriangleRivalLocked`.
- `src/core/campaign/rivalCompany.ts` already exposes `RivalCompany` (`roster`, `activeSquadIds`, `leaguePoints`, `record`) and `runRivalCampPhase`.
- `src/core/campaign/rivalIntent.ts` already plans deterministic per-round `rivalIntents` with strict 2-rival lockout capping.
- `src/ui/dev/RivalCampLab.tsx` currently steps 3 drafted rivals through Camp-only XP progression without a live board or tactical combat.

## Goals / Non-Goals

**Goals:**
- Keep all league scoring, H2H tracking, standings sorting, encounter assembly, headless bout simulation, and off-screen round resolution 100% pure and deterministic in `src/core/`.
- Factor off-screen bout resolution into discrete per-bout descriptors + single-bout execution so both Rival Camp Lab (`2B.3a`) and the live campaign Round Results modal (`2B.3b`) can step bouts one per animation frame without blocking the browser.
- Give developers an immediate Live League Sim mode in Rival Camp Lab to measure real headless bout latency (ms), AI-vs-Guardian win rates across `1★/2★/3★`, and `TALL`/`BALANCED`/`WIDE` parity across 15–30+ simulated rounds.

**Non-Goals:**
- Modifying `CampaignState`, `resolveCampaignVictory`, `resolveCampaignDefeat`, or `stagePyramidTriangle` for live campaigns (deferred to `2B.3b`).
- Changing `SAVE_VERSION` or save export/import validation (deferred to `2B.3b`).
- Adding live Camp Hub or Living Pyramid Standings UI or the post-bout Round Results modal (deferred to `2B.3b`).
- Adding a Watch Mode spectator replay UI or hiding non-player threat budgets (parked for future phases).

## Decisions

### 1. Per-Faction `inBattleXp` Tracking Without Breaking `partyXpPool`
- **Choice**: In `src/core/combat/resolver.ts`, accumulate `actorCu.inBattleXp` for **every** combatant executing an ability tagged `FIGHTER`, `ROGUE`, or `MAGE` (`Math.max(1, effectiveAbility.apCost ?? 1)`), while keeping the `if (isPlayer)` guard strictly around `state.partyXpPool`. Add a pure helper `aggregateFactionInBattleXp(state, faction): InBattleXp` summing `inBattleXp` for units belonging to `'PLAYER'` or `'ENEMY'` (using `originalFaction ?? unit.faction ?? faction` so temporary `CHARMED` swaps credit the unit's true company).
- **Rationale**: Preserves every existing spec and unit test asserting enemy actions never add to `partyXpPool`, while unlocking authentic usage-based Harvest XP for Rival Companies in both off-screen bouts and live Face-Offs.
- **Alternative Considered**: Falling back to `estimateStageHarvestXp` for off-screen bouts. Rejected because Option B runs real tactical bouts where authentic usage-based XP is already generated for free.

### 2. Pure League Scoring, Claims Won, H2H Ledger, and Standings (`src/core/campaign/leagueScoring.ts`)
- **Choice**:
  - `getStarRankLeaguePoints(starRank: PyramidChallengeStarRank): number` returns `starRank` (`1`, `2`, or `3`), with `0` Face-Off LP bonus and `0` on defeat.
  - `HeadToHeadLedger`: `Readonly<Record<string, Readonly<Record<string, { readonly wins: number; readonly losses: number }>>>>` updated symmetrically via `recordHeadToHeadResult(ledger, winnerId, loserId)`.
  - `computeCompanyClaimsWon(board, companyId)`: derives `{ star1, star2, star3 }` directly from `board.tiles[*].claims` (guaranteeing `1*star1 + 2*star2 + 3*star3 === LP` without redundant mutable counters drifting out of sync).
  - `computeLeagueStandings(participants, board, h2hLedger, previousRankByCompanyId?)`: sorts deterministically by:
    1. `leaguePoints` descending,
    2. Head-to-Head wins strictly among the tied subgroup (when 2+ companies share the same LP),
    3. Total Head-to-Head wins across all opponents descending,
    4. Permanently locked `3★` Ascendant Sanctuaries owned descending,
    5. Currently owned tiles descending,
    6. Stable input order (deterministic fallback).
    Computes `rank` (1-based), `previousRank`, `rankDelta` (`previousRank - rank`), and `movement: 'up' | 'down' | 'same'`.
- **Rationale**: Pure Star-Rank scoring matches actual encounter scaling (where stage budget is uniform across all tiers and only Star Rank scales enemy threat `+15%/+30%`), keeps standings tight so H2H tiebreakers matter, and derives Claims Won directly from the canonical board claim history.

### 3. Equal-Cap Face-Off & Rival-vs-Rival Encounter Builders + Headless Bout Runner (`src/core/campaign/rivalBoutResolver.ts`)
- **Choice**:
  - Extend `EncounterPyramidContext` in `src/core/combat/encounter.ts` with optional `readonly rivalCompanyId?: string` and `readonly rivalCompanyName?: string` (purely additive, backwards-compatible).
  - Add `buildRivalFaceOffEncounter` (Player active squad as `'PLAYER'`, Rival `activeSquadIds` cloned with `faction: 'ENEMY'`) and `buildRivalVsRivalEncounter` (Rival A as `'PLAYER'`, Rival B as `'ENEMY'`). Both reuse `generateArenaTerrain`, `getDeploymentZones`, `placeSquadTactically`, and deterministic uniform biome selection from `PLAYABLE_BIOMES`, ensuring every unit gets its combat `faction` cleanly without mutating stored `RivalCompany.roster` units (`faction: undefined`).
  - Add `simulateHeadlessBout(encounter, seed, options?)`: builds `CombatState` with `SeededDiceRoller(seed)`, runs `decideNextActionWithTrace` + `executeAiAction` + `endActiveTurn` up to `maxTurns` (default `80`), measures wall-clock duration (`elapsedMs`), extracts `playerXp` and `enemyXp` via `aggregateFactionInBattleXp`, and resolves turn-cap stalemates deterministically by `(survivingHpRatio -> survivingUnitCount -> seeded tiebreak)`.
  - Split round execution into:
    - `planOffscreenRivalBouts(board, rivalCompanies, excludedRivalId?)`: groups `board.rivalIntents` into ordered descriptors (`RIVAL_VS_GUARDIANS` for 1-rival tiles not excluded by a live player Face-Off, and `RIVAL_VS_RIVAL` for 2-rival locked tiles).
    - `resolveSingleOffscreenBout(board, rivalCompanies, h2hLedger, descriptor, stage, seed, options?)`: runs one headless bout, records the `+1★` claim for the winner, updates `leaguePoints`, `record`, and `h2hLedger`, and returns both the updated state and a structured `OffscreenBoutResult` (including `elapsedMs`, `turns`, `timedOut`, `winnerId`, `loserId`, `lpAwarded`, `earnedXpByRivalId`, and `lockedSanctuary`).
    - `finalizeOffscreenRivalCampPhases(rivalCompanies, nextStage, seed, earnedXpByRivalId, tuningByCompanyId?)`: runs `runRivalCampPhase` for every rival for `nextStage` (including any rival that had `triangleId === null` so Readiness-filling still runs).
- **Rationale**: Stepwise per-bout execution lets both Rival Camp Lab (`2B.3a`) and the future Round Results modal (`2B.3b`) yield between bouts (`setTimeout(0)` / `requestAnimationFrame`) to paint live progress while keeping the core functions 100% pure, synchronous, and unit-testable.

### 4. Rival Camp Lab — Live League Sim Mode (`src/ui/dev/RivalCampLab.tsx`)
- **Choice**: Add a mode toggle (`Camp-Only` | `Live League Sim`) to Rival Camp Lab. In `Live League Sim` mode:
  - Maintains an isolated `PyramidBoardState`, `HeadToHeadLedger`, `previousRankByCompanyId`, clash-bias control, bout history log with per-bout/average `elapsedMs` and Guardian win-rate summary, and an expandable **League Standings & H2H Panel** (reusable presentational component `src/ui/camp/LeagueStandingsPanel.tsx` showing collapsed strip with `▲/▼/—` arrows and expanded `Pos | Move | Company | LP | W-L | Tiles | 1★ | 2★ | 3★` + H2H matrix).
  - Stepping `+1 Round` or `+5 Rounds` executes off-screen bouts asynchronously one per frame with a subtle in-progress indicator so the UI stays responsive and displays live bout timing.
  - Renders the live `LivingPyramidSvg` in Territory/Rival lens mode so developers can visually inspect territory expansion, flips, `3★` locks, and next-round intents directly in the lab.
- **Rationale**: Validates Option B's real-world browser performance and league balance before `2B.3b` touches live campaigns, and creates the exact `LeagueStandingsPanel` UI primitive `2B.3b` will embed in `LivingPyramidView`.

### 5. Playtest-Driven League & Scaling Tuning (Rival Camp Lab Findings)
Running 35-round headless Live League Sim playtests surfaced three concrete emergent issues that are folded directly into `2B.3a`:
- **Breaking `WIDE` Real-Combat XP Monocultures (`src/core/campaign/rivalCompany.ts`)**:
  - `buildAutoUnitLoadout` reserves 1 wildcard slot for an off-discipline ability on mono-archetype Tier 1–2 classes (`Warrior`/`Knight`, `Thief`/`Infiltrator`, `Wizard`/`Sorcerer`), favoring `disciplineLean` when different or deterministically splitting across the two off-disciplines when equal. Hybrid Tier 3–4 resonant loadouts stay untouched.
  - `packRivalActiveSquad` for `WIDE` seeds up to 3 promoted units covering Force, Finesse, and Focus (starting with `disciplineLean`) before filling remaining Readiness ascending by level + Novices.
  - `runRivalCampPhase` for `WIDE` prioritizes unlocking new company classes (even when banking partial XP) and escalates duplicate penalties once 2+ roster units already hold a class.
- **Smooth Proportional Hostile Bonus (`src/core/campaign/threatBudget.ts` & `pyramidEncounter.ts`)**:
  - Replaced the flat `+25/+40/+55/+70` step bonus (which spiked to `+33%` at Stage 3 and decayed to `+10%` at Stage 30) with Stage 1 `+5`, Stages 2–10 `15%` of `stageBudget`, and Stages 11–25+ linear ramp `15% -> 25%` (rounded to 5-pt steps), keeping Stage 1 at `45` pts while smoothing early rounds and counterbalancing late-game Attunements/Shards.
  - Preserved the `>= 3` enemy minimum in Layer 3 filler (`!(targetBudget >= 45 && squad.length === 1 && remaining < 35)`) and avoided IEEE-754 float drift on `750 * 1.15` (`865`).
- **Squad-Maturity & Loss-Deficit Caution (`src/core/campaign/rivalIntent.ts`)**:
  - Modulated `2★/3★` target scoring by active squad average level (`avgActiveLevel < 2`) and net loss deficit (`lossDeficit = min(5, max(0, defeats - victories))`), adding `+0.6 * lossDeficit` to `0★ -> 1★`, `-0.25 * lossDeficit` to `1★ -> 2★`, and `-0.5 * lossDeficit` to `2★ -> 3★` so slumping companies recover via `1★` bouts instead of spiraling `0/9` into `3★` Guardians.
- **Scrollable Full-Size Pyramid in Rival Camp Lab (`src/ui/dev/RivalCampLab.css`)**:
  - Enabled vertical page scrolling on `.rival-lab` and sized `.rival-lab-pyramid-svg-wrap` to the pyramid's native `840 / 716` aspect ratio (`min-height: 460px`).

### 6. Persistence & `SAVE_VERSION` Impact
- **No `SAVE_VERSION` bump required in `2B.3a`**: `CampaignState`, `SaveEnvelope`, and IndexedDB storage are completely unmodified. `SAVE_VERSION` stays at `7`, and no changes are required in `importCampaignJson` or storage tests. (`2B.3b` will bump `SAVE_VERSION` from `7` to `8` when adding league fields to `CampaignState`.)

## Risks / Trade-offs

- **[Late-Stage Headless Bout Latency]** → Late-stage 8v8–12v12 AI-vs-AI bouts could take several hundred milliseconds to a couple seconds each. Mitigation: stepwise per-bout execution yields a browser frame between bouts, `maxTurns = 80` caps worst-case runtime, and Live League Sim surfaces exact per-bout `elapsedMs` telemetry so we can tune `maxTurns` or optimize AI hot paths if needed before `2B.3b`.
- **[AI-vs-Guardian Win Rate Imbalance at Equal Cap]** → Equal-cap AI rivals fighting `+hostileBonus` / `2★ (+15%)` / `3★ (+30%)` Guardians might lose too frequently on higher Star Ranks. Mitigation: Live League Sim reports Guardian win rates broken down by `1★/2★/3★`, giving concrete empirical data before live campaign wiring in `2B.3b`.
- **[Rival Roster Mutation During Combat]** → Assigning `faction: 'PLAYER' | 'ENEMY'` directly onto stored rival `Unit` objects would violate the `faction: undefined` invariant on `RivalCompany.roster`. Mitigation: Encounter builders shallow-clone placed units with bout-local `faction` and unit tests assert `RivalCompany.roster` units keep `faction === undefined`.
