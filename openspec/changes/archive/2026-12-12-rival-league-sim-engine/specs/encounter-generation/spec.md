# Spec Delta

## MODIFIED Requirements

### Requirement: Stage-Scaled Threat Budget
The system SHALL compute the target encounter threat budget anchored directly to the stage deployment budget (`Stage 1: 40, Stage 2: 80, Stage 3: 120, Stage 4: 160, Stage 5: 200, Stage 6+: 200 + (stage - 5) * 20`) plus a smooth proportional hostile bonus (`Stage 1: +5 pts opening captain bonus [45 pts total]`, `Stages 2–10: 15% of stage deployment budget`, and `Stages 11–25+: linear ramp from 15% to 25%`, rounded to 5-point steps), decoupled from deployed player squad size and pre-ascension XP.

#### Scenario: Stage 1 readiness and opening hostile bonus
- **WHEN** computing the Stage 1 deployment budget and encounter threat budget
- **THEN** the player deployment budget is `40` points, the hostile bonus threat is `+5` points, and the target Stage 1 enemy budget is `45` points

#### Scenario: Threat scaling across stages
- **WHEN** an encounter is generated for Stage 1 versus later Stages 2, 5, 10, 15, and 25
- **THEN** the hostile bonus scales smoothly (`+5`, `+10`, `+30`, `+45`, `+75`, `+150`) so target threat budgets increase monotonically without an early Stage 2–6 spike or late-game decay

#### Scenario: Threat decoupled from squad size
- **WHEN** an encounter is generated for a large player squad (e.g. 8 wayfarers) or a party with pre-ascension level projections
- **THEN** the target threat budget remains anchored to the stage deployment budget plus the proportional stage hostile bonus rather than multiplying uncapped squad threat

#### Scenario: High-threat stage hostile bonus
- **WHEN** generating an encounter for Stage 25 or beyond
- **THEN** the system adds a `25%` proportional hostile bonus threat (rounded to 5-point steps, e.g. `+150` at Stage 25 and `+175` at Stage 30) to counterbalance late-game Wayfarer Attunements and Astral Augment Shards
