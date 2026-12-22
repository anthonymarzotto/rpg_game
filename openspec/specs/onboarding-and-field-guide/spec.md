# onboarding-and-field-guide Specification

## Purpose
Provides a journey-ordered in-game Field Guide, contextual deep-link help triggers, self-teaching Camp and Harvest UX improvements, and lightweight dismissible Cosmic Sprite first-time hints so new players can learn core mechanics organically without a rigid scripted tutorial.

## Requirements

### Requirement: Journey-Ordered Field Guide Compendium
The system SHALL load playable gameplay guide markdown documents from a dedicated guide directory separate from the worldbuilding lore compendium, presenting seven core articles ordered along a player's first-round journey.

#### Scenario: Loading the six journey-ordered guide articles
- **WHEN** the Field Guide compendium is loaded
- **THEN** the six core Round-1 journey articles appear first in exact order:
  1. `Quick Start` (`quick-start`)
  2. `Squad & Dais` (`squad-and-dais`)
  3. `Living Pyramid & Conjunction` (`living-pyramid-and-conjunction`)
  4. `Combat & AP` (`combat-and-ap`)
  5. `Positioning & Tactics` (`positioning-and-tactics`)
  6. `XP & Ascension` (`xp-and-ascension`)

#### Scenario: Loading Part 7 Attributes & Combat Stats
- **WHEN** the Field Guide compendium is loaded
- **THEN** `Attributes & Combat Stats` (`attributes-and-stats`, `order: 7`) loads as the seventh article immediately after `XP & Ascension`, explaining how `Force`, `Finesse`, and `Focus` grow on Ascension and scale combat vitals (`ARM`, `EVA`, `SPD`, `MOV` per 3 Finesse, `RES`, `WRD`), clarifying that `Max HP` scales with Level (`12 + 5 * Level`) plus off-node Wayfarer Attunements, defining `HP`, `AP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, and `SPD`, and explaining attack rolls (`d20` vs. `EVA`/`RES`), Hit/Graze/Crit/Miss outcomes, and `ARM`/`WRD` mitigation

#### Scenario: Keeping lore compendium strictly worldbuilding
- **WHEN** the World Lore compendium loads entries from `docs/lore/`
- **THEN** no Field Guide gameplay-mechanics articles appear in the World Lore shelf, and no gameplay mechanics are added to `docs/lore/`

#### Scenario: Cross-linking between Field Guide articles
- **WHEN** a player clicks an inline relative markdown link or related-entry chip inside a Field Guide article (including links from `Squad & Dais`, `Positioning & Tactics`, and `XP & Ascension` to `Attributes & Combat Stats`)
- **THEN** the reader navigates directly to the referenced Field Guide article and scrolls to the top

### Requirement: Contextual Field Guide Deep-Link Triggers
The system SHALL provide compact `?` help triggers in key decision panels that open the unified modal directly to the corresponding Field Guide article.

#### Scenario: Opening Squad & Dais help from The Staging Dais
- **WHEN** a player clicks the `?` help button in The Staging Dais header or vacant Dais slot
- **THEN** the unified modal opens to the `Field Guide` shelf on `Squad & Dais`

#### Scenario: Opening Living Pyramid help from the Pyramid view
- **WHEN** a player clicks the `?` help button in the Living Pyramid header
- **THEN** the unified modal opens to the `Field Guide` shelf on `Living Pyramid & Conjunction`

#### Scenario: Opening XP & Ascension help from the Harvest Distribution modal
- **WHEN** a player clicks the `?` help button in the Harvest Distribution modal
- **THEN** the unified modal opens above or alongside the harvest flow to the `Field Guide` shelf on `XP & Ascension` without discarding pending XP allocations

### Requirement: Self-Teaching Staging Dais Vacant Slot
The system SHALL present remaining Staging Dais capacity using clear squad-capacity wording rather than currency-like budget wording, and SHALL offer a direct free `+ Welcome a Novice` action inside the vacant Dais slot when no reserve Wayfarer fits the remaining capacity.

#### Scenario: Showing squad capacity when reserve Wayfarers can fit
- **WHEN** the active squad has open Dais capacity and at least one reserve Wayfarer in Campfire Commons fits within the remaining points
- **THEN** the vacant Dais slot displays clear open-capacity copy (such as `40 pts open on the Dais`) and prompts the player to stage a Wayfarer from Campfire Commons without referring to `"Trial Budget"`

#### Scenario: Offering free Welcome Novice action when no reserve fits
- **WHEN** the active squad has at least 10 points of open Dais capacity and no reserve Wayfarer in Campfire Commons fits within the remaining capacity (including when Campfire Commons is empty)
- **THEN** the vacant Dais slot displays a clickable `+ Welcome a Novice` button without a point-cost label on the button, and clicking it welcomes a new Level-0 Novice

### Requirement: Harvest Focus Level-Ups Auto-Fill
The system SHALL replace the Harvest Distribution modal's `Distribute Evenly` control with a `Focus Level-Ups` action that concentrates each stat's XP pool onto the staged units closest to crossing their level threshold, accompanied by a concise inline focus tip.

#### Scenario: Focusing XP to maximize threshold crossings
- **WHEN** a player clicks `Focus Level-Ups` in the Harvest Distribution modal with available Force, Finesse, or Focus XP
- **THEN** for each archetype pool, the allocator prioritizes non-max-level staged units not yet at threshold in ascending order of remaining XP needed to reach `Req XP` (breaking ties by highest existing XP in that stat, then squad order), pouring XP until each reaches threshold and placing any leftover XP onto the leading candidate for that stat

#### Scenario: Allocating full retained pool
- **WHEN** `Focus Level-Ups` completes on any non-empty staged squad
- **THEN** 100% of the retained Force, Finesse, and Focus pools is allocated across staged units so the confirm action becomes immediately enabled

#### Scenario: Displaying inline XP focus tip
- **WHEN** the Harvest Distribution modal opens
- **THEN** a concise inline tip advises focusing XP into a single stat to reach a Wayfarer's `Req XP` threshold for Ascension, paired with a `?` link to `XP & Ascension`

### Requirement: Dismissible First-Time Cosmic Sprite Hints
The system SHALL display a non-blocking, dismissible Cosmic Sprite hint card once at five key first-time moments, each pairing a concise tip with a `Read Guide` action that opens its matching Field Guide article.

#### Scenario: First visit to The Nexus
- **WHEN** a player enters The Nexus camp hub and the `nexus-intro` hint has not been dismissed
- **THEN** a non-blocking Cosmic Sprite hint summarizes staging Wayfarers, inspecting a hero's Constellation, and opening the Living Pyramid tab, with a `Read Guide` action opening `Quick Start` and a dismiss control

#### Scenario: First visit to the Living Pyramid tab
- **WHEN** a player views the Living Pyramid tab and the `pyramid-intro` hint has not been dismissed
- **THEN** a non-blocking Cosmic Sprite hint explains selecting a glowing Trial Ground for League Points toward the Conjunction Decree and watching Rival Intent Banners, with a `Read Guide` action opening `Living Pyramid & Conjunction`

#### Scenario: First player turn in Combat Arena
- **WHEN** a player reaches their first `PLAYER_ACTION` turn in Combat Arena (leaving action mode in `IDLE`) and the `combat-ap-move` hint has not been dismissed
- **THEN** a non-blocking Cosmic Sprite hint explains that each Wayfarer has `3 AP` per turn, that clicking `Move` spends `1 AP` alongside abilities, and that unspent AP speeds up their next turn, with a `Read Guide` action opening `Combat & AP`

#### Scenario: First Harvest Distribution modal
- **WHEN** a player opens the Harvest Distribution modal and the `harvest-xp` hint has not been dismissed
- **THEN** a non-blocking Cosmic Sprite hint explains sharing the company XP pool and focusing one stat to cross `Req XP`, with a `Read Guide` action opening `XP & Ascension`

#### Scenario: First inspection in the Hero Progression Drawer
- **WHEN** a player opens the Hero Progression Drawer in The Nexus and the `hero-stats` hint has not been dismissed
- **THEN** a non-blocking Cosmic Sprite hint summarizes how `Force`, `Finesse`, and `Focus` shape a Wayfarer's combat stats, with a `Read Guide` action opening `Attributes & Combat Stats` (`attributes-and-stats`) above the drawer without closing the drawer or discarding inspection state, and a dismiss control

#### Scenario: Dismissing a hint never blocks gameplay
- **WHEN** any Cosmic Sprite hint is visible
- **THEN** the player can still interact with all underlying Camp, Pyramid, Hero Progression Drawer, Combat, or Harvest controls without dismissing it, and clicking the dismiss button hides that hint immediately

### Requirement: Browser-Scoped Hint Persistence and Reset
The system SHALL persist dismissed Cosmic Sprite hint IDs in browser `localStorage` independently of saved campaigns and SHALL provide a `Reset Tips` action inside the Field Guide shelf to re-enable all hints.

#### Scenario: Persisting dismissed hints across sessions and companies
- **WHEN** a player dismisses a Cosmic Sprite hint
- **THEN** its ID is saved to browser `localStorage` so it does not reappear on subsequent sessions or newly started companies, without modifying `CampaignState` or `SAVE_VERSION`

#### Scenario: Resetting all Cosmic Sprite hints
- **WHEN** a player clicks `Reset Tips` inside the `Field Guide` shelf
- **THEN** all dismissed hint IDs are cleared from browser `localStorage` and active first-time hints for the current screen become eligible to display again
