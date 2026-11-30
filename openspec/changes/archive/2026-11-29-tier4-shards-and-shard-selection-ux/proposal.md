# Proposal

## Why

None of the five Tier 4 classes shipped after Shield-bearer (Dragoon, Ballistician, Philanderer, Theurge, Arcanist) have corresponding Astral Augment Shards, while the existing 33-shard catalog accumulated signature/passive overlaps, 2-turn debuffs that rival dedicated class skills, and strict-dominance combo shards. At the same time, the shard selection UX (UX.28) dumps the entire growing catalog into a single unsorted scrolling grid in the Off-Node Milestone modal and uses a description-less native `<select>` dropdown for socketing in the Hero Progression Drawer.

## What Changes

- **Shard Governance & Catalog Cleanup (BREAKING)**:
  - Establish and document the canonical design rule that Astral Augment Shards are derived only from generic mechanics or non-signature Domain abilities — **never from Signature abilities or Class Passives** (recorded in `openspec/specs/off-node-progression/spec.md` and `docs/architecture/CLASS_PACKAGES.md`).
  - **BREAKING**: Remove 7 existing shards that duplicate signature/passive kits or strictly dominate base shards (`bastion_shard`, `bloodbound_shard`, `carapace_shard`, `anchorite_shard`, `repelling_shard`, `buckshot_shard`, `holdup_shard`) and bump `SAVE_VERSION` (`3 -> 4`) to cleanly invalidate legacy saves.
  - Standardize all timed shard durations to `1 turn` (`venom_shard`, `pyre_shard`, `hex_shard`, `toll_shard`, `concussion_shard`), narrow `concussion_shard` to `-2 Speed` (1t) so `mire_shard` owns `-1 Move` (1t), and make `cleave_shard` collateral hits roll unscaled dice damage (without attribute modifier) while leaving Warrior/Berserker class abilities unchanged.
- **Tier 4 (+ Tier 3 Gap) Shard Additions (+11 shards, 37 total)**:
  - **Power**: `adaptive_shard` (`LOWER_DEFENSE`), `arcing_shard` (1-tier low-ground penalty mitigation: `-2 -> 0` at `dh = -1`, `Disadvantage -> -2` at `dh <= -2`), `fractal_shard` (Isolated: `+2` flat damage; Clustered: `1` flat splash to adjacent foes).
  - **Geometry**: `beckoning_shard` (`PULL` 1 hex on `HOSTILE_RANGED`), `breath_shard` (`+1 AP` cost, converts single-target attack into a 4-hex forward cone at range 2 rolling unscaled dice damage), `skewer_shard` (`LINE_PIERCE` 1 hex behind target for unscaled `1d4` collateral damage).
  - **Affliction**: `disorient_shard` (`FORCE_FACING_AWAY` 180 deg turn), `glare_shard` (`-2 Attack Roll` 1t), `marking_shard` (`-2 Evasion` 1t).
  - **Support**: `purifying_shard` (`CLEANSE` on `FRIENDLY_OR_SELF`), `tempo_shard` (`+15` Initiative on `FRIENDLY_OR_SELF`).
- **UX.28 — Shard Selection & Socketing Interface**:
  - Reorganize all 37 shards into 4 balanced categories (`POWER`, `GEOMETRY`, `AFFLICTION`, `SUPPORT`), moving `impact_shard` into `GEOMETRY`.
  - Upgrade the Off-Node Milestone shard forge (`OffNodeChoiceModal`) with 5 category tabs (`All`, `Power`, `Geometry`, `Affliction`, `Support`), A–Z sorting within every tab, compatibility & `+1 AP` badges on cards, and disabled `OWNED` styling in alphabetical place for shards already in the hero's inventory (no search bar and no live kit-fit counter).
  - Replace the native `<select>` shard socketing dropdown in `HeroProgressionDrawer` with a custom shard picker popover showing unassigned earned shards sorted compatible-first then A–Z with category badges and full descriptions, and incompatible shards dimmed below with their incompatibility reason.
- **Version Bump Assessment**:
  - Target version: **`0.28.0`** (minor bump from `0.27.1`). This delivers substantial new gameplay content (11 new shards, `+1 AP` cone geometry conversion, new modifier primitives) and a major UX upgrade (UX.28 tabbed shard forge and custom socketing popover), alongside an intentional pre-1.0 save schema bump (`SAVE_VERSION` `3 -> 4`).

## Capabilities

### New Capabilities
*(None — all changes extend or refine existing capabilities.)*

### Modified Capabilities
- `off-node-progression`: Enforce no-signature/no-passive shard governance, update the shard catalog (37 shards, 4 categories, 1-turn duration cap, new compatibility presets), and specify the tabbed, A–Z sorted, owned-disabled Off-Node shard selection UI.
- `composable-abilities`: Support modifier-driven cone conversion (`coneTemplate` + `range` override + unscaled damage dice), unscaled collateral damage on `CLEAVE` and `LINE_PIERCE` shard effects, flat-bonus scaling options on `DISTRIBUTIVE_PROOF`, and `lowGroundMitigation` modifier attribution & formatting.
- `elevation-combat-modifiers`: Support 1-tier low-ground attack roll penalty mitigation (`dh = -1` `-2 -> 0`; `dh <= -2` `Disadvantage -> -2`) on abilities carrying `lowGroundMitigation`.
- `hero-progression-drawer`: Replace the native ability-slot shard `<select>` dropdown with a custom shard picker popover sorted compatible-first then A–Z with full descriptions and category badges.
- `campaign-persistence`: Bump `SAVE_VERSION` from `3` to `4` to invalidate pre-v0.28.0 saves that may reference removed shard IDs.

## Impact

- **Core Progression & Loadouts**: `src/core/progression/harmonization.ts`, `src/core/progression/harmonization.test.ts`, `src/core/units/loadout.ts`.
- **Combat Engine & Formatting**: `src/core/types/ability.ts`, `src/core/types/modifier.ts`, `src/core/combat/modifiers.ts`, `src/core/combat/attackRoll.ts`, `src/core/combat/resolver.ts`, `src/core/combat/effects/cleaveHandler.ts`, `src/core/combat/effects/linePierceHandler.ts`, `src/core/combat/abilityFormatter.ts`.
- **Persistence**: `src/core/storage/types.ts` (`SAVE_VERSION = 4`) and persistence tests.
- **Camp UI**: `src/ui/camp/OffNodeChoiceModal.{tsx,css,test.tsx}`, `src/ui/camp/HeroProgressionDrawer.{tsx,css,test.tsx}`.
- **Docs & Release**: `docs/architecture/CLASS_PACKAGES.md`, `docs/plans/ACTIVE.md`, `package.json`, `CHANGELOG.md`.
