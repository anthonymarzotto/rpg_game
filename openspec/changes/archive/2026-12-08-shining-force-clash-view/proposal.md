# Proposal

## Why

The Visual Dice Tumbler Tray currently renders a compact 48px token ribbon where attacker and defender sit side-by-side inside static boxes, leaving the game's full 8-way pixel art rotations, procedural cosmic backdrops, and biome terrain palettes largely unused during combat resolution. Upgrading the tray's clash header into a Shining Force style over-the-shoulder 2.5D battle diorama turns every attack and defense roll into a dramatic, nostalgic tactical moment while reusing existing art and terrain assets with zero added turn-pacing delay.

## What Changes

- Replace the compact 48px Clash Duel header ribbon inside `DiceTumblerTray` with a cinematic (~210px) Shining Force style over-the-shoulder 2.5D clash diorama viewport above the existing 2-column polyhedral dice stages.
- Adopt a **player-anchored perspective** for standard player-vs-enemy clashes: the player unit always occupies foreground-right (`north-west` 3/4 back rotation, larger crisp pixel scale) while the enemy occupies background-left (`south-east` 3/4 front rotation), falling back to attacker foreground-right / target background-left for same-faction or neutral clashes.
- Render the encounter's resolved cosmic arena backdrop and biome-matched ground platforms beneath each combatant, vertically offset when an elevation difference (`dh`) exists between attacker and target hexes.
- Display classic dual HUD vitals (attacker and defender HP bars, defender `Evasion`/`Resolve` badge, active ability banner), smoothly draining the defender's HP bar on `STAGE2_SETTLE` alongside an in-stage floating damage or `MISS` callout and defeat fade/yielded state at `0 HP`.
- Automatically classify attack delivery animations (`MELEE` dash + diagonal slash arc, `RANGED` bolt/arrow streak, `MAGIC` cast sigil + arcane burst) from existing `Ability` metadata, synchronized across the existing 4-stage `DICE_TRAY_TIMINGS` without spoiling roll outcomes or adding wait time.
- Defer optional polish extras (critical-hit speed-lines/flash cut-ins, in-diorama status/knockback callouts, multi-target AoE silhouettes) to a follow-up backlog item (`I.9` in `docs/plans/ACTIVE.md`) so the core diorama can be playtested first.

## Capabilities

### New Capabilities
<!-- None — this enhances an existing capability rather than introducing a separate standalone capability. -->

### Modified Capabilities
- `visual-dice-tumbler-tray`: Replace the flat side-by-side Clash Duel header requirement with the Shining Force over-the-shoulder 2.5D diorama, player-anchored perspective, biome/elevation terrain platforms, dual HP bars, and attack-style (`MELEE` / `RANGED` / `MAGIC`) stage-synchronized animations.

## Impact

- **Version Assessment**: Minor bump (`0.34.0` -> `0.35.0`). This adds a prominent, player-facing visual feature (Shining Force style battle diorama inside the Dice Tray) with backwards-compatible combat resolution and tray toggle behavior.
- **Affected UI & State**:
  - `src/ui/combat/clashDiorama.ts` (new pure helper for perspective assignment, elevation platform offsets, and `MELEE` / `RANGED` / `MAGIC` delivery classification)
  - `src/ui/combat/DiceTumblerTray.tsx`, `src/ui/combat/DiceTumblerTray.css`, `src/ui/combat/DiceTumblerTray.test.tsx`
  - `src/ui/combat/useCombatSimulation.ts` (enrich `ActiveDiceRollState` with attacker vitals, ability delivery context, tile biome/surfaces, elevations, and encounter background)
  - `src/ui/combat/CombatArena.tsx` (pass enriched clash diorama props to `DiceTumblerTray`)
- **Non-Goals / Unchanged**:
  - Core combat rules, `DICE_TRAY_TIMINGS`, spoiler-free dice equation behavior, attack/damage hover tooltips, click/Space skip, deferred battlefield defeat removal, and tri-state tray toggle (`ALL` / `PLAYER_ONLY` / `OFF`) remain unchanged.
  - No new character sprite sheets or per-class frame animations are required; all 19 existing pixel classes already ship with 8-way rotations.
