# Proposal: Benchmark Suite Refresh (Stage-Band Squads, Report Persistence & Legacy Retirement)

## Why

As the roster expands into Tier 5 (`Pugilist`) and beyond, our offline balance benchmark suite has accumulated outdated assumptions: a single-class legacy 2v2 harness (`supportSynergy` hardcoded to Knight vs Warrior), an unbounded Mixed-Tier 3v3 suite that puts Tier 1 recruits against Tier 5+ apex units in small coin-flip drafts, and squad/tier-peer telemetry printed only to stdout instead of diffable reports. Refreshing the suite now gives every upcoming Tier 5–9 class PR realistic campaign-band squad coverage and automatic git-diffable balance visibility with zero manual table maintenance.

## What Changes

- **Retire Legacy Support Synergy Harness & Redundant Unit Console Dump:**
  - Remove `src/benchmarks/supportSynergy.ts`, `src/benchmarks/supportSynergy.test.ts`, `docs/reports/knight_support_synergy.md`, the `sim:support` script in `package.json`, its exclusion entry in `vitest.config.ts`, and its reference in `openspec/config.yaml`.
  - Remove the redundant legacy 20-trial Cavalier-vs-Highwayman console-dump test from `src/benchmarks/simulation.test.ts` (already covered by `tierPeerBenchmarks.test.ts`) so default `npm test` stays fast and quiet.
- **Upgrade Mixed-Tier Squad Benchmarking to Tier-Balanced Stage Bands, Tactical Placement & Campaign Threat-Budget Squads:**
  - Extend `SquadSimulationOptions` in `src/benchmarks/squadSimulation.ts` with optional `tierRange?: { readonly min: number; readonly max: number }` (with automatic downward expansion safeguard if a band has fewer than `squadSize * 2` authored classes), a pure `buildStageBandDefinitions(highestTier)` helper guaranteeing 100% tier coverage across Tiers 1–9 with zero gaps, a pure `snakeDraftByTier` helper that balances total tier power between teams on random drafts, and optional `campaignThreatBudget?: { readonly stage: number; readonly budget?: number }` delegating squad assembly to `assembleEnemySquad`.
  - Deploy all simulated squads through `placeSquadTactically` (frontline anchors up front, snipers/supports screened on rear terraces, skirmishers on flank wings) instead of raw shuffled spawn slots.
  - Replace the single unbounded Mixed-Tier 3v3 test in `src/benchmarks/squadBenchmarks.test.ts` with dynamic natural-tier stage bands plus two Campaign Threat-Budget benchmarks:
    1. **Early Band (`T1–T2`, 3v3, Radius-4, 80 matches)** — opening campaign skirmishes (`6` classes).
    2. **Mid Band (`T2–T4`, 4v4, Radius-4, 80 matches)** — mid-campaign 4-unit companies (`15` classes).
    3. **High / Endgame 6v6 Bands (Radius-5, 60 matches each)** — `T3–T5` today (`highestTier <= 7` uses `[max(3, highestTier - 2)..highestTier]`; `highestTier >= 8` emits overlapping 3-tier bands starting at `T5–T7` and stepping forward to `[highestTier - 2..highestTier]` so Tiers 5 and 6 are never skipped at Tiers 8–9).
    4. **Campaign Threat-Budget Squads (`assembleEnemySquad`, 80 matches each)** — Mid-Campaign (`Stage 5 | 200 pts`, Radius-4) and Late-Campaign (`Stage max(8, highestTier + 1) | getStageDeploymentBudget(stage) pts`, Radius-5), testing real asymmetric campaign compositions and value-per-threat-point calibration.
- **Persist Diffable Markdown Reports for Squad & Tier-Peer Benchmarks:**
  - Add clean Markdown formatters in `src/benchmarks/squadSimulation.ts` (`formatSquadSimulationMarkdown`) and `src/benchmarks/tierPeerBenchmarks.test.ts` so `npm run sim:benchmarks` writes deterministic, git-diffable reports under `docs/reports/`:
    - `docs/reports/tier_peer_benchmarks.md` (all dynamically grouped same-tier 1v1 peer leaderboards & matchups)
    - `docs/reports/squad_stage_benchmarks.md` (Early 3v3, Mid 4v4, dynamic High/Endgame 6v6 stage bands, and Mid/Late Campaign Threat-Budget reports)
    - `docs/reports/squad_normalized_benchmarks.md` (Highest-tier parity 3v3 and 6v6 reports)
- **Version Assessment:**
  - **No version bump (`0.45.0` unchanged)** and **no `CHANGELOG.md` entry**. All changes are strictly developer-only offline benchmark tooling and reports with zero player-facing gameplay, balance, or UI changes.

## Capabilities

### New Capabilities
*(None — extends the existing `normalized-squad-benchmarks` capability.)*

### Modified Capabilities
- `normalized-squad-benchmarks`: Update `Registry-Derived Benchmark Rosters and Core Isolation` to reflect retirement of `supportSynergy` and inclusion of dynamic `tierPeerBenchmarks`, and add requirements for Stage-Band Natural-Tier Squad Benchmarking and Committed Markdown Benchmark Reports.

## Impact

- **Removed:** `src/benchmarks/supportSynergy.ts`, `src/benchmarks/supportSynergy.test.ts`, `docs/reports/knight_support_synergy.md`, `sim:support` in `package.json`.
- **Modified:** `src/benchmarks/squadSimulation.ts`, `src/benchmarks/squadBenchmarks.test.ts`, `src/benchmarks/squadNormalizedBenchmarks.test.ts`, `src/benchmarks/tierPeerBenchmarks.test.ts`, `src/benchmarks/simulation.test.ts`, `src/benchmarks/squadSimulation.test.ts`, `package.json`, `vitest.config.ts`, `openspec/config.yaml`.
- **Added Reports:** `docs/reports/tier_peer_benchmarks.md`, `docs/reports/squad_stage_benchmarks.md`, `docs/reports/squad_normalized_benchmarks.md`.
- **Production Core/UI Impact:** None (`src/core/` and `src/ui/` are untouched).
