# Spec Delta: Off-Node Progression

## ADDED Requirements

### Requirement: Astral Augment Shard Governance & Duration Caps
Astral Augment Shards SHALL only be derived from generic tactical mechanics or non-signature class Domain abilities. Shards SHALL NEVER replicate or encapsulate Signature abilities or innate Class Passives so that active class identity and signature exclusivity remain distinct.

Every timed status condition, stat debuff, or buff applied by an Astral Augment Shard SHALL be capped at a maximum duration of `1 turn`, ensuring dedicated class abilities retain superior sustained control and damage-over-time value. Shards SHALL avoid strict-dominance duplicates where one shard unconditionally bundles another shard's full effect alongside additional effects without tradeoff.

#### Scenario: Timed shards enforce 1-turn duration cap
- **WHEN** the shard catalog is evaluated across all registered `AstralAugmentShard` definitions
- **THEN** every appended effect declaring `durationTurns` specifies a duration of `1` turn

#### Scenario: Signature and passive overlap shards are excluded from the catalog
- **WHEN** the shard catalog is queried by ID or enumerated in full
- **THEN** none of the removed signature, passive, or strict-dominance combo shards (`bastion_shard`, `bloodbound_shard`, `carapace_shard`, `anchorite_shard`, `repelling_shard`, `buckshot_shard`, `holdup_shard`) exist in the catalog

### Requirement: Categorized Off-Node Shard Forge Interface
Every registered `AstralAugmentShard` SHALL belong to one of four balanced categories: `'POWER'`, `'GEOMETRY'`, `'AFFLICTION'`, or `'SUPPORT'`.

When the player selects the Astral Augment Shard tab in Step 2 of the Off-Node Choice Modal, the modal SHALL present:
1. Five category filter tabs: `All`, `Power`, `Geometry`, `Affliction`, and `Support`, each displaying its shard count.
2. Alphabetical (A–Z) ordering by shard name within `All` and within every category tab.
3. For each shard card: its icon, name, category badge, concise description, a human-readable compatibility requirement badge (e.g., `Hostile Target`, `Single-Target Attack`, `Ally or Self`), and an explicit `+1 AP` cost badge when the shard increases ability AP cost.
4. Ownership protection: any shard already present in the hero's `earnedShards` inventory SHALL remain visible in its alphabetical position but SHALL be rendered disabled with an `OWNED` badge and cannot be selected again.

The modal SHALL NOT render a text search bar or a live equipped-loadout fit counter.

#### Scenario: Filtering shards by category tab and verifying alphabetical order
- **WHEN** a player opens Step 2 of the Off-Node Choice Modal and switches to the `Support` tab
- **THEN** only `SUPPORT` shards are rendered (`Aegis Shard`, `Flourish Shard`, `Purifying Shard`, `Shadow Shard`, `Tempo Shard`, `Warding Shard`) in strict alphabetical order
- **THEN** switching to `All` renders all 37 shards in strict alphabetical order

#### Scenario: Already-owned shard is disabled in alphabetical place
- **WHEN** a hero who already owns `Astral Reach` opens the Astral Augment Shard tab of the Off-Node Choice Modal
- **THEN** `Astral Reach` remains in its alphabetical position between `Arcing Shard` and `Beckoning Shard`
- **THEN** `Astral Reach` displays an `OWNED` badge, is disabled, and clicking it does not select it or enable confirmation

#### Scenario: Shard card displays compatibility requirement and +1 AP cost badge
- **WHEN** the player views `Breath Shard` in the Off-Node Choice Modal
- **THEN** the card displays its `GEOMETRY` badge, a `+1 AP` cost badge, its compatibility label (`Single-Target Attack`), and its cone conversion description

## MODIFIED Requirements

### Requirement: Declarative Astral Augment Shard Compatibility & Strict Validation
Every registered `AstralAugmentShard` SHALL declare a category (`'POWER' | 'GEOMETRY' | 'AFFLICTION' | 'SUPPORT'`) and structural ability compatibility criteria evaluated by a deterministic pure compatibility check against the base `Ability` occupying a loadout slot, returning both a boolean result and a concise human-readable incompatibility reason when ineligible:
- **Damage Scaling** (`starlight_lens`, `force_shard`, `keen_shard`, `momentum_shard`, `fury_shard`): requires a damaging attack (`damageType !== 'NONE'`).
- **Contested Attack** (`adaptive_shard`): requires a contested attack ability (`defenseTarget !== 'NONE'`).
- **Ranged Contested Attack** (`arcing_shard`): requires a non-cone contested attack with `range >= 2` (`defenseTarget !== 'NONE'`, `range >= 2`, no `coneTemplate`).
- **Arcane Conversion** (`aether_shard`): requires a physical damaging attack (`damageType === 'PHYSICAL'`).
- **Range Geometry** (`astral_reach`): requires a non-cone ability with `range >= 1`.
- **Hostile AoE Geometry** (`supernova_flare`): requires a non-cone hostile AoE ability (`aoeRadius >= 1` and hostile intent, excluding friendly `SELF` auras).
- **Hostile Infusions & Displacement** (`impact_shard`, `venom_shard`, `pyre_shard`, `static_shard`, `mire_shard`, `vanguard_shard`, `confrontation_shard`, `disorient_shard`, `glare_shard`, `marking_shard`, `hex_shard`, `toll_shard`, `concussion_shard`): requires a hostile-targeting ability whose effects deliver target-scoped effects (damaging attacks, single-target hostile utilities, hostile unit-targeting AoE utilities, and delayed bombardments; excludes `SELF`, `ALLY`, `TELEPORT`, and `SHRAPNEL_RUBBLE`).
- **Hostile Ranged Displacement** (`beckoning_shard`): requires a hostile-targeting ability delivering target-scoped effects with `range >= 2`.
- **Melee Geometry** (`cleave_shard`, `trample_shard`): requires a melee single-target damaging attack (`damageType !== 'NONE'`, `targetType === 'SINGLE_TARGET'`, `range === 1`, no `aoeRadius`, no `coneTemplate`).
- **Single-Target Attack Geometry & Formula** (`recoil_shard`, `skewer_shard`, `breath_shard`, `fractal_shard`): requires a single-target damaging attack (`damageType !== 'NONE'`, `targetType === 'SINGLE_TARGET'`, no `aoeRadius`, no `coneTemplate`), permitting both melee and ranged attacks.
- **Unit Swap** (`interchange_shard`): requires a single-unit ability (`targetType === 'SINGLE_TARGET'` or `targetType === 'ALLY'`, no `aoeRadius`, no `coneTemplate`).
- **Hit-Triggered Self-Buffs** (`aegis_shard`, `warding_shard`, `flourish_shard`): requires a damaging attack (`damageType !== 'NONE'`).
- **Friendly or Self Support** (`purifying_shard`, `tempo_shard`): requires a friendly or self-targeted ability (`targetType === 'ALLY'` or `targetType === 'SELF'`).
- **Universal Self-Buffs** (`shadow_shard`): compatible with any ability.

Loadout validation SHALL strictly reject any loadout containing a shard socketed into an empty slot or into a slot whose resolved base ability fails compatibility evaluation, returning a descriptive validation error without silent legacy fallback shims.

#### Scenario: Rejecting incompatible shard during loadout validation
- **WHEN** loadout validation evaluates a loadout with `Aether Shard` or `Venom Shard` socketed on `Minor Ward` (`ALLY`, `damageType: 'NONE'`) or `Supernova Flare` socketed on `Shadow Step` (`TELEPORT`)
- **THEN** validation fails (`valid: false`) with a reason describing the incompatibility

#### Scenario: Allowing Supernova Flare on damaging AoE attacks and hostile utility AoEs
- **WHEN** shard compatibility evaluates `Supernova Flare` against `Arcane Blast`, `Siege Barrage`, `Flash Powder`, and `Shrapnel Canister`
- **THEN** all four evaluate as compatible
- **WHEN** shard compatibility evaluates `Supernova Flare` against `Sneak Attack`, `Shadow Step`, `Wyrmflame Breath`, and `Lead the Charge`
- **THEN** all four evaluate as incompatible with descriptive reasons

#### Scenario: Allowing Recoil Shard on ranged single-target attacks while restricting Cleave and Trample to melee
- **WHEN** shard compatibility evaluates `Recoil Shard`, `Skewer Shard`, `Breath Shard`, `Fractal Shard`, `Cleave Shard`, and `Trample Shard` against `Sighting Bolt` (`range: 4`, `SINGLE_TARGET`, `PHYSICAL`)
- **THEN** `Recoil Shard`, `Skewer Shard`, `Breath Shard`, and `Fractal Shard` evaluate as compatible
- **THEN** `Cleave Shard` and `Trample Shard` evaluate as incompatible (`Requires melee single-target attack`)

#### Scenario: Evaluating friendly-or-self support shards and hostile ranged pull shard
- **WHEN** shard compatibility evaluates `Purifying Shard` and `Tempo Shard` against `Minor Ward` (`ALLY`), `Smoke Veil` (`SELF`), and `Spark` (`SINGLE_TARGET`, `MAGICAL`)
- **THEN** both evaluate as compatible with `Minor Ward` and `Smoke Veil`, and incompatible with `Spark`
- **WHEN** shard compatibility evaluates `Beckoning Shard` against `Spark` (`range: 2`) and `Sneak Attack` (`range: 1`)
- **THEN** `Beckoning Shard` evaluates as compatible with `Spark` and incompatible with `Sneak Attack` (`Requires ranged hostile target (range 2+)`)
