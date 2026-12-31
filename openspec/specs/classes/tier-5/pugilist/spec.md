# classes/tier-5/pugilist Specification

## Purpose

Defines the Tier 5 Pugilist (`#04`, `3 Fighter, 2 Rogue, 0 Mage`) class package, including its multi-strike signature (`Flurry of Blows`), armor-cracking domain punch (`Body Blow`), walkable defensive footwork (`Bob & Weave`), consecutive-hit combo passive (`Infighter's Cadence`), and campaign/AI integration.

## Requirements

### Requirement: Tier 5 Pugilist Class Package Registration
The package registry SHALL expose `PUGILIST_PACKAGE` under canonical class ID `'pugilist'` (`shortCode: 'PUG'`, `aiProfile: 'BRAWLER'`) with `Flurry of Blows` as Signature, `Body Blow` and `Bob & Weave` as Domain abilities, `Infighter's Cadence` as innate Passive, a valid `defaultResonantLoadout`, distinct `badgePalette`, and `hasPixelTokens: true` backed by exact-case male and female `04_human` rotation sprites on disk.

#### Scenario: Resolving Pugilist package and derived Level 5 vitals
- **WHEN** a Level 5 unit unlocks `'pugilist'` (`fighter: 3, rogue: 2, mage: 0`) and equips it as active class
- **THEN** derived base vitals evaluate to `37 HP`, `3 AP`, `Speed 12`, `Move 3`, `Evasion 12`, `Resolve 10`, `Armor 3`, and `Ward 0`
- **THEN** its core loadout resolves `[Flurry of Blows, Body Blow, Bob & Weave]` and innate passive `Infighter's Cadence`
- **THEN** `validateUnitLoadout` passes for its `defaultResonantLoadout` and token rendering resolves the gendered `04_human/<gender>/rotations/*.png` pixel sprites

### Requirement: Flurry of Blows Signature Ability
The `Flurry of Blows` signature ability (`2 AP`, `FIGHTER`, Range `1`, `SINGLE_TARGET`, `+Finesse vs Evasion`, `PHYSICAL`) SHALL unleash `3` consecutive independent physical strikes (`strikeCount: 3`), each dealing `1d4 + Force` damage, stopping early if the target is defeated before all strikes resolve.

#### Scenario: Three consecutive strikes escalate Cadence and stagger the target
- **WHEN** a Pugilist executes `Flurry of Blows` against an adjacent living enemy
- **THEN** the engine resolves up to 3 sequential independent `1d4 + Force` physical attacks against that target
- **THEN** each Solid Hit or Critical Hit immediately increments `Infighter's Cadence` stacks for subsequent strikes in the same flurry and inflicts `STAGGERED` upon reaching 2 landed hits

#### Scenario: Early defeat stops remaining strikes
- **WHEN** the first or second strike of `Flurry of Blows` reduces the target to `0 HP`
- **THEN** no additional strikes are rolled against the defeated unit and the action concludes cleanly

### Requirement: Body Blow Domain Ability
The `Body Blow` domain ability (`1 AP`, `FIGHTER`, Range `1`, `SINGLE_TARGET`, `+Finesse vs Evasion`, `PHYSICAL`) SHALL deal `1d4 + Force` physical damage and apply a `-2 Armor` `STAT_MODIFIER` for `2` turns on Solid Hit or Critical Hit (`HIT_OR_CRIT`).

#### Scenario: Body Blow cracks armor and primes Cadence for Flurry of Blows
- **WHEN** a Pugilist scores a Solid Hit with `Body Blow` against a target with `Armor 3`
- **THEN** the target suffers `1d4 + Force` mitigated by `Armor 3`, receives `-2 Armor` for `2` turns, and builds `1` `Infighter's Cadence` stack for follow-up strikes this turn

#### Scenario: Body Blow armor shred is negated on Graze or Miss
- **WHEN** `Body Blow` resolves as a `GRAZE` or `MISS`
- **THEN** the `-2 Armor` modifier is not applied and no `Infighter's Cadence` stack is gained

### Requirement: Bob & Weave Domain Ability
The `Bob & Weave` domain ability (`1 AP`, `ROGUE`, Range `2`, `HEX`, `intent: 'SELF'`, `damageType: 'NONE'`, `oncePerTurn: true`) SHALL reposition the actor up to `2` walkable hexes via `WALKABLE_STEP` and grant a self `STAT_MODIFIER` of `+2 Armor` and `+1 Evasion` for `1` turn (`applyOn: 'ALWAYS'`).

#### Scenario: Bob & Weave closes into melee and raises guard
- **WHEN** a Pugilist executes `Bob & Weave` targeting an open reachable hex 2 walkable steps away
- **THEN** the Pugilist moves along a valid walkable path to that hex, gains `+2 Armor` and `+1 Evasion` for `1` turn, and cannot cast `Bob & Weave` again until their next turn

#### Scenario: Bob & Weave respects Rough Terrain, Bastion ZOC, and Blinded range clamp
- **WHEN** a Pugilist attempts `Bob & Weave` across `SHRAPNEL_RUBBLE` rough terrain, inside an enemy Shieldbearer's front Bastion ZOC, or while afflicted with `BLINDED`
- **THEN** rough terrain consumes `+2` movement cost per hex, Bastion ZOC halts entry traversal on the ZOC hex, and `BLINDED` clamps maximum reach to `1` hex

### Requirement: Infighter's Cadence Innate Passive
The `Infighter's Cadence` innate passive SHALL track Solid Hits and Critical Hits (excluding Grazes and Misses) scored by the bearer's melee physical attacks against each target within the current turn, granting `+2 Attack Roll` per landed hit up to `2` stacks (`+4` max) against that target and inflicting `STAGGERED` (`1` turn) upon reaching `2` landed hits.

#### Scenario: Escalating accuracy and Stagger on consecutive hits against the same target
- **WHEN** a unit with `Infighter's Cadence` lands a Solid Hit on Target A, then makes a second melee physical attack against Target A during the same turn
- **THEN** the second attack roll gains `+2 Attack Roll` from `Infighter's Cadence`
- **THEN** if the second attack also lands as a Solid Hit or Critical Hit, Target A receives `STAGGERED` (`1` turn) and any third melee physical attack against Target A that turn gains `+4 Attack Roll`

#### Scenario: Switching targets, Grazing, or ending turn does not carry stacks over
- **WHEN** a unit with `Infighter's Cadence` scores a Graze or Miss, switches to a different adjacent target Target B, or ends their turn
- **THEN** Grazes and Misses do not increment stacks, Target B starts at `0` stacks, and all accumulated per-turn hit stacks reset when the turn ends
