# Design

## Context

See [proposal.md](./proposal.md) for motivation and scope (`v0.27.1` clearing `B.3`, `B.4`, `B.16`, `B.20`, `B.21`, `B.22`). All six fixes span pure headless logic in `src/core/` (pathfinding, Dragoon AoE/pierce resolution, target preview, AI scoring, combat logging) and React/SVG/CSS presentation in `src/ui/combat/` (hex arena rendering, initiative ribbon, portal tooltips, and combat log cards).

## Goals / Non-Goals

**Goals:**
- Eliminate SVG filter ghosting on the active unit turn halo (`B.3`).
- Deliver complete, leak-free hostile `STEALTH` concealment across the hex grid, movement pathing/bump-reveal, hover/pin inspection, target preview, initiative ribbon, floating text, and combat log (`B.4`).
- Ensure every Trial status/condition hover tooltip renders above `.arena-ribbon-dock` and `.testbed-top-bar` (`B.16`).
- Align all three Dragoon multi-target abilities (`Dragon Dive`, `Wyrmflame Breath`, `Piercing Thrust`) with standard AoE friendly-fire rules across resolver, Target Preview, and AI scoring (`B.20`).
- Guarantee multi-line wrapping inside Combat Log effect/condition tooltips (`B.21`).
- Reclaim Combat Log attack header space by folding hit outcome indicators into the roll chip and unifying formatted hit outcome labels across tooltips (`B.22`).

**Non-Goals:**
- Full fog-of-war line-of-sight shading across unexplored tiles (concealment is strictly scoped to hostile `STEALTH` units).
- Redesigning character card stat layouts (`UX.27`) or Shard UI (`UX.28`).
- Changing `STEALTH` combat math (Advantage, front-arc range 1 detection, Break-on-damage/Burn rules remain unchanged).

## Decisions

### 1. B.3 — Single Dedicated Non-Filtered Active Turn Halo
- **Decision:** Remove the per-unit conditional `<ellipse filter="url(#tile-glow-amber)" className="unit-active-halo" />` inside each unit's `<g key={unitId}>`. Instead, render a single dedicated `<g className="active-actor-halo-layer" transform="translate(x, y)">` positioned beneath the active visible unit's pedestal (or rendered once for the active visible unit) using layered non-filtered SVG ellipses (outer soft translucent amber glow stroke + crisp `#fbbf24` inner ring, and matching layered circles for vector fallback).
- **Rationale:** Chromium/Blink caches the outer `<svg className="arena-hex-svg">` because of its CSS `filter: drop-shadow(...)`, and unmounting a `<filter>`-attached SVG child inside a stationary `<g>` triggers dirty-rect paint ghosting where prior actors retain golden halos. Using a single movable layer without SVG `<filter>` makes stale halos structurally impossible while preserving visual warmth.
- **Alternative Considered:** Removing `filter: drop-shadow` from `.arena-hex-svg` alone. Rejected because SVG `<filter>` ghosting can still occur on `<g>` repaints in Blink, and losing the outer drop shadow flattens the arena depth.

### 2. B.4 — Hostile Stealth Concealment & Concealed-Tile Pathing
- **Decision:** Centralize visibility checks via a pure UI helper `isUnitConcealedFromPlayer(cu: CombatUnit): boolean` (`cu.faction === 'ENEMY' && cu.activeConditions.some((c) => c.type === 'STEALTH')`).
  - **Hex Grid & Floating Text:** Skip rendering concealed enemy units in `HexGridSvg` (entire `<g>` omitted), suppress active turn halo and turn-start/turn-end floating text at concealed enemy coordinates in `useCombatSimulation.ts`.
  - **Hover / Pin / Ribbon:** Ignore concealed enemy units when resolving `hoveredUnitCu`, `effectiveHoveredUnitCu`, and `highlightedUnitId` in `CombatArena.tsx`; add an effect clearing `pinnedUnitId` if the pinned unit becomes concealed; render veiled styling (`.chip-stealthed`) on `InitiativeRibbon` chips for concealed enemies while suppressing `onHoverUnit` board highlighting and `onPinUnit` pinning/camera-panning.
  - **Target Preview:** In `computeTargetPreview`, accept/derive viewer concealment (when the active actor is `'PLAYER'`, omit concealed `'ENEMY'` units from `splashUnits` and avoid revealing their name on ground-targeted AoE hover while keeping the hex targetable so area spells still hit and break stealth on resolution).
  - **Combat Log Moves:** Add optional `concealed?: boolean` to `CombatLogMetadata` for `MOVE` entries. In `executeMove`, set `concealed: true` when an `'ENEMY'` unit moves while holding `STEALTH`. In `combatLogger.logMove` and `CombatLogPanel`, render concealed moves as `"shifted unseen"` (omitting `(q, r)` coordinates).
  - **Pathfinding & Bump-Reveal:** Extend `MovementOptions` in `src/core/grid/arena.ts` with `passableOccupiedUnitIds?: ReadonlySet<string>` (derived by a small helper `getConcealedOpposingUnitIds(state, actorUnitId)` returning living opposing units holding `STEALTH`). Pass this option in `canMove`, `executeMove`, `useCombatSimulation` (`reachableCoords` + `movePreview`), and AI movement lookups so concealed units never carve out giveaway unwalkable holes. In `executeMove`'s step loop, **before** stepping onto `nextStep`, check `state.arena.getUnitAt(nextStep)`: if occupied by an opposing `STEALTH` unit, pivot `cu.facing` toward `nextStep`, purge their `STEALTH`, emit the standard `DETECTION` ("Spotted!") log entry, set `interrupted = true`, halt at `currentCoord` (no overlap), and spend 1 AP as normal.
- **Rationale:** Covers every surface where a stealthed enemy's exact coordinate could leak while guaranteeing single-occupancy grid invariants even when starting adjacent or moving while `BLINDED`.
- **Alternative Considered:** Keeping occupied stealthed hexes unwalkable in pathfinding. Rejected because it creates a visible hole in the cyan reachable hex overlay that immediately gives away the enemy's position.

### 3. B.16 — Portal Condition Tooltips Above Arena Overlays
- **Decision:** Create a reusable `PortalConditionTooltip` (or extend `ConditionBadgeItem` and `StandeeStatusBubble` with a shared portal-hover component modeled directly on `EffectBadgeTooltip.tsx`) that renders `<ConditionTooltipContent />` via `createPortal(..., document.body)` at `position: fixed; z-index: 9999; pointer-events: none;`, computing viewport-clamped coordinates from the hovered pill or standee bubble's `getBoundingClientRect()`. Preserve non-browser (SSR/Vitest `renderToStaticMarkup`) inline fallback rendering so static HTML tests continue to assert tooltip markup cleanly.
- **Rationale:** Both `.combat-status-overlay` (`z-index: 10`) and `.arena-hex-svg` (stacking context at `z-index: auto`) sit below `.arena-ribbon-dock` (`z-index: 15`) and `.testbed-top-bar` (`z-index: 20`). Raising `combat-status-overlay`'s z-index alone would NOT fix `StandeeStatusBubble`'s `<foreignObject>` inside the SVG, whereas portaling fixes both surfaces plus viewport edge clipping in one consistent pattern already established by `AttackRollTooltip` and `EffectBadgeTooltip`.

### 4. B.20 — Standard Friendly-Fire Rules for Dragoon Multi-Target Skills
- **Decision:**
  - In `src/core/combat/resolver.ts` (`executeAbility` splash/cone loop), change `(vaultEffect || isCone || excludeFriendlyAoE)` to `excludeFriendlyAoE`.
  - In `src/core/combat/targetPreview.ts`, change `(isAerialVault || isCone || excludeAllies)` to `excludeAllies`, and add a `LINE_PIERCE` preview block computing the rear hex (`getHexNeighbor(targetCoord, getDirectionBetween(effectiveOrigin, targetCoord))`) and appending any living visible unit (hostile or friendly, unless `excludeAllies`) to `splashUnits` with `isAlly`.
  - In `src/core/combat/effects/linePierceHandler.ts`, replace the hardcoded faction skip with `hasFriendlyAoEExclusion(actorCu) && isFriendlyUnit(actorCu, secondaryTarget)`.
  - In `src/core/ai/decisionEngine.ts`, verify `SINGLE_TARGET` ability scoring (`Dragon Dive`, `Piercing Thrust`) also subtracts the standard friendly-fire penalty (`alliedSplashCount * 25.0` when `!excludeAllies`) from `metrics.splashUnits` so enemy Dragoons respect allied safety just like `HEX` AoE casters do.
  - Update `WYRMFLAME_BREATH` and `PIERCING_THRUST` flavor copy in `src/data/packages/dragoon.ts` so descriptions don't falsely imply allies are safe.
- **Rationale:** Matches every other damaging AoE in the game (`Arcane Blast`, `Siege Barrage`, etc.), keeps `Exclusion Matrix` composable, and gives both players (`Target Preview`) and AI (`decisionEngine`) accurate friendly-fire visibility.

### 5. B.21 — Hardened Multi-Line Tooltip Wrapping
- **Decision:** Audit and harden `.attack-roll-tooltip` and `.effect-badge-tooltip` in `src/ui/combat/CombatArena.css`:
  - Remove `white-space: nowrap` from `.attack-roll-tooltip` (or confine `nowrap` strictly to `.rich-tooltip-header`, `.comp-label`, and `.rich-tooltip-net` where single-line alignment is desired), set explicit `width: max-content; max-width: min(280px, calc(100vw - 24px));` on `.effect-badge-tooltip.portal-floating`, and set `min-width: 0; max-width: 100%; white-space: normal; overflow-wrap: break-word; word-break: break-word;` on `.attack-roll-formula-summary` and `.effect-badge-tooltip .comp-val`.
  - Also clamp `EffectBadgeTooltip` vertical positioning conservatively so taller multi-line tooltips stay inside the viewport.
- **Rationale:** Eliminates any cascade or flex-item intrinsic `min-width: auto` path where long buff/condition summaries (like `Stealth`, `Henosis`, `Mortal Ebb`, or `Blinded`) can expand past `280px` or overflow horizontally.

### 6. B.22 — Unified Hit Outcome Formatter & Compact Roll Chip in Combat Log
- **Decision:** Add a small shared formatter `formatHitOutcome(outcome?: string)` (in `src/ui/combat/hitOutcomeFormat.ts` or exported from `CombatLogPanel.tsx`) returning:
  - `label`: `'Critical Hit'` | `'Solid Hit'` | `'Graze'` | `'Miss'`
  - `icon`: `'★'` (or `'💥'`/`'✦'`) for Crit, `'✓'` for Solid Hit, `'≈'` (or `'◐'`) for Graze, `'✕'` for Miss
  - `toneClass`: `'roll-outcome-crit'` | `'roll-outcome-hit'` | `'roll-outcome-graze'` | `'roll-outcome-miss'`
  - **Main Attack Cards (`CombatLogPanel.tsx`):** Remove `<span className="log-outcome-badge ...">` from `.log-card-header`. Apply `toneClass` and prepend `icon` to `.log-roll-chip` (`<icon> <totalScore> vs DC <dc>`). Pass `hitOutcome` to `AttackRollTooltip` so its header displays the formatted outcome pill (`Critical Hit`, `Solid Hit`, `Graze`, `Miss`) alongside `Attack Roll`, and keep `Net: +N` cleanly in the formula summary / header. When an entry has no `d20` roll or no breakdown, keep a clean `title` fallback with the formatted outcome label.
  - **Collateral Pills (`presentEffectOutcome`):** Replace `tooltipBadge: outcome.hitOutcome` with `tooltipBadge: outcome.hitOutcome ? formatHitOutcome(outcome.hitOutcome).label : undefined`.
- **Rationale:** Reclaims ~55px of horizontal space on every `325px`-wide Attack card header, aligns outcome wording across Dice Tray, Attack Roll Tooltips, and Collateral Effect Pills, and removes raw enum strings like `SOLID_HIT`.

## Risks / Trade-offs

- **[Risk] Existing UI tests assert `.log-outcome-badge` or `outcome-hit` / `SOLID_HIT` in `CombatLogPanel.test.ts` →** Mitigation: Update `CombatLogPanel.test.ts` assertions deliberately to verify the new roll-chip outcome classes, `AttackRollTooltip` formatted outcome labels, and formatted `COLLATERAL_HIT` badges, while verifying no raw `SOLID_HIT` / `CRITICAL_HIT` strings appear in rendered HTML.
- **[Risk] Dragoon friendly fire changes existing unit tests (`dragoonMechanics.test.ts`) and could impact enemy Dragoon AI win-rate if AI dives into allies →** Mitigation: Update `dragoonMechanics.test.ts` with explicit friendly-fire test cases and include `alliedSplashCount` penalty in `decisionEngine.ts` `SINGLE_TARGET` scoring.
- **[Risk] Standee portal tooltip positioning under SVG zoom/pan →** Mitigation: Compute screen-space coordinates directly from `getBoundingClientRect()` on the hovered `<g className="standee-status-bubble">` element (which the browser already transforms through the SVG `viewBox` zoom/pan), clamping within viewport bounds.
- **[Risk] Concealed enemy `MOVE` log entries could confuse automated diagnostic exports or unit filters →** Mitigation: Keep `actorUnitId`, `affectedUnitIds`, and `metadata.coord` intact in internal state/diagnostics if needed, while setting `metadata.concealed: true` and obfuscating the player-facing `message` and `CombatLogPanel` card text.
