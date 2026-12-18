# Wayfarer Wishes Specification

## Purpose

Provides the static Firmament Mortal Region catalog, curated offline Wayfarer and Rival Company wish corpus, deterministic roster-unique wish assignment with rename-safe epilogue rendering, Hero Progression Drawer origin/wish presentation, and matching Astral Codex lore for Sprite-guided wishes.

## Requirements

### Requirement: Static Mortal Region Catalog
The system SHALL provide a static, additive catalog of 8 named Firmament Mortal Regions, each carrying a stable identifier, display name, short flavor summary, and matching descriptive tags.

#### Scenario: Looking up canonical Mortal Regions
- **WHEN** a wish generator or UI view resolves a Mortal Region by identifier
- **THEN** the catalog returns a valid region definition containing its stable `id`, display `name`, `baseSummary`, and non-empty `tags` across all 8 starter regions (such as `Millfield`, `Riverbend`, `Oakhaven`, `Tidewater`, `Suncrest`, `Silverleaf`, `Cedar Crest`, and `Highland`)

#### Scenario: Adding new regions without breaking existing saves
- **WHEN** a contributor appends a new Mortal Region entry to the static catalog
- **THEN** all previously defined region identifiers remain valid and downstream generators automatically include the new region without schema migration

### Requirement: Curated Offline Wayfarer and Rival Wish Corpus
The system SHALL provide a curated, zero-dependency offline wish corpus containing at least 36 Wayfarer wishes and at least 12 collective Rival Company wishes covering all 3 rival banner families (`crimson`, `teal`, `violet`), where every wish uses a future-proof purely narrative contract with `id`, `source`, `regionId`, `title`, `summary`, `epilogue`, and generalized `worldMark`.

#### Scenario: Validating Wayfarer wish corpus integrity
- **WHEN** the Wayfarer wish corpus is inspected
- **THEN** it contains at least 36 unique wishes with `source: 'corpus'`, each referencing a valid Mortal Region `regionId` (or compatible region tags), a concise Chronicle `title`, a heartfelt `summary`, an `epilogue` template, and a 1-line `worldMark` representing a landmark, communal restoration, or personal blessing

#### Scenario: Validating Rival Company wish corpus coverage
- **WHEN** the Rival Company wish corpus is inspected
- **THEN** each of the 3 rival banner color families (`crimson`, `teal`, `violet`) has at least 4 distinct collective wishes with a valid `title`, `summary`, `epilogue`, and `worldMark`, and every wish can be formatted with zero unresolved template tokens

### Requirement: Deterministic Player Wayfarer Background Assignment
The system SHALL deterministically assign a purely narrative background (everyday craft `origin` and curated `wish` carrying its `regionId`) to every player Wayfarer created during campaign initialization or camp recruitment, prioritizing unused wishes and regions across the player's current roster while omitting individual backgrounds on Trial Guardians and Rival units.

#### Scenario: Starting company receives distinct deterministic backgrounds
- **WHEN** a new campaign is created with a fixed PRNG seed
- **THEN** every starting player Novice receives a deterministic background (`origin` and `wish`, with `regionId` stored once on `wish`) with no duplicate wish IDs across the starting squad
- **AND** creating a second campaign with the same seed yields identical Wayfarer backgrounds

#### Scenario: Camp recruit avoids duplicating active roster wishes
- **WHEN** the player recruits a fresh Novice in Camp while unused wishes remain in the corpus
- **THEN** the new Novice receives a wish ID not currently held by any existing unit in `campaign.roster`
- **AND** the Novice's combat stats, starter abilities, and progression eligibility remain unaffected by their origin or wish

#### Scenario: Trial Guardians and Rival units omit personal backgrounds
- **WHEN** Trial Guardian enemies or Rival Company roster units are generated
- **THEN** those units omit personal `background` records so save payloads remain lean

### Requirement: Hidden Collective Rival Company Wish Drafting
The system SHALL deterministically draft one collective Company Wish onto each Rival Company during Conjunction setup, aligned with that rival's banner color family and home region, while keeping Rival Company wishes hidden during active Conjunction play.

#### Scenario: Drafting 3 Rival Companies with distinct collective wishes
- **WHEN** 3 Rival Companies are drafted for a new Conjunction from a fixed seed
- **THEN** each Rival Company receives one deterministic `companyWish` matching its `colorFamily` and home `regionId`, with no duplicate wish IDs among the 3 drafted rivals

#### Scenario: Rival wishes remain hidden during active Conjunction play
- **WHEN** the player inspects a Rival Company in the Living Pyramid Scouting Card during an active Conjunction
- **THEN** the rival's collective `companyWish` is not displayed prior to Conjunction closure

### Requirement: Rename-Safe Epilogue Rendering
The system SHALL render Wayfarer wish epilogue text using the Wayfarer's current display name at grant/render time so renaming a hero in Camp carries cleanly into their Falling Star's Favor epilogue with zero unresolved placeholders.

#### Scenario: Renamed hero appears under their new name in the epilogue
- **WHEN** a player renames a starting Wayfarer from `Alden Vale` to `Rowan Bright` in the Hero Progression Drawer and later grants them the Falling Star's Favor
- **THEN** the rendered epilogue record and Epilogue Card display `Rowan Bright` with no stale name and zero unresolved `{token}` placeholders

### Requirement: Hero Progression Drawer Origin and Wish Display
The `HeroProgressionDrawer` SHALL display the inspected player Wayfarer's everyday craft origin, Mortal Region home name, and personal wish summary without cluttering compact Camp squad cards.

#### Scenario: Viewing a Wayfarer's origin and wish in Camp
- **WHEN** the player opens the `HeroProgressionDrawer` for a player Wayfarer with a background
- **THEN** the drawer displays the Wayfarer's origin and home region name (for example, `Orchard Tender of Millfield`) along with their personal wish title and summary

#### Scenario: Graceful handling when a unit has no background
- **WHEN** the `HeroProgressionDrawer` renders a unit fixture whose `background` is absent
- **THEN** the drawer renders normally without crashing or showing empty placeholder chrome

### Requirement: Astral Codex Lore Sync for Sprite-Guided Wishes
The Firmament lore documents loaded by the in-game Astral Codex SHALL explain that when a company claims the Falling Star's Favor, its Cosmic Sprite guides the starlight to the chosen Wayfarer whose wish the Conjunction's heavens fulfill.

#### Scenario: Reading the updated lore entries in the Astral Codex
- **WHEN** the Astral Codex loads `docs/lore/cosmology/grand_conjunction.md` and `docs/lore/cosmology/cosmic_sprites.md`
- **THEN** both entries remain valid parsed Codex entries describing how the Cosmic Sprite guides the Falling Star's Favor to a chosen companion while the Conjunction's celestial blessing grants the heartfelt wish
