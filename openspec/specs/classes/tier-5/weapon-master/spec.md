# classes/tier-5/weapon-master Specification

## Purpose

Defines the Tier 5 Weapon Master (`#06`, `3 Fighter, 1 Rogue, 1 Mage`) class package—the Living Pyramid's first tri-hybrid class—including its distance-adaptive halberd signature (`Bill-Hook & Cleave`), exposing side-dagger (`Feinting Dirk`), ally/self arcane weapon temper (`Aether Temper`), cross-turn distinct-weapon cycling passive (`Fluid Arsenal`), HUD indicators, and campaign/AI integration.

## Requirements

### Requirement: Tier 5 Weapon Master Class Package Registration
The package registry SHALL expose `WEAPON_MASTER_PACKAGE` under canonical class ID `'weapon-master'` (`shortCode: 'WPM'`, `aiProfile: 'BRAWLER'`) with `Bill-Hook & Cleave` as Signature, `Feinting Dirk` and `Aether Temper` as Domain abilities, `Fluid Arsenal` as innate Passive, a valid `defaultResonantLoadout`, distinct `badgePalette`, and `hasPixelTokens: true` backed by exact-case male and female `06_human` rotation sprites on disk.

#### Scenario: Resolving Weapon Master package and derived Level 5 vitals
- **WHEN** a Level 5 unit unlocks `'weapon-master'` (`fighter: 3, rogue: 1, mage: 1`) and equips it as active class
- **THEN** derived base vitals evaluate to `37 HP`, `3 AP`, `Speed 11`, `Move 3`, `Evasion 11`, `Resolve 11`, `Armor 3`, and `Ward 1`
- **THEN** its core loadout resolves `[Bill-Hook & Cleave, Feinting Dirk, Aether Temper]` and innate passive `Fluid Arsenal`
- **THEN** `validateUnitLoadout` passes for its `defaultResonantLoadout` (`shield_bash`, `throw_dart`, `momentum`) and token rendering resolves the gendered `06_human/<gender>/rotations/*.png` pixel sprites

### Requirement: Bill-Hook & Cleave Signature Ability
The `Bill-Hook & Cleave` signature ability (`1 AP`, `FIGHTER`, Range `2`, `SINGLE_TARGET`, `+Force vs Evasion`, `PHYSICAL`) SHALL deal `1d6 + Force` physical damage, trigger an unscaled `1d4` `CLEAVE` against an adjacent frontal enemy when executed at distance `1`, and trigger `PULL 1` on `HIT_OR_CRIT` when executed at distance `2` or greater.

#### Scenario: Close-range halberd strike cleaves an adjacent frontal foe
- **WHEN** a Weapon Master executes `Bill-Hook & Cleave` against an enemy at distance `1` with another enemy in the adjacent frontal arc and scores a Solid Hit
- **THEN** the primary target takes `1d6 + Force` physical damage and the adjacent frontal foe takes unscaled `1d4` collateral cleave damage
- **THEN** `PULL 1` does not trigger at distance `1`

#### Scenario: Reach halberd strike hooks a distant target into melee
- **WHEN** a Weapon Master executes `Bill-Hook & Cleave` against an enemy at distance `2` (or `3` with range augmentation) and scores a Solid Hit or Critical Hit
- **THEN** the target takes `1d6 + Force` physical damage and is pulled `1` hex toward the Weapon Master (unless immune to displacement or blocked)
- **THEN** `CLEAVE` does not trigger at distance `2+`

### Requirement: Feinting Dirk Domain Ability
The `Feinting Dirk` domain ability (`1 AP`, `ROGUE`, Range `2`, `SINGLE_TARGET`, `+Finesse vs Evasion`, `PHYSICAL`) SHALL deal `1d4 + Force` physical damage and inflict `EXPOSED` for `1` turn on Solid Hit or Critical Hit (`HIT_OR_CRIT`).

#### Scenario: Feinting Dirk exposes target for follow-up Advantage
- **WHEN** a Weapon Master scores a Solid Hit or Critical Hit with `Feinting Dirk` against an enemy within Range `2`
- **THEN** the target suffers `1d4 + Force` physical damage and receives `EXPOSED` for `1` turn

#### Scenario: Feinting Dirk graze or miss does not apply Exposed
- **WHEN** `Feinting Dirk` resolves as a `GRAZE` or `MISS`
- **THEN** `EXPOSED` is not applied to the target

### Requirement: Aether Temper Domain Ability
The `Aether Temper` domain ability (`1 AP`, `MAGE`, Range `2`, `ALLY`, `damageType: 'NONE'`, `oncePerTurn: true`) SHALL target self or an allied unit within Range `2` and prime a consumable `AbilityModifier` on that target converting their next `PHYSICAL` attack to `MAGICAL` damage vs `RESOLVE` with `+1` damage die step (`diceStep: 1`), preserving their original attack and damage attributes and expiring at the recipient's turn end.

#### Scenario: Tempering self converts Bill-Hook & Cleave into a Resolve-targeting arcane strike
- **WHEN** a Weapon Master casts `Aether Temper` on self and then executes `Bill-Hook & Cleave` (`1d6 + Force`, `PHYSICAL`, `+Force vs Evasion`)
- **THEN** `Bill-Hook & Cleave` resolves as `1d8 + Force` `MAGICAL` damage using `+Force vs Resolve`, consumes `Aether Temper`, and cannot be cast again by the Weapon Master until their next turn

#### Scenario: Tempering an ally persists until the ally acts or ends their turn
- **WHEN** a Weapon Master casts `Aether Temper` on an adjacent physical ally (e.g. a Warrior with `Focus 0`) and ends the Weapon Master's turn
- **THEN** `Aether Temper` remains active on the ally across the Weapon Master's turn end
- **THEN** on the ally's turn, their next `PHYSICAL` attack (such as `Power Strike`) upgrades from `2d6 + Force` to `2d8 + Force` `MAGICAL` vs `RESOLVE` while still rolling with the ally's martial `attackModifierAttribute` (`finesse`), or expires unused when the ally ends their turn

### Requirement: Fluid Arsenal Innate Passive
The `Fluid Arsenal` innate passive SHALL persist a 3-weapon cycle of distinct attack abilities across turns, advancing on `GRAZE`, `SOLID_HIT`, or `CRITICAL_HIT`: step 2 grants `+1 Attack Roll` and `+1` damage, step 3 grants `+2 Attack Roll` and `+2` damage and pops `Tempo Surge` (`+25` Initiative, `+1 Armor`, `+1 Ward` for `1` turn) before resetting to `0/3`, repeats break the cycle, and misses or non-attacks preserve it.

#### Scenario: Connecting with three distinct attack abilities across turns pops Tempo Surge
- **WHEN** a Weapon Master connects (`Graze+`) with `Bill-Hook & Cleave` on Turn 1 (`1/3`), casts `Aether Temper` (`1/3` preserved), connects with `Feinting Dirk` (`2/3`, receiving `+1 Attack Roll` and `+1` damage), and connects with a Resonant attack such as `Shield Bash` on Turn 2 (`3/3`, receiving `+2 Attack Roll` and `+2` damage)
- **THEN** upon connecting the 3rd distinct attack, `Tempo Surge` triggers immediately—granting `+25` Initiative, `+1 Armor` and `+1 Ward` for `1` turn, and emitting a `TEMPO SURGE!` floater—and the cycle resets to `0/3`

#### Scenario: Repeating an attack already in the cycle hard-breaks cadence
- **WHEN** a Weapon Master at `2/3` (`[Bill-Hook & Cleave, Feinting Dirk]`) executes `Bill-Hook & Cleave` again
- **THEN** the repeated attack receives `+0 Attack Roll` and `+0` flat damage from `Fluid Arsenal`
- **THEN** the cycle resets to `1/3` (`[Bill-Hook & Cleave]`) if the repeated attack connects (`Graze+`), or resets to `0/3` (`[]`) if it misses

#### Scenario: Missing with a new attack or using non-attack actions preserves progress
- **WHEN** a Weapon Master at `2/3` (`[Bill-Hook & Cleave, Feinting Dirk]`) executes `Move`, casts `Aether Temper`, or swings a 3rd distinct attack (`Shield Bash`) that resolves as a `MISS`
- **THEN** the `Shield Bash` roll still benefits from the `+2 Attack Roll` step-3 bonus during its check, and on `MISS` the cycle remains at `2/3` (`[Bill-Hook & Cleave, Feinting Dirk]`) without resetting

### Requirement: Weapon Master Combat HUD Cycle Indicators
The combat HUD SHALL display active `Fluid Arsenal` cycle progress (`Arsenal 1/3`, `Arsenal 2/3`) on unit status badges, standee bubbles, and passive chips with hover tooltips naming the tracked attacks and next-step payoff, include `Fluid Arsenal` in Attack Roll breakdowns, and warn in target previews when a selected attack would break the active cycle.

#### Scenario: HUD surfaces tracked weapons and repeat-break preview clearly
- **WHEN** a Weapon Master holds `2/3` progress (`[Bill-Hook & Cleave, Feinting Dirk]`)
- **THEN** unit status surfaces display `Arsenal 2/3` with a hover tooltip listing `Bill-Hook & Cleave, Feinting Dirk` and the upcoming `+2 Atk, +2 Dmg + Tempo Surge` payoff
- **THEN** previewing `Shield Bash` shows `+2 Fluid Arsenal (3/3)` in the Attack Roll breakdown, while previewing `Bill-Hook & Cleave` flags that repeating it will break the cycle
