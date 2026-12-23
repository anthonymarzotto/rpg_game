# Spec Delta

## ADDED Requirements

### Requirement: Effective Ability, Effective Vitals, and Faction-Aware AI Evaluation
AI action scoring and target selection (`decisionEngine.ts`, `heuristics.ts`) SHALL inspect resolved `effectiveAbility` (including runtime `abilityModifiers`), active combat `faction` (respecting `CHARMED` allegiance overrides), and `getEffectiveMove`/`getEffectiveArmor` consistently across immediate and move-and-act paths, and core AI turn sequencing (`executeAiTurn` and step execution) SHALL live in `src/core/ai/` rather than `src/ui/combat/`.

#### Scenario: AI scores in-combat ability modifiers accurately
- **WHEN** an AI caster holds an active in-combat `AbilityModifier` (such as `Spell Sculpt` `+1 Range / +1 AoE` or 3-stack `Zeroed In` `+1 AoE`)
- **THEN** `decisionEngine.ts` evaluates candidate hexes, AoE footprints, and effects using `effectiveAbility` rather than base `ability` properties

#### Scenario: AI respects CHARMED faction override and effective move/armor
- **WHEN** a combatant is `CHARMED` onto the opposing combat faction or has modified Move/Armor from active conditions or buffs
- **THEN** AI occupancy, targeting, reachability, and damage heuristics read live `cu.faction`, `getEffectiveMove(cu)`, and `getEffectiveArmor(targetCu)` consistently

#### Scenario: Headless and interactive AI loops share core turn sequencing
- **WHEN** `rivalBoutResolver.ts` or interactive combat executes an AI turn
- **THEN** both delegate to `src/core/ai/` turn sequencing with unified validation and fault-guard handling
