# Spec Delta

## ADDED Requirements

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
