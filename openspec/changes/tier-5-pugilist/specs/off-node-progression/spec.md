# off-node-progression Specification Delta

## ADDED Requirements

### Requirement: Knockout Shard and Multi-Strike Shard Compatibility
The Astral Augment Shard catalog SHALL include `'knockout_shard'` (`Knockout Shard`, category `'AFFLICTION'`, compatibility `'MELEE_SINGLE_TARGET'`) appending `STAGGERED` (`durationTurns: 1`, `applyOn: 'CRIT_ONLY'`). `evaluateShardCompatibility` SHALL reject `Breath Shard` (cone conversion) on multi-strike abilities (`strikeCount > 1`) with a clear incompatibility reason.

#### Scenario: Knockout Shard triggers Staggered exclusively on Critical Hits
- **WHEN** `Knockout Shard` is socketed onto a melee single-target attack such as `Strike` or `Body Blow`
- **THEN** `evaluateShardCompatibility` returns `compatible: true`
- **THEN** scoring a `CRITICAL_HIT` applies `STAGGERED` (`1` turn), while a `SOLID_HIT`, `GRAZE`, or `MISS` does not apply `STAGGERED`

#### Scenario: Breath Shard is rejected on multi-strike abilities
- **WHEN** `evaluateShardCompatibility` evaluates `Breath Shard` against `Flurry of Blows` (`strikeCount: 3`)
- **THEN** validation returns `compatible: false` with a reason stating cone conversion is incompatible with multi-strike abilities

## MODIFIED Requirements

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
