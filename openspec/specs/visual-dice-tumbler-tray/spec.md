# Spec: Visual Dice Tumbler Tray

## Purpose

Provides a tactile 2.5D visual dice tumbler tray that animates d20 attack checks and damage rolls during player and hostile actions, offering Clash Duel token animations, tabletop suspense, advantage die selection, click-to-skip pacing controls, and persistent tri-state user toggle.

## Requirements

### Requirement: Attack Roll Dice Breakdown in Combat Resolution
The combat engine SHALL generate and expose a structured dice breakdown record on `AttackResolution` for all executed attack abilities, providing the raw d20 roll(s), the active advantage mode (`NORMAL`, `ADVANTAGE`, or `DISADVANTAGE`), the selected kept d20 value, net modifier, target defense, hit outcome, individual damage dice rolls with modifiers, target mitigation soak (`Armor` or `Ward`), and an itemized array of damage breakdown components.

#### Scenario: Normal single-die attack breakdown
- **WHEN** an attack ability executes with `NORMAL` advantage
- **THEN** the resolution contains a dice breakdown with exactly one d20 roll, matching the kept d20 and final attack score.

#### Scenario: Advantage roll selects higher die
- **WHEN** an attack ability executes with `ADVANTAGE`
- **THEN** the resolution contains a dice breakdown with two d20 rolls, and the kept value equals `Math.max(roll1, roll2)`.

#### Scenario: Disadvantage roll selects lower die
- **WHEN** an attack ability executes with `DISADVANTAGE`
- **THEN** the resolution contains a dice breakdown with two d20 rolls, and the kept value equals `Math.min(roll1, roll2)`.

#### Scenario: Damage dice breakdown on successful hit
- **WHEN** an attack ability hits or grazes a target
- **THEN** the resolution includes a damage dice breakdown listing each individual die roll, count, sides, attribute modifier, target mitigation amount and mitigation type (`Armor` or `Ward`), itemized damage breakdown components (dice, critical maximization, attribute bonus, flat/shard bonus, passive bonuses, mitigation, and multipliers/floors), and final damage total.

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

### Requirement: Visual Dice Tumbler Tray Presentation
When an attack ability executes under an active dice tray mode, the combat interface SHALL display a floating top-center visual dice tumbler banner animating the attack check and subsequent damage dice without spoiling roll totals prior to die settlement.

#### Scenario: Attack check tumble and outcome display
- **WHEN** an attack ability executes with the tray enabled
- **THEN** the tray appears, displays the attacker and target names, tumbles the d20 die (or dual dice under Advantage/Disadvantage) while withholding the resolved score equation until `STAGE1_SETTLE`, and upon settling highlights the kept die, displays the net modifier comparison against target defense, and slams in the hit outcome badge (`CRITICAL HIT!`, `SOLID HIT!`, `GRAZE (50%)`, or `MISS`).

#### Scenario: Damage dice tumble on hit
- **WHEN** the attack check completes with a `CRITICAL_HIT`, `SOLID_HIT`, or `GRAZE`
- **THEN** the tray animates the damage dice roll while withholding the resolved damage equation during `STAGE2_TUMBLE`, and upon `STAGE2_SETTLE` displays the rolled dice total, damage modifier, Armor/Ward soak subtraction (when mitigation is non-zero), and total damage dealt before fading into target floating combat text.

#### Scenario: Miss skips damage dice stage
- **WHEN** the attack check completes with a `MISS`
- **THEN** the tray displays a concise `MISS` badge and dismisses without initiating the damage dice stage.

### Requirement: Interactive Skip and Quick Dismissal
The combat interface SHALL allow the player to bypass the remaining dice tumble and clash animations at any moment during the roll sequence.

#### Scenario: Player clicks or presses Space to skip
- **WHEN** the player clicks the mouse anywhere or presses the Spacebar while the dice tray is actively tumbling
- **THEN** the animation immediately fast-forwards to the final numbers and dismisses the tray, applying floating combat text and damage state without delay.

### Requirement: Persistent Tray Enablement Toggle
The combat interface SHALL provide a prominent, accessible tri-state toggle button in the combat header allowing the player to cycle the visual dice tray mode between `ALL` (both player and hostile attacks), `PLAYER_ONLY` (player attacks only), and `OFF` (instant resolution).

#### Scenario: Cycling tri-state tray mode
- **WHEN** the player clicks the dice tray toggle button in the combat header
- **THEN** the tray mode cycles through `ALL` -> `PLAYER_ONLY` -> `OFF` -> `ALL` and updates the button label accordingly.

#### Scenario: Toggling tray off enables instant resolution
- **WHEN** the dice tray mode is set to `OFF` and an attack ability executes
- **THEN** the action resolves immediately with standard floating combat text and zero tray animation delay.

#### Scenario: Tray preference persists across reloads
- **WHEN** the player toggles the dice tray setting and refreshes or restarts the session
- **THEN** the selected mode (`ALL`, `PLAYER_ONLY`, or `OFF`) is restored from `localStorage`.

### Requirement: Non-Interference with Hostile Turn Sequencing
The visual dice tumbler tray SHALL respect the active dice tray mode during hostile AI turns, presenting the clash dice tray on hostile attack abilities when set to `ALL` (and AI speed is not `INSTANT`), and bypassing the tray on hostile turns when set to `PLAYER_ONLY` or `OFF`.

#### Scenario: Hostile AI attacks present clash dice tray in ALL mode
- **WHEN** an enemy unit executes an attack ability while the dice tray mode is `ALL` and AI speed is not `INSTANT`
- **THEN** the hostile turn sequencer pauses on the attack action, presents the visual dice tumbler tray for the enemy attack, and resumes turn progression once the tray completes or is skipped by the player.

#### Scenario: Hostile AI attacks execute without player tray
- **WHEN** an enemy unit takes their turn and executes an attack ability while the dice tray mode is `PLAYER_ONLY` or `OFF`
- **THEN** the action resolves through the hostile turn sequencer without rendering or waiting for the visual dice tumbler tray.

### Requirement: Sequential Multi-Strike Combo Sequence in Clash Diorama
When an attack ability produces multiple per-strike breakdowns (`AttackResolution.strikeBreakdowns.length > 1`), `DiceTumblerTray` SHALL keep a single clash diorama open and animate each strike sequentially at the standard dice-tray cadence with a live outcome-colored two-tone strike pill strip (`#1` index cap + outcome/damage value such as `HIT 2`, `GRAZE 1`, `CRIT 6!`, `MISS`, plus `TOTAL X DMG`), step-by-step target HP transitions, early-KO termination when the target reaches `0 HP`, and immediate skip-to-final support.

#### Scenario: 3-beat combo ticks HP down per strike inside one diorama
- **WHEN** `Flurry of Blows` executes with 3 strikes while the visual dice tumbler tray is active
- **THEN** a single clash diorama opens displaying a 3-strike header strip (`#1`, `#2`, `#3`)
- **THEN** each beat animates its d20 check and damage roll at standard dice-tray pacing, coloring each strike pill by outcome (`pill-hit`, `pill-graze`, `pill-crit`, `pill-miss`) and stepping the target's HP bar downward after each connecting strike
- **THEN** upon completion or skip, battlefield floating damage numbers cascade cleanly in staggered succession without overlapping

#### Scenario: Early target defeat terminates remaining combo beats
- **WHEN** strike 2 of a 3-strike ability reduces the target to `0 HP` (`strikeBreakdowns.length === 2`)
- **THEN** the diorama plays only the 2 resolved beats, transitions the target sprite to its defeated state on beat 2 settle, and completes cleanly without animating a third beat
