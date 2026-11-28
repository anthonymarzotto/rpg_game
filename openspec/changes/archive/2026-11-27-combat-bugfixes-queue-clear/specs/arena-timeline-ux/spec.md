## ADDED Requirements

### Requirement: Hostile Stealth Battlefield Concealment
When a hostile (`ENEMY`) combatant holds the `STEALTH` condition, the combat arena UI SHALL conceal their battlefield presence from the player across the hex grid, inspection cards, target previews, initiative ribbon interactions, turn-start callouts, and movement logs, while continuing to render player-faction (`PLAYER`) stealthed units with translucent stealth styling (`0.52` opacity and purple smoke aura).

#### Scenario: Hostile stealthed unit is hidden on hex battlefield while allied stealthed unit remains translucent
- **WHEN** an `ENEMY` combatant holds `STEALTH` and a `PLAYER` combatant holds `STEALTH`
- **THEN** the `ENEMY` combatant's standee, pedestal, HP bar, nameplate, status bubble, active halo, and turn-start floating text SHALL NOT render on `HexGridSvg`
- **AND** the `PLAYER` combatant SHALL continue to render visibly with translucent stealth opacity and smoke aura

#### Scenario: Hovering or pinning does not reveal a hostile stealthed unit
- **WHEN** the player hovers over the hex occupied by a hostile `STEALTH` unit
- **THEN** no hover highlight halo or `UnitStatusCard` inspection preview SHALL appear for that unit
- **WHEN** a pinned enemy unit activates `STEALTH` (such as `Smoke Veil`)
- **THEN** the pinned unit state SHALL automatically clear so the inspection card does not track the concealed enemy

#### Scenario: Initiative ribbon displays veiled enemy chip without leaking hex location
- **WHEN** a hostile combatant holds `STEALTH`
- **THEN** their chip SHALL remain visible in the Initiative Ribbon turn order with subtle veiled styling so turn cadence remains legible
- **AND** hovering their ribbon chip SHALL NOT highlight a hex or token on the battlefield or reveal their status card
- **AND** clicking their ribbon chip SHALL NOT pin them or pan/center the arena camera onto their hex

#### Scenario: Stealthed enemy movement obscures coordinates in Combat Log
- **WHEN** a hostile `STEALTH` unit executes a movement action while concealed
- **THEN** the Combat Log `MOVE` entry SHALL obscure their destination coordinates (displaying veiled movement phrasing such as `shifted unseen` instead of `(q, r)`)
- **AND** when a `PLAYER` stealthed unit or unstealthed unit moves, their destination `(q, r)` coordinates SHALL continue to display normally

#### Scenario: AoE Target Preview conceals hidden stealthed enemies without blocking area attacks
- **WHEN** a player hovers a ground-targeted AoE or cone ability whose blast radius overlaps a hostile `STEALTH` unit
- **THEN** Target Preview SHALL omit that hidden unit from the visible target name and `Blast Targets` list so hovering does not act as a stealth radar
- **AND** executing the AoE ability SHALL still resolve against and damage/reveal the hidden stealthed unit normally

## MODIFIED Requirements

### Requirement: Bidirectional Hover Highlight
The system SHALL support bidirectional hover highlighting between the CTB initiative ribbon and visible units on the hex battlefield, excluding hostile units currently concealed in `STEALTH`.

#### Scenario: Hovering timeline chip highlights battlefield combatant
- **WHEN** the player hovers their cursor over an initiative chip on the timeline ribbon for a visible combatant
- **THEN** the corresponding unit on the hex battlefield SHALL display an astral hover highlight halo (cyan for allies, crimson for hostiles) around their pedestal base and token standee
- **AND** the combatant name plate SHALL be highlighted in bright white

#### Scenario: Hovering timeline chip of hostile stealthed unit suppresses battlefield highlight
- **WHEN** the player hovers their cursor over an initiative chip belonging to a hostile `STEALTH` combatant
- **THEN** no hover halo or name highlight SHALL appear on the hex battlefield

#### Scenario: Hovering battlefield combatant highlights all corresponding timeline chips
- **WHEN** the player hovers their cursor over a visible combatant's tile or standee on the hex battlefield
- **THEN** all projected turn chips belonging to that combatant across the lookahead queue SHALL display the highlighted state with an animated spring lift and a glowing aura

#### Scenario: Camera viewport remains stationary on hover
- **WHEN** a player hovers over any timeline chip or battlefield unit
- **THEN** the camera viewport SHALL NOT automatically pan or re-center, maintaining stable visual anchoring

### Requirement: Transient Unit Status Preview on Hover
The combat status overlay card SHALL temporarily preview the vitals, defenses, and conditions of any visible hovered combatant, and support locking the preview into a persistent pinned inspection card upon selection, optionally centering the camera on the selected combatant. Hostile units concealed in `STEALTH` SHALL NOT be hover-previewed, pinned, or camera-centered.

When a combatant is pinned, each skill in the `EQUIPPED ABILITIES` list SHALL be evaluated through `getEffectiveAbility` against the unit's active `abilityModifiers`, rendering a concise **Compact Mechanical 1-Liner** directly on the skill row (with `Normal -> Shard -> In-Trial` provenance color highlights) and displaying the full **Hybrid Ability Tooltip** (flavor text, Stat Strip pills, Effect Clauses, and active augments footer) when hovered.

#### Scenario: Hovering timeline chip previews unit in status card
- **WHEN** the player hovers over an initiative chip on the timeline ribbon for a visible combatant
- **THEN** the `UnitStatusCard` SHALL display the hovered unit's current HP, maximum HP, defense attributes (EVA, RES, ARM, WRD, MOV, SPD), CTB gauge, and active conditions

#### Scenario: Hover ends and view reverts to active or pinned unit
- **WHEN** the cursor leaves the timeline chip or battlefield unit
- **THEN** the `UnitStatusCard` SHALL immediately revert to displaying the pinned unit if one is selected, or the currently active unit otherwise

#### Scenario: Clicking unit or timeline chip in IDLE mode pins inspection card
- **WHEN** the player clicks any visible allied or hostile combatant on the hex battlefield or their chip in the timeline ribbon while in `IDLE` action mode
- **THEN** the system SHALL set that combatant as the pinned unit
- **AND** the inspection card SHALL remain persistently displayed under the active unit card even as the cursor moves across the screen
- **AND** the pinned unit on the battlefield SHALL display a distinct selection ring
- **AND** clicking a timeline chip SHALL center the camera viewport on the combatant's hex position

#### Scenario: Dismissing pinned unit card
- **WHEN** the player clicks an empty tile on the battlefield, clicks the active unit, presses the `Escape` key, or clicks the close button on the pinned card
- **THEN** the system SHALL clear the pinned unit and unpin the inspection card

#### Scenario: Pinned inspection card displays active skill loadout and AP
- **WHEN** a combatant is pinned in the inspection card
- **THEN** the card SHALL display the combatant's remaining AP and CTB gauge
- **AND** the card SHALL evaluate each equipped ability with the unit's active modifiers and display the ability name, effective AP/HP cost, and a compact mechanical 1-liner reflecting any shard or in-trial modifications
- **AND** hovering over any equipped ability row on the pinned card SHALL display the full Hybrid Ability Tooltip with flavor text, Stat Strip pills, Effect Clauses, and active augments

#### Scenario: Entering an action mode clears or suspends pinned card
- **WHEN** the player initiates a `MOVE` action or selects an `ABILITY` to enter targeting mode
- **THEN** the pinned inspector card SHALL yield the secondary card slot to the targeting or movement preview

### Requirement: Smart Condition Badges and Rich Tooltips
The system SHALL present active condition badges with clear source attribution and rule mnemonics, and provide instant rich in-engine tooltips on hover that portal above all arena HUD layers (including the Initiative Ribbon and top bar) so tooltips never render beneath overlapping overlays. Battlefield standee status bubbles SHALL display each active condition's canonical icon and debuff border tone matching the status card and combat log (`HENOSIS` as `✨` buff, `MORTAL_EBB` as `🕯️` debuff, `CHARMED` as `💘` debuff, `BLINDED` as `🕶️` debuff) rather than falling back to a generic buff glyph.

#### Scenario: Condition badge displays source attribution and effect reminder
- **WHEN** an active condition badge is rendered in a status card or target preview card
- **THEN** the badge SHALL include the condition icon, duration in turns, and attribution indicating the source unit (e.g. `by Garrick`)
- **AND** conditions with tactical penalties or benefits (such as `CHALLENGED` or `EXPOSED`) SHALL display a compact effect reminder (e.g. `Disadv` or `+Adv`)

#### Scenario: Hovering condition badge displays instant rich tooltip
- **WHEN** the player hovers over an active condition badge or stat modifier pill in the active, inspected, or target preview `UnitStatusCard`
- **THEN** the system SHALL display an instant, styled in-engine floating tooltip portaled to `document.body` at a top-most z-index layer above `.arena-ribbon-dock` and `.testbed-top-bar`
- **AND** the tooltip SHALL detail the condition title, duration, source unit, and full mechanical rules without native browser tooltip delay or Initiative Track occlusion

#### Scenario: Hovering standee status bubble on hex arena displays condition tooltip
- **WHEN** the player hovers their cursor over the status icon bubble above a visible combatant's standee on the hex battlefield (including units positioned near the top edge of the arena)
- **THEN** the system SHALL display the rich condition tooltip portaled above the SVG and Initiative Ribbon layers without being clipped or occluded by the Initiative Track

#### Scenario: Standee status bubbles distinguish Mortal Ebb, Charmed, and Blinded from Henosis
- **WHEN** visible combatants on the hex battlefield hold `MORTAL_EBB`, `CHARMED`, `BLINDED`, or `HENOSIS`
- **THEN** a unit with `MORTAL_EBB` SHALL display the `🕯️` icon with debuff border styling rather than `✨`
- **AND** a unit with `CHARMED` SHALL display the `💘` icon with debuff border styling
- **AND** a unit with `BLINDED` SHALL display the `🕶️` icon with debuff border styling
- **AND** a unit with `HENOSIS` SHALL display the `✨` icon with buff border styling

### Requirement: Combat Log Attack and Damage Presentation
The combat chronicle SHALL format attack check rolls with single spaced operators in roll logs and tooltips, present critical hit damage breakdowns with explicit labels distinguishing the maximized base value from the rolled dice, order the attack roll chip ahead of the damage outcome chip on attack cards, keep attack card headers uncluttered by folding hit outcome indicators directly into the attack roll chip rather than rendering a separate header outcome badge, and reveal full breakdowns and unified human-readable outcome labels (`Critical Hit`, `Solid Hit`, `Graze`, `Miss`) on hover.

The combat log attack cards and the visual dice tumbler tray SHALL render interactive, in-engine glassmorphic hover tooltips on both:
1. The attack roll chip (`<outcomeIcon> <totalScore> vs DC <dc>` for targeted attacks, or `<outcomeIcon> <totalScore>` for area/hex rolls without a single defender DC, color-tinted by hit outcome) and tray attack modifier element, displaying the formatted hit outcome label (`Critical Hit`, `Solid Hit`, `Graze`, or `Miss`), the itemized breakdown of the net attack modifier (contributing base attribute, elevation high/low ground modifiers, aura penalties, and active conditions), and the resolved equation.
2. The damage impact chip (`💥 N dmg`) and tray damage equation modifier/soak elements, displaying the itemized breakdown of the damage calculation (rolled dice, critical maximized dice, bonus dice, base attribute bonus, flat/shard bonus, triggered passive bonuses, Armor/Ward mitigation soak, and Graze/Cover multipliers or minimum damage floor) together with the resolved damage formula.

#### Scenario: Attack card omits header outcome badge and styles the roll chip by hit outcome
- **WHEN** the combat log renders an `ATTACK` card
- **THEN** the card header SHALL display the turn pill, actor name, and ability name without a separate `[HIT]` / `[GRAZE]` / `[CRIT!]` / `[MISS]` header badge so long ability names have full horizontal space
- **AND** the attack roll chip SHALL apply semantic outcome styling and a compact outcome icon corresponding to `CRITICAL_HIT`, `SOLID_HIT`, `GRAZE`, or `MISS`
- **AND** hovering the attack roll chip SHALL display the formatted outcome label (`Critical Hit`, `Solid Hit`, `Graze`, or `Miss`) in `AttackRollTooltip` (or hover title when no modifier breakdown is present)

#### Scenario: Attack card impact line orders roll chip before damage chip
- **WHEN** the combat log renders an attack card with an attack roll and impact outcome
- **THEN** the attack roll chip SHALL appear before the damage chip (`💥 N dmg`) or `Missed` indicator within the impact line

#### Scenario: Attack roll and damage chips display final resolved results when hover breakdowns exist
- **WHEN** an attack log entry includes structured breakdown components (`attackRollBreakdown` / `damageBreakdownComponents`)
- **THEN** the attack roll chip SHALL display the concise final result (`<outcomeIcon> <totalScore> vs DC <dc>` for targeted attacks, or `<outcomeIcon> <totalScore>` when targeting an unoccupied hex for an area attack) without inline `d20 + mod` or `(Score N)` labels
- **AND** the damage chip SHALL display the concise final damage (`💥 <damageTotal> dmg`, plus `(Total)` for area attacks) without an inline formula summary string
- **WHEN** an attack log entry lacks structured breakdown components (fallback/legacy entry)
- **THEN** the chips SHALL retain inline roll/formula text so calculation details remain inspectable

#### Scenario: Ground-targeted HEX abilities render AttackRollTooltip and cone Burn details
- **WHEN** a combatant executes a ground-targeted `HEX` attack or cone ability (such as `Wyrmflame Breath` or empty-hex `Arcane Blast`) with no unit on the targeted hex
- **THEN** the combat log entry SHALL populate `attackRollBreakdown` with the actor's Focus/attribute and contextual modifiers
- **AND** the attack roll chip SHALL render the resolved roll score with the in-engine `AttackRollTooltip` on hover instead of a `"Spellcast Roll & Score"` fallback title
- **AND** when a cone ability with a secondary condition (such as `Wyrmflame Breath` inflicting `BURN`) hits targets in the cone, the secondary target log details SHALL record both the damage/DC contest and the applied condition

#### Scenario: Attack roll d20 modifier formatting
- **WHEN** an attack check roll is recorded in the combat log message or displayed in roll breakdowns
- **THEN** both positive and negative modifiers SHALL use single spaced operators (e.g. `16 + 1` or `20 - 2`)
- **AND** double sign notations such as `20+-2` SHALL NOT be displayed

#### Scenario: Critical hit damage breakdown notation
- **WHEN** a damaging attack scores a critical hit
- **THEN** the damage breakdown string SHALL format the dice section with explicit labels as `[Crit: <maxVal> max + <rolledDice> roll]`
- **AND** append attribute modifiers with spaced signs (e.g. `+ 3`) before mitigation subtraction

#### Scenario: Hovering attack roll chip displays modifier breakdown tooltip
- **WHEN** the player hovers over an attack roll chip in a combat log attack card
- **THEN** an in-engine styled tooltip renders adjacent to the chip displaying the formatted hit outcome label (`Critical Hit`, `Solid Hit`, `Graze`, or `Miss`), each component of the attack modifier (e.g. Base Attribute, Elevation, Aura), and the complete resolution formula

#### Scenario: Dice tumbler tray displays attack modifier breakdown tooltip
- **WHEN** the player hovers over the attack roll modifier in the visual dice tumbler tray during attack resolution
- **THEN** an in-engine styled tooltip displays detailing the constituent components contributing to the displayed net modifier

#### Scenario: Hovering combat log damage chip displays itemized damage breakdown tooltip
- **WHEN** the player hovers over the damage chip (`💥 N dmg`) in a combat log attack card for a non-missed attack
- **THEN** an in-engine styled tooltip renders on top of the chip inside the combat log displaying each non-zero itemized component of the damage calculation (dice roll, attribute modifier, flat/passive bonuses, Armor/Ward soak, and multipliers) and the resolved total

#### Scenario: Dice tumbler tray displays itemized damage breakdown tooltip
- **WHEN** the player hovers over the damage modifier, soak, or total damage terms in the visual dice tumbler tray once the damage roll has settled
- **THEN** an in-engine styled tooltip displays detailing the non-zero constituent components contributing to the damage bonus, mitigation soak, and final damage dealt

### Requirement: Active Unit Beacon Pulse and Turn Cadence Feedback
The combat arena SHALL clearly highlight the single currently active visible combatant with a non-ghosting active turn halo and emit floating text feedback indicating turn start and turn end boundaries for visible combatants.

#### Scenario: Active unit emits expanding beacon pulse on turn start
- **WHEN** combat advances across multiple turns between different combatants
- **THEN** `HexGridSvg` SHALL render at most one static active unit golden halo (`data-testid="unit-active-halo-<unitId>"`) positioned at the single currently active visible combatant's coordinate using layered non-filtered SVG strokes (no SVG `filter` attribute or animated ripple) so prior actors never retain ghosted halos

#### Scenario: Active halo and turn-start callout suppressed for concealed stealthed enemies
- **WHEN** a hostile combatant holding `STEALTH` becomes the active unit at turn start
- **THEN** no active turn halo or turn-start floating combat text SHALL render at their battlefield coordinate

#### Scenario: Turn start call-out floating text
- **WHEN** a player unit becomes the active unit at turn start
- **THEN** floating combat text displaying `My Turn!` SHALL render above the unit's standee
- **AND** when a visible (non-stealthed) hostile unit becomes active, floating combat text displaying the unit's name SHALL render above their standee

#### Scenario: Turn end feedback with banked AP
- **WHEN** a visible combatant concludes their turn with one or more unspent action points
- **THEN** floating combat text displaying `+<amount> Initiative` SHALL render above the unit indicating refunded CTB gauge

#### Scenario: Turn end feedback with zero unspent AP
- **WHEN** a visible combatant concludes their turn with zero unspent action points
- **THEN** floating combat text displaying `Turn End` SHALL render above the unit, and `+0 Initiative` SHALL NOT be displayed

### Requirement: Structured Combat Log Effect Pills and Hover Tooltips
The combat log panel SHALL render structured `effects` metadata on `ATTACK`, `UTILITY`, `BUFF`, and `PASSIVE` cards as a wrapped row of compact, category-styled visual pills rather than raw bracketed text strings or regex-parsed passive strings.

Each compact pill SHALL display a concise icon and summary label appropriate to its outcome category (such as condition name and duration, displacement kind/target coordinate, collision/fall impact, buff/stat delta, CTB gauge shift, collateral/splash hit summary, or roll context modifier) and apply semantic tone styling (`buff`, `debuff`, `damage`, `displacement`, `context`, or `neutral`).

Hovering any compact pill that carries additional detail SHALL render an instant, scroll-safe portal tooltip (`EffectBadgeTooltip`) adjacent to the pill displaying full mechanical details (such as DoT damage per turn, duration, collision obstacle/bystander HP, splash roll vs. defense and applied splash conditions, or modifier breakdown). Collateral hit tooltips (`COLLATERAL_HIT`) SHALL format hit outcomes using human-readable labels (`Critical Hit`, `Solid Hit`, `Graze`, `Miss`) rather than raw enum tokens (`SOLID_HIT`, `CRITICAL_HIT`). All prose descriptions, row values, and summary notes inside `EffectBadgeTooltip` (including buff/condition descriptions such as `Stealth`) SHALL enforce explicit width constraints and wrap cleanly within the tooltip container's maximum width without horizontal overflow.

#### Scenario: Attack card renders secondary effects as compact color-coded pills
- **WHEN** an `ATTACK` combat log entry includes structured `effects` such as elevation bonus, applied `BURN` condition, and `KNOCKBACK` displacement
- **THEN** the combat log card SHALL render each outcome as an individual compact pill inside the card's effect pill row rather than a single concatenated bracketed text string
- **AND** each pill SHALL apply tone styling matching its category (e.g., debuff styling for `BURN`, displacement styling for `KNOCKBACK`, context styling for elevation)

#### Scenario: Hovering a compact effect pill reveals full structured breakdown in portal tooltip
- **WHEN** the player hovers over a compact effect pill (such as `🔥 Burn 2t` or a `SPLASH` hit pill) in the combat log panel
- **THEN** an in-engine portal tooltip (`EffectBadgeTooltip`) SHALL appear adjacent to the pill without being clipped by the combat log scroll container
- **AND** the tooltip SHALL display the full outcome details (such as `1 dmg/turn · 2 turns`, or splash damage, defense DC, remaining HP, and splash conditions)

#### Scenario: Collateral hit tooltip formats hit outcome labels instead of raw enums
- **WHEN** the player hovers over a `COLLATERAL_HIT` effect pill (such as Cleave, Piercing Thrust, Shockwave, or Wyrmflame Breath splash)
- **THEN** the tooltip header badge SHALL display `Solid Hit`, `Critical Hit`, `Graze`, or `Miss` rather than raw enum strings like `SOLID_HIT` or `CRITICAL_HIT`

#### Scenario: Long context tooltip descriptions wrap cleanly inside the tooltip container
- **WHEN** the player hovers over a `BUFF`, `CONDITION`, or `CONTEXT` effect pill with a multi-word description (such as `Stealth`'s `"Conceals the unit from enemy targeting until broken or detected."`, `Henosis`, or `Graze Mitigation`)
- **THEN** the tooltip container SHALL constrain its width to `max-width` (`280px`) with wrapping enabled on all flex children so description text wraps cleanly onto multiple lines without overflowing horizontally outside the tooltip border

#### Scenario: Buff and Passive cards render structured effect pills without regex bracket stripping
- **WHEN** a `BUFF` or `PASSIVE` combat log entry includes structured `effects` (such as `+2 Armor (2t)`, `+15 CTB`, or `Fall Damage Negated`)
- **THEN** the combat log card SHALL render those effects directly as compact pills from the structured metadata without running regex string parsing over `effectDetail`
- **AND** `UTILITY` cards with non-zero collision or fall damage SHALL display their structured collision/displacement pills alongside the damage impact line

#### Scenario: Splash area spell merges hit outcome and applied splash conditions cleanly
- **WHEN** a ground-targeted or AoE attack (`Wyrmflame Breath`, `Arcane Blast`) hits or misses secondary targets within its radius
- **THEN** each affected secondary target SHALL render as a compact collateral/splash pill showing the target name and damage or `Miss`
- **AND** hovering the splash pill SHALL show the splash contest (`vs DC`), formatted hit outcome label, remaining HP, and any secondary conditions applied to that target (such as `Burn`)
