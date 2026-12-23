# Spec Delta

## ADDED Requirements

### Requirement: Centralized Condition Presentation Metadata
Each entry in `CONDITION_REGISTRY` SHALL declaratively define its presentation metadata (`displayName`, `icon`, `polarity`, `badgeClass`, `shortMnemonic`, and `ruleSummary`), and ability formatting, combat logging, status badges, tooltips, and floating combat text SHALL read directly from `CONDITION_REGISTRY` (deriving stat-change text from `statModifiers`) rather than maintaining separate per-condition switch tables.

#### Scenario: Formatting and UI badges derive from CONDITION_REGISTRY
- **WHEN** `abilityFormatter`, `combatLogger`, `conditionBadges`, `CombatLogPanel`, or `useFloatingCombatText` renders any registered `ConditionType`
- **THEN** its display name, icon, polarity styling, short label, and stat-modifier rule text are derived directly from `CONDITION_REGISTRY[conditionType]`

#### Scenario: Exhaustive typing guards new condition additions
- **WHEN** a new `ConditionType` is added to the type union
- **THEN** TypeScript enforces supplying its full gameplay hooks and presentation metadata in `CONDITION_REGISTRY` at compile time
