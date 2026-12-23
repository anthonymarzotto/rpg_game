# Spec Delta

## ADDED Requirements

### Requirement: Registry-Derived Benchmark Rosters and Core Isolation
Offline balance benchmark harnesses (`simulation`, `squadSimulation`, `crossClassMatchups`, `supportSynergy`) SHALL live outside `src/core/combat/` (under `src/benchmarks/`), SHALL derive authored class rosters and resonant loadouts dynamically from `CLASS_PACKAGES` and `CLASS_CATALOG`, and SHALL NOT be imported by production `src/core/` campaign or combat modules.

#### Scenario: Benchmarks automatically include newly authored classes
- **WHEN** a new `ClassPackage` is added to `CLASS_PACKAGES`
- **THEN** `squadSimulation` and `crossClassMatchups` include that class using its canonical `ClassDefinition.name`, tier, `shortCode`, and `defaultResonantLoadout` without manual table edits

#### Scenario: Production campaign code has zero dependency on benchmark modules
- **WHEN** `rivalCompany.ts` resolves preferred resonant abilities for rival AI camp builds
- **THEN** it reads `defaultResonantLoadout` directly from `CLASS_PACKAGES` without importing from `src/benchmarks/`
