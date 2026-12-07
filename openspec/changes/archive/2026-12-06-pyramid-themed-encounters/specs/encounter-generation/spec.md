# Spec Delta

## MODIFIED Requirements

### Requirement: Stage-Scaled Threat Budget
The system SHALL compute the target encounter threat budget anchored directly to the stage deployment budget (`Stage 1: 40, Stage 2: 80, Stage 3: 120, Stage 4: 160, Stage 5: 200, Stage 6+: 200 + (stage - 5) * 20`) plus a stage tier hostile bonus (`Stage 1: +5 pts opening captain bonus [45 pts total], Stage 2: +25 pts Tier 1 bonus [105 pts], Stage 3–4: +40 pts Tier 2 bonus [160 / 200 pts], Stage 5: +55 pts Tier 3 bonus [255 pts], Stage 6+: +70 pts Tier 4 bonus [290+ pts]`), decoupled from deployed player squad size and accumulated pre-ascension XP.

#### Scenario: Stage 1 readiness and opening hostile bonus
- **WHEN** computing the Stage 1 deployment budget and encounter threat budget
- **THEN** the player deployment budget is `40` points, the hostile bonus threat is `+5` points, and the target Stage 1 enemy budget is `45` points

#### Scenario: Threat scaling across stages
- **WHEN** an encounter is generated for Stage 1 versus a later Stage N
- **THEN** the target threat budget increases monotonically anchored to the stage deployment budget plus highest-tier hostile bonus

#### Scenario: Threat decoupled from squad size
- **WHEN** an encounter is generated for a large player squad (e.g. 8 wayfarers) or a party with pre-ascension level projections
- **THEN** the target threat budget remains anchored to the stage deployment budget plus stage tier bonus rather than multiplying uncapped squad threat

#### Scenario: High-threat stage hostile bonus
- **WHEN** generating an encounter for Stage 6 or beyond with Tier-4 unlocked
- **THEN** the system adds a +70 hostile bonus threat to the stage deployment budget representing a Tier-4 adversary bonus

### Requirement: Hybrid Enemy Progression and Loadout
The system SHALL initialize generated Tier-1, Tier-2, Tier-3, and Tier-4 enemy units with archetype point advancement and constellations that satisfy their class requirements, assigning their signature abilities, domain abilities, and passive mastery traits. For level-scaled Tier 5–9 enemies backed by an authored ancestor class, the system SHALL advance the unit through the ancestor class's lineage and apply the remaining `(Force, Finesse, Focus)` archetype points up to the target level (`5..9`), preserving the authored ancestor's `activeClassId` and class display name without injecting Augment Shards. Generated enemies SHALL dynamically select wildcard abilities and wildcard passives from their unlocked constellation lineage rather than hardcoding static Novice starter spells and static Momentum.

#### Scenario: Initializing a Cavalier enemy
- **WHEN** `createEnemyUnit` creates an enemy unit with class `cavalier`
- **THEN** the unit progression receives 2 Fighter and 1 Rogue archetype advancements, unlocks Cavalier in its constellation, and equips domain abilities and passives derived from its unlocked constellation lineage (e.g. Warrior and Knight domain abilities and passives)

#### Scenario: Initializing a Witch enemy
- **WHEN** `createEnemyUnit` creates an enemy unit with class `witch`
- **THEN** the unit progression receives 1 Rogue and 2 Mage archetype advancements, unlocks Witch in its constellation, and equips domain abilities and passives derived from its Focus and Finesse lineage

#### Scenario: Initializing a Tier-4 enemy
- **WHEN** `createEnemyUnit` creates an enemy unit with class `shield-bearer`, `dragoon`, or `arcanist`
- **THEN** the unit progression receives 4 archetype advancements matching class requirements (e.g. 3 Fighter and 1 Rogue for Shield-bearer, 3 Fighter and 1 Mage for Dragoon, 1 Rogue and 3 Mage for Arcanist) and derives loadout options from unlocked lineage

#### Scenario: Initializing an Arcanist enemy
- **WHEN** `createEnemyUnit` creates an enemy unit with class `arcanist`
- **THEN** the unit progression receives 0 Fighter, 1 Rogue, and 3 Mage archetype advancements, unlocks Arcanist in its constellation, equips `Refractive Array`, `Adaptive Formula`, `Distributive Proof`, and `Exclusion Matrix`, and derives wildcard options from its unlocked Mage/Rogue lineage

#### Scenario: Initializing a level-scaled Tier 5–9 enemy on an authored ancestor
- **WHEN** creating a level-scaled enemy targeting coordinate `(3, 2, 0)` backed by authored ancestor `shield-bearer` (`(3, 1, 0)`)
- **THEN** the enemy advances to Level 5 with `baseAttributes` `{ force: 3, finesse: 2, focus: 0 }`, `activeClassId: 'shield-bearer'`, lineage wildcards from its unlocked constellation, and empty `earnedShards` / `slotAugments`
