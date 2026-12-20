# Spec Delta: astral-codex

## ADDED Requirements

### Requirement: Optional Frontmatter Display Ordering
The system SHALL parse an optional numeric `order` field from compendium frontmatter and, when sorting entries in an ordered shelf such as the Field Guide, sort ascending by `order` before falling back to title order.

#### Scenario: Sorting Field Guide entries by explicit order
- **WHEN** Field Guide markdown documents declare `order: 1` through `order: 6`
- **THEN** the entries appear in ascending numeric order (`1` through `6`) regardless of alphabetical title order

#### Scenario: Lore entries without order field remain unaffected
- **WHEN** lore articles omit the `order` frontmatter field
- **THEN** lore entries continue to sort with `world-overview` first, followed by canonical category order and alphabetical title order

## MODIFIED Requirements

### Requirement: Master-Detail Astral Codex Modal and Category Filtering
The system SHALL present the unified reader in an accessible glassmorphic modal with two top-level shelves (`Field Guide` and `Astral Codex`), an entry navigation list, and a scrollable article reading pane supporting programmatic deep-linking to a specific shelf and entry, category filter chips on the `Astral Codex` shelf, and dismissal via close button, backdrop click, or the `Escape` key.

#### Scenario: Opening the Astral Codex to default entry
- **WHEN** a player opens the unified modal without a specific target entry
- **THEN** the modal opens on the `Field Guide` shelf with `Quick Start` active in the reading pane, and switching to the `Astral Codex` shelf displays `All` category selected with `World Overview` active

#### Scenario: Switching between Field Guide and Astral Codex shelves
- **WHEN** a player clicks the `Astral Codex` shelf toggle inside the modal
- **THEN** the modal switches to the lore compendium with `All` category selected and `World Overview` active, and switching back to `Field Guide` displays the ordered gameplay guide entries

#### Scenario: Deep-linking directly to a specific guide topic
- **WHEN** a UI control opens the modal with `initialShelf="guide"` and `initialEntryId="combat-and-ap"`
- **THEN** the modal opens on the `Field Guide` shelf with the `Combat & AP` article selected and scrolled to the top

#### Scenario: Filtering entries by category
- **WHEN** a player is on the `Astral Codex` shelf and selects a category filter chip (such as `Cosmology` or `Factions`)
- **THEN** the entry navigation list displays only lore entries belonging to that category, and if the previously selected entry is not in that category, the first entry in the filtered list becomes active

#### Scenario: Closing the Astral Codex modal
- **WHEN** the modal is open and the player clicks the close button, clicks the backdrop overlay, or presses the `Escape` key
- **THEN** the modal closes without altering active campaign, staging, or combat state

### Requirement: Start Screen and Nexus Entry Points
The system SHALL provide a single `Field Guide` button on the Start Screen, in The Nexus header, and in the Combat Arena top bar that opens the unified modal directly to the `Field Guide` shelf without displaying a separate standalone `Astral Codex` Lore button.

#### Scenario: Opening Astral Codex from the Start Screen
- **WHEN** a player is on the Start Screen and clicks the `Field Guide` button
- **THEN** the unified modal opens over the Start Screen on the `Field Guide` shelf (with the `Astral Codex` lore shelf accessible via the modal's top shelf toggle)

#### Scenario: Opening Astral Codex from The Nexus
- **WHEN** a player is in The Nexus camp hub and clicks the `Field Guide` button in the header
- **THEN** the unified modal opens over The Nexus on the `Field Guide` shelf without losing unsaved staging or company state

#### Scenario: Opening Field Guide from Combat Arena
- **WHEN** a player is inside a Bout in Combat Arena and clicks the `Field Guide` button in the top bar
- **THEN** the unified modal opens over the arena on the `Field Guide` shelf with `Combat & AP` selected, without interrupting the active turn or losing combat state
