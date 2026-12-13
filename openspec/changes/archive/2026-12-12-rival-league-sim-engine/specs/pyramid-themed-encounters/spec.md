# Spec Delta

## MODIFIED Requirements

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
