# Design

## Context

See `proposal.md` for motivation and scope, and `specs/visual-dice-tumbler-tray/spec.md` for the observable requirements.

Today, `DiceTumblerTray` (`src/ui/combat/DiceTumblerTray.tsx` + `.css`) renders a 48px-tall Clash Duel header ribbon inside a `max-width: 480px` floating card (`padding-top: 56px`), displaying attacker (`SOUTHEAST`) and target (`SOUTHWEST`) 44px pixel sprites in bordered square frames flanking `⚔️`, above a 2-column polyhedral SVG dice area (`Attack Check (d20)` and `Damage Roll`). It already runs a 4-stage state machine (`STAGE1_TUMBLE` -> `STAGE1_SETTLE` -> `STAGE2_TUMBLE` -> `STAGE2_SETTLE` -> `COMPLETE`) driven by `DICE_TRAY_TIMINGS`, supports click/Space skip, and defers battlefield defeat removal via `useCombatSimulation.ts`.

Existing reusable assets already in the repo:
- All 19 implemented pixel classes (male & female) provide 8 directional 64x64 rotations via `resolvePixelRotationPath(unit, rotation)` in `src/ui/combat/tokenAssets.ts`, including `north-west` (3/4 back-left) and `south-east` (3/4 front-right).
- `CombatArena.tsx` already computes `bgConfig = resolveArenaBackground(activeEncounter.id, activeEncounter.background)` from `src/ui/combat/arenaBackground.ts`.
- `src/core/grid/arena.ts` and `src/core/grid/terrain.ts` expose `arena.getBiome()`, `arena.getTile(coord)`, `arena.getElevation(coord)`, and `resolveTileSurface(tile, biome)`.
- `src/ui/combat/terrainTextures.ts` exports `TERRAIN_SURFACE_STYLES` with curated 4-color top palettes (`elevTiers[0..2]`), cliff `wall` palettes, and bevel highlights for every terrain surface.

## Goals / Non-Goals

**Goals:**
- Replace the 48px header ribbon with a cinematic (~210px) over-the-shoulder 2.5D Shining Force diorama inside a ~540–560px card while keeping the 2-column dice section and interactive tooltips fully legible and unobstructed.
- Keep all perspective, elevation, terrain-palette, and attack-delivery decisions in a pure, deterministic, unit-testable helper (`src/ui/combat/clashDiorama.ts`) separated from React/CSS rendering.
- Achieve crisp pixel rendering and smooth 60fps puppet animations using pure CSS keyframes and inline SVG VFX (zero new image assets, zero external animation libraries, zero added wait time to `DICE_TRAY_TIMINGS`).
- Maintain full backwards compatibility when optional diorama props are omitted (e.g. unit tests rendering `DiceTumblerTray` with minimal props fall back gracefully to default meadow surface, flat elevation, `MELEE` delivery, and cosmic gradient sky).

**Non-Goals:**
- Multi-frame per-class sprite animations (`metadata.json` remains static single-frame 8-way rotations).
- Changes to `DICE_TRAY_TIMINGS`, combat resolution math, tooltip interaction behavior, click/Space dismissal, or tri-state `diceTrayMode`.
- Deferred polish extras tracked in `docs/plans/ACTIVE.md` (`I.9`: crit speed-lines/flash cut-ins, status/knockback callouts, multi-target AoE silhouettes).

## Decisions

### 1. Pure Diorama Layout & Classification Helper (`src/ui/combat/clashDiorama.ts`)
- **Decision**: Extract pure functions for:
  1. `resolveClashPerspective(attackerUnit, targetUnit)`: assigns foreground-right (`north-west`) and background-left (`south-east`) slots and reports `attackDirection: 'FG_TO_BG' | 'BG_TO_FG'`.
     - If `attacker.faction === 'PLAYER'` and `target.faction !== 'PLAYER'` -> Player in FG (`attacker`), Target in BG (`target`), direction `FG_TO_BG`.
     - If `target.faction === 'PLAYER'` and `attacker.faction !== 'PLAYER'` -> Player in FG (`target`), Enemy in BG (`attacker`), direction `BG_TO_FG`.
     - Otherwise (same-faction `CHARMED`, neutral-vs-enemy, or missing `Unit` objects) -> Attacker in FG, Target in BG, direction `FG_TO_BG`.
  2. `classifyAttackDelivery(ability)`: classifies an `Ability` into `'MELEE' | 'RANGED' | 'MAGIC'`:
     - `'MAGIC'` when `ability.damageType === 'MAGICAL'`.
     - `'MELEE'` when `ability.range <= 1` OR `ability.effects` includes a close-quarters gap-closer (`RUSH_CHARGE`, `AERIAL_VAULT`, `PENETRATE_STEP`, `TELEPORT`).
     - `'RANGED'` otherwise (`PHYSICAL` with `range >= 2`).
     - Defaults to `'MELEE'` when `ability` is omitted.
  3. `computeElevationOffsets(fgElevation, bgElevation)`: maps clamped relative elevation difference (`dh = clamp(fg - bg, -2, 2)`) into bounded vertical pixel offsets (e.g. `+/- 10px` per tier, capped at `+/- 18px`) and cliff-skirt height so raised platforms stay cleanly inside the 210px diorama viewport without clipping HUD banners or sprites.
  4. `resolvePlatformPalette(surface, elevation)`: pulls the matching elevation tier (`top`, `lip`, `wall`, `bevelHi`, `bevelLo`) from `TERRAIN_SURFACE_STYLES` so the ground pads visually echo the actual battlefield hexes.
- **Alternative Considered**: Computing perspective, VFX type, and terrain colors inline inside `DiceTumblerTray.tsx`. Rejected because keeping layout math pure makes every faction pairing, elevation delta, and delivery classification trivially unit-testable without DOM layout hacks.

### 2. Crisp Pixel Sprite Scaling & Over-the-Shoulder Composition
- **Decision**: Render the 64x64 pixel sprites with `image-rendering: pixelated` at clean pixel scales: foreground-right at `128x128` (exact 2x integer scale, anchored lower-right on its elliptical/beveled terrain platform) and background-left at `80x80`–`96x96` (upper-left on its platform). Use `resolvePixelRotationPath(unit, 'north-west')` for foreground-right and `resolvePixelRotationPath(unit, 'south-east')` for background-left.
- **Alternative Considered**: Rendering foreground at 3x (`192px`) and background at 1x (`64px`). Rejected because `192px` overwhelms a ~210px viewport and makes the 64x64 chibi pixel art look overly blocky next to sharp SVG dice and Cinzel typography, while `64px` background makes distant units harder to read.
- **Fallback**: When a slot has no `Unit` or `resolvePixelRotationPath` returns `null`, render a styled faction-colored emblem (`⚔️` / `🛡️`) centered on the platform just as the current tray does.

### 3. Two-Beat Choreography Mapped to Existing `RollStage` Values
- **Decision**: Drive all sprite motion and SVG VFX purely from the existing `stage`, `attackDirection`, `deliveryStyle`, and `hitOutcome` state without adding intermediate timer phases:
  - `STAGE1_TUMBLE`: Both sprites idle-bob subtly; attacker shows wind-up coil (`MELEE`/`RANGED`) or glowing cast sigil beneath their platform (`MAGIC`). No hit/miss outcome is revealed.
  - `STAGE1_SETTLE`:
    - On `MISS`: Attacker strikes/fires toward target; target performs a crisp sidestep/hop along its platform and a floating `MISS` callout appears above the target.
    - On `HIT` / `GRAZE` / `CRITICAL_HIT`: Attacker commits (`MELEE` dashes diagonally toward target; `RANGED` fires arrow/bolt streak along the diagonal; `MAGIC` pulses arcane energy toward target).
  - `STAGE2_TUMBLE`: Tension hold while damage dice tumble (`MELEE` poised at clash distance; `MAGIC` energy coalescing over target; `RANGED` follow-through). Target HP bar still shows `targetHpBefore`.
  - `STAGE2_SETTLE`: Delivery-matched SVG impact VFX bursts on the target (diagonal steel slash arc for `MELEE`, kinetic impact star for `RANGED`, radiant arcane burst for `MAGIC`), target flashes and recoils, the diorama stage shakes (stronger shake + golden flash tint on `CRITICAL_HIT`), target's classic HP bar transitions smoothly from `targetHpBefore` to `targetHpAfter`, a floating `-N` (or `CRIT -N!`) callout pops over the target, and if `targetHpAfter <= 0` the target dims and displays the yielded indicator (`🏳️`).
- **Alternative Considered**: Playing full impact VFX at `STAGE1_SETTLE` before damage dice roll. Rejected because splitting the strike impact from the HP bar drop by ~2.8 seconds breaks the visceral link between hit and damage.

### 4. Dual Classic HUD & Viewport Ergonomics
- **Decision**: Place compact Shining Force style HUD plates in opposite corners of the diorama:
  - Background-left combatant HUD at top-left (name, classic HP bar + `current/max`, and defense badge `EV`/`RES` when background is the target, or ability pill when background is the attacker).
  - Foreground-right combatant HUD at bottom-left or top-right (specifically: top-right for the active Ability Banner + attacker/defender badge, bottom-left for the foreground player's Name + classic HP bar + defense badge when defending), keeping clear sightlines over both sprites and the diagonal attack corridor.
  - Widen `.dice-tumbler-tray-card` from `480px` to `552px` (`width: 92%; max-width: 552px;`) and keep top-anchored overlay positioning with a responsive max-height safeguard so the dice area and upward hover tooltips remain fully visible on standard 1080p and 768p screens.

### 5. Context Plumbing Through `ActiveDiceRollState`
- **Decision**: Extend `ActiveDiceRollState` in `src/ui/combat/useCombatSimulation.ts` with optional fields populated at both player and hostile attack sites:
  - `attackerHp`, `attackerMaxHp`
  - `attackDelivery` (`'MELEE' | 'RANGED' | 'MAGIC'`)
  - `biome` (`TerrainBiome`)
  - `attackerSurface` / `targetSurface` (`TerrainSurface`)
  - `attackerElevation` / `targetElevation` (`number`)
- Pass `backgroundConfig={bgConfig}` directly from `CombatArena.tsx` into `DiceTumblerTray`.
- Sample attacker and target coordinates **before** post-action displacement mutates positions (using existing `actorCoord` and `targetCoordBefore` / `activeCoord` variables) so terrain platforms reflect where the clash occurred.

## Risks / Trade-offs

- **Risk: Tall overlay occluding hover tooltips near the top of the viewport** → Mitigation: Keep `padding-top: 32px` on `.dice-tumbler-tray-overlay` (down slightly from `56px` to balance the taller ~210px diorama) and verify `AttackRollTooltip` / `DamageRollTooltip` stay within the viewport above the Stage 1 / Stage 2 equation rows (which sit ~280px below the top edge, giving tooltips *more* vertical headroom than before).
- **Risk: Existing `DiceTumblerTray.test.tsx` assertions checking legacy `south-east.png` / `south-west.png` and `attacker-meta` DOM ordering** → Mitigation: Update `DiceTumblerTray.test.tsx` to verify the new player-anchored `north-west.png` / `south-east.png` rotations, foreground/background assignments, HP bar transitions, and fallback behavior, while preserving all spoiler-free, tooltip, and defeat tests.
- **Risk: Hovering tooltips accidentally triggering click-to-skip** → Mitigation: Keep existing click-to-skip semantics on the overlay/card unchanged (hovering tooltips does not click; clicking anywhere dismisses as specified in `Interactive Skip and Quick Dismissal`).
- **Risk: Missing elevation/surface/unit data when targeting an empty hex or in isolated tests** → Mitigation: All new `DiceTumblerTrayProps` diorama fields are optional with sensible defaults (`biome = 'meadow'`, `elevation = 0`, `attackDelivery = 'MELEE'`, fallback cosmic gradient if `backgroundConfig` is omitted).
