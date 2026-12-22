# Spec Delta: Arena & Timeline UX

## ADDED Requirements

### Requirement: Target Preview Vitals and Mitigation Labels
When hovering a valid ability target during `ABILITY` targeting mode, the Target Preview card SHALL display the primary target's current and maximum HP alongside a slim HP bar, and SHALL label flat damage mitigation accurately as `Armor` for physical attacks or `Ward` for magical attacks rather than generic `Soak`.

#### Scenario: Single-target physical attack preview shows target HP and Armor
- **WHEN** the active player unit aims a physical damaging ability at a visible target unit
- **THEN** the Target Preview card displays the target's current and maximum HP (e.g., `HP: 14 / 22`) with a visual HP bar
- **AND** the damage profile labels flat mitigation as `(Armor: N)` rather than `(Soak: N)`

#### Scenario: Single-target magical attack preview shows target HP and Ward
- **WHEN** the active player unit aims a magical damaging ability at a visible target unit
- **THEN** the Target Preview card displays the target's current and maximum HP with a visual HP bar
- **AND** the damage profile labels flat mitigation as `(Ward: N)` rather than `(Soak: N)`

#### Scenario: Ground-targeted AoE preview without center unit preserves splash list
- **WHEN** the active player unit aims a ground-targeted AoE or cone ability at an unoccupied hex affecting secondary targets
- **THEN** the Target Preview card omits a single-target HP bar and continues to render the `Blast Targets` summary list with hit chances

### Requirement: Unified Combat Hero Card and Read-Only Battle Inspection
The combat status overlay SHALL render both the active combatant and any hovered visible combatant using the unified Hero Card layout (portrait token, name, level/class badge, live HP bar, Initiative readout, 6-column derived stat strip `EVA`/`RES`/`ARM`/`WRD`/`MOV`/`SPD`, passives, and active conditions). Clicking an Initiative Ribbon chip SHALL only pan the camera to that visible unit, while clicking a visible battlefield unit in `IDLE` mode SHALL open the read-only Hero Progression Drawer.

#### Scenario: Active and hovered combatants share the unified Hero Card layout
- **WHEN** the player hovers over a visible combatant on the hex battlefield or their chip on the Initiative Ribbon
- **THEN** the hovered unit card renders the same unified Hero Card layout as the active unit card—including portrait token, live HP bar, Initiative readout (`Initiative: X/100`), all 6 effective combat stats (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) with buff/debuff emphasis, passives, and active condition badges

#### Scenario: Hover ends and secondary card clears
- **WHEN** the cursor leaves the timeline chip or battlefield unit while not in `ABILITY` targeting mode
- **THEN** the hovered unit card immediately clears so only the active unit card remains visible

#### Scenario: Clicking Initiative Ribbon chip pans camera only
- **WHEN** the player clicks a visible combatant's chip in the Initiative Ribbon
- **THEN** the camera viewport smoothly centers on that combatant's hex position
- **AND** no pinned unit card or Hero Progression Drawer is opened

#### Scenario: Clicking a visible battlefield unit in IDLE mode opens read-only Hero Drawer
- **WHEN** the player clicks any visible allied or hostile combatant on the hex battlefield while in `IDLE` mode (not `MOVE` or `ABILITY` targeting)
- **THEN** the system opens the Hero Progression Drawer in read-only battle mode displaying that combatant's live HP, effective stats, active conditions, Triad attributes, Constellation, and in-trial modified Combat Manifest
- **AND** no persistent pinned inspection card is rendered under the active unit card

#### Scenario: Deployment Phase hover scouting and click handling
- **WHEN** the combat arena is in the Opening Formation `DEPLOYMENT` phase
- **THEN** hovering any allied or hostile unit previews their unified Hero Card
- **AND** left-clicking an allied unit continues to select or swap their deployment hex position
- **AND** left-clicking a visible hostile unit opens their read-only Hero Progression Drawer for pre-bout scouting

## MODIFIED Requirements

### Requirement: Hostile Stealth Battlefield Concealment
When a hostile (`ENEMY`) combatant holds the `STEALTH` condition, the combat arena UI SHALL conceal their battlefield presence across the hex grid, hover previews, read-only battle inspection, target previews, initiative ribbon clicks, turn-start callouts, and movement logs, while continuing to render player-faction (`PLAYER`) stealthed units with translucent stealth styling (`0.52` opacity and purple smoke aura).

#### Scenario: Hostile stealthed unit is hidden on hex battlefield while allied stealthed unit remains translucent
- **WHEN** an `ENEMY` combatant holds `STEALTH` and a `PLAYER` combatant holds `STEALTH`
- **THEN** the `ENEMY` combatant's standee, pedestal, HP bar, nameplate, status bubble, active halo, and turn-start floating text SHALL NOT render on `HexGridSvg`
- **AND** the `PLAYER` combatant SHALL continue to render visibly with translucent stealth opacity and smoke aura

#### Scenario: Hovering or pinning does not reveal a hostile stealthed unit
- **WHEN** the player hovers or clicks the hex occupied by a hostile `STEALTH` unit
- **THEN** no hover highlight halo, `UnitStatusCard` preview, or read-only Hero Progression Drawer SHALL appear for that unit
- **WHEN** a hostile unit currently open in the read-only Hero Progression Drawer enters `STEALTH`
- **THEN** the read-only Hero Progression Drawer SHALL automatically close so inspection does not track the concealed enemy

#### Scenario: Initiative ribbon displays veiled enemy chip without leaking hex location
- **WHEN** a hostile combatant holds `STEALTH`
- **THEN** their chip SHALL remain visible in the Initiative Ribbon turn order with subtle veiled styling so turn cadence remains legible
- **AND** hovering their ribbon chip SHALL NOT highlight a hex or token on the battlefield or reveal their status card
- **AND** clicking their ribbon chip SHALL NOT pan or center the arena camera onto their hex

#### Scenario: Stealthed enemy movement obscures coordinates in Combat Log
- **WHEN** a hostile `STEALTH` unit executes a movement action while concealed
- **THEN** the Combat Log `MOVE` entry SHALL obscure their destination coordinates (displaying veiled movement phrasing such as `shifted unseen` instead of `(q, r)`)
- **AND** when a `PLAYER` stealthed unit or unstealthed unit moves, their destination `(q, r)` coordinates SHALL continue to display normally

#### Scenario: AoE Target Preview conceals hidden stealthed enemies without blocking area attacks
- **WHEN** a player hovers a ground-targeted AoE or cone ability whose blast radius overlaps a hostile `STEALTH` unit
- **THEN** Target Preview SHALL omit that hidden unit from the visible target name and `Blast Targets` list so hovering does not act as a stealth radar
- **AND** executing the AoE ability SHALL still resolve against and damage/reveal the hidden stealthed unit normally

## REMOVED Requirements

### Requirement: Transient Unit Status Preview on Hover
**Reason**: The persistent pinned inspection card is retired (`UX.31`) in favor of launching the read-only Hero Progression Drawer on battlefield unit click, separating Initiative Ribbon clicks to camera panning only, and unifying active and hovered unit cards (`UX.27`).
**Migration**: Covered by `Unified Combat Hero Card and Read-Only Battle Inspection` in `arena-timeline-ux` and `Read-Only In-Battle Hero Inspection` in `hero-progression-drawer`.
