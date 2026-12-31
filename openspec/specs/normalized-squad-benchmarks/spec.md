# Normalized Squad Benchmarks Specification

## Purpose
Provides automated headless 3v3 combat simulation at normalized character level and archetype-weighted attribute parity to evaluate kit balance, action economy, and AI heuristics in isolation from stat deficits.

## Requirements

### Requirement: Normalized Combatant Instantiation
The system SHALL instantiate simulated combatants at a target normalized level defaulting dynamically to `getHighestAuthoredTier()`, scaling lower-tier classes up without ever dropping higher-tier classes below their natural tier (`Math.max(normalizedLevel, naturalTier)`). Derived vitals SHALL be computed from that resolved level, mandatory base attributes SHALL match class unlock requirements, and remaining points SHALL be distributed randomly among the class's required archetypes.

#### Scenario: Pure archetype normalized combatant reaches maximum domain attribute
- **WHEN** a normalized combatant is created at `getHighestAuthoredTier()` for a pure class requiring a single archetype (e.g. Warrior, Thief, or Wizard)
- **THEN** all attribute points up to that parity level are assigned to that class's required archetype, yielding maximum archetype vitals and equal derived max HP (`12 + 5 * level`)

#### Scenario: Hybrid archetype normalized combatant distributes remaining points
- **WHEN** a normalized combatant is created at a normalized level above its natural tier for a hybrid class requiring multiple archetypes (e.g. Cavalier requiring 2 Fighter and 1 Rogue)
- **THEN** the combatant receives the minimum requirement in each archetype (2 Force, 1 Finesse) and the remaining points are randomly allocated between Force and Finesse, preserving archetype alignment

#### Scenario: Vitals computation at normalized level parity
- **WHEN** any authored combatant is generated under dynamic highest-tier normalized parity (`getHighestAuthoredTier()`)
- **THEN** their derived maximum HP is identical across all tiers (`12 + 5 * level`), eliminating tier-based health disparities

#### Scenario: Higher-tier class never drops below its natural tier
- **WHEN** a normalized combatant is created for a class whose natural tier exceeds the requested `normalizedLevel` (e.g. Tier 5 Pugilist with `normalizedLevel: 4`)
- **THEN** the combatant retains its natural tier level, derived max HP, and class-requirement attributes rather than scaling downward

### Requirement: Normalized 3v3 Squad Benchmarking
The system SHALL execute automated batch squad combat simulations (3v3 and 6v6) where both competing squads are instantiated under dynamic highest-tier normalized parity (`getHighestAuthoredTier()`), collecting granular telemetry on win contribution, damage dealt, survival rate, and ability utilization without requiring manual level updates as new class tiers are authored.

#### Scenario: Executing normalized 3v3 simulation trial batch
- **WHEN** `runSquadSimulation` is invoked with `normalizedLevel` set to `getHighestAuthoredTier()`
- **THEN** all drafted units on both teams are scaled up to the highest authored tier with archetype-weighted attributes and equal derived HP, and simulation results record win rate and combat performance at level parity

#### Scenario: Isolating class kit balance from stat disparity
- **WHEN** evaluating normalized simulation telemetry across all authored class tiers (including Tier 5 and future higher tiers)
- **THEN** combat outcomes reflect ability kit synergy, AP economy efficiency, and tactical AI heuristics rather than raw level and HP advantages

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

### Requirement: Stage-Band Natural-Tier Squad Benchmarking
`runSquadSimulation` SHALL support an optional `tierRange` (`{ min, max }`) filter expanding `min` downward if fewer than `squadSize * 2` authored classes exist, SHALL balance random team drafts by tier via `snakeDraftByTier`, and SHALL deploy all squads via `placeSquadTactically`. Natural-tier squad benchmarks SHALL generate zero-gap stage bands via `buildStageBandDefinitions(highestTier)` covering every tier `1..highestTier`.

#### Scenario: Resolving stage-band draft pools dynamically with pool-size safeguard
- **WHEN** `runSquadSimulation` is called with `tierRange` and `squadSize`
- **THEN** drafted teams contain only classes within the resolved tier band, telemetry initializes only for participating band classes, and if the requested band has fewer than `squadSize * 2` authored classes, `min` expands downward until sufficient classes exist

#### Scenario: Tier-balanced snake drafting equalizes total team tier power
- **WHEN** `snakeDraftByTier` splits a shuffled pool of `2 * squadSize` mixed-tier classes into Team A and Team B
- **THEN** classes are ordered by tier descending and assigned in snake order (`A, B, B, A...`) so team tier totals stay tightly balanced while preserving random intra-tier composition

#### Scenario: Stage bands guarantee zero uncovered tiers across Tiers 5 through 9
- **WHEN** `buildStageBandDefinitions(highestTier)` is evaluated for `highestTier` values `5`, `6`, `7`, `8`, and `9`
- **THEN** every tier from `1` through `highestTier` is covered by at least one stage band without skipping intermediate tiers (e.g. `T5–T7` + `T6–T8` at Tier 8; `T5–T7` + `T7–T9` at Tier 9)

### Requirement: Campaign Threat-Budget Squad Benchmarking
`runSquadSimulation` SHALL support an optional `campaignThreatBudget` (`{ stage, budget? }`) mode assembling both competing squads through `assembleEnemySquad` at equal threat budgets (`getStageDeploymentBudget(stage)` by default) and deploying them via `placeSquadTactically`. `squadBenchmarks.test.ts` SHALL run Mid-Campaign (`Stage 5`) and Late-Campaign (`Stage max(8, highestTier + 1)`) threat-budget benchmarks and persist them into `docs/reports/squad_stage_benchmarks.md`.

#### Scenario: Campaign threat-budget mode assembles symmetric-budget squads via assembleEnemySquad
- **WHEN** `runSquadSimulation` is invoked with `campaignThreatBudget: { stage: 5 }`
- **THEN** both squads are generated by `assembleEnemySquad` at Stage 5's threat budget (`200` pts), deployed tactically on opposite sides with unique unit IDs, and telemetry tracks every drafted class (including `Novice` as Tier `0`)

### Requirement: Committed Markdown Benchmark Reports
Running `npm run sim:benchmarks` SHALL write deterministic, git-diffable Markdown reports under `docs/reports/` (`tier_peer_benchmarks.md`, `squad_stage_benchmarks.md`, and `squad_normalized_benchmarks.md`) alongside `npm run sim:matrix`'s `1v1_cross_class_matrix.md`, summarizing match metadata, leaderboards, attack roll quality, resonant vs. kit usage, and target dispersion.

#### Scenario: Squad and tier-peer suites persist Markdown reports to docs/reports
- **WHEN** `npm run sim:benchmarks` completes
- **THEN** `docs/reports/tier_peer_benchmarks.md`, `docs/reports/squad_stage_benchmarks.md`, and `docs/reports/squad_normalized_benchmarks.md` exist with non-empty Markdown tables reflecting the exact simulated run
