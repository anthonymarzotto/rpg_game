# Spec Delta

## ADDED Requirements

### Requirement: Phase-Hook Execution and Unified Effect Schemas
Ability resolution (`executeAbility`) SHALL dispatch through modular phase hooks (`PRE_ACTION`, `ZONE_DEPLOY`, `PRIMARY_ATTACK`, `SECONDARY_GEOMETRY`, `ON_RESOLVE`, `POST_ACTION`), consolidate `ARMOR_BUFF`/`WARD_BUFF`/`SLOW` into `STAT_MODIFIER` and `SPELL_SCULPT`/`BLOOD_FRENZY` into declarative `PRIME_MODIFIER`, replace magic `-99` movement penalties with an explicit `locksMovement` flag, and apply handler state changes uniformly via combat events.

#### Scenario: Unified STAT_MODIFIER and PRIME_MODIFIER execution
- **WHEN** an ability declares a stat buff/debuff (`STAT_MODIFIER`), next-action primer (`PRIME_MODIFIER`), or explicit move lock (`locksMovement: true`)
- **THEN** combat resolution, formatting, and validation evaluate it through the unified handler without legacy alias types or magic `-99` numeric sentinels

### Requirement: Immutable Combat Presentation Snapshots
Combat resolution (`executeAbility`) and turn transitions (`endTurn`) SHALL return immutable pre/post presentation snapshots and explicit trigger payloads (including resolved XP and end-of-turn passive triggers) so the UI animates dice rolls and turn cadence without mutating or rewinding live `CombatState`.

#### Scenario: UI animates combat resolution without mutating live CombatState
- **WHEN** `useCombatSimulation` plays `DiceTumblerTray` animations or advances initiative ticks
- **THEN** the UI renders from immutable pre/post resolution snapshots and explicit event payloads (including awarded XP and end-of-turn passive triggers) without rewinding `currentHp`, `isDefeated`, arena positions, or `initiativeGauge` in place
