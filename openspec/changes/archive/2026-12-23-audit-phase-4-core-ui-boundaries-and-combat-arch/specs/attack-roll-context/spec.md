# Spec Delta

## ADDED Requirements

### Requirement: Shared Preview and Resolution Calculators with Typed Validation Codes
Target previews (`targetPreview.ts`) SHALL share pure effective-range, conditional-damage, and hit-outcome calculators with `validator.ts`, `damageEngine.ts`, and `attackRoll.ts` so previewed damage, defense stat (`Armor` vs. `Ward`), cone labels, passive roll modifiers, `LINE_PIERCE`, and `DISTRIBUTIVE_PROOF` match live execution, and `ValidationResult` SHALL expose typed error codes (`code`) rather than relying on English reason-string prefix matching.

#### Scenario: Preview matches augmented cone, Line Pierce, and Distributive Proof resolution
- **WHEN** `computeTargetPreview` evaluates a cone attack augmented with `breath_shard`, a `LINE_PIERCE` attack augmented with `skewer_shard`, or a physical attack augmented with `fractal_shard`
- **THEN** the preview uses the ability's own name (never hardcoding `'Wyrmflame Breath'`), applies `effect.damageProfile`/`unscaled`, selects `getEffectiveArmor` vs. `getEffectiveWard` from `effectiveAbility.damageType`, and includes `clusteredFlatDamage`, `isolatedFlatDamage`, `healthThreshold`, and `targetForceBonus` modifiers

#### Scenario: Line-of-sight blocking uses typed validation error code
- **WHEN** `validateAction` rejects an out-of-LoS target
- **THEN** it returns `code: 'LOS_BLOCKED'` alongside `reason` and `targetPreview.ts` branches on `validation.code` rather than matching reason text prefixes
