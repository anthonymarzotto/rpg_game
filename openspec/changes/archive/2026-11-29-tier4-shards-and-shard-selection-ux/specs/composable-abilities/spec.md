# Spec Delta: Composable Abilities

## ADDED Requirements

### Requirement: Unscaled Collateral Shard Damage and Cone Geometry Conversion
The composable ability pipeline SHALL support unscaled collateral damage on `CLEAVE` and `LINE_PIERCE` effects (via an optional `unscaled?: boolean` flag and/or explicit `damageProfile`) so shard-injected sweeps and pierces roll dice without adding actor attribute modifiers (`+FRC`, `+FIN`, `+FOC`), while preserving full attribute-scaled damage for class abilities such as `Cleave`, `Reckless Cleave`, and `Piercing Thrust`.

When a modifier converts an attack into a cone (`overrides: { coneTemplate: true, targetType: 'HEX', range: 2 }` alongside `effectPatches: { stripDamageModifierAttribute: true }` and `deltas: { apCost: 1 }`, as used by `Breath Shard`), the resolved `EffectiveAbility` SHALL target a 4-hex forward cone at range 2, increment AP cost by `+1`, strip the attribute modifier from primary and cone splash damage dice so all cone hexes roll unscaled dice damage, and record provenance attributions for the altered cost, geometry, and damage profile.

#### Scenario: Cleave Shard and Skewer Shard roll unscaled collateral dice without altering class skills
- **WHEN** a unit executes `Power Strike` (`2d6 + FRC`) augmented with `Cleave Shard` against an enemy adjacent to another frontal foe
- **THEN** the primary target takes full `2d6 + FRC` damage while the collateral cleave target takes unscaled `2d6` damage without `+FRC`
- **WHEN** a unit executes `Spark` (`1d6 + FOC`) augmented with `Skewer Shard` against an enemy with another unit directly behind them
- **THEN** the rear target takes unscaled `1d4` collateral damage without attribute scaling
- **WHEN** a Dragoon executes unaugmented `Piercing Thrust`
- **THEN** the rear target still takes full `1d4 + FRC` physical pierce damage

#### Scenario: Breath Shard converts a single-target attack into a +1 AP unscaled 4-hex cone
- **WHEN** a unit executes `Spark` (`1 AP`, `1d6 + FOC`, `SINGLE_TARGET`) augmented with `Breath Shard`
- **THEN** the effective ability costs `2 AP`, targets a `Cone 2` (`targetType: 'HEX'`, `coneTemplate: true`, `range: 2`), and deals unscaled `1d6` magical damage across caught cone hexes
- **THEN** the ability formatter renders `Cone 2`, `1d6 Magical`, and `2 AP` highlighted in Shard provenance styling

## MODIFIED Requirements

### Requirement: Universal Declarative Ability Modifiers
The combat engine SHALL provide an `AbilityModifier` contract that declarative patches can use to modify any property of an ability. Modifiers SHALL support numeric deltas (`apCost`, `hpCost`, `range`, `aoeRadius`, `attackRoll`), property overrides (`archetypeTag`, `defenseTarget`, `attackModifierAttribute`, `targetType`, `damageType`, `range`, `coneTemplate`, `lowGroundMitigation`), effect appends, and damage profile patches (die steps, die counts, flat damage, and stripping attribute scaling via `stripDamageModifierAttribute`). Modifiers SHALL support lifecycle scoping (`isPermanent`, `durationTurns`, `consumesOnUse`) and applicability filtering (`abilityIds`, `archetypeTags`, `damageTypes`).

#### Scenario: Primer modifies range and splash radius
- **WHEN** an in-combat modifier with `consumesOnUse: true` targeting Mage abilities specifies `range: +1` and `aoeRadius: +1`
- **THEN** any Mage spell evaluated while the modifier is active gains +1 range and a 1-hex splash radius

#### Scenario: Overclock patches damage die profile
- **WHEN** a permanent modifier targeting a specific ability applies a `diceStep: 1` patch to damage effects
- **THEN** the target ability's damage die upgrades by one die tier (e.g. 1d4 becomes 1d6) whenever evaluated

#### Scenario: Stance overrides attack attribute and defense target
- **WHEN** an active modifier overrides `attackModifierAttribute: 'focus'` and `defenseTarget: 'RESOLVE'`
- **THEN** the attack roll uses the unit's Focus attribute instead of Finesse and tests against the target's Resolve instead of Evasion

#### Scenario: Adaptive Shard overrides defense target to LOWER_DEFENSE
- **WHEN** `Adaptive Shard` is applied to `Spark` (`defenseTarget: 'RESOLVE'`)
- **THEN** the effective ability resolves with `defenseTarget: 'LOWER_DEFENSE'` and records a `'SHARD'` attribution for `defenseTarget`

#### Scenario: Arcing Shard applies 1-tier low-ground mitigation override
- **WHEN** `Arcing Shard` is applied to `Sighting Bolt` (`range: 4`, `EVASION`)
- **THEN** the effective ability resolves with `lowGroundMitigation: 1` and records a `'SHARD'` attribution rendered in the ability description

### Requirement: Effective Ability Resolution & Attributions
The engine SHALL evaluate an ability against a collection of active modifiers using a pure resolution function (`getEffectiveAbility`). The resulting `EffectiveAbility` SHALL retain all standard `Ability` properties while tracking a collection of `PropertyAttribution` records documenting every modified property, its source name, its provenance tier (`'SHARD'` for socketed astral augment shards or `'TRIAL'` for in-combat primers and temporary modifiers), and a human-readable change label.

When `getEffectiveAbility` is invoked on an ability that already carries pre-resolved `attributions`, `appliedModifierIds`, or `attackRollBonus` (such as a combat ability hydrated with socketed shards via `resolveUnitLoadout`), it SHALL preserve all existing attributions, modifier IDs, and bonuses even when no additional in-combat modifiers apply (`applicable.length === 0`), and SHALL append new attributions when in-combat modifiers are layered on top. Any `AbilityEffect` appended or patched by a modifier SHALL record its provenance tier and source name so downstream formatters can highlight modified or injected effects.

#### Scenario: Tracking attribution for modified properties
- **WHEN** an ability's range is modified by "Spell Sculpt" from 3 to 4
- **THEN** the resolved `EffectiveAbility` includes a range attribution recording `sourceName: "Spell Sculpt"`, `tier: "TRIAL"`, and `changeLabel: "+1 Range"`

#### Scenario: Preserving pre-resolved shard attributions in combat when no in-trial modifiers are active (B.10)
- **WHEN** a unit enters combat with an ability augmented by a socketed shard (e.g. "Momentum Shard" or "Starlight Lens") and `getEffectiveAbility` is evaluated with an empty `abilityModifiers` list
- **THEN** the returned `EffectiveAbility` retains the shard's `attributions`, `appliedModifierIds`, and patched effect provenance rather than resetting `attributions` to an empty array

#### Scenario: Layering in-trial primer on top of pre-resolved shard ability
- **WHEN** an ability already augmented by a `'SHARD'` modifier (e.g. "Starlight Lens" upgrading `1d6 -> 1d8`) is evaluated with an active `'TRIAL'` modifier (e.g. "Blood Frenzy" upgrading `1d8 -> 1d10` and `+2 Attack Roll`)
- **THEN** the resolved `EffectiveAbility` preserves both the `'SHARD'` attribution and the `'TRIAL'` attribution, and resolves the property's display provenance tier to `'TRIAL'` according to `Normal -> Shard -> In-Trial` precedence

#### Scenario: Ephemeral primer consumed on ability execution
- **WHEN** an ability modified by a modifier with `consumesOnUse: true` is executed in combat
- **THEN** the ability resolves with the modified stats and the consumed modifier is removed from the unit's active modifiers list

### Requirement: Ally-Transparent Magical Line of Sight and Geometric Formula Effects
The combat engine SHALL support declarative passive flag `ignoresAllyLoS?: boolean`, allowing magical abilities (`damageType === 'MAGICAL'` or `archetypeTag === 'MAGE'`) to ignore intermediate friendly units during 3D Line-of-Sight raycasting across validation, target preview, and AI evaluation.
The composable ability pipeline SHALL additionally support atomic effect types `'ALLY_REFRACTION'` (redirecting conserved strikes from spared allies inside an AoE blast round-robin across lowest-HP living enemies in the blast using the unified spellcast roll) and `'DISTRIBUTIVE_PROOF'` (branching between isolated and clustered target configurations: supporting Arcanist's `EXPOSED` setup / `1d4` adjacent splash as well as scaled flat shard variants such as `Fractal Shard`'s `+2` isolated flat bonus damage and `1` flat clustered splash damage to adjacent foes), with deterministic human-readable formatter clauses and structured combat log outcomes.

#### Scenario: Formatter renders readable clauses for LOWER_DEFENSE, ALLY_REFRACTION, and DISTRIBUTIVE_PROOF
- **WHEN** the ability formatter formats `Refractive Array`, `Adaptive Formula`, `Distributive Proof`, or an attack augmented with `Fractal Shard`
- **THEN** it produces human-readable stat strip pills and effect clauses (such as `+FOC vs Lower (EVA/RES)`, ally refraction redirect rules, and isolated vs clustered equations) without exposing raw internal enum strings

#### Scenario: Fractal Shard grants +2 isolated bonus damage or 1 flat clustered splash
- **WHEN** a unit executes a single-target attack augmented with `Fractal Shard` against a target with 0 adjacent allies and scores a hit
- **THEN** the attack deals `+2` flat bonus damage and does not apply `EXPOSED`
- **WHEN** the target has 1 or more adjacent living allies and the attack hits
- **THEN** adjacent hostile units receive `1` flat splash damage (matching the attack's damage type, respecting armor/ward)

### Requirement: Explicit Effect Execution Timing Lifecycle
The combat engine SHALL support an explicit execution timing phase on each `AbilityEffect` (`timing?: 'PRE_ACTION' | 'ON_RESOLVE' | 'POST_ACTION'`, defaulting to `'ON_RESOLVE'`).

During ability execution, the engine SHALL resolve effects in strict lifecycle phase order:
1. **`PRE_ACTION`**: Pre-roll positioning or setup effects executed before the attack roll (e.g. `RUSH_CHARGE`, `AERIAL_VAULT`).
2. **Attack Roll & Damage**: Primary attack roll, primary damage, and AoE/cone defense contests and damage.
3. **`ON_RESOLVE`**: Standard primary/secondary effects evaluated against each hit target (respecting `applyOn` and Graze negation) and once-per-action `SELF`-scoped `ON_RESOLVE` effects.
4. **Event Application & Hit-Reaction Facing**: Commit damage, displacements, and statuses to combat state, then update surviving hit targets' facing toward the attack origin (or away when `FORCE_FACING_AWAY` is present).
5. **Post-Action Condition Hooks (`onAfterAction`)**: On contested attack actions, evaluate pre-existing active conditions on the actor (such as breaking pre-existing `STEALTH` on attack or applying `EXPOSED` for defying `CHALLENGED`).
6. **`POST_ACTION`**: Execute and commit all effects declaring `timing: 'POST_ACTION'` after `onAfterAction` cleanup completes on contested attacks, and after `ON_RESOLVE` completes on non-attack utilities/buffs, teleports, and battlefield zone abilities (`DELAYED_BOMBARDMENT`, `SHRAPNEL_RUBBLE`).

`Shadow Shard` SHALL declare `timing: 'POST_ACTION'` on its self-targeted `STEALTH` effect. The deterministic ability description formatter SHALL render `POST_ACTION` effects with an explicit `After Action` trigger label.

#### Scenario: Shadow Shard on an attack grants Stealth after the attack completes
- **WHEN** a unit executes `Sneak Attack` augmented with `Shadow Shard` against an enemy
- **THEN** the attack roll does not receive Stealth Advantage from `Shadow Shard`
- **THEN** any pre-existing `STEALTH` on the actor is broken during `onAfterAction`
- **THEN** `Shadow Shard`'s `POST_ACTION` effect executes afterward and leaves the actor with active `STEALTH` for 1 turn

#### Scenario: Two-shard combo pairs Recoil Shard with Shadow Shard to disengage into Stealth
- **WHEN** a unit executes `Sneak Attack` augmented with both `Recoil Shard` (`ON_RESOLVE`) and `Shadow Shard` (`POST_ACTION`) and scores a solid hit against an adjacent enemy
- **THEN** `Recoil Shard` steps the actor 1 hex away from the target (to distance 2) during `ON_RESOLVE`
- **THEN** hit-reaction facing turns the target toward the attack origin
- **THEN** `Shadow Shard` grants `STEALTH` during `POST_ACTION` while the actor is at distance 2 (outside the victim's distance-1 front-arc detection)

#### Scenario: Post-action self-buff executes on battlefield zone abilities
- **WHEN** a unit executes `Siege Barrage` (`DELAYED_BOMBARDMENT`) or `Shrapnel Canister` (`SHRAPNEL_RUBBLE`) augmented with `Shadow Shard`
- **THEN** the bombardment zone or shrapnel rubble is placed on the arena
- **THEN** the actor immediately receives `Shadow Shard`'s `POST_ACTION` Stealth buff on the launch turn

#### Scenario: Formatter displays After Action label for POST_ACTION effects
- **WHEN** the ability formatter formats an ability augmented with `Shadow Shard` (`timing: 'POST_ACTION'`)
- **THEN** the generated effect clause renders with trigger label `After Action` (e.g., `After Action: Grants Stealth to self (1 turn)`)
