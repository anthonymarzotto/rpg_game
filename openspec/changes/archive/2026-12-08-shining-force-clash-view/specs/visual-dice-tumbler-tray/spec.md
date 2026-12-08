# Spec Delta

## MODIFIED Requirements

### Requirement: Clash Duel Stage and Combatant Token Micro-Animations
The visual dice tumbler tray SHALL present a cinematic over-the-shoulder 2.5D clash diorama viewport above the dice stages displaying both combatants on biome-matched terrain platforms against the encounter's cosmic sky backdrop, dual combatant vitals with classic HP bars, and stage-synchronized attack/defense animations tailored to attack delivery style (`MELEE`, `RANGED`, or `MAGIC`).

#### Scenario: Directional attacker and target tokens face off in the tray header
- **WHEN** a player-faction combatant attacks a hostile combatant while the visual dice tumbler tray is active
- **THEN** the clash diorama renders the player combatant in the foreground-right position oriented in the `north-west` (3/4 back) pixel rotation at foreground scale
- **AND** renders the hostile target in the background-left position oriented in the `south-east` (3/4 front) pixel rotation at background scale (or a faction-colored fallback emblem when targeting an unoccupied hex or ungenerated token).

#### Scenario: Player-anchored over-the-shoulder perspective for hostile attacks
- **WHEN** a hostile combatant attacks a player-faction combatant while the visual dice tumbler tray is active
- **THEN** the diorama keeps the defending player combatant in the foreground-right position (`north-west` rotation) and the attacking enemy in the background-left position (`south-east` rotation)
- **AND** directs the attack motion and visual effects from background-left toward foreground-right.

#### Scenario: Fallback perspective for same-faction or neutral clashes
- **WHEN** an attack occurs between two combatants of the same faction (such as under a `CHARMED` condition) or involves a neutral combatant without a player-versus-enemy pairing
- **THEN** the diorama places the attacker in the foreground-right position (`north-west` rotation) and the target in the background-left position (`south-east` rotation).

#### Scenario: Biome terrain platforms, cosmic sky backdrop, and elevation difference
- **WHEN** the visual dice tumbler tray opens for an attack on an arena tile pair
- **THEN** the diorama renders the encounter's cosmic arena backdrop behind two ground platforms styled to match each combatant's tile surface and arena biome
- **AND** when the combatants occupy different tile elevations, the higher-elevation combatant's ground platform is visually elevated relative to the lower-elevation combatant's platform.

#### Scenario: Dual combatant HUD with classic HP bars and ability context
- **WHEN** the visual dice tumbler tray opens for an attack ability
- **THEN** the diorama displays the active ability name, the target's defense type and score (`Evasion` or `Resolve`), and classic HP bars with numeric readouts for both combatants
- **AND** the target's displayed HP remains at its pre-attack value throughout `STAGE1_TUMBLE`, `STAGE1_SETTLE`, and `STAGE2_TUMBLE` so roll outcomes are not spoiled prior to damage settlement.

#### Scenario: Attacker lunge and target reaction on attack check settle
- **WHEN** Stage 1 (`STAGE1_TUMBLE`) transitions to `STAGE1_SETTLE`
- **THEN** the attacker initiates delivery-matched motion (`MELEE` forward lunge/dash, `RANGED` projectile launch, or `MAGIC` casting surge) in the direction of the target
- **AND** if the outcome is `MISS`, the target performs an evasive sidestep/hop animation and displays an in-stage `MISS` callout.

#### Scenario: Target hit flash, shake, and HP transition on damage settle
- **WHEN** Stage 2 (`STAGE2_TUMBLE`) transitions to `STAGE2_SETTLE` on a damaging hit (`SOLID_HIT`, `GRAZE`, or `CRITICAL_HIT`)
- **THEN** the diorama plays delivery-matched impact effects (steel slash arc for `MELEE`, projectile impact burst for `RANGED`, or arcane burst for `MAGIC`) with target hit-flash and recoil/stage shake (amplified on `CRITICAL_HIT`)
- **AND** displays an in-stage floating damage callout while smoothly transitioning the target's classic HP bar and numeric readout from pre-attack HP to post-attack HP.

#### Scenario: Target defeat visual state in clash tray and deferred battlefield removal
- **WHEN** an attack reduces the target combatant to `0 HP` while the dice tray is active
- **THEN** the target sprite in the diorama remains normal during rolling and transitions to a dimmed defeated visual state with a yielded indicator (`🏳️`) only upon `STAGE2_SETTLE`
- **AND** the target combatant on the hex battlefield is not removed from the arena view until the dice tray completes or is dismissed.
