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

### 1. Zero-Gap Stage-Band Natural-Tier Squads + All-Tier Mixed 6v6
- **Choice:** Drive natural-tier squad benchmarks from `buildStageBandDefinitions(highestTier)` plus an All-Tier Mixed 6v6 test, using `tierRange` in `SquadSimulationOptions`:
  - **Early (`T1–T2`, 3v3, Radius-4, 80 matches, seed `991101`):** 6 classes (`Warrior`, `Thief`, `Wizard`, `Knight`, `Infiltrator`, `Sorcerer`). Tests early-game skirmishes where T1 recruits fight beside freshly promoted T2 units.
  - **Mid (`T2–T4`, 4v4, Radius-4, 80 matches, seed `991102`):** 15 classes (`T2`, `T3`, `T4`). Mirrors mid-campaign 4-unit companies where supports, flanking, and elevation come online.
  - **High / Endgame 6v6 Bands (Radius-5, 60 matches each, seeds `991103+`):**
    - When `highestTier <= 7`: one Late band `[max(3, highestTier - 2) .. highestTier]` (`T3–T5` today with 13 classes; `T4–T6` at Tier 6; `T5–T7` at Tier 7).
    - When `highestTier >= 8`: overlapping 3-tier bands starting at `5` stepping by `2`, ending with `[highestTier - 2 .. highestTier]` (`T5–T7` + `T6–T8` at Tier 8; `T5–T7` + `T7–T9` at Tier 9), mathematically guaranteeing **zero uncovered tiers across `1..highestTier`**.
  - **All-Tier Mixed 6v6 (`T1..highestTier`, 6v6, Radius-5, 60 matches, seed `991199`):** Included alongside the stage bands so we can inspect its actual signal directly and decide in a future pass whether to keep or retire it.
- **Pool-Size Safeguard:** Add a pure helper `resolveTierBandClassIds(tierRange, minRequiredCount)` in `src/benchmarks/squadSimulation.ts` that filters `ALL_AUTHORED_CLASS_IDS` by `[min, max]` and decrements `min` (down to `1`) if `pool.length < minRequiredCount` (`squadSize * 2`). This guarantees `squadSimulation` never runs out of unique draftable classes even if a higher tier is authored before the prior tier is complete.
- **Telemetry Scope:** Initialize `telemetry` only for classes in the active draft pool (or fixed teams) so Early/Mid/Late leaderboards don't display rows of `0.0%` for classes outside the band.
- **Alternative Considered:** Single sliding Late band (`highestTier - 2 .. highestTier`) without intermediate High bands. Rejected because at Tier 8 (`T6–T8`) and Tier 9 (`T7–T9`), Tier 5 (and Tier 6) would fall into a coverage gap between `T2–T4` and the Endgame band.

### 2. Markdown Report Persistence Layout
- **Choice:** Write three focused Markdown files under `docs/reports/` (matching `1v1_cross_class_matrix.md`'s convention):
  - `docs/reports/tier_peer_benchmarks.md` — written by `tierPeerBenchmarks.test.ts` (accumulated across all dynamically grouped tiers in `afterAll` so one file holds Tiers 1..N cleanly).
  - `docs/reports/squad_stage_benchmarks.md` — written by `squadBenchmarks.test.ts` (contains Early 3v3, Mid 4v4, dynamic High/Endgame 6v6 stage bands, and All-Tier Mixed 6v6 sections in one document).
  - `docs/reports/squad_normalized_benchmarks.md` — written by `squadNormalizedBenchmarks.test.ts` (contains Highest-Tier Parity 3v3 and 6v6 sections in one document).
- **Formatting:** Add `formatSquadSimulationMarkdown(result, heading)` in `src/benchmarks/squadSimulation.ts` producing clean GFM tables (Leaderboard, Attack Roll Quality & Vantage, Resonant vs. Kit Usage, Control Dispersion) while keeping `formatSquadSimulationReport` for console output. Keep report output 100% deterministic (no timestamps or wall-clock durations) so clean re-runs produce zero spurious git diffs.
- **Alternative Considered:** One giant combined `squad_balance_benchmarks.md` written across multiple Vitest test files. Rejected because Vitest executes test files in parallel workers; having each benchmark test file own exactly one report file avoids file-write races cleanly.

### 3. Retiring `supportSynergy` & Redundant Unit Console Dump
- **Choice:** Delete `src/benchmarks/supportSynergy.ts`, `src/benchmarks/supportSynergy.test.ts`, and `docs/reports/knight_support_synergy.md`; remove `sim:support` from `package.json`, its exclusion line in `vitest.config.ts`, and its mention in `openspec/config.yaml`. Also remove the legacy 20-trial `runs benchmark duel between Cavalier and Highwayman and logs report` test from `src/benchmarks/simulation.test.ts` (keeping all unit assertions intact).
- **Alternative Considered:** Generalizing `supportSynergy` to all support classes. Rejected because 4v4/6v6 stage-band and normalized squad benchmarks already measure support/tank/control impact across full squads without 2v2 artificiality.

## Risks / Trade-offs

- **[Benchmark runtime increase in `npm run sim:benchmarks`]** → Running the stage bands (`80` 3v3 + `80` 4v4 + `60` 6v6) plus All-Tier Mixed 6v6 (`60` 6v6) adds ~35–45s compared to the old single 3v3, keeping total `sim:benchmarks` runtime around ~75–90s (well within Vitest timeouts, and still excluded from `npm test`).
- **[All-Tier Mixed 6v6 noise at higher tiers]** → Drafting Lv.1 classes against Lv.5+ opponents can add variance; keeping it in its own clearly labeled section lets us compare it side-by-side against the stage bands and easily remove it later if it proves noisy.
- **[Deterministic report diffs]** → Omit timestamps, run durations, and machine paths from generated Markdown reports so re-running `sim:benchmarks` on identical code produces a zero-line `git diff`.
- **[Branch base for PR]** → This branch (`chore/benchmark-suite-refresh`) was branched from `feat/tier-5-pugilist`; when opening the PR, target `feat/tier-5-pugilist` (or rebase onto `main` after PR #8 merges) so the PR diff stays strictly scoped to benchmark changes.
