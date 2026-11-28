# Proposal

## Why

Six open combat and HUD bugs in `docs/plans/ACTIVE.md` (`B.3`, `B.4`, `B.16`, `B.20`, `B.21`, `B.22`) degrade tactical clarity, stealth gameplay integrity, and combat log readability during Tournament Bouts. Clearing the entire bug queue in one cohesive patch release resolves stale SVG halos, leaky enemy stealth rendering, clipped status tooltips, Dragoon AoE friendly-fire inconsistencies, and cramped or raw-enum Combat Log output before moving on to larger UX and Tier 5 class work.

**Target Version:** `v0.27.1` (Patch bump from `0.27.0` per Semantic Versioning — strictly bug fixes and visual/UX refinements to existing combat mechanics and HUD components, with no new progression tiers or breaking public APIs).

## What Changes

- **B.3 — Single Non-Filtered Active Turn Halo (`HexGridSvg`):** Replace per-unit conditional `filter="url(#tile-glow-amber)"` active ellipses with a single dedicated, movable layered-stroke halo bound strictly to `state.activeUnitId`, eliminating Chromium/Blink SVG filter dirty-rect ghosting where multiple prior actors retain golden halos.
- **B.4 — Hostile Stealth Concealment & Move Bump-Detection:**
  - Visually hide hostile `ENEMY` units with active `STEALTH` on the hex battlefield (no sprite, pedestal, HP bar, nameplate, status bubble, active halo, or turn-start floating text), while keeping player-faction stealthed units translucent (`0.52` opacity).
  - Keep veiled enemy entries visible in the Initiative Ribbon without leaking their position on hover or click-to-pan, suppress battlefield hover/pin inspection on hidden hexes, auto-unpin units that enter hostile stealth, conceal hidden enemies from AoE Target Preview lists, and obscure hex coordinates in `MOVE` Combat Log entries for stealthed enemies (e.g. *"shifted unseen"*).
  - Allow movement pathfinding to treat opposing `STEALTH` hexes as selectable/pathable (preventing giveaway holes in reachable highlights), and add a pre-step occupancy guard in `executeMove` so attempting to step onto a secretly occupied hex pivots the mover to face them, breaks their `STEALTH` ("Spotted!"), halts movement on the prior hex without overlapping, and still spends 1 AP.
- **B.16 — Portal Trial Status Pill Tooltips Above Initiative Track:** Render rich condition/modifier hover tooltips for both left-HUD `UnitStatusCard` pills and battlefield `HexGridSvg` standee status bubbles through `document.body` portals at `z-index: 9999`, escaping stacking-context traps underneath `.arena-ribbon-dock` (`z-index: 15`) and `.testbed-top-bar` (`z-index: 20`).
- **B.20 — Standard Friendly-Fire Rules for Dragoon Multi-Target Abilities:** Remove hardcoded ally exclusions from `Dragon Dive` shockwave, `Wyrmflame Breath` cone, and `Piercing Thrust` rear-hex pierce across combat resolution, `Target Preview`, and AI scoring (still honoring explicit ally-exclusion passives/modifiers such as `Exclusion Matrix`). Surface `Piercing Thrust` rear-hex targets in `Target Preview` so players see ally friendly-fire warnings and AI avoids skewering teammates.
- **B.21 — Hardened Buff/Condition Tooltip Text Wrapping:** Harden `.effect-badge-tooltip` (and shared `.attack-roll-tooltip` summary containers) with explicit width clamping, `min-width: 0`, and `overflow-wrap` rules so multi-word buff and condition descriptions (such as `Stealth`'s *"Conceals the unit..."*) wrap cleanly without horizontal overflow in any viewport or flex context.
- **B.22 — Compact Attack Roll Outcome Chip & Unified Formatted Labels:** Remove the wide `[HIT]` / `[GRAZE]` / `[CRIT!]` / `[MISS]` badge from Combat Log attack card headers to reclaim horizontal space for actor and ability names. Fold outcome styling (semantic color tint + compact icon) directly into the attack roll chip (`16 vs DC 12`), display the unified human-readable outcome label (`Critical Hit`, `Solid Hit`, `Graze`, `Miss`) in `AttackRollTooltip` and hover fallbacks, and format `COLLATERAL_HIT` tooltip badges (`EffectBadgeTooltip`) through the same helper so raw enum values like `SOLID_HIT` never appear.

## Capabilities

### New Capabilities
<!-- None — all changes refine existing combat, class, and arena UX specifications. -->

### Modified Capabilities
- `tier-4-dragoon`: Update `Dragon Dive`, `Piercing Thrust`, and `Wyrmflame Breath` execution and targeting requirements so secondary splash/cone/pierce hits apply standard friendly-fire rules unless explicitly exempted by an ally-exclusion modifier.
- `combat-conditions`: Extend `STEALTH` enforcement with concealed-tile pathability and pre-step bump-reveal halting (consuming 1 AP without overlapping) when a mover steps into a secretly occupied stealthed hex.
- `arena-timeline-ux`: Update active halo rendering, hostile stealth battlefield/ribbon/log concealment, portal-elevated status tooltips (`UnitStatusCard` + standee bubbles), tooltip text wrapping guarantees, compact roll-chip outcome presentation on attack cards, and human-readable hit outcome labels across tooltips.

## Impact

- **Core Combat & Grid (`src/core/`):** `src/core/grid/arena.ts`, `src/core/combat/validator.ts`, `src/core/combat/resolver.ts`, `src/core/combat/effects/linePierceHandler.ts`, `src/core/combat/targetPreview.ts`, `src/core/combat/combatLogger.ts`, `src/core/combat/types.ts`, `src/core/ai/decisionEngine.ts`, `src/data/packages/dragoon.ts`.
- **Combat UI & Styles (`src/ui/combat/`):** `src/ui/combat/HexGridSvg.tsx`, `src/ui/combat/CombatArena.tsx`, `src/ui/combat/CombatArena.css`, `src/ui/combat/InitiativeRibbon.tsx`, `src/ui/combat/InitiativeRibbon.css`, `src/ui/combat/UnitStatusCard.tsx`, `src/ui/combat/CombatLogPanel.tsx`, `src/ui/combat/AttackRollTooltip.tsx`, `src/ui/combat/EffectBadgeTooltip.tsx`, `src/ui/combat/useCombatSimulation.ts`, plus a small shared hit-outcome label formatter.
- **Tests & Docs:** Unit/integration tests for Dragoon mechanics, stealth movement/concealment, `HexGridSvg`, `UnitStatusCard`, `InitiativeRibbon`, and `CombatLogPanel`, plus `package.json` (`0.27.1`) and end-user `CHANGELOG.md`.
