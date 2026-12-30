---
id: attributes-and-stats
title: "Attributes & Combat Stats"
category: guide
order: 7
tags: [stats, force, finesse, focus, evasion, resolve, armor, ward, speed, move]
related_entries: [squad-and-dais, combat-and-ap, positioning-and-tactics, xp-and-ascension]
unlock_condition: default
summary: "How Force, Finesse, and Focus shape your Wayfarers' combat stats—and what EVA, RES, ARM, WRD, MOV, and SPD do in battle."
---

# Attributes & Combat Stats

> *"Strength turns a blow aside, quickness wins the opening step, and clarity steadies the mind—every star you follow leaves its mark on how you fight."*
> — Master Astrologer Valen

## The Three Core Attributes

Every Novice starts at `0` in **Force**, **Finesse**, and **Focus**. Each time a Wayfarer [Ascends](06_xp_and_ascension.md) along a discipline, they permanently gain `+1` to that attribute—along with `+5 Max HP` from gaining a level:

```text
  Force   --> +1 ARM | Physical dmg & wall-slam
  Finesse --> +1 EVA, +1 SPD, +1 MOV/3 | Physical hit
  Focus   --> +1 RES, +1 WRD | Spell hit & damage
  Level   --> +5 Max HP (any discipline)
```

* **Force (Crimson Star):** Fuels physical durability and impact. Every point adds `+1 Armor` and boosts the damage of most physical strikes and knockback wall-slams. Heavy martial classes also use Force for their attack rolls.
* **Finesse (Emerald Star):** Fuels tempo, mobility, and precision. Every point adds `+1 Evasion` and `+1 Speed`, and every `3` points grants `+1 Move` (`4` hexes at `3`, `5` at `6`, `6` at `9`). Finesse also adds to the hit roll of most physical attacks—and to damage on agile rogue kits.
* **Focus (Violet Star):** Fuels arcane mastery and mental fortitude. Every point adds `+1 Resolve` and `+1 Ward`, and boosts both the hit roll and damage of magical spells and curses.
* **Wayfarer Attunements:** Ascending onto an off-node waypoint lets you pick a permanent bonus directly to combat stats—such as *Bastion* (`HP`/`ARM`), *Stride* (`EVA`/`SPD`), *Ward* (`RES`/`WRD`), or *Zenith* across all six.

## What Each Combat Stat Does

On **The Staging Dais** and the **Combat HUD**, every Wayfarer card shows the same derived combat stats (including equipped passive bonuses) so you can read a fighter at a glance—while **Force**, **Finesse**, **Focus**, and XP progress live in the **Constellation Drawer** and **Share Trail Experience** screen:

* **HP (Health):** Stamina remaining before a Wayfarer **Yields** (`0 HP`). Starts at `12` and grows by `+5` every Level.
* **AP (Action Points):** Normally `3 AP` per turn (reduced to `2 AP` if **Staggered**), spent on **Move** (`1 AP`) and abilities (`1–3 AP`). See [Combat & AP](04_combat_and_ap.md).
* **EVA (Evasion):** Target number (`10 + Finesse`) that incoming **physical** `d20` attack rolls must meet or beat for a full hit.
* **RES (Resolve):** Target number (`10 + Focus`) that incoming **magical** `d20` spell and curse rolls must meet or beat.
* **ARM (Armor):** Flat reduction subtracted from every incoming **Physical** hit (minimum `1` damage if the attack connects; does not reduce fall or Poison/Burn damage).
* **WRD (Ward):** Flat reduction subtracted from every incoming **Magical** hit (minimum `1` damage if the attack connects).
* **MOV (Move):** Hexes traversed per `1 AP` spent on **Move** (starts at `3`; stepping up `+1` elevation costs `2`, and `+2` costs `3`).
* **SPD (Speed):** How quickly a Wayfarer's **Initiative** (`0–100`) fills each tick (starts at `10`). Higher Speed means acting earlier and taking turns more often.

## How Attacks Use These Stats

When you target a contender, the game checks **accuracy** first, then **damage**:

1. **Attack Roll:** Roll `1d20 + ability's attribute + modifiers` against the target's **EVA** (physical) or **RES** (magical).
2. **Determine Outcome:** Compare the roll total against the target's defense (see Hit Outcomes below).
3. **Damage & Mitigation:** Roll the ability's damage dice + attribute bonus, then subtract target **ARM** (physical) or **WRD** (magical). Hover any target while aiming to preview exact hit odds and expected damage!

### Hit Outcomes

* **Critical Hit** (`20` or expanded crit range): Maximum dice + normal roll + modifiers.
* **Solid Hit** (meet or beat defense): Full damage after Armor or Ward (minimum `1`).
* **Graze** (miss by `1–5`): Half damage after Armor or Ward (minimum `1`).
* **Miss** (miss by `6+`, or natural `1`): `0` damage.
