# Rival Company AI Camp Specification

## Purpose

Defines the Firmament Rival Company league catalog, deterministic per-Conjunction drafting of 3 persistent free-roaming AI Rival Companies with distinct banner colors and shifting personalities, and the pure headless AI Camp Phase that grows rival rosters from Level-0 Novices across a Conjunction using shared progression rules.

## Requirements

### Requirement: Firmament Rival Company Catalog and Consistent Color Identities
The system SHALL maintain a catalog of named Firmament Rival Companies organized into 3 visually distinct banner color families (`crimson`, `teal`, `violet`), all distinct from the player's gold/amber palette. Each catalog entry SHALL carry a persistent identifier, display name, banner color family, and signature color tokens so that a given named company always retains its name and signature colors across Conjunctions.

#### Scenario: Inspecting catalog color families
- **WHEN** the Firmament Rival Company catalog is queried
- **THEN** each of the 3 banner color families (`crimson`, `teal`, `violet`) contains at least 3 distinct named rival companies
- **AND** every catalog company maps deterministically to a single consistent banner color family and color token set

### Requirement: Per-Conjunction Rival Drafting and Shifting Personalities
The system SHALL deterministically draft 3 Rival Companies for a Conjunction from the catalog—selecting exactly 1 company from each of the 3 banner color families and excluding any name matching the player's company name—so no two active rivals share a banner color or name. Each drafted Rival Company SHALL receive a unique company identifier (`rival-1`, `rival-2`, `rival-3`), an assigned roster style (`TALL`, `BALANCED`, `WIDE`, covering all 3 styles across the trio), a mild discipline lean (`FORCE`, `FINESSE`, `FOCUS`, covering all 3 disciplines across the trio), zeroed League Points and win/loss record, and a starting roster of 4 procedurally generated Level-0 Novices with `faction` unset (so persistent company identity is tracked by `RivalCompany.id` and combat side allegiance is assigned at bout staging time), mixed-gender representation, rolled starter kits, and all 4 units assigned to `activeSquadIds`. Repeating the draft with the same seed SHALL produce identical companies, personalities, and starting rosters; drafting with different seeds MAY pair the same named company with a different personality across Conjunctions.

#### Scenario: Deterministic 3-company Conjunction draft
- **WHEN** 3 Rival Companies are drafted with a fixed seed and the player's company name and unit names
- **THEN** 3 Rival Companies are returned with distinct `crimson`, `teal`, and `violet` banner families, distinct company names not matching the player's company name, one of each roster style (`TALL`, `BALANCED`, `WIDE`), and one of each discipline lean (`FORCE`, `FINESSE`, `FOCUS`)
- **AND** each company starts with 4 Level-0 Novices (`40` total squad threat, `faction` unset/`undefined`), mixed-gender rosters, `leaguePoints` equal to `0`, and zeroed win/loss counts
- **AND** no drafted rival unit duplicates a first name already used by the player's starting squad or another rival's starting squad (while unused names remain in the pool)

#### Scenario: Personality variation across Conjunctions
- **WHEN** Rival Companies are drafted across multiple distinct seeds
- **THEN** a named catalog company retains its exact banner color family and color tokens whenever drafted, while its assigned `rosterStyle` and `disciplineLean` vary across seeds

### Requirement: Headless AI Camp Phase Harvest XP Max-Dump and Ascension
The system SHALL provide a pure headless AI Camp Phase transition that accepts a `RivalCompany`, the current `stage`, an `earnedPartyXp` pool (`fighter`, `rogue`, `mage`), a deterministic PRNG, and optional tuning levers, returning an immutable updated `RivalCompany` and a structured decision trace log. During the Camp Phase, the AI SHALL distribute the full non-negative `earnedPartyXp` pool across non-capped roster units (`currentLevel < MAX_LEVEL`) using a maximum-dump strategy—concentrating each archetype's pool into prioritized candidates to cross `LEVEL_XP_THRESHOLDS` rather than spreading XP thinly—and SHALL immediately advance every eligible unit using the same shared progression math as Player Camp (deducting threshold XP, preserving excess and other-archetype XP, incrementing attributes and derived vitals, and unlocking pyramid constellations). When all roster units are at `MAX_LEVEL`, excess XP SHALL be safely ignored without throwing.

#### Scenario: Concentrating Harvest XP to achieve level ascensions
- **WHEN** a Stage 1 Rival Company of 4 Level-0 Novices runs its AI Camp Phase with `{ fighter: 10, rogue: 5, mage: 0 }` Harvest XP
- **THEN** the full pool is allocated into prioritized units using maximum-dump targeting rather than splitting evenly across all 4 Novices
- **AND** units crossing their level thresholds immediately ascend, deduct exact threshold XP while preserving any remainder, gain derived vitals, and append unlocked classes to their `constellation`

#### Scenario: Distinguishable Tall vs. Wide progression trajectories
- **WHEN** a `TALL` Rival Company and a `WIDE` Rival Company are simulated across 10 consecutive rounds with identical stage-scaled Harvest XP pools
- **THEN** the `TALL` company concentrates XP to reach a higher maximum individual unit level earlier while maintaining a smaller roster
- **AND** the `WIDE` company maintains a larger roster with broader early-tier class diversity across its unlocked company constellation

#### Scenario: Constellation-aware build preference and off-node handling
- **WHEN** a Rival unit ascends onto an off-node coordinate (no matching catalog class at that `(fighter, rogue, mage)` coordinate)
- **THEN** the AI deterministically selects a valid Wayfarer Attunement for that coordinate (including `wayfarer_zenith` on eligible tri-centroids) and either an eligible uncollected Domain Ability or an Astral Augment Shard compatible with the unit's kit
- **AND** applies the attunement stat deltas to `effectiveVitals` and records the off-node milestone selection cleanly on `unit.progression`

### Requirement: Readiness-Filling Novice Recruiting and Stage Budget Squad Packing
During the AI Camp Phase, every Rival Company—regardless of `rosterStyle` (`TALL`, `BALANCED`, or `WIDE`)—SHALL recruit fresh Level-0 Novices (`faction` unset, unique names within the company) whenever packing its existing roster leaves at least `BASE_RECRUIT_THREAT` (`10`) unused Stage Deployment Budget and its roster has not reached the configured safety cap (defaulting to `18` units so companies are never starved below Stage Readiness). Personality differences SHALL emerge primarily through XP concentration (`TALL` funnels XP into a small core so high-level aces naturally consume more Readiness with fewer bodies, rotating filler Novices to bench as aces grow; `WIDE` promotes cheaper thresholds across a broader pool so more bodies fill the same Readiness). At the end of the Camp Phase, the AI SHALL select `activeSquadIds` from its roster such that at least 1 unit is deployed and total active squad threat (`computeSquadThreat`) never exceeds `getStageDeploymentBudget(stage)`.

#### Scenario: Recruiting to utilize growing Stage Deployment Budget for any roster style
- **WHEN** a Stage 2 `TALL` Rival Company (`80` deployment budget) has 4 units totaling `55` threat (`25` unused Readiness)
- **THEN** the AI recruits 2 fresh Level-0 Novices so the active squad fills available deployment readiness (`75 / 80`, leaving less than `10` unused points) rather than entering the bout under-strength

#### Scenario: Enforcing Stage Deployment Budget compliance and Readiness utilization across stages
- **WHEN** any Rival Company (`TALL`, `BALANCED`, or `WIDE`) runs its AI Camp Phase across Stages 1 through 15 with default tuning
- **THEN** after every round, `activeSquadIds` contains at least 1 valid roster unit, contains no duplicate IDs, has combined threat `<= getStageDeploymentBudget(stage)`, and leaves fewer than `BASE_RECRUIT_THREAT` (`10`) unused Readiness points (unless the roster reached the `18`-unit safety ceiling)

### Requirement: Combat-Ready Validated Auto-Loadouts with Authored Class Fallback
During the AI Camp Phase, the system SHALL automatically configure every Rival unit's `loadout` (`activeClassId`, up to `2` `wildcardAbilityIds`, up to `1` `wildcardPassiveIds`, and `slotAugments` from `earnedShards`) such that every unit passes strict loadout validation (`validateUnitLoadout`) and resolves cleanly for combat (`resolveUnitLoadout`). When a unit reaches Level 5–9 and unlocks unauthored Tier 5–9 classes in `unit.progression.constellation`, its `activeClassId` SHALL equip the highest-tier authored class present in its constellation (or `'novice'` if none is authored), while preserving all unlocked Tier 5–9 classes in `constellation` for Living Pyramid frontier reachability.

#### Scenario: Validated loadout across Tier 1–4 and Tier 5–9 progression
- **WHEN** a Rival Company is simulated until one or more units reach Level 5 or higher and unlock unauthored Tier 5–9 classes
- **THEN** every unit on the rival roster passes `validateUnitLoadout` and resolves without error via `resolveUnitLoadout`
- **AND** no unit equips a signature ability in a wildcard slot or an incompatible Augment Shard in any ability slot
- **AND** Level 5+ units retain their unlocked Tier 5–9 class IDs in `unit.progression.constellation` (expanding `getCompanyUnlockedClasses` and `getReachableTriangles`) while equipping an authored class package as `activeClassId`

### Requirement: Tunable AI Camp Levers and Decision Trace Log
The AI Camp Phase SHALL accept optional tuning overrides (including `coreFocusCount`, `maxRosterCap`, `constellationBias`, `disciplineLeanWeight`, and `offNodeShardChance`) with deterministic defaults derived from the company's personality, and SHALL emit a human-readable structured `campLog` capturing XP allocations, level ascensions, off-node picks, Novice recruitments, loadout updates, and final active squad threat versus Stage Deployment Budget.

#### Scenario: Overriding tuning levers and inspecting trace output
- **WHEN** the AI Camp Phase is invoked with a custom `maxRosterCap` or `coreFocusCount` override and non-zero Harvest XP
- **THEN** the AI applies the overridden tuning values rather than the personality defaults
- **AND** returns a non-empty `campLog` recording the decisions taken during that round

### Requirement: WIDE Anti-Monoculture Progression and Discipline Seeding
During the AI Camp Phase, `WIDE` Rival Companies SHALL prioritize unlocking uncollected company classes over cloning duplicate Tier 1–2 classes (escalating duplicate penalties once 2 or more units hold a class), and SHALL seed up to 3 promoted active squad members covering available Force, Finesse, and Focus lanes (starting with `disciplineLean`) before filling remaining Readiness ascending by level and Novice recruits.

#### Scenario: WIDE prioritizes unlocking new classes over cloning duplicate Tier 1–2 classes
- **WHEN** a `WIDE` Rival Company receives skewed XP across multiple rounds while already holding 2 or more units in a foundational class
- **THEN** the AI prioritizes banking or spending XP toward uncollected hybrid and multi-branch classes rather than minting additional duplicate Tier 1–2 clones

#### Scenario: WIDE active squad packing seeds discipline diversity across Force, Finesse, and Focus
- **WHEN** a `WIDE` Rival Company packs its active squad from a roster containing promoted units across multiple disciplines
- **THEN** the active squad seeds promoted representatives across available Force, Finesse, and Focus lanes (starting with `disciplineLean`) before filling remaining Readiness with promoted units ascending by level and Novice recruits

### Requirement: Mono-Archetype Tier 1–2 Off-Discipline Wildcard Slotting
When auto-configuring loadouts for Rival units equipped with a mono-archetype Tier 1–2 class (`Warrior`, `Knight`, `Thief`, `Infiltrator`, `Wizard`, or `Sorcerer`), the system SHALL reserve 1 of the 2 wildcard ability slots for an available off-discipline ability so pure-branch units still generate splash combat XP toward hybrid classes while remaining strictly valid under `validateUnitLoadout`.

#### Scenario: Mono-archetype Tier 1–2 classes reserve one off-discipline wildcard
- **WHEN** a Rival unit equips a mono-archetype Tier 1–2 class such as `Wizard` or `Sorcerer` and has off-discipline starter or unlocked abilities available
- **THEN** at least 1 of its equipped `wildcardAbilityIds` belongs to a different archetype than its active class's core abilities while remaining strictly valid under `validateUnitLoadout`
