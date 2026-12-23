# Pyramid Themed Encounters Specification

## Purpose

Generates deterministic, class-themed Living Pyramid encounters anchored to the selected triangle's class and `(Force, Finesse, Focus)` discipline identity, including strict discipline retinue drafting and normalized Tier 5–9 level-scaled ancestor adversaries.

## Requirements

### Requirement: Class-Themed Pyramid Squad Anchoring
The system SHALL generate Living Pyramid encounters anchored to the selected triangle's class definition, `(Force, Finesse, Focus)` discipline recipe, and `challengeStarRank` (`1 | 2 | 3`, defaulting to `1`). The target enemy threat budget SHALL scale from the campaign's stage baseline (`baseBudget = getStageDeploymentBudget(stage) + getStageHostileBonusThreat(stage)`) by Star Rank multiplier—`1.00x` for `1★` Kindled, `1.15x` (`+15%`) for `2★` Radiant, and `1.30x` (`+30%`) for `3★` Ascendant—rounded to the nearest `5` threat points. For `2★` and `3★` encounters, the squad assembler SHALL apply stronger higher-tier elite weighting so the additional threat budget prioritizes tougher champions and higher-tier retinue units over extra Level-0 Novice filler. Whenever the target triangle's class has an authored class package and fits within the encounter's anchor budget, the system SHALL include at least one combatant of that exact class as an anchor unit (such as a `Warrior`, `Thief`, or `Wizard` on a Stage 1 opening corner bout of 45 threat points). When the target triangle is an unauthored Tier 5–9 class, the system SHALL draft an anchor combatant scaled to the triangle's target tier and `(Force, Finesse, Focus)` recipe (capped only as needed to preserve at least 3 total enemy combatants once the enemy budget is 45 or greater). If a previously unauthored Tier 5–9 class later receives an authored class package, the generator SHALL automatically use that real class package without requiring encounter-generator changes. Generated Living Pyramid encounters SHALL record `pyramidContext: { triangleId, starRank: challengeStarRank }` on the returned encounter definition.

#### Scenario: Stage 1 corner triangle fields real Tier-1 anchor and themed Novices
- **WHEN** generating a `1★` Stage 1 Living Pyramid encounter for the `warrior` corner triangle (`45` threat budget)
- **THEN** the generated enemy roster contains 1 real `Warrior` (`25` threat) and 2 Fighter-themed Level-0 Novices (`10` threat each) totaling 45 threat points across 3 combatants, and `pyramidContext` equals `{ triangleId: 'warrior', starRank: 1 }`

#### Scenario: Escalating threat budgets for 2★ Radiant and 3★ Ascendant challenges
- **WHEN** generating Stage 5 (`baseBudget = 230`) and Stage 25 (`baseBudget = 750`) Living Pyramid encounters for `knight` at `1★`, `2★`, and `3★`
- **THEN** target enemy budgets resolve to `230` (`1★`), `265` (`2★`), and `300` (`3★`) at Stage 5 and `750` (`1★`), `865` (`2★`), and `975` (`3★`) at Stage 25
- **AND** `2★` and `3★` squads remain within their scaled budgets, preserve strict discipline purity, and record matching `pyramidContext.starRank` values (`2` and `3`)

#### Scenario: Higher Star Ranks bias extra threat toward elite champions rather than Novice swarms
- **WHEN** generating mid- and late-stage Living Pyramid encounters for the same triangle across multiple seeds at `1★` versus `3★`
- **THEN** `3★` encounters field higher total threat and equal or higher average enemy tier than `1★` encounters without exceeding the 18-unit deployment cap

#### Scenario: Authored mid-tier triangle fields its exact class anchor
- **WHEN** generating a `1★` Stage 3 Living Pyramid encounter (`140` threat budget) for the `warlock` (`(1, 0, 2)`) triangle
- **THEN** the generated enemy roster includes at least one `Warlock` anchor alongside on-theme retinue combatants whose combined threat stays within the 140-point budget

#### Scenario: High-stage revisit of a Tier-1 corner scales into elite branch units
- **WHEN** generating a Stage 10 Living Pyramid encounter (`345` threat budget at `1★`) for the `warrior` (`(1, 0, 0)`) triangle
- **THEN** the generator drafts higher-tier Force-dominant lineage elites (such as `Shield-bearer`, `Dragoon`, `Cavalier`, `Berserker`, `Knight`, or level-scaled Force elites) rather than filling the entire 345-point budget with low-tier `Warrior` swarms, while respecting the 18-unit deployment cap

#### Scenario: Dynamically adopting newly authored Tier 5+ class packages
- **WHEN** a Tier 5+ class has an authored class package available in the package registry
- **THEN** generating a Living Pyramid encounter for that triangle uses its real authored class package as the anchor's active class rather than an ancestor fallback

### Requirement: Strict Discipline Purity for Retinues and Filler
The system SHALL enforce strict discipline purity when drafting retinue and filler combatants for a Living Pyramid triangle based on the triangle's `(Force, Finesse, Focus)` requirements:
- **Pure single-discipline triangles** (only one non-zero archetype requirement, such as `Warrior`, `Knight`, `Thief`, `Infiltrator`, `Wizard`, or `Sorcerer`): retinue units SHALL be drawn exclusively from classes where that single archetype is strictly dominant (higher than the other two archetypes).
- **Dual-discipline triangles** (exactly two non-zero archetype requirements, such as `Cavalier`, `Warlock`, `Pugilist`, or `Paladin`): retinue units SHALL exclude every class with a non-zero requirement in the absent third archetype, and SHALL weight eligible classes by alignment with the triangle's discipline ratio.
- **Tri-hybrid triangles** (all three archetype requirements non-zero, such as `Weapon Master` or `Bard`): retinue units SHALL draw from authored classes weighted by proximity to the triangle's `(Force, Finesse, Focus)` proportion.
- **Themed Novice filler**: remaining budget filled with Level-0 Novices SHALL assign starter abilities strictly drawn from the triangle's active discipline starter pools rather than rolling off-discipline abilities.

#### Scenario: Dual-discipline triangle excludes absent third discipline
- **WHEN** generating Living Pyramid encounters across multiple seeds for `warlock` (`(1, 0, 2)`) or `paladin` (`(5, 0, 4)`)
- **THEN** zero generated enemy combatants belong to any class with a non-zero Rogue requirement (such as `thief`, `infiltrator`, `cavalier`, `shield-bearer`, `witch`, or `arcanist`)
- **AND** any Novice filler units receive starter abilities exclusively from the Fighter and Mage novice ability pools

#### Scenario: Pure single-discipline triangle stays within its dominant branch
- **WHEN** generating a Living Pyramid encounter at Stage 6 (`290` threat budget) for `wizard` (`(0, 0, 1)`)
- **THEN** every non-Novice enemy combatant is drawn exclusively from Focus-dominant classes (`wizard`, `sorcerer`, `warlock`, `witch`, `theurge`, `arcanist`, or level-scaled Focus-dominant units)
- **AND** any Novice filler units receive starter abilities exclusively from the Mage novice ability pool

#### Scenario: Tri-hybrid triangle weights retinue by discipline ratio
- **WHEN** generating a Living Pyramid encounter at Stage 8 (`330` threat budget) for `bard` (`(3, 3, 3)`) or `weapon-master` (`(3, 1, 1)`)
- **THEN** the generated enemy roster stays within budget, contains valid authored combat loadouts, and reflects the triangle's active disciplines

### Requirement: Normalized Tier 5–9 Ancestor Level-Scaling
For unauthored Tier 5–9 triangles (and late-stage high-tier elite slots), the system SHALL construct normalized high-level enemy combatants by selecting the closest authored ancestor class whose `(fighter, rogue, mage)` requirements do not exceed the target coordinate, advancing the unit through that ancestor's progression lineage, and applying the remaining `(Force, Finesse, Focus)` point differences as additional level-ups up to the target level (`5..9`). Normalized enemies SHALL keep the real authored ancestor's `activeClassId` and class display name (never substituting unauthored class titles), SHALL NOT receive injected Augment Shards, and SHALL compute true level-scaled `baseAttributes`, `effectiveVitals`, constellation wildcards, and unit threat (`10 + level * 15`).

#### Scenario: Generating a normalized Tier-5 Pugilist anchor
- **WHEN** generating a Living Pyramid encounter for the unauthored `pugilist` (`(3, 2, 0)`, Tier 5) triangle at a stage budget that accommodates a Level-5 anchor
- **THEN** the anchor combatant is built on its closest authored ancestor `shield-bearer` (`(3, 1, 0)`) leveled up by `+1` Rogue (`+1` Finesse) to Level 5 with `baseAttributes` `{ force: 3, finesse: 2, focus: 0 }`, threat `85`, `activeClassId: 'shield-bearer'`, a display title based on `Shield-bearer` (not `Pugilist`), and no injected Augment Shards

#### Scenario: Generating a normalized Tier-9 Paladin anchor
- **WHEN** generating a Living Pyramid encounter for the unauthored `paladin` (`(5, 0, 4)`, Tier 9) triangle at Stage 10 (`370` threat budget)
- **THEN** the anchor combatant reaches Level 9 (`145` threat) using its closest authored Fighter/Mage ancestor (`dragoon` or `theurge`), has `baseAttributes` `{ force: 5, finesse: 0, focus: 4 }` and derived Level-9 vitals, validates cleanly against loadout resolution, and carries no injected Augment Shards

#### Scenario: All 100 Living Pyramid triangles generate playable, valid encounters
- **WHEN** generating a Living Pyramid encounter for every one of the 100 catalog classes across representative early, mid, and late stages
- **THEN** every generated encounter builds cleanly into a `CombatState`, every enemy unit passes loadout resolution without errors, every unit occupies a unique walkable hex, and total enemy threat remains within budget bounds

### Requirement: Deterministic Per-Triangle Encounter Assembly and Random Biomes
The Living Pyramid encounter generator SHALL deterministically derive enemy squads, arena topography, tactical formation placement, bout titles, and biome selection from the provided encounter seed. Biomes SHALL continue to be rolled deterministically and uniformly across all four playable biomes (`meadow`, `volcanic`, `desert`, `glacier`) per triangle seed without coupling biomes to triangle disciplines.

#### Scenario: Reproducible per-triangle encounter generation
- **WHEN** generating a Living Pyramid encounter twice with the same stage, triangle ID, player squad, and seed
- **THEN** both encounters produce identical enemy units, levels, attributes, names, genders, arena radius, terrain overrides, unit placements, and biome

#### Scenario: Uncoupled deterministic biome distribution
- **WHEN** generating Living Pyramid encounters for the same triangle (such as `warrior`) across many distinct campaign seeds
- **THEN** all four playable biomes (`meadow`, `volcanic`, `desert`, `glacier`) remain eligible to appear

### Requirement: Authored Tier 5+ Candidate Deduplication
When assembling Living Pyramid retinues, the unauthored high-tier candidate pool SHALL exclude any class that already has an authored `ClassPackage`, and the combined candidate list SHALL be deduplicated by class ID so newly authored Tier 5+ classes never receive duplicate selection weight.

#### Scenario: Newly authored Tier 5 class appears once in retinue candidates
- **WHEN** a Tier 5 class (such as `pugilist`) is registered in `packageProvider` and a Living Pyramid encounter drafts retinue candidates for an eligible discipline branch
- **THEN** `getStrictEligibleHighTierClasses` excludes `pugilist` because it has an authored package
- **THEN** `pugilist` appears at most once in the combined `candidateDefs` pool with normal selection weight
