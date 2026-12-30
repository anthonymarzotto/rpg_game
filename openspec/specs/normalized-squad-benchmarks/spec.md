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
Offline balance benchmark harnesses (`simulation`, `squadSimulation`, `crossClassMatchups`, `supportSynergy`) SHALL live outside `src/core/combat/` (under `src/benchmarks/`), SHALL derive authored class rosters and resonant loadouts dynamically from `CLASS_PACKAGES` and `CLASS_CATALOG`, and SHALL NOT be imported by production `src/core/` campaign or combat modules.

#### Scenario: Benchmarks automatically include newly authored classes
- **WHEN** a new `ClassPackage` is added to `CLASS_PACKAGES`
- **THEN** `squadSimulation` and `crossClassMatchups` include that class using its canonical `ClassDefinition.name`, tier, `shortCode`, and `defaultResonantLoadout` without manual table edits

#### Scenario: Production campaign code has zero dependency on benchmark modules
- **WHEN** `rivalCompany.ts` resolves preferred resonant abilities for rival AI camp builds
- **THEN** it reads `defaultResonantLoadout` directly from `CLASS_PACKAGES` without importing from `src/benchmarks/`
