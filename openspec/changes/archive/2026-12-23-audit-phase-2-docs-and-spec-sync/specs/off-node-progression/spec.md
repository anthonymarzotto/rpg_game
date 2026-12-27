# Spec Delta

## MODIFIED Requirements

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
