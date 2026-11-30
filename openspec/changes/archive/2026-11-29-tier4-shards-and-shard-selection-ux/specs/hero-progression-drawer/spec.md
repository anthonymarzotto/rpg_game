# Spec Delta: Hero Progression Drawer

## MODIFIED Requirements

### Requirement: Combat Manifest Ability Archetype Presentation
The Hero Progression Drawer SHALL render standard archetype discipline badges (`FORCE`, `FINESSE`, `FOCUS`) on class core abilities and resonant wildcard abilities in the Combat Manifest, and SHALL present every ability across the Combat Manifest, Class Inspector, Waypoint Inspector, and Off-Node Domain Skill Draft modal using the unified Hybrid Ability Description layout (thematic flavor sentence, scannable Stat Strip pills, and generated human-readable Effect Clauses).

When Astral Augment Shards are socketed into an ability slot in the Combat Manifest, the slot card SHALL immediately reflect the modified stats and any appended shard effects in the Stat Strip pills and Effect Clauses, highlighted in Shard provenance styling.

#### Scenario: Core abilities display archetype tags in Combat Manifest
- **WHEN** a player inspects any hero in the progression drawer
- **THEN** each core class ability card in the Combat Manifest displays an archetype badge (`FORCE`, `FINESSE`, or `FOCUS`) matching its declared discipline tag

#### Scenario: Visual consistency across core and wildcard ability mini cards
- **WHEN** viewing the Combat Manifest section of the progression drawer
- **THEN** core class abilities and resonant wildcard abilities utilize matching font, styling, and color coding for discipline badges, flavor text, Stat Strip pills, and Effect Clauses

#### Scenario: Socketing an Astral Augment Shard dynamically updates and highlights Combat Manifest ability stats
- **WHEN** a player sockets an Astral Augment Shard (such as *Breath Shard*, *Starlight Lens*, or *Venom Shard*) into a core or wildcard ability slot in the Combat Manifest
- **THEN** the ability card's Stat Strip pills, cost badges, and Effect Clauses immediately update to display the augmented values (e.g., upgraded die tier, `+1 AP` cost, cone area, or appended Poison effect) highlighted in Shard provenance color

### Requirement: Shard Compatibility Feedback & Automatic Unsocketing
When rendering the Astral Augment Shard socketing control for an ability slot in the Hero Progression Drawer Combat Manifest, the drawer SHALL provide a custom shard picker popover triggered from the slot when the slot has fewer than 2 shards and unassigned earned shards exist. The popover SHALL evaluate every unassigned earned shard against the base ability currently occupying that slot and display:
- Compatible shards listed first, sorted alphabetically (A–Z), as selectable rows showing icon, name, category badge, optional `+1 AP` badge, and full shard description.
- Incompatible shards listed below compatible shards, sorted alphabetically (A–Z), as disabled dimmed rows displaying icon, name, category badge, full description, and a concise incompatibility reason (e.g., `Requires damaging attack`, `Requires hostile AoE ability`, `Requires melee single-target attack`) so players understand why they cannot be socketed into that slot.
- Dismissing the popover via clicking outside, pressing `Escape`, or selecting a compatible shard SHALL close the popover cleanly.

When the player changes a hero's active class or swaps/clears a wildcard ability in the Hero Progression Drawer, the drawer SHALL automatically unsocket any shard that is incompatible with the newly occupying ability in that slot (or left on an empty wildcard slot) before committing the updated loadout, returning those shards to the hero's unassigned shard inventory while keeping compatible shards socketed.

#### Scenario: Incompatible earned shards appear disabled with reason in slot dropdown
- **WHEN** a hero who owns `Starlight Lens` (requires damaging attack), `Shadow Shard` (universal), and `Purifying Shard` (ally or self) opens the shard picker popover for `Smoke Veil` (`SELF`, `damageType: 'NONE'`)
- **THEN** `Purifying Shard` and `Shadow Shard` appear first in alphabetical order as enabled selectable rows with their category badges and descriptions
- **THEN** `Starlight Lens` appears below them as a disabled row displaying its incompatibility reason

#### Scenario: Selecting a compatible shard in the popover sockets it and closes the popover
- **WHEN** the player clicks an enabled shard row inside the custom shard picker popover for slot 0
- **THEN** the shard is socketed into slot 0, the ability card updates immediately with Shard provenance styling, and the popover closes

#### Scenario: Switching active class auto-unsockets incompatible shards and keeps compatible ones
- **WHEN** a hero with `Shadow Shard` and `Starlight Lens` socketed in core slot 0 (`Sneak Attack`) switches active class to `Knight` (putting `Lead the Charge`, a `SELF` non-damaging aura, in slot 0)
- **THEN** `Starlight Lens` is automatically removed from slot 0 and becomes available in the unassigned shard inventory
- **THEN** `Shadow Shard` remains socketed in slot 0 and augments `Lead the Charge`
- **THEN** the loadout update succeeds without validation error
