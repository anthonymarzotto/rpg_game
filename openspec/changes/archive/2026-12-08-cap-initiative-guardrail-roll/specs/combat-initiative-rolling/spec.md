# Spec Delta

## MODIFIED Requirements

### Requirement: Anti-alpha-strike guardrail limits consecutive opening turns
The encounter initialization system SHALL apply a best-effort anti-blowout guardrail whenever a single faction (PLAYER or ENEMY) is projected to occupy more than ceil(squadSize / 2) consecutive turns at the start of combat. The guardrail SHALL select the opposing unit that requires the smallest initiative boost (accounting for effective Speed) to overtake the streaking unit at turn ceil(squadSize / 2) + 1 while remaining within the valid 1d20 roll range (1–20), or the opposing unit that gets closest when no valid boost can break the streak. The guardrail SHALL NEVER raise any combatant's reported initiative roll above 20, and SHALL apply the adjustment as a delta so pre-encounter passive gauge bonuses remain intact and separate from the reported 1d20 roll.

#### Scenario: Enemy opening turns capped at half squad size rounded up
- **WHEN** a single faction is projected to take more than ceil(squadSize / 2) consecutive opening turns and at least one opposing combatant can overtake the streaking unit at turn ceil(squadSize / 2) + 1 with an initiative roll of 20 or less
- **THEN** the system SHALL boost the opposing combatant requiring the smallest roll increase (accounting for effective Speed) so that combatant is scheduled on turn ceil(squadSize / 2) + 1
- **AND** every combatant's reported initiative roll SHALL remain between 1 and 20 (inclusive)

#### Scenario: Unbreakable speed gap caps boosted roll at 20
- **WHEN** a single faction is projected to take more than ceil(squadSize / 2) consecutive opening turns and no opposing combatant can overtake the streaking unit without exceeding a roll of 20
- **THEN** the system SHALL cap the selected opposing combatant's boosted initiative roll at 20
- **AND** every combatant's reported initiative roll SHALL remain between 1 and 20 (inclusive), accepting that the faster faction retains its consecutive opening turns

#### Scenario: Pre-encounter passive gauge bonuses are preserved
- **WHEN** the opposing combatant selected by the guardrail already has a pre-encounter passive gauge bonus (such as Tactical Vanguard) on top of its 1d20 roll
- **THEN** the guardrail SHALL apply only the bounded roll delta to both the combatant's initiative roll and current initiative gauge
- **AND** the passive gauge bonus SHALL be preserved without inflating the reported 1d20 roll above 20
