# Spec Delta

## MODIFIED Requirements

### Requirement: Turn-Start Damage-Over-Time Resolution
The system SHALL evaluate active conditions at the start of a unit's combat turn before granting Action Points by invoking each condition's `onTurnStart` hook and routing returned DoT damage through unified damage event application with condition source metadata (`sourceConditionType`), triggering `onTakeDamage` hooks (so `BURN` breaks `STEALTH` while `POISON` preserves `STEALTH`), applying unmitigated HP loss, and decrementing duration.

#### Scenario: Poison damage tick
- **WHEN** a unit with an active `POISON` condition begins their combat turn
- **THEN** the registered `onTurnStart` hook resolves damage matching the condition's accumulated `damagePerTurn` (default 2) attributed to the `sourceUnitId`
- **THEN** the condition's remaining duration is decremented by 1 turn
- **THEN** if the remaining duration reaches 0, the condition is removed

#### Scenario: Burn damage tick
- **WHEN** a unit with an active `BURN` condition begins their combat turn
- **THEN** the registered `onTurnStart` hook resolves fire damage matching the condition's accumulated `damagePerTurn` (default 2) attributed to the `sourceUnitId`
- **THEN** the condition's remaining duration is decremented by 1 turn
- **THEN** if the remaining duration reaches 0, the condition is removed

#### Scenario: Defeat by damage-over-time
- **WHEN** a unit's current HP is reduced to 0 or below by a turn-start DoT tick
- **THEN** the unit is marked as defeated immediately, source-bound `clearWhenSourceDefeated` conditions are purged, and their turn terminates without granting AP

#### Scenario: Poison damage tick preserves stealth
- **WHEN** a unit with active `POISON` and `STEALTH` begins their combat turn
- **THEN** the `onTurnStart` hook routes `POISON` damage (`sourceConditionType: 'POISON'`) through unified damage event application, reducing HP and decrementing duration
- **THEN** `STEALTH.onTakeDamage` recognizes the `POISON` source condition and leaves `STEALTH` active

#### Scenario: Burn damage tick breaks stealth
- **WHEN** a unit with active `BURN` and `STEALTH` begins their combat turn
- **THEN** the `onTurnStart` hook routes `BURN` fire damage (`sourceConditionType: 'BURN'`) through unified damage event application
- **THEN** `STEALTH.onTakeDamage` removes `STEALTH` and logs a `CONDITION_BROKEN` entry
