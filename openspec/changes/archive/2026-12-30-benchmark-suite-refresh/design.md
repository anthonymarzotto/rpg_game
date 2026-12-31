# Design: Benchmark Suite Refresh

## Context

See `proposal.md` for motivation. All benchmark modules live under `src/benchmarks/`, are excluded from default `npm test` via `vitest.config.ts` (except fast harness unit tests `simulation.test.ts` and `squadSimulation.test.ts`), and derive class rosters dynamically from `CLASS_PACKAGES` and `CLASS_CATALOG`. This change does not modify `CampaignState`, `SAVE_VERSION`, or any runtime code under `src/core/` or `src/ui/`.

## Goals / Non-Goals

**Goals:**
- Retire obsolete benchmark code (`supportSynergy.ts`, `supportSynergy.test.ts`, `docs/reports/knight_support_synergy.md`, `sim:support`, and the redundant 20-trial console dump in `simulation.test.ts`).
- Replace the single unbounded Mixed-Tier 3v3 benchmark with realistic campaign Stage-Band squads (`Early T1–T2 3v3`, `Mid T2–T4 4v4`, `Late T[max(3, highestTier-2)]–T[highestTier] 6v6`).
- Persist deterministic Markdown reports for `tierPeerBenchmarks`, `squadBenchmarks`, and `squadNormalizedBenchmarks` under `docs/reports/` so every balance or class PR gets automatic git-diffable squad & peer telemetry.

**Non-Goals:**
- Changing combat formulas, AI heuristics, class stats, or game UI.
- Modifying `1v1_cross_class_matrix.md`'s format or trial count (deferred until 30+ classes make quadratic runtime noticeable).
- Creating a new standalone CLI binary; Vitest benchmark scripts (`npm run sim:matrix`, `npm run sim:benchmarks`) remain the single entry point.

## Decisions

### 1. Tier-Balanced Stage-Band Squads, Tactical Placement & Campaign Threat-Budget Squads
- **Choice:** Drive natural-tier squad benchmarks from `buildStageBandDefinitions(highestTier)` plus two Campaign Threat-Budget benchmarks, combining three improvements in `src/benchmarks/squadSimulation.ts`:
  - **Tier-Balanced Snake Drafting (`snakeDraftByTier`):** On all random drafts, sort the `2 * squadSize` shuffled classes descending by tier (preserving random intra-tier order) and assign them in snake order (`A, B, B, A...`), alternating West/East side by `m % 2`. This prevents lopsided tier mismatches between Team A and Team B at zero runtime cost.
  - **Tactical Deployment (`placeSquadTactically`):** Pass the full `deployment.playerCoords` and `deployment.enemyCoords` into `generateArenaTerrain` and place every squad via `placeSquadTactically` so frontline anchors (`Shieldbearer`, `Knight`) anchor the front row, snipers/supports screen on rear terraces, and skirmishers take outer flank wings.
  - **Zero-Gap Stage Bands (`buildStageBandDefinitions`):**
    - **Early (`T1–T2`, 3v3, Radius-4, 80 matches, seed `991101`)**
    - **Mid (`T2–T4`, 4v4, Radius-4, 80 matches, seed `991102`)**
    - **High / Endgame 6v6 Bands (Radius-5, 60 matches each, seeds `991103+`):** `[max(3, highestTier - 2)..highestTier]` when `highestTier <= 7`, and overlapping 3-tier bands starting at `5` stepping by `2` ending with `[highestTier - 2..highestTier]` when `highestTier >= 8` (zero gaps across `1..highestTier`).
  - **Campaign Threat-Budget Squads (`campaignThreatBudget`):** Replaces unbounded All-Tier Mixed 6v6 with two authentic threat-budget benchmarks built via `assembleEnemySquad(budget, stage, rng, maxUnits)` for both sides:
    - **Mid-Campaign Threat Budget (`Stage 5 | 200 pts`, Radius-4, 80 matches, seed `992005`)** — unlocks Tiers `1–4` + Novice remainders.
    - **Late-Campaign Threat Budget (`Stage max(8, highestTier + 1) | getStageDeploymentBudget(stage) pts`, Radius-5, 80 matches, seed `992008`)** — `Stage 8 | 260 pts` today unlocking Tiers `1–5` (automatically scales with future tiers).
- **Pool-Size Safeguard:** `resolveTierBandClassIds(tierRange, minRequiredCount)` filters `ALL_AUTHORED_CLASS_IDS` by `[min, max]` and decrements `min` (down to `1`) if `pool.length < minRequiredCount` (`squadSize * 2`).
- **Telemetry Scope:** Stage bands and fixed-team runs initialize `telemetry` only for participating classes; threat-budget runs initialize `telemetry` lazily for every drafted class (mapping `'novice'` cleanly to `Novice`, Tier `0`).
- **Alternative Considered:** Keeping unbounded All-Tier Mixed 6v6 (`T1..highestTier`). Replaced because unequal random team threat sums and small per-class counts created draft-luck variance, whereas `assembleEnemySquad` tests genuine equal-budget asymmetric compositions and validates `THREAT_PER_LEVEL` calibration directly.

### 2. Markdown Report Persistence Layout
- **Choice:** Write three focused Markdown files under `docs/reports/` (matching `1v1_cross_class_matrix.md`'s convention):
  - `docs/reports/tier_peer_benchmarks.md` — written by `tierPeerBenchmarks.test.ts` (accumulated across all dynamically grouped tiers in `afterAll` so one file holds Tiers 1..N cleanly).
  - `docs/reports/squad_stage_benchmarks.md` — written by `squadBenchmarks.test.ts` (contains Early 3v3, Mid 4v4, dynamic High/Endgame 6v6 stage bands, and Mid/Late Campaign Threat-Budget sections in one document).
  - `docs/reports/squad_normalized_benchmarks.md` — written by `squadNormalizedBenchmarks.test.ts` (contains Highest-Tier Parity 3v3 and 6v6 sections in one document).
- **Formatting:** Add `formatSquadSimulationMarkdown(result, heading)` in `src/benchmarks/squadSimulation.ts` producing clean GFM tables (Leaderboard, Attack Roll Quality & Vantage, Resonant vs. Kit Usage, Control Dispersion) while keeping `formatSquadSimulationReport` for console output. Keep report output 100% deterministic (no timestamps or wall-clock durations) so clean re-runs produce zero spurious git diffs.
- **Alternative Considered:** One giant combined `squad_balance_benchmarks.md` written across multiple Vitest test files. Rejected because Vitest executes test files in parallel workers; having each benchmark test file own exactly one report file avoids file-write races cleanly.

### 3. Retiring `supportSynergy` & Redundant Unit Console Dump
- **Choice:** Delete `src/benchmarks/supportSynergy.ts`, `src/benchmarks/supportSynergy.test.ts`, and `docs/reports/knight_support_synergy.md`; remove `sim:support` from `package.json`, its exclusion line in `vitest.config.ts`, its mention in `openspec/config.yaml`, and its bullet in `README.md`. Also remove the legacy 20-trial `runs benchmark duel between Cavalier and Highwayman and logs report` test from `src/benchmarks/simulation.test.ts` (keeping all unit assertions intact).
- **Alternative Considered:** Generalizing `supportSynergy` to all support classes. Rejected because 4v4/6v6 stage-band and normalized squad benchmarks already measure support/tank/control impact across full squads without 2v2 artificiality.

## Risks / Trade-offs

- **[Benchmark runtime in `npm run sim:benchmarks`]** → Running the stage bands (`80` 3v3 + `80` 4v4 + `60` 6v6) plus two Campaign Threat-Budget runs (`80` Stage 5 + `80` Stage 8) keeps total parallel `sim:benchmarks` runtime around ~55–75s (well within Vitest timeouts, and excluded from `npm test`).
- **[Uneven class frequency in Campaign Threat-Budget mode]** → Because `assembleEnemySquad` drafts top-down from highest unlocked tier and fills remainders with `Novice`, lower tiers naturally appear less often at Stage 8; this is intentional and mirrors real campaign encounter frequencies, while Stage Bands and Normalized Parity provide balanced per-class sample sizes.
- **[Deterministic report diffs]** → Omit timestamps, run durations, and machine paths from generated Markdown reports so re-running `sim:benchmarks` on identical code produces a zero-line `git diff`.
- **[Branch base for PR]** → This branch (`chore/benchmark-suite-refresh`) is stacked on `feat/tier-5-pugilist` (PR #9 targeting `feat/tier-5-pugilist`); once PR #8 merges, PR #9 can retarget `main`.
