# Proposal

## Why

Staging any of the 100 Living Pyramid triangles currently falls back to the generic `generateStageEncounter` pool, meaning choosing `Warrior` vs. `Wizard` vs. `Warlock` only changes the RNG seed rather than the tactical identity of the enemy squad. Anchoring enemy squads strictly to each triangle's class and `(Force, Finesse, Focus)` recipe—and scaling unauthored Tier 5–9 triangles via level-scaled authored ancestors—makes every tile on the 100-triangle Living Pyramid meaningfully playable and worth scouting and counter-building against.

## What Changes

- Introduce a pure headless Living Pyramid encounter generator (`src/core/campaign/pyramidEncounter.ts`) that drafts enemy squads anchored to the selected triangle's class and `(Force, Finesse, Focus)` discipline recipe under the campaign's existing Stage Deployment Budget model.
- Enforce **strict discipline purity** for enemy retinues:
  - Pure single-discipline triangles (e.g. `Warrior`, `Knight`, `Thief`, `Infiltrator`, `Wizard`, `Sorcerer`) draft from that dominant discipline's branch so late-stage revisits scale cleanly into elites rather than low-tier swarms.
  - Dual-discipline triangles (e.g. `Warlock`, `Cavalier`, `Paladin`) exclude classes touching the absent third discipline completely.
  - Tri-hybrid triangles (e.g. `Weapon Master`, `Bard`) weight classes by proximity to the triangle's `(Force, Finesse, Focus)` ratio.
  - Budget filler uses discipline-matched Tier-1 units or themed Novices whose starter abilities come from the triangle's active discipline pools.
- Support **normalized Tier 5–9 scaling** without fake class titles or injected Augment Shards: for any unauthored Tier 5–9 triangle (and for high-budget scaling), select the closest authored ancestor class (`ancestor.requirements <= target.requirements`), advance through its lineage, and apply the remaining `(Force, Finesse, Focus)` level-ups so the enemy gains true Tier 5–9 level, attributes, derived vitals, threat (`10 + level * 15`), and constellation wildcards while displaying its real authored class name and sprite. Dynamically prefer `getClassPackage(classId)` whenever a Tier 5+ class is authored later.
- **Stage 1 Readiness & Starting Squad Bump**: Increase Stage 1 Deployment Budget from `30` to `40` (`40 -> 80 -> 120 -> 160 -> 200` progression), default new campaigns to `4` starting Novices (`40/40` Readiness), and set Stage 1 Hostile Bonus Threat from `+0` to `+5` (`45` pts enemy budget), enabling Trial 1 corner bouts (`Warrior`, `Thief`, `Wizard`) to field `1` real Tier-1 class anchor (`25` pts) plus `2` themed Novices (`20` pts) in a 4v3 opening bout on Radius 5.
- Wire `stagePyramidTriangle` in `src/core/campaign/transitions.ts` to call the themed pyramid encounter generator instead of the generic fallback, preserving deterministic per-triangle seeding, random per-triangle biome rolls, tactical role placement, and arena topography generation.
- Defer First-Clear Star Bonus rewards to Phase 2E (explicitly out of scope for this change).

## Capabilities

### New Capabilities
- `pyramid-themed-encounters`: Class-themed Living Pyramid encounter generation anchored to each triangle's `(Force, Finesse, Focus)` identity, strict discipline retinue drafting, and normalized Tier 5–9 level-scaled ancestor enemies.

### Modified Capabilities
- `encounter-generation`: Update Stage 1 deployment budget (`30 -> 40`) and Stage 1 hostile bonus (`+0 -> +5`, `45` pts enemy budget), and extend enemy unit creation to support level-scaled Tier 5–9 combatants built on authored ancestor packages.
- `campaign-progression`: Update default `createCampaign` starting squad size from `3` to `4` Level-0 Novices (`40/40` Stage 1 deployment budget).
- `living-pyramid-board`: Update `stagePyramidTriangle` to generate class-themed Living Pyramid encounters anchored to the staged triangle's class and discipline recipe rather than the generic stage encounter pool.

## Impact

- **Core Campaign**: New `src/core/campaign/pyramidEncounter.ts` + unit tests; updates to `src/core/campaign/threatBudget.ts`, `src/core/campaign/campaignFactory.ts`, `src/core/campaign/transitions.ts`, and `src/core/campaign/encounterGenerator.ts` (shared helper reuse if needed).
- **Existing Tests**: Tests asserting default Stage 1 budget `30`, Stage 1 hostile bonus `0`, or default 3-unit starting rosters (`threatBudget.test.ts`, `campaignFactory.test.ts`, `encounterGenerator.test.ts`, `transitions.test.ts`, `campaignIntegration.test.ts`, etc.) will be updated to match the `40` / `45` / 4-Novice Stage 1 rules.
- **UI**: No layout changes required—`LivingPyramidView` and `CampHub` Staged Recon already display `Lv {level} {activeClassId}`, enemy token sprites, and live enemy threat budget.
- **Versioning**: **Minor version bump (`0.32.0` -> `0.33.0`)** per Semantic Versioning, introducing class-themed Living Pyramid encounters, normalized Tier 5–9 enemy scaling, and the Stage 1 opening squad/readiness update.
