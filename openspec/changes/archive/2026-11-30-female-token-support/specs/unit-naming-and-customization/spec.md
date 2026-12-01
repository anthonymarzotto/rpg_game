# Spec Delta

## MODIFIED Requirements

### Requirement: Extensible Centralized Name Catalog
The system SHALL provide a centralized, zero-dependency data catalog exporting modular, typed collections of male fantasy first names, female fantasy first names, surnames and noble houses, compound astral epithets, enemy astral adjectives, and gender-neutral rival company names (including `Millfield Bannerguard`). Adding new naming entries SHALL require editing only these static data collections without altering generation algorithms or UI logic.

#### Scenario: Appending new name entries
- **WHEN** a contributor adds new entries to the exported name arrays
- **THEN** all downstream recruit generators and encounter builders immediately incorporate the new entries without code changes or schema migrations

#### Scenario: Typed catalog structure
- **WHEN** the name catalog is imported
- **THEN** it exposes distinct readonly string arrays for male first names, female first names, surnames/houses, compound astral epithets, and enemy astral adjectives, with at least 50 curated entries in both male and female first-name pools

### Requirement: Procedural Player Recruit Name Generation
The campaign initialization and recruit hiring systems SHALL generate player recruits using a compound naming convention that pairs a gender-matched fantasy first name (drawn from the male pool for `'male'` units or the female pool for `'female'` units, defaulting to `'male'` when gender is omitted) with an astral surname, house, or compound epithet.

#### Scenario: Procedural recruit generation
- **WHEN** a new campaign is started or a novice is recruited in camp
- **THEN** the recruit's full name is generated as `[First Name] [Surname/Epithet]` drawn from the pool matching their assigned gender (`MALE_FIRST_NAMES` or `FEMALE_FIRST_NAMES`, defaulting to `'male'` when omitted) using the deterministic PRNG seed
- **AND** the chosen first name is unique among active squad members

#### Scenario: Procedural female recruit generation
- **WHEN** a female recruit's name is generated during campaign creation or camp hiring
- **THEN** the recruit's first name is drawn from `FEMALE_FIRST_NAMES` and paired with an astral surname, house, or compound epithet
- **AND** the chosen first name is unique among active squad members

#### Scenario: Scaled combat presentation of player names
- **WHEN** a player unit is rendered in combat
- **THEN** the standee name plate and timeline chip display their primary first name for clean, uncluttered layout
- **AND** the unit status card, progression drawer, camp hub, and combat action log display their full compound title
