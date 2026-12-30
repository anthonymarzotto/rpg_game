## MODIFIED Requirements

### Requirement: Registry-Derived Benchmark Rosters and Core Isolation
Offline balance benchmark harnesses (`simulation`, `squadSimulation`, `crossClassMatchups`, and `tierPeerBenchmarks`) SHALL live under `src/benchmarks/` outside `src/core/combat/`, SHALL derive authored class rosters and resonant loadouts dynamically from `CLASS_PACKAGES` and `CLASS_CATALOG`, and SHALL NOT be imported by production `src/core/` modules. Legacy single-class 2v2 `supportSynergy` harness files and `sim:support` script SHALL be retired.

#### Scenario: Benchmarks automatically include newly authored classes
- **WHEN** a new `ClassPackage` is added to `CLASS_PACKAGES`
- **THEN** `squadSimulation`, `crossClassMatchups`, and `tierPeerBenchmarks` include that class using its canonical `ClassDefinition.name`, tier, `shortCode`, and `defaultResonantLoadout` without manual table edits

#### Scenario: Production campaign code has zero dependency on benchmark modules
- **WHEN** `rivalCompany.ts` resolves preferred resonant abilities for rival AI camp builds
- **THEN** it reads `defaultResonantLoadout` directly from `CLASS_PACKAGES` without importing from `src/benchmarks/`

#### Scenario: Legacy supportSynergy harness is retired cleanly
- **WHEN** `npm test` and `npm run sim:benchmarks` execute
- **THEN** no `supportSynergy` module, test, `sim:support` script, or stale `knight_support_synergy.md` report exists in the repository

## ADDED Requirements

### Requirement: Stage-Band Natural-Tier Squad Benchmarking
`runSquadSimulation` SHALL support an optional `tierRange` (`{ min, max }`) filter restricting random drafts to authored classes within that band, expanding `min` downward if fewer than `squadSize * 2` authored classes exist. Natural-tier squad benchmarks SHALL generate zero-gap stage bands via `buildStageBandDefinitions(highestTier)` covering every tier `1..highestTier` (Early `T1–T2` 3v3, Mid `T2–T4` 4v4, and overlapping 3-tier 6v6 bands above Tier 4) plus an All-Tier Mixed 6v6 suite.

#### Scenario: Resolving stage-band draft pools dynamically with pool-size safeguard
- **WHEN** `runSquadSimulation` is called with `tierRange` and `squadSize`
- **THEN** drafted teams contain only classes within the resolved tier band, telemetry initializes only for participating band classes, and if the requested band has fewer than `squadSize * 2` authored classes, `min` expands downward until sufficient classes exist

#### Scenario: Stage bands guarantee zero uncovered tiers across Tiers 5 through 9
- **WHEN** `buildStageBandDefinitions(highestTier)` is evaluated for `highestTier` values `5`, `6`, `7`, `8`, and `9`
- **THEN** every tier from `1` through `highestTier` is covered by at least one stage band without skipping intermediate tiers (e.g. `T5–T7` + `T6–T8` at Tier 8; `T5–T7` + `T7–T9` at Tier 9)

#### Scenario: All-Tier Mixed 6v6 runs across all authored tiers at natural levels
- **WHEN** `squadBenchmarks.test.ts` executes the All-Tier Mixed 6v6 benchmark on a Radius-5 arena
- **THEN** all authored classes (`T1..highestTier`) are eligible at their natural tier stats and included in `docs/reports/squad_stage_benchmarks.md`

### Requirement: Committed Markdown Benchmark Reports
Running `npm run sim:benchmarks` SHALL write deterministic, git-diffable Markdown reports under `docs/reports/` (`tier_peer_benchmarks.md`, `squad_stage_benchmarks.md`, and `squad_normalized_benchmarks.md`) alongside `npm run sim:matrix`'s `1v1_cross_class_matrix.md`, summarizing match metadata, leaderboards, attack roll quality, resonant vs. kit usage, and target dispersion.

#### Scenario: Squad and tier-peer suites persist Markdown reports to docs/reports
- **WHEN** `npm run sim:benchmarks` completes
- **THEN** `docs/reports/tier_peer_benchmarks.md`, `docs/reports/squad_stage_benchmarks.md`, and `docs/reports/squad_normalized_benchmarks.md` exist with non-empty Markdown tables reflecting the exact simulated run
