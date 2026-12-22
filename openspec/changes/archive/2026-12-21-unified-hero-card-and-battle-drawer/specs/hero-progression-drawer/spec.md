# Spec Delta: Hero Progression Drawer

## ADDED Requirements

### Requirement: Drawer Vitals and Disciplines Strip
The Hero Progression Drawer SHALL display a dedicated Vitals and Disciplines strip showing all derived combat stats (`HP`, `AP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) and the hero's `Force`, `Finesse`, and `Focus` discipline ranks alongside always-visible archetype XP progress bars for player heroes regardless of level-up readiness.

#### Scenario: Viewing a Camp hero below their next XP threshold
- **WHEN** the player opens the Hero Progression Drawer in Camp for a hero who is not yet ready to ascend
- **THEN** the drawer displays the hero's derived combat vitals (`HP`, `AP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) incorporating equipped passive stat bonuses
- **AND** the drawer displays `Force`, `Finesse`, and `Focus` attribute ranks together with their current XP progress bars and next-level XP threshold (or `MAX` at maximum level)

#### Scenario: Passive stat bonuses match combat turn-1 vitals
- **WHEN** a Camp hero has a passive equipped that modifies combat stats (such as *Unyielding* `+1 ARM` or *Quickstep* `+1 MOV`, `+2 SPD`)
- **THEN** the derived combat vitals strip in the Hero Progression Drawer reflects those passive bonuses

### Requirement: Read-Only In-Battle Hero Inspection
The Hero Progression Drawer SHALL support a read-only inspection mode backed by an optional live `CombatUnit` snapshot so players can inspect any visible allied or hostile combatant during a bout without exposing Camp editing controls.

#### Scenario: Inspecting an allied combatant in read-only battle mode
- **WHEN** the Hero Progression Drawer opens in read-only mode for a player `CombatUnit` during a bout
- **THEN** the drawer displays live `currentHp / maxHp`, `currentAp / maxAp`, effective modified combat stats (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`), active condition badges, `Force`/`Finesse`/`Focus` ranks and XP progress, and Combat Manifest abilities evaluated with active in-trial ability modifiers
- **AND** the drawer SHALL hide rename controls, developer XP grant buttons, Ascension spend buttons, class/wildcard `<select>` editors, and shard socketing or unsocketing controls

#### Scenario: Inspecting a hostile combatant in read-only battle mode
- **WHEN** the Hero Progression Drawer opens in read-only mode for a visible hostile `CombatUnit` during a bout
- **THEN** the drawer displays the enemy's live HP, effective combat stats, active conditions, `Force`/`Finesse`/`Focus` attribute ranks (without player XP progress bars or personal wish strip), Constellation path, and Combat Manifest abilities and passives
- **AND** all Camp editing controls SHALL remain hidden

#### Scenario: Dismissing the read-only battle drawer
- **WHEN** the player clicks the close button, clicks the backdrop, or presses `Escape` while the read-only Hero Progression Drawer is open in Combat
- **THEN** the drawer closes cleanly and returns focus to the combat arena without canceling underlying combat state
