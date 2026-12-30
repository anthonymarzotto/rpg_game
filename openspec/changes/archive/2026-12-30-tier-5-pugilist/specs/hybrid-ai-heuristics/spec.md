## MODIFIED Requirements

### Requirement: Hostile Movement Denial and Kiting Utility
The AI decision system SHALL evaluate hostile abilities applying negative movement `STAT_MODIFIER` effects (`statModifiers.move < 0`) exclusively through dedicated movement-denial scoring in `scoreDebuffAndUtility`, without also scoring `move` inside generic negative `STAT_MODIFIER` scoring. The AI SHALL award positive utility only when the target has effective Move >= 2, SHALL add kiting utility against distant melee threats, and SHALL award zero utility when already slowed or Move < 2.

#### Scenario: Frostbite scored for movement denial against advancing melee threat
- **WHEN** an active caster unit evaluates `Frostbite` against an advancing enemy Warrior (`BRAWLER` with effective Move >= 2) located at distance 2
- **THEN** the AI awards single-pass movement-denial utility (`+6.0` base plus `+4.0` kiting = `+10.0`) without double-counting `move` in generic negative stat-modifier scoring

#### Scenario: Concussive Slam yields zero movement-denial utility against low-Move target
- **WHEN** an active `BRAWLER` evaluates `Concussive Slam` (`statModifiers: { move: -2 }`) against an enemy whose effective Move is `< 2`
- **THEN** `scoreDebuffAndUtility` awards zero movement-denial utility and does not leak a generic negative stat-modifier score

#### Scenario: Duplicate SLOW suppressed on already slowed target
- **WHEN** an enemy combatant already has an active negative movement modifier (`stat === 'move' && value < 0`)
- **THEN** the AI assigns zero utility to the movement-denial component of hostile abilities against that target

#### Scenario: Non-damaging movement debuff suppressed under non-redundancy guard
- **WHEN** an enemy combatant already has an active negative movement modifier and a candidate ability dealing no damage applies a negative `move` `STAT_MODIFIER`
- **THEN** the non-redundancy guard returns zero total score, preventing duplicate movement debuff spam
