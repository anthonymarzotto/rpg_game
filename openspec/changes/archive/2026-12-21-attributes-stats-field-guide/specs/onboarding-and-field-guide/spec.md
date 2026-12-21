# Spec Delta

## MODIFIED Requirements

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
