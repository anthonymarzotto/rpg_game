## MODIFIED Requirements

### Requirement: Behavioral Condition Enforcement
The system SHALL enforce tactical and behavioral constraints imposed by active conditions through declarative condition registry metadata and lifecycle hooks: `canBeTargeted`, `maxActivePerSource`, and `blockedByTargetConditions` for targeting validation; `statModifiers`, `onOutgoingAttackRoll`, and `onIncomingAttackRoll` for derived stat deltas, roll advantage/disadvantage, and flat attack roll bonuses/penalties; `tickTiming`, `onExpireApplyCondition`, and `onRemoved` for turn-start/turn-end duration ticking and automatic condition transitions; `onAfterAction` for condition removal and secondary status triggers upon combat actions; and `onTakeDamage` for condition removal upon taking damage.

For the `STEALTH` condition:
- The system SHALL reject hostile single-target abilities directed at a stealthed enemy.
- The system SHALL grant Advantage on outgoing attack rolls and remove `STEALTH` via `onAfterAction` when the stealthed unit executes an attack.
- The system SHALL remove `STEALTH` via `onTakeDamage` when the stealthed unit suffers direct attack damage, AoE splash damage, or fire damage (`damageType: 'MAGICAL'` from `BURN`). Turn-start damage from `POISON` DoT SHALL NOT remove `STEALTH`.
- When an active unit that is NOT afflicted with `BLINDED` begins their combat turn (or moves), if an opposing stealthed unit is within range 1 and positioned within the active unit's `FRONT` combat arc, the system SHALL remove `STEALTH` from that stealthed unit ("Spotted!"). The detected unit SHALL preserve its existing facing. If the stealthed unit is positioned within the active unit's `REAR` or `FLANK` combat arc, or if the detector unit is afflicted with `BLINDED`, `STEALTH` SHALL NOT be removed by proximity.
- Movement reachability and pathfinding for a moving unit SHALL treat hexes occupied by opposing `STEALTH` units as selectable and pathable so concealed units do not leave giveaway unwalkable holes in the movement overlay. During step-by-step movement execution (`executeMove`), if the mover's next step is actually occupied by a concealed opposing `STEALTH` unit (such as starting adjacent and moving directly into them, or moving while `BLINDED`), the mover SHALL pivot to face that occupied hex, immediately break the occupant's `STEALTH` with a `DETECTION` ("Spotted!") log entry, halt on the preceding hex without overlapping, and still consume 1 AP.

For the `CHALLENGED` condition:
- The system SHALL impose Disadvantage on outgoing attack rolls when attacking any target other than the challenger (`sourceUnitId`).
- When a unit with `CHALLENGED` executes an attack action where none of the targets are its challenger (`sourceUnitId`), the condition's `onAfterAction` hook SHALL inflict the `EXPOSED` condition upon the attacking unit. If the attack targets or includes the challenger, `EXPOSED` SHALL NOT be inflicted.

For the `EXPOSED` condition:
- The system SHALL grant Advantage on incoming attack rolls made against a unit with the `EXPOSED` condition.
- When an incoming attack resolves against an `EXPOSED` unit, the system SHALL consume and remove the `EXPOSED` condition immediately, regardless of whether the attack results in a Solid Hit, Critical Hit, Graze, or Miss.

For the `CHARMED` condition:
- Applying `CHARMED` SHALL switch the target unit's active combat `faction` to match the applying actor's combat `faction` (`'PLAYER'` or `'ENEMY'`) for the duration of the condition.
- `CHARMED` SHALL persist through incoming damage without breaking early.
- Because interactive vs AI turn sequencing follows the active unit's current combat `faction`, an enemy unit charmed to `'PLAYER'` SHALL be controlled directly by the player during its turn, while a player unit charmed to `'ENEMY'` SHALL be controlled by the AI turn sequencer during its turn.
- When `CHARMED` expires at the end of the charmed unit's turn (or is otherwise removed via `onRemoved`), the unit's active combat `faction` SHALL revert to its original base faction (`unit.faction`).
- Encounter victory and defeat evaluation (`FACTION_DEFEATED`) and post-trial player squad XP summaries SHALL evaluate each unit's original base faction (`unit.faction`) so charming the final remaining enemy does not prematurely end the encounter.

For the `BLINDED` condition:
- The system SHALL impose Disadvantage on all outgoing attack rolls made by a unit afflicted with `BLINDED`.
- The system SHALL clamp the effective maximum targeting range of all abilities used by a `BLINDED` unit to at most `1` hex (`Math.min(effectiveRange, 1)`), preventing targeting of units or hexes at distance 2 or greater.
- A unit afflicted with `BLINDED` SHALL NOT detect or reveal adjacent `STEALTH` units in their `FRONT` combat arc at turn start or during movement (though directly attempting to step into their occupied hex still bumps and reveals them).

For the `HENOSIS` and `MORTAL_EBB` conditions:
- `HENOSIS` SHALL declare `tickTiming: 'TURN_END'`, `maxActivePerSource: 1`, `blockedByTargetConditions: ['MORTAL_EBB']`, `statModifiers: { attackRoll: 2, armor: 2, ward: 2, move: 1, speed: 1 }`, and `onExpireApplyCondition: { type: 'MORTAL_EBB', durationTurns: 1 }`.
- A unit with `HENOSIS` SHALL receive `+2` to outgoing Attack Rolls, `+2 Armor`, `+2 Ward`, `+1 Move`, and `+1 Speed`.
- Because `HENOSIS` declares `maxActivePerSource: 1`, ability validation SHALL reject any ability applying `HENOSIS` while any living unit on the battlefield already holds `HENOSIS` from the same `sourceUnitId`.
- When `HENOSIS` expires at the end of the bearer's turn (`durationTurns` reaches 0), its `onExpireApplyCondition` metadata SHALL automatically apply `MORTAL_EBB` for 1 turn (`sourceUnitId` preserved from `HENOSIS`).
- `MORTAL_EBB` SHALL declare `tickTiming: 'TURN_END'`, `purgeableByCleanse: false`, and `statModifiers: { attackRoll: -1, armor: -1, ward: -1, move: -1, speed: -1 }`.
- A unit with `MORTAL_EBB` SHALL receive `-1` to outgoing Attack Rolls, `-1 Armor`, `-1 Ward`, `-1 Move`, and `-1 Speed` (with effective Move and Speed floored at 1 and Armor and Ward floored at 0), and because `HENOSIS` declares `blockedByTargetConditions: ['MORTAL_EBB']`, the unit SHALL NOT be a valid target for `Henosis`.
- `MORTAL_EBB` SHALL decrement and expire at the end of the bearer's turn and SHALL NOT be removed by status purification effects (`CLEANSE`).

#### Scenario: Stealth prevents single-target hostile targeting
- **WHEN** an enemy attempts to execute a single-target ability targeting a unit with the `STEALTH` condition
- **THEN** `canBeTargeted` rejects the execution with an invalid target reason

#### Scenario: Attacking from stealth grants Advantage and breaks stealth
- **WHEN** a unit with the `STEALTH` condition executes an attack
- **THEN** the attack roll evaluates with Advantage
- **THEN** upon completing the action, the condition's `onAfterAction` hook removes the `STEALTH` condition

#### Scenario: Direct attack damage breaks stealth
- **WHEN** a unit with the `STEALTH` condition suffers direct attack damage or AoE splash damage
- **THEN** the condition's `onTakeDamage` hook removes the `STEALTH` condition

#### Scenario: Burn damage breaks stealth
- **WHEN** a unit with the `STEALTH` condition suffers damage from `BURN`
- **THEN** the condition's `onTakeDamage` hook removes the `STEALTH` condition

#### Scenario: Poison DoT tick does not break stealth
- **WHEN** a unit with the `STEALTH` condition suffers damage from a turn-start `POISON` DoT tick
- **THEN** the condition's `onTakeDamage` hook leaves the `STEALTH` condition active

#### Scenario: Ending turn in enemy front arc reveals stealth on enemy turn start
- **WHEN** a stealthed unit is positioned at range 1 in an unblinded enemy's `FRONT` combat arc when that enemy begins their combat turn
- **THEN** the enemy spots the unit and `STEALTH` is removed
- **THEN** the revealed unit's facing is preserved

#### Scenario: Ending turn in enemy rear or flank arc maintains stealth
- **WHEN** a stealthed unit is positioned at range 1 in an enemy's `REAR` or `FLANK` combat arc when that enemy begins their combat turn
- **THEN** the stealthed unit remains hidden in the enemy's blind spot and `STEALTH` is preserved

#### Scenario: Blinded unit cannot detect stealthed unit in front arc
- **WHEN** a stealthed unit is positioned at range 1 in the `FRONT` combat arc of an enemy afflicted with `BLINDED` when that enemy begins their turn or moves
- **THEN** the `BLINDED` enemy fails to spot the stealthed unit and `STEALTH` remains active

#### Scenario: Hex occupied by opposing stealthed unit remains selectable and reveals on approach or bump
- **WHEN** a player unit enters `MOVE` mode while an opposing `STEALTH` unit occupies a walkable hex within movement budget
- **THEN** that hex is included in reachable movement hexes without creating an unwalkable hole
- **WHEN** the player clicks that hex (or a hex beyond it) from 2 or more hexes away
- **THEN** front-arc detection spots the stealthed unit upon entering the adjacent hex, breaks `STEALTH`, halts movement prior to occupancy, and spends 1 AP
- **WHEN** the player starts adjacent (or is `BLINDED`) and clicks directly onto the hidden stealthed unit's hex
- **THEN** the mover pivots to face that hex, breaks the unit's `STEALTH` with a `DETECTION` ("Spotted!") log entry, remains on their prior hex without overlapping, and spends 1 AP

#### Scenario: Challenged condition imposes Disadvantage
- **WHEN** a unit with an active `CHALLENGED` condition attacks a target that is NOT the challenger (`sourceUnitId`)
- **THEN** the attack roll evaluates with Disadvantage

#### Scenario: Challenged condition applies Disadvantage to targeting preview
- **WHEN** a unit with an active `CHALLENGED` condition previews an attack against a target that is NOT the challenger (`sourceUnitId`)
- **THEN** the previewed hit chance is calculated using the Disadvantage formula (`p^2`)
- **THEN** the preview indicates active Disadvantage

#### Scenario: Challenged unit attacking non-challenger incurs Disadvantage and receives Exposed
- **WHEN** a unit afflicted with `CHALLENGED` attacks a target other than its designated challenger
- **THEN** the attack roll evaluates with Disadvantage
- **THEN** upon completion of the attack action, the attacking unit receives the `EXPOSED` condition

#### Scenario: Challenged unit attacking challenger rolls normally without receiving Exposed
- **WHEN** a unit afflicted with `CHALLENGED` attacks its designated challenger
- **THEN** the attack roll evaluates normally without Disadvantage from `CHALLENGED`
- **THEN** the attacking unit does not receive the `EXPOSED` condition

#### Scenario: Incoming attack against Exposed unit rolls with Advantage and consumes condition
- **WHEN** any unit executes an attack against a target with the `EXPOSED` condition
- **THEN** the attack roll evaluates with Advantage
- **THEN** upon resolving the attack roll, the `EXPOSED` condition is consumed and removed from the target regardless of hit or miss

#### Scenario: Charmed enemy switches to player faction for duration and restores faction on expiry
- **WHEN** a player unit applies `CHARMED` for 1 turn to an enemy unit
- **THEN** the enemy unit's active combat `faction` immediately becomes `'PLAYER'`
- **THEN** taking damage while `CHARMED` does not remove `CHARMED`
- **THEN** when the charmed unit completes its turn and `CHARMED` expires, its active combat `faction` reverts to `'ENEMY'`

#### Scenario: Charming the last surviving enemy does not prematurely end the encounter
- **WHEN** only one living enemy unit remains in the arena and a player unit applies `CHARMED` to that enemy
- **THEN** encounter outcome evaluation (`FACTION_DEFEATED`) continues to return `'IN_PROGRESS'` because the unit's original base faction is still `'ENEMY'` and the unit is not defeated

#### Scenario: Blinded unit suffers outgoing Disadvantage and has maximum range clamped to 1
- **WHEN** a unit afflicted with `BLINDED` attempts to target a unit or hex at distance 2 or greater, or executes an attack at distance 1
- **THEN** targeting validation rejects targets at distance 2 or greater because effective ability range is clamped to 1
- **THEN** any attack executed at distance 1 evaluates with Disadvantage

#### Scenario: Henosis boosts combat vitals and transitions to Mortal Ebb on expiry via condition definition metadata
- **WHEN** a unit has `HENOSIS` with `durationTurns: 1` and finishes its active turn
- **THEN** while `HENOSIS` is active, the condition's declarative `statModifiers` increase the unit's effective Attack Roll by `+2`, Armor by `+2`, Ward by `+2`, Move by `+1`, and Speed by `+1`
- **THEN** upon ending its turn, `HENOSIS` expires (`tickTiming: 'TURN_END'`) and its declarative `onExpireApplyCondition` applies `MORTAL_EBB` for 1 turn, reducing effective Attack Roll by `-1`, Armor by `-1`, Ward by `-1`, Move by `-1`, and Speed by `-1` until the end of its next turn
