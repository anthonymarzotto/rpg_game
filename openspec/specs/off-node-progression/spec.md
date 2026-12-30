# Off-Node Progression Specification

## Purpose
Establishes the progression, calculation, and visual mechanics for the 39 off-node coordinates in the 100-class lattice, awarding Harmonization Stat Surges, a choice between Domain Skill Drafts and Ability Overclocks, Luminous Waypoints on the star chart, and Wayfarer Hero Titles.

## Requirements

### Requirement: Wayfarer Attunements & Choice Milestone
When a unit advances to an off-node coordinate, the system SHALL present a two-step modal for selecting a Wayfarer Attunement (`Bastion`, `Stride`, `Ward`, or `Zenith` at any tri-hybrid off-node where `fighter > 0 && rogue > 0 && mage > 0`) and a Milestone Specialization (tier-gated Domain Skill Unlock or Astral Augment Shard, max 2 shards per slot 0..4), recording provenance in `milestoneSelections[coordKey]` and auto-unsocketing incompatible shards on ability swaps.

#### Scenario: Selecting a Wayfarer Attunement on off-node level-up
- **WHEN** a Level 1 Warrior `(1, 0, 0)` advances with Rogue XP to Level 2 `(1, 1, 0)` and the player selects *Wayfarer's Stride*
- **THEN** their derived vitals gain +2 Evasion and +2 Speed on top of standard attribute scaling, and the modal proceeds to Milestone Specialization

#### Scenario: Storing milestone selection provenance on progression record
- **WHEN** a player completes Step 1 and Step 2 of the Off-Node Choice Modal for coordinate `(1, 1, 0)` with *Wayfarer's Stride* and *Starlight Lens*
- **THEN** the unit's `progression.milestoneSelections['1,1,0']` records `{ attunementId: 'wayfarer_stride', reward: { type: 'SHARD', shardId: 'starlight_lens' } }`

#### Scenario: Tri-centroid Wayfarer's Zenith option
- **WHEN** a unit advances into any off-node coordinate with `fighter > 0 && rogue > 0 && mage > 0` (such as `(1, 1, 1)` at Level 3 or `(2, 1, 1)` at Level 4)
- **THEN** the attunement selection includes *Wayfarer's Zenith*, granting +4 Max HP and +1 to all secondary defenses upon selection

#### Scenario: Unlocking an eligible tier-gated domain skill in step 2
- **WHEN** a Level 2 hero completes Step 1 with Rogue advancement and chooses Domain Skill Unlock
- **THEN** the system presents all unlearned Rogue domain abilities of Tier <= 2 (excluding Tier 3+), and adds the selected skill to the hero's permanent wildcard pool and milestone selection record

#### Scenario: Earning and socketing an Astral Augment Shard to an ability slot
- **WHEN** a player completes Step 1 and chooses the Astral Augment Shard option
- **THEN** the player selects an augment shard, adding it to the hero's loadout inventory, which can be socketed into any compatible ability slot (0..4, max 2 shards per slot)

#### Scenario: Swapping an ability in an augmented slot preserves socketed shards
- **WHEN** an ability slot holding an *Astral Reach* shard has its equipped ability changed in Camp to another compatible ability (with `range >= 1` and non-cone)
- **THEN** the socketed shard remains bound to that slot and dynamically applies its +1 Range modifier to the newly equipped ability

#### Scenario: Swapping an ability in an augmented slot auto-unsockets incompatible shards
- **WHEN** an ability slot holding both *Shadow Shard* (universal) and *Keen Shard* (requires damaging attack) has its equipped ability changed from `Sneak Attack` to `Lead the Charge` (`SELF` non-damaging aura)
- **THEN** *Shadow Shard* remains socketed in that slot and applies to `Lead the Charge`
- **THEN** *Keen Shard* is automatically unsocketed from that slot and returned to the unit's unassigned shard inventory

### Requirement: Luminous Waypoint Constellation Integration
The Constellation Star Chart SHALL calculate and render illuminated **Starlight Waypoints** at the exact barycentric coordinates for off-node points along triangle facet edges. When unlocked, the constellation laser path SHALL route through the waypoint.

The Star Chart and Node Scanner HUD SHALL provide two levels of inspection for Starlight Waypoints:
1. **Floating Hover Scanner**: Hovering over any visible waypoint SHALL display a compact, minimal 3-line readout containing Node Title & Tier (`★ Waypoint (F,R,M) Tier T`), Harmonization attributes, and status (`★ Milestone Attuned` or `✦ Next Waypoint • +1 <Archetype>`). It SHALL NOT display wrapped multi-line titles or wrapped option lists.
2. **Interactive Waypoint Pinning**: Clicking any visible waypoint SHALL select the waypoint, pin its visual marker with an active diamond halo, and populate the bottom persistent Inspector panel with its milestone details.

#### Scenario: Routing constellation laser line through an off-node waypoint
- **WHEN** a unit with an unlocked path `Warrior (1, 0, 0)` $\rightarrow$ `(1, 1, 0)` $\rightarrow$ `Cavalier (2, 1, 0)` is inspected in the Constellation
- **THEN** the glowing laser polyline connects from the Warrior star node, through the (1,1,0) Starlight Waypoint, to the Cavalier star node

#### Scenario: Hovering over a Starlight Waypoint
- **WHEN** a player hovers over an off-node waypoint on the constellation
- **THEN** the Node Scanner HUD displays a compact 3-line card with single-line Title/Tier, Harmonization requirements, and single-line status without multi-line wrapping or an option list

#### Scenario: Clicking a waypoint pins it for bottom panel inspection
- **WHEN** a player clicks a waypoint on the Constellation Star Chart
- **THEN** the waypoint is marked as selected on the chart and the bottom persistent Inspector panel updates to display that waypoint's milestone details

### Requirement: Wayfarer Hero Titles
The progression system SHALL compute a dynamic "Wayfarer Rank" based on the total number of off-node milestones the hero has achieved. The hero's active title SHALL append their Wayfarer rank (e.g. `Warrior • Wayfarer I` through `Wayfarer VI`) on Camp cards and combat status frames.

#### Scenario: Computing hero title with off-node rank
- **WHEN** a hero with an active Warrior class reaches Level 2 at `(1, 1, 0)` (1 off-node milestone)
- **THEN** their display title updates to `Warrior • Wayfarer I`

### Requirement: Declarative Astral Augment Shard Compatibility & Strict Validation
Every registered `AstralAugmentShard` SHALL declare a category (`'POWER' | 'GEOMETRY' | 'AFFLICTION' | 'SUPPORT'`) and structural ability compatibility criteria evaluated deterministically against the slot's base `Ability`, returning a boolean and concise incompatibility reason, and loadout validation SHALL reject shards socketed into empty or incompatible slots without silent legacy shims.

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
- **WHEN** shard compatibility evaluates `Beckoning Shard` against `Spark` (`range: 3`) and `Sneak Attack` (`range: 1`)
- **THEN** `Beckoning Shard` evaluates as compatible with `Spark` and incompatible with `Sneak Attack` (`Requires ranged hostile target (range 2+)`)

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
Every registered `AstralAugmentShard` SHALL belong to `'POWER'`, `'GEOMETRY'`, `'AFFLICTION'`, or `'SUPPORT'`. Step 2 of the Off-Node Choice Modal SHALL render five category filter tabs (`All`, `Power`, `Geometry`, `Affliction`, `Support`) with live counts, A–Z ordering, shard icon/category/description/compatibility badges, `+1 AP` cost badges where applicable, and disabled `OWNED` states for already-earned shards, without a text search bar or live fit counter.

#### Scenario: Filtering shards by category tab and verifying alphabetical order
- **WHEN** a player opens Step 2 of the Off-Node Choice Modal and switches to the `Affliction` tab or `All` tab
- **THEN** `Affliction` renders all 13 affliction shards including `Knockout Shard` in strict alphabetical order
- **THEN** `All` renders all 38 shards in strict alphabetical order

#### Scenario: Already-owned shard is disabled in alphabetical place
- **WHEN** a hero who already owns `Astral Reach` opens the Astral Augment Shard tab of the Off-Node Choice Modal
- **THEN** `Astral Reach` remains in its alphabetical position between `Arcing Shard` and `Beckoning Shard`
- **THEN** `Astral Reach` displays an `OWNED` badge, is disabled, and clicking it does not select it or enable confirmation

#### Scenario: Shard card displays compatibility requirement and +1 AP cost badge
- **WHEN** the player views `Breath Shard` in the Off-Node Choice Modal
- **THEN** the card displays its `GEOMETRY` badge, a `+1 AP` cost badge, its compatibility label (`Single-Target Attack`), and its cone conversion description

### Requirement: Intent-Driven Shard Compatibility and Domain-Boundary Enforcement
Astral Augment Shard compatibility evaluation SHALL determine whether an ability is hostile from an explicit declarative intent contract (`'HOSTILE' | 'FRIENDLY' | 'SELF'`, declared explicitly on non-damaging ground-targeted `HEX` abilities and defaulting safely to non-hostile for unannotated non-damaging `HEX` abilities) and SHALL determine whether an ability supports hostile target infusions from centralized effect metadata capabilities rather than hard-coded effect-type exclusions.

Automatic pruning of incompatible or empty-slot socketed shards SHALL be enforced at the campaign domain boundary (`updateCampUnitLoadout`) on every loadout update before strict loadout validation, returning any removed shards to the unit's unassigned shard inventory.

Combat loadout resolution (`resolveUnitLoadout`) SHALL defensively skip any socketed shard that fails compatibility evaluation against the slot's base ability so legacy or externally modified saves containing incompatible shards never apply illegal modifiers during combat.

#### Scenario: Unannotated friendly ground-targeted AoE rejects hostile infusion shards
- **WHEN** shard compatibility evaluates `Venom Shard` or `Supernova Flare` against a non-damaging ground-targeted `HEX` AoE ability with `intent: 'FRIENDLY'` (or omitted `intent`)
- **THEN** both shards evaluate as incompatible rather than treating every non-teleport `HEX` AoE as hostile

#### Scenario: Campaign loadout transition auto-prunes incompatible shards regardless of caller
- **WHEN** `updateCampUnitLoadout` is called directly to switch a hero's active class, change a wildcard ability, or update a wildcard passive on a unit whose loadout contains an incompatible shard
- **THEN** incompatible shards are automatically pruned back into the unit's unassigned shard inventory before validation
- **THEN** compatible shards remain socketed and the transition succeeds without throwing

#### Scenario: Combat loadout resolution skips incompatible shards from legacy saves
- **WHEN** `resolveUnitLoadout` hydrates combat abilities for a hero loaded from a legacy save that has `Aether Shard` socketed on `Minor Ward` (`ALLY`, `damageType: 'NONE'`) alongside `Shadow Shard` (`ANY`)
- **THEN** `Aether Shard` is skipped and `Minor Ward` retains `damageType: 'NONE'` and `defenseTarget: 'NONE'`
- **THEN** `Shadow Shard` still applies cleanly to `Minor Ward`

### Requirement: Knockout Shard and Multi-Strike Shard Compatibility
The Astral Augment Shard catalog SHALL include `'knockout_shard'` (`Knockout Shard`, category `'AFFLICTION'`, compatibility `'MELEE_SINGLE_TARGET'`) appending `STAGGERED` (`durationTurns: 1`, `applyOn: 'CRIT_ONLY'`). `evaluateShardCompatibility` SHALL reject `Breath Shard` (cone conversion) on multi-strike abilities (`strikeCount > 1`) with a clear incompatibility reason.

#### Scenario: Knockout Shard triggers Staggered exclusively on Critical Hits
- **WHEN** `Knockout Shard` is socketed onto a melee single-target attack such as `Strike` or `Body Blow`
- **THEN** `evaluateShardCompatibility` returns `compatible: true`
- **THEN** scoring a `CRITICAL_HIT` applies `STAGGERED` (`1` turn), while a `SOLID_HIT`, `GRAZE`, or `MISS` does not apply `STAGGERED`

#### Scenario: Breath Shard is rejected on multi-strike abilities
- **WHEN** `evaluateShardCompatibility` evaluates `Breath Shard` against `Flurry of Blows` (`strikeCount: 3`)
- **THEN** validation returns `compatible: false` with a reason stating cone conversion is incompatible with multi-strike abilities
