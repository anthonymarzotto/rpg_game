# Encounter Generation Specification

## Purpose
Generates procedural tactical combat encounters and hex arenas calibrated to composite squad threat and campaign stage index.

## Requirements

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

### Requirement: Procedural Enemy Composition
The system SHALL assemble an enemy combatant roster whose total threat budget matches the target encounter budget, selecting from verified class packages across Novices (10 threat), Tier-1 classes (25 threat), Tier-2 classes (40 threat), Tier-3 hybrid classes (55 threat), and Tier-4 specialized classes (70 threat, including Shield-bearer, Dragoon, Ballistician, Philanderer, Theurge, and Arcanist). The system SHALL dynamically spend the threat budget on multiple units of the highest appropriate tiers for the stage rather than capping the squad at one unit per tier, and SHALL NOT enforce an arbitrary 4-unit squad cap on enemy forces. On high-stage budgets (`>= 280`), the system SHALL scale Tier-4 and Tier-3 unit allowances proportionally with the budget and enforce a hard enemy squad ceiling of `18` units (matching Radius-5 East deployment capacity) so late-stage encounters draft elite anchors rather than overflowing deployment zones with low-tier swarms.

#### Scenario: Generating enemy squad for recruit party
- **WHEN** generating a Stage 1 encounter for 3 Level-0 Novices
- **THEN** the generated enemy roster consists of recruit-tier enemies whose combined threat equals the recruit budget

#### Scenario: Generating enemy squad for promoted party
- **WHEN** generating an encounter for a party with promoted Level 1+ units
- **THEN** the generated enemy squad incorporates enemies with Tier-1 class kits (Warrior, Thief, Wizard) when budget permits

#### Scenario: Generating enemy squad for Stage 3+ encounters
- **WHEN** generating an encounter for Stage 3 or higher with sufficient threat budget
- **THEN** the generated enemy squad can incorporate multiple Tier-2 class adversaries (Knight, Infiltrator, Sorcerer)

#### Scenario: Generating enemy squad for Stage 5+ encounters
- **WHEN** generating an encounter for Stage 5 or higher with a threat budget of at least 55 points
- **THEN** the generated enemy squad can incorporate Tier-3 hybrid adversaries (Cavalier, Berserker, Highwayman, Warlock, Witch, Cat Burglar) matching the stage budget

#### Scenario: Generating enemy squad with Tier-4 adversaries
- **WHEN** generating an encounter with a threat budget of 70 or higher (e.g. Stage 5+ or dedicated high-threat trials)
- **THEN** the generated enemy squad can incorporate Tier-4 adversaries (Shield-bearer, Dragoon, Ballistician, Philanderer, Theurge, Arcanist) matching the stage budget

#### Scenario: Generating multi-unit Tier-1 enemy squad
- **WHEN** generating an encounter for Stage 2 with a calibrated threat budget of 75 to 85 points
- **THEN** the system can generate multiple Tier-1 adversaries (e.g. 3 Tier-1 units) rather than restricting Tier-1 enemies to a single unit

#### Scenario: Generating multi-unit Tier-2 enemy squad
- **WHEN** generating an encounter for Stage 4 with a calibrated threat budget of 150 to 170 points
- **THEN** the system can generate multiple Tier-2 adversaries alongside supporting units without an artificial 4-unit enemy squad ceiling

#### Scenario: High-stage budgets scale elite tiers and stay within deployment capacity
- **WHEN** generating an encounter for Stage 15 or beyond (threat budget `>= 280`)
- **THEN** `assembleEnemySquad` scales Tier-4 and Tier-3 unit allowances with the stage budget and generates at most 18 enemies, so every enemy occupies a unique walkable hex and hydrates cleanly into `CombatState`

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

### Requirement: Procedural Arena and Obstacle Generation
The system SHALL generate an arena of radius 3, 4, or 5 containing 2 to 4 non-walkable obstacle hexes and procedural multi-peak terraced elevation (h in [0, 3], default peaks h=2), ensuring guaranteed traversable pathfinding connectivity (without impassable single-step rises of Delta h >= 3) between player deployment hexes in the West and enemy deployment hexes in the East. The arena radius SHALL be dynamically determined: Radius 3 for Stage 1, Radius 4 minimum for Stage 2 and beyond, and expanding to Radius 5 (91 hexes) when the combined total of deployed player and enemy units is 7 or greater.

West (player) and East (enemy) deployment zones SHALL be defined symmetrically using horizontal screen-column projection (`col = 2*q + r`) across the full North-to-South vertical span of the arena:
- Radius 3: `col <= -3` for Player (8 hexes) and `col >= 3` for Enemy (8 hexes)
- Radius 4: `col <= -4` for Player (12 hexes) and `col >= 4` for Enemy (12 hexes)
- Radius 5: `col <= -5` for Player (18 hexes) and `col >= 5` for Enemy (18 hexes)

Non-walkable `RUINS` obstacle hexes SHALL be restricted strictly to the neutral interior strip between the deployment zones (`|col| < threshold`) so all deployment zone hexes remain walkable, while `h=1` elevation terraces MAY spread into deployment zone hexes to provide elevated starting vantage positions.

#### Scenario: Arena generation with traversable connectivity
- **WHEN** `generateStageEncounter` constructs a new battle arena
- **THEN** player spawn hexes and enemy spawn hexes have at least one unblocked, traversable path connecting them across elevation tiers and obstacles

#### Scenario: Expanded radius 4 arena for later stages
- **WHEN** generating an encounter for Stage 2 or higher with fewer than 7 total combatants
- **THEN** the arena radius is set to 4 (61 total hexes) with 12 symmetric West player deployment hexes and 12 symmetric East enemy deployment hexes

#### Scenario: Radius 3 arena for initial stage
- **WHEN** generating an encounter for Stage 1 with 6 total combatants
- **THEN** the arena radius is set to 3 (37 total hexes) with 8 symmetric West player deployment hexes and 8 symmetric East enemy deployment hexes

#### Scenario: Radius 5 expanded arena for large battles
- **WHEN** generating an encounter where the combined total of player and enemy units is 7 or greater
- **THEN** the arena radius is set to 5 (91 total hexes) with 18 symmetric West player deployment hexes and 18 symmetric East enemy deployment hexes spanning the full North-to-South flank range

#### Scenario: Deployment zones allow elevation terraces while excluding obstacles
- **WHEN** `generateArenaTerrain` generates elevation and obstacles for an arena
- **THEN** no non-walkable obstacle is placed on any West or East deployment zone hex
- **AND** `h=1` terrace elevation tiles can be generated within the deployment zones without creating impassable cliff barriers

### Requirement: Multi-Peak Terraced Elevation Topography
The encounter generation system SHALL procedurally generate terraced elevation maps by seeding 1 to 2 peak foci at elevation $h=2$ (or higher), flood-filling surrounding terraces at elevation $h=1$, maintaining low-ground valleys at $h=0$, and producing tactical sheer cliff drops ($\Delta h \ge 2$), while ensuring player and enemy deployment spawns remain traversable without impassable cliff barriers blocking all routes.

#### Scenario: Procedural elevation seeding with peak and terrace tiers
- **WHEN** an encounter arena is generated with procedural elevation
- **THEN** the generated tiles contain low ground ($h=0$), intermediate terraces ($h=1$), and elevated peaks ($h=2$)

#### Scenario: Preservation of deployment zones traversability
- **WHEN** procedural elevation assigns tile heights across the arena
- **THEN** units in the player deployment zone have traversable paths to engage enemies in the enemy deployment zone

### Requirement: Deterministic Generation and Reroll
The system SHALL construct encounters deterministically when provided with a random number generator seed, enabling identical encounter retries and distinct new battle generation.

#### Scenario: Retrying an encounter
- **WHEN** an encounter is generated using the same stage index and seed as a previous attempt
- **THEN** the resulting arena layout, obstacle placements, and enemy units are identical

#### Scenario: Generating a new encounter for the same stage
- **WHEN** `regenerateCurrentStageEncounter` is called with a distinct seed
- **THEN** a fresh encounter is produced with different enemy compositions or obstacle layouts at the same stage threat budget

### Requirement: Role-Aware Tactical Squad Placement
The encounter generation system SHALL place enemy combatants onto the East deployment zone (and pre-place default player combatants onto the West deployment zone) using a role-aware tactical formation scorer rather than raw roster array index order:
- **Frontline (`BRAWLER`)**: Prioritizes the forward deployment row closest to the arena center (`|2*q + r|` minimum) and central vertical lanes (`|r|` small), applying a spacing penalty against adjacent friendly Brawlers so frontline units spread across the battle line rather than clumping.
- **Backline (`SNIPER` and `SUPPORT`)**: Prioritizes mid-to-back deployment rows behind the frontline, awarding placement bonuses for elevated terrace hexes (`h >= 1`) and screening behind friendly frontline units.
- **Flankers (`SKIRMISHER`)**: Prioritizes outer North and South wing hexes (larger `|r|`) on forward-to-mid rows to establish flanking lanes.

If a squad contains more units than available walkable hexes in its candidate deployment zone, the placement algorithm SHALL spill excess units onto unoccupied walkable hexes within the arena biased toward that faction's side rather than wrapping onto an already-occupied tile.

#### Scenario: Enemy frontline Brawlers deploy ahead of backline Snipers and Supports
- **WHEN** `generateStageEncounter` places an enemy squad containing both frontline Brawler units (such as Warrior, Knight, or Shield-bearer) and backline Sniper/Support units (such as Wizard, Sorcerer, Witch, or Ballistician)
- **THEN** the Brawler units are placed on forward East deployment hexes closer to the center (`2*q + r` smaller) than the Sniper/Support units, which are positioned in rear or elevated hexes behind the frontline

#### Scenario: Enemy Skirmishers deploy on North or South flank wings
- **WHEN** `generateStageEncounter` places an enemy squad containing Skirmisher units (such as Thief, Infiltrator, Highwayman, or Cat Burglar) alongside frontline Brawlers
- **THEN** the Skirmisher units are placed on outer North or South wing hexes with larger `|r|` coordinates than the central Brawler frontline

#### Scenario: Large 6+ unit squads spread across the vertical span without clumping
- **WHEN** an encounter is generated in Radius 5 with 6 or more combatants on a side
- **THEN** the tactical formation placer distributes combatants across the vertical span and depth rows of the 18-hex deployment zone rather than bunching all units into a single tight cluster

#### Scenario: Oversized squad spills onto unoccupied arena hexes without overlapping
- **WHEN** `placeSquadTactically` is called with more units than candidate deployment zone hexes (e.g. 10 units into an 8-hex Radius-3 zone)
- **THEN** overflow units are assigned to unoccupied walkable arena hexes biased toward their faction's side and every placed unit receives a strictly unique coordinate

### Requirement: Procedural Enemy Gender Assignment
The encounter generation system SHALL deterministically assign `'male'` or `'female'` gender with equal 50/50 probability to every procedurally generated enemy combatant across all classes and tiers when an RNG is supplied, defaulting to `'male'` when no RNG is provided.

#### Scenario: Deterministic mixed enemy genders across encounters
- **WHEN** enemy units are created via `createEnemyUnit` or `assembleEnemySquad` with a seeded PRNG
- **THEN** each enemy unit is deterministically assigned `'male'` or `'female'` with a 50/50 distribution across seeds
- **AND** regenerating an encounter with the same stage and seed reproduces identical enemy genders

#### Scenario: Backward-compatible default when RNG is omitted
- **WHEN** `createEnemyUnit` is called without an RNG function
- **THEN** the created enemy unit defaults to `gender: 'male'`

### Requirement: Deterministic Biome Assignment
The encounter generation system SHALL deterministically select one of the 4 playable combat biomes (`meadow`, `volcanic`, `desert`, `glacier`) from the encounter PRNG when generating a stage encounter, require `biome` on `EncounterDefinition`, and propagate it into the constructed arena and serialized trial state. Legacy serialized trial payloads or saved campaign encounters that predate `biome` SHALL default to `meadow` during deserialization/hydration. Obstacle tiles SHALL remain represented by `isWalkable: false` and obstacle labels (such as `RUINS`) without storing obstacle markers in `terrainType`. Phase 1 biome assignment SHALL NOT spawn water or lava gameplay tiles or alter obstacle placement and traversability guarantees.

#### Scenario: Deterministic biome roll across encounter seeds
- **WHEN** `generateStageEncounter` is invoked twice with the same stage index and seed
- **THEN** both generated encounters receive the exact same biome from `['meadow', 'volcanic', 'desert', 'glacier']`

#### Scenario: Varied biome distribution across distinct seeds
- **WHEN** `generateStageEncounter` is invoked across multiple distinct seeds
- **THEN** all 4 playable biomes (`meadow`, `volcanic`, `desert`, `glacier`) are eligible to be selected, including `volcanic` rendered as rocky highlands without lava tiles

#### Scenario: Legacy serialized payload fallback
- **WHEN** a legacy serialized trial payload or saved encounter without a `biome` field is deserialized
- **THEN** the reconstructed arena defaults cleanly to the `meadow` biome without breaking loading

#### Scenario: Biome preserved across trial state serialization
- **WHEN** an active `CombatState` in a non-default biome (such as `desert` or `volcanic`) is serialized and deserialized
- **THEN** the reconstructed arena retains the original biome metadata

### Requirement: Dynamic Tier 1-9 Enemy Pool and Formation Role Resolution
The encounter generator SHALL derive eligible enemy class pools for every tier (`1..9`) dynamically by grouping `CLASS_CATALOG` entries that have a registered `ClassPackage` by `totalPoints`, and SHALL resolve frontline/anchor placement preferences from declarative `ClassPackage.formationRole` metadata rather than hardcoded `TIER1..4_CLASSES` arrays or class-ID conditionals (`'knight'`, `'shield-bearer'`).

#### Scenario: Newly authored Tier 5 class enters procedural encounter pools automatically
- **WHEN** a Tier 5 class package is added to `CLASS_PACKAGES` and `assembleEnemySquad` generates an encounter with sufficient budget (`>= 85` threat)
- **THEN** the Tier 5 class is automatically eligible for selection without modifying `src/core/campaign/encounterGenerator.ts`

#### Scenario: Frontline anchor formation uses declarative formationRole metadata
- **WHEN** `placeSquadTactically` places an enemy unit whose `ClassPackage` declares `formationRole: 'frontline_anchor'`
- **THEN** the placer applies frontline anchor scoring based on `formationRole` rather than matching literal class IDs
