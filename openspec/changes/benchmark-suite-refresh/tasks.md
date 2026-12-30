# Tasks: Benchmark Suite Refresh

## 1. Retire Legacy Support Synergy Harness & Redundant Unit Console Dump

- [x] 1.1 Delete `src/benchmarks/supportSynergy.ts`, `src/benchmarks/supportSynergy.test.ts`, and `docs/reports/knight_support_synergy.md`, and remove `sim:support` from `package.json`, its exclusion from `vitest.config.ts`, and its reference from `openspec/config.yaml` — verify with `rg "supportSynergy|sim:support|knight_support_synergy" src/ package.json vitest.config.ts openspec/config.yaml` returning no matches.
- [x] 1.2 Remove the redundant legacy 20-trial Cavalier-vs-Highwayman console-dump test from `src/benchmarks/simulation.test.ts` while preserving all unit/timeout/report assertions — verify with `npx vitest run src/benchmarks/simulation.test.ts`.

## 2. Stage-Band Natural-Tier Squad Support & Markdown Formatters

- [x] 2.1 Add `tierRange?: { readonly min: number; readonly max: number }` to `SquadSimulationOptions`, implement `resolveTierBandClassIds(tierRange, minRequiredCount)` with automatic downward `min` expansion safeguard and `buildStageBandDefinitions(highestTier)` guaranteeing zero uncovered tiers across Tiers 1–9, scope telemetry initialization to the active draft pool (or fixed teams), and add unit tests in `src/benchmarks/squadSimulation.test.ts` covering tier-band filtering, downward pool expansion, zero-gap band coverage for Tiers 5–9, and telemetry scoping — verify with `npx vitest run src/benchmarks/squadSimulation.test.ts`.
- [x] 2.2 Add deterministic `formatSquadSimulationMarkdown(result, heading)` in `src/benchmarks/squadSimulation.ts` (emitting GFM tables for Leaderboard, Attack Roll Quality & Vantage, Resonant vs. Kit Usage, and Control Dispersion without timestamps) and verify output structure with a unit test in `src/benchmarks/squadSimulation.test.ts`.

## 3. Update Benchmark Suites & Persist Diffable Reports

- [x] 3.1 Replace the single unbounded Mixed-Tier 3v3 test in `src/benchmarks/squadBenchmarks.test.ts` with dynamic stage-band benchmarks from `buildStageBandDefinitions(getHighestAuthoredTier())` (Early `T1–T2` 3v3, Mid `T2–T4` 4v4, dynamic High/Endgame 6v6 bands) plus an **All-Tier Mixed 6v6** (`T1..highestTier`, Radius-5, 60 matches) benchmark, writing `docs/reports/squad_stage_benchmarks.md` — verify with `RUN_BENCHMARKS=1 npx vitest run src/benchmarks/squadBenchmarks.test.ts`.
- [x] 3.2 Update `src/benchmarks/squadNormalizedBenchmarks.test.ts` to write `docs/reports/squad_normalized_benchmarks.md` combining the Highest-Tier Parity 3v3 and 6v6 Markdown reports — verify with `RUN_BENCHMARKS=1 npx vitest run src/benchmarks/squadNormalizedBenchmarks.test.ts`.
- [x] 3.3 Update `src/benchmarks/tierPeerBenchmarks.test.ts` to format and write `docs/reports/tier_peer_benchmarks.md` covering all dynamically grouped tiers (and single-class tier placeholders) — verify with `RUN_BENCHMARKS=1 npx vitest run src/benchmarks/tierPeerBenchmarks.test.ts`.

## 4. Verification & Pull Request

- [x] 4.1 Run `npm run lint`, `npm test`, `npm run build`, and `npm run sim:benchmarks` to verify zero TypeScript/lint/test/build regressions, fresh generated reports under `docs/reports/`, and deterministic zero-diff re-runs.
- [x] 4.2 Commit all changes on `chore/benchmark-suite-refresh`, push to origin, and open a pull request targeting `feat/tier-5-pugilist` (or `main` if PR #8 is already merged).

## Workflow follow-up

- Archive `benchmark-suite-refresh` once review is complete so `openspec/specs/normalized-squad-benchmarks/spec.md` reflects the refreshed benchmark suite.
