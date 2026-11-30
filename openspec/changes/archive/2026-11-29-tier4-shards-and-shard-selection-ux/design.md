# Design

## Context

See `proposal.md` for motivation and scope. Structurally, Astral Augment Shards are defined in `src/core/progression/harmonization.ts`, evaluated through `src/core/combat/modifiers.ts` (`getEffectiveAbility`), executed through `src/core/combat/resolver.ts` and `src/core/combat/effects/`, formatted by `src/core/combat/abilityFormatter.ts`, and surfaced in Camp via `src/ui/camp/OffNodeChoiceModal.tsx` (forging) and `src/ui/camp/HeroProgressionDrawer.tsx` (socketing).

Several small combat-pipeline extensions are required so the new Tier 4 shards compose cleanly onto arbitrary compatible abilities without regressing existing class abilities (`Cleave`, `Reckless Cleave`, `Piercing Thrust`, `Distributive Proof`, `Wyrmflame Breath`).

## Goals / Non-Goals

**Goals:**
- Enforce clean shard governance (non-signature, non-passive, 1-turn duration cap, no strict-dominance combos) across the 37-shard catalog.
- Extend declarative modifiers and effect handlers with minimal, reusable fields (`coneTemplate`, `range`, `lowGroundMitigation`, `stripDamageModifierAttribute`, `unscaled`, flat `DISTRIBUTIVE_PROOF` options) so shard effects compose cleanly without special-casing shard IDs in combat resolution.
- Reorganize shards into 4 balanced categories (`POWER`, `GEOMETRY`, `AFFLICTION`, `SUPPORT`) with human-readable compatibility labels shared across UI surfaces.
- Deliver UX.28 across both Camp shard UIs (`OffNodeChoiceModal` tabbed forge + `HeroProgressionDrawer` custom popover picker) while keeping the UI lightweight and scannable.
- Cleanly invalidate pre-v0.28.0 saves via `SAVE_VERSION = 4`.

**Non-Goals:**
- Backwards-compatible migration shims for removed shard IDs in legacy saves.
- Text search input or live equipped-loadout compatibility counter inside `OffNodeChoiceModal`.
- Turning `SHRAPNEL_RUBBLE`, `AERIAL_VAULT`, `DELAYED_BOMBARDMENT`, `CHARMED`, `HENOSIS`, `ALLY_REFRACTION`, or passive traits into shards.

## Decisions

### 1. Declarative Modifier & Effect Extensions (`modifiers.ts`, `ability.ts`, `attackRoll.ts`)
- **Cone Conversion (`Breath Shard`)**:
  - Extend `AbilityModifierPatches.overrides` with `range?: number`, `coneTemplate?: boolean`, and `lowGroundMitigation?: number`, and add `'coneTemplate'` / `'lowGroundMitigation'` to `ModifiableAbilityProperty`.
  - Extend `EffectPatch` with `stripDamageModifierAttribute?: boolean`. When true, `getEffectiveAbility` removes `modifierAttribute` from patched `DAMAGE` effects and records a `'damageProfile'` attribution (e.g., `Unscaled Dice`).
  - `Breath Shard` declares `deltas: { apCost: 1 }`, `overrides: { coneTemplate: true, targetType: 'HEX', range: 2 }`, and `effectPatches: { stripDamageModifierAttribute: true }`. Because `resolver.ts` already uses `primaryDamageEffect.damageProfile` as the default cone splash profile when `splashDamageProfile` is absent, stripping `modifierAttribute` on `DAMAGE` makes both primary and secondary cone hexes roll identical unscaled dice damage automatically.
  - Also ensure `abilityFormatter.ts` highlights the `Cone 2` reach pill in `'SHARD'` tier when `'coneTemplate'` or `'range'` or `'targetType'` has a shard attribution, and renders a clean clause for `lowGroundMitigation`.
  - *Alternative considered*: Giving `Breath Shard` 0 extra AP and dealing `1` flat damage on extra hexes. Rejected in favor of `+1 AP` + unscaled dice to stay consistent with `Cleave` / `Skewer` unscaled dice philosophy and exercise the `+1 AP` tradeoff budget.

- **Unscaled Collateral Damage (`Cleave Shard` & `Skewer Shard`)**:
  - Add optional `unscaled?: boolean` to `AbilityEffect` in `src/core/types/ability.ts`.
  - In `cleaveHandler.ts`: when `effect.unscaled` is true, build a cloned damage effect stripping `modifierAttribute` from the ability's primary `DAMAGE` profile (preserving dice count/sides and any `flatDamage`) before calling `resolveDamage`. Warrior's `Cleave` and Berserker's `Reckless Cleave` omit `unscaled`, so they remain 100% unchanged.
  - In `linePierceHandler.ts`: honor `effect.damageProfile` when provided and strip `modifierAttribute` when `effect.unscaled` is true; also derive `damageType` from `ability.damageType === 'MAGICAL' ? 'MAGICAL' : 'PHYSICAL'` and `sourceLabel` from `effect.sourceName ?? 'Piercing Thrust'` so `Skewer Shard` works naturally on both physical and magical single-target attacks while Dragoon's `Piercing Thrust` remains `1d4 + FRC` physical.
  - `Skewer Shard` appends `{ type: 'LINE_PIERCE', damageProfile: { count: 1, sides: 4 }, unscaled: true, applyOn: 'HIT_OR_CRIT' }`.

- **Scaled `DISTRIBUTIVE_PROOF` (`Fractal Shard`)**:
  - Add optional `isolatedFlatDamage?: number` and `clusteredFlatDamage?: number` to `AbilityEffect` (or reuse `flatDamage` for isolated and `magnitude` for clustered — explicit optional fields `isolatedFlatDamage` / `clusteredFlatDamage` are much clearer and avoid overloading `flatDamage` which `getEffectiveAbility` patches on `DAMAGE` effects!).
  - In `resolver.ts`:
    - When `distributiveMode === 'ISOLATED'`: if `distributiveEffect.isolatedFlatDamage` is set, add it to the primary damage roll's flat bonus (via `damageResult` / extra flat bonus) and only apply `EXPOSED` when `distributiveEffect.conditionType` is declared (Arcanist's `Distributive Proof` declares `conditionType: 'EXPOSED'`; `Fractal Shard` omits `conditionType` so it grants only `+2` flat damage!).
    - When `distributiveMode === 'CLUSTERED'`: if `distributiveEffect.clusteredFlatDamage` is set, resolve a flat-damage splash (`flatDamage: 1`, no dice) against adjacent living hostile units (matching `effectiveAbility.damageType`).
  - In `abilityFormatter.ts`: branch `DISTRIBUTIVE_PROOF` formatting cleanly when `isolatedFlatDamage` / `clusteredFlatDamage` are present so `Fractal Shard` renders `Isolated (0 adj. allies): +2 bonus damage. Clustered (1+ adj. allies): splashes 1 damage to adjacent foes`.

- **1-Tier Low-Ground Mitigation (`Arcing Shard`)**:
  - Add optional `lowGroundMitigation?: number` on `Ability` and `AbilityModifierPatches.overrides`.
  - In `attackRoll.ts` (`calculateElevationAttackModifier`): when `!ignoresPenalty && (ability.lowGroundMitigation ?? 0) >= 1`:
    - `elevationDelta === -1` -> `{ ...base, description: 'Low Ground Mitigated' }` (`0` penalty)
    - `elevationDelta <= -2` -> `{ ...base, rollPenalty: 2, description: 'Low Ground Mitigated (-2)' }` (no Disadvantage)
  - Note: Does not bypass melee vertical reach limits (`|dh| >= 2`) since `Arcing Shard` is restricted to `RANGED_CONTESTED_ATTACK` (`range >= 2`, non-cone).

### 2. Shard Categories & Compatibility Presets (`harmonization.ts`)
- **4 Categories**: `export type AstralShardCategory = 'POWER' | 'GEOMETRY' | 'AFFLICTION' | 'SUPPORT'`.
  - Move `impact_shard` from `INFUSION` to `GEOMETRY`.
  - Split remaining `INFUSION` shards cleanly into `AFFLICTION` (hostile conditions, debuffs, facing, CTB delay) and `SUPPORT` (self/ally buffs, Cleanse, Tempo, Shadow).
- **New Compatibility Presets**:
  - `CONTESTED_ATTACK` (`adaptive_shard`): `ability.defenseTarget !== 'NONE'` (`"Requires contested attack"`).
  - `RANGED_CONTESTED_ATTACK` (`arcing_shard`): `ability.defenseTarget !== 'NONE' && ability.range >= 2 && !isCone` (`"Requires ranged contested attack (range 2+)"`).
  - `HOSTILE_RANGED` (`beckoning_shard`): `isHostile && deliversTargetEffects && ability.range >= 2` (`"Requires ranged hostile target (range 2+)"`).
  - `FRIENDLY_OR_SELF` (`purifying_shard`, `tempo_shard`): `ability.targetType === 'ALLY' || ability.targetType === 'SELF'` (`"Requires ally or self ability"`).
- **Shared Compatibility Labels**: Export a `SHARD_COMPATIBILITY_LABELS: Record<ShardCompatibilityPreset, string>` map from `harmonization.ts` (e.g., `SINGLE_TARGET_ATTACK -> 'Single-Target Attack'`, `FRIENDLY_OR_SELF -> 'Ally or Self'`) so `OffNodeChoiceModal` displays concise, consistent fit badges without hardcoding switch logic in React.
- **Alphabetical Ordering Helper**: Export `ALL_ASTRAL_SHARDS_SORTED` (or sort deterministically via `localeCompare` in `harmonization.ts`) so both UIs share identical A–Z ordering.

### 3. UX.28 UI Architecture
- **`OffNodeChoiceModal.tsx`**:
  - Add local state `shardCategoryTab: 'ALL' | AstralShardCategory` defaulting to `'ALL'`.
  - Derive `ownedShardIds = new Set(hero.loadout.earnedShards ?? [])`.
  - Render 5 compact category filter pills (`All (37)`, `Power (9)`, `Geometry (10)`, `Affliction (12)`, `Support (6)`) above the shard grid.
  - Filter by active tab and sort A–Z. Owned shards remain in alphabetical position with `disabled={isOwned}`, muted styling, and an `OWNED` badge; clicking cannot select them (and if switching tabs while a shard is selected, preserve selection or clear if desired—preserving selection across tabs lets users browse freely before confirming).
  - Render category badge, optional `+1 AP` cost pill (detected via `(shard.modifier.deltas?.apCost ?? 0) > 0`), and compatibility badge on every card.
- **`HeroProgressionDrawer.tsx` Custom Shard Picker Popover**:
  - Track `openShardPickerSlot: number | null` in drawer state (reset when `hero.id` changes or drawer closes).
  - Replace the `<select className="socket-select">` in `renderSlotSockets(slotIdx)` with a trigger button (`◇ Socket Shard (N avail)`) + anchored popover panel (`position: absolute` relative to `.slot-sockets-container`, with `z-index` above sibling cards and `max-height` scrollable list).
  - Partition unassigned shards into `compatible` (sorted A–Z) followed by `incompatible` (sorted A–Z). Each row renders icon, name, category badge, optional `+1 AP` badge, full description, and (when incompatible) the lock icon + incompatibility reason.
  - Dismiss on outside click (`mousedown` listener on document), `Escape` key, or clicking a compatible shard row (which sockets it and closes the popover).
  - Keep accessible `role="listbox"` / `aria-expanded` and clear `data-testid` attributes (`open-shard-picker-${slotIdx}`, `shard-picker-popover-${slotIdx}`, `shard-picker-option-${slotIdx}-${sid}`) for clean automated testing.

### 4. Save Schema Invalidation (`src/core/storage/types.ts`)
- Bump `SAVE_VERSION` from `3` to `4`. Existing strict validation in `saveManager.ts` and `exportImport.ts` automatically invalidates version `3` saves and marks slots as clearable.

## Risks / Trade-offs

- **[Risk] Existing unit tests reference removed shard IDs (`bastion_shard`, `bloodbound_shard`, `carapace_shard`, `anchorite_shard`, `repelling_shard`, `buckshot_shard`, `holdup_shard`) and `SAVE_VERSION = 3`** → **Mitigation**: Update all 7 impacted test files (`harmonization.test.ts`, `HeroProgressionDrawer.test.tsx`, `abilityFormatter.test.ts`, `modifiers.test.ts`, `resolution.test.ts`, `shieldBearerMechanics.test.ts`, `exportImport.test.ts`) to test the active 37-shard roster and `SAVE_VERSION = 4` (replacing `bloodbound_shard` test cases with `breath_shard` / `momentum_shard` / `starlight_lens`, and `bastion_shard` / `anchorite_shard` tests with `shadow_shard` / `purifying_shard` / `tempo_shard`).
- **[Risk] `Breath Shard` converting a `SINGLE_TARGET` attack to `HEX` + `coneTemplate: true` could interact subtly with range-2 validation, `targetPreview.ts`, or AI targeting** → **Mitigation**: Verify `validator.ts`, `targetPreview.ts`, and `resolver.ts` all evaluate `effectiveAbility.coneTemplate` and `effectiveAbility.targetType` (not the base ability) and add dedicated combat resolution + validation + preview tests for `Breath Shard` on both melee (`Power Strike`) and ranged (`Spark`) base abilities.
- **[Risk] Custom popover clipping inside scrollable `.drawer-right-col` / `.hero-drawer-content`** → **Mitigation**: Position popover cleanly with upward flip or generous container overflow handling (`max-height: 260px; overflow-y: auto`) so bottom slots (Resonant Ability II) remain reachable without clipping.

## Migration Plan

1. Bump `SAVE_VERSION` to `4` in `src/core/storage/types.ts`; legacy v3 browser IndexedDB saves are automatically flagged invalid and clearable in the Archives drawer on load.
2. Document the no-signature / no-passive shard rule in `docs/architecture/CLASS_PACKAGES.md` alongside the existing Signature Ability Exclusivity callout.
3. Update `package.json` to `0.28.0` and add an end-user-facing entry to `CHANGELOG.md`.
