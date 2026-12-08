# Combat Initiative Rolling Specification

## Purpose

Provides dynamic combat encounter opening rounds by rolling randomized initial initiative gauges (1d20) for each combatant, interleaving squad turns naturally, and presenting rolls via battlefield floating text and combat log announcements.

## Requirements

### Requirement: Combatants roll randomized initial initiative gauge on encounter initialization
The system SHALL initialize each combat unit's `initiativeGauge` with an integer value rolled from a 1d20 die (1-20) when constructing a new combat state container. Interactive combat sessions SHALL share a single trial-scoped seeded dice roller across opening initiative, normal-mode player actions, and all hostile AI turns so the PRNG stream progresses continuously across the encounter and never resets between turns.

#### Scenario: All combatants receive initial non-zero initiative gauge
- **WHEN** a new combat encounter state is created via `createCombatState`
- **THEN** every participating player and enemy combatant SHALL have an `initiativeGauge` between 1 and 20 (inclusive) prior to initial clock advancement

#### Scenario: Deterministic initiative rolls with seeded roller
- **WHEN** `createCombatState` is invoked with a seeded dice roller
- **THEN** the initial initiative rolls SHALL be completely deterministic and reproducible across retries with the same seed

#### Scenario: Interactive combat shares a single seeded roller across turns
- **WHEN** an interactive combat encounter initializes opening initiative, resolves normal player attacks, and sequences multiple hostile AI turns
- **THEN** all non-overridden d20 and damage rolls SHALL draw sequentially from the same trial-scoped seeded dice roller without resetting the PRNG seed on consecutive enemy turns

### Requirement: Equal gauge and speed ties gracefully favor the player
When two combatants simultaneously cross the CTB gauge turn threshold with identical gauge values and identical effective speed values, the clock tiebreaker SHALL award turn priority to the player combatant.

#### Scenario: Exact gauge and speed tie awarded to player
- **WHEN** a player combatant and an enemy combatant cross the 100 gauge threshold on the exact same clock tick with equal gauge and equal effective speed
- **THEN** the system SHALL designate the player combatant as the winning active unit for that turn

### Requirement: Combat start announces initiative rolls via floating text and combat log
The system SHALL announce opening initiative rolls without blocking user control or pausing gameplay once active combat begins. When an interactive encounter begins in the pre-combat `DEPLOYMENT` phase, opening initiative rolls, `BATTLE_START` passive triggers, the Turn 0 initiative combat log entry, and floating `🎲 <roll>` badges SHALL be deferred until the player confirms deployment via `[ ⚔️ Begin Trial ]`.

#### Scenario: Floating combat text displays initiative roll on battlefield mount
- **WHEN** the combat arena begins Turn 0 (upon confirming deployment via `[ ⚔️ Begin Trial ]` in interactive trials, or immediately on mount when the deployment phase is bypassed)
- **THEN** a transient floating text item displaying `🎲 <roll>` SHALL float above each combatant's confirmed hex position
- **AND** the floating text SHALL auto-dismiss smoothly without blocking input or delaying turn actions

#### Scenario: Opening combat log registers battle initiation and initiative rolls
- **WHEN** combat initialization completes (upon clicking `[ ⚔️ Begin Trial ]` in interactive trials, or immediately in headless `createCombatState` calls)
- **THEN** the combat log SHALL contain a Turn 0 entry announcing battle initiation and listing each combatant's name and rolled initiative value
- **AND** during the pre-combat `DEPLOYMENT` phase prior to confirmation, no Turn 0 initiative entry or `🎲 <roll>` floating badges SHALL be emitted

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

### Requirement: Staggered initiative roll presentation with click-to-skip
The battlefield UI SHALL reveal initiative rolls sequentially across combatants and pause initial turn actions until the sequence concludes, allowing the player to inspect each roll.

#### Scenario: Staggered sequential pop of initiative badges
- **WHEN** combat begins on Turn 0
- **THEN** floating initiative badges `🎲 <roll>` SHALL appear sequentially ordered from highest to lowest initiative with approximately 250ms spacing between units
- **AND** the active unit SHALL pause actions until the sequence completes or the user clicks to skip
