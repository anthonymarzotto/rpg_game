# Tasks

## 1. Pure Clash Diorama Helper & Classification

- [x] 1.1 Create `src/ui/combat/clashDiorama.ts` implementing `resolveClashPerspective` (player-anchored foreground-right `north-west` vs background-left `south-east` with same-faction/neutral fallback), `classifyAttackDelivery` (`MELEE`, `RANGED`, `MAGIC` from `Ability` damage type, range, and gap-closer effects), `computeElevationOffsets` (clamped relative elevation height offsets and cliff skirt height), and `resolvePlatformPalette` (terrain tier lookup from `TERRAIN_SURFACE_STYLES`). Verify compilation and exports with TypeScript.
- [x] 1.2 Add unit tests in `src/ui/combat/clashDiorama.test.ts` covering player-attacks-enemy, enemy-attacks-player, same-faction/neutral fallback, `MELEE`/`RANGED`/`MAGIC` classification (including `RUSH_CHARGE` / `AERIAL_VAULT` melee overrides), elevation offset clamping across `dh` in `[-3..+3]`, and biome platform palette resolution. Verify with `cmd.exe /c npx vitest run src/ui/combat/clashDiorama.test.ts`.

## 2. Combat Simulation & Arena Diorama Context Plumbing

- [x] 2.1 Extend `ActiveDiceRollState` in `src/ui/combat/useCombatSimulation.ts` with optional diorama context (`attackerHp`, `attackerMaxHp`, `attackDelivery`, `biome`, `attackerSurface`, `targetSurface`, `attackerElevation`, `targetElevation`) and populate it at both hostile and player `setActiveDiceRoll` call sites using pre-displacement coordinates (`actorCoord`/`activeCoord` and `targetCoordBefore`) and `classifyAttackDelivery`. Verify existing and new `useCombatSimulation` assertions pass with `cmd.exe /c npx vitest run src/ui/combat/useCombatSimulation.test.tsx`.
- [x] 2.2 Forward the new `activeDiceRoll` diorama fields and `backgroundConfig={bgConfig}` from `src/ui/combat/CombatArena.tsx` into `<DiceTumblerTray />`. Verify `CombatArena` tests pass with `cmd.exe /c npx vitest run src/ui/combat/CombatArena.test.tsx`.

## 3. Shining Force 2.5D Clash Diorama UI & Animations

- [x] 3.1 Replace the 48px Clash Duel header ribbon in `src/ui/combat/DiceTumblerTray.tsx` with the cinematic (~210px) Shining Force over-the-shoulder 2.5D diorama viewport featuring the cosmic arena backdrop, biome-colored elevated ground platforms, crisp pixel-scaled foreground (`north-west`) and background (`south-east`) combatant sprites (with faction fallback emblems), classic dual HP bars, active ability banner, defender `Evasion`/`Resolve` badge, delivery-matched inline SVG VFX (`MELEE` slash arc, `RANGED` projectile streak, `MAGIC` cast sigil & arcane burst), in-stage floating damage / `MISS` callouts, and `STAGE2_SETTLE` defeat fade with yielded indicator (`🏳️`). Verify all existing spoiler-free dice equation, hover tooltip, and skip-control behaviors remain intact.
- [x] 3.2 Style the diorama viewport, widened card (`max-width: 552px`), beveled terrain platforms with elevation cliff skirts, classic HP bar drain transitions, pixel-art scaling, and directional Two-Beat CSS keyframe animations (`FG_TO_BG` and `BG_TO_FG` wind-up, melee dash, ranged/magic cast, evade hop, hit-flash, crit impact shake) in `src/ui/combat/DiceTumblerTray.css`.
- [x] 3.3 Update and expand `src/ui/combat/DiceTumblerTray.test.tsx` to verify player-anchored `north-west.png` / `south-east.png` rotations for both player and enemy attacks, same-faction fallback, dual HP bar rendering and spoiler-free pre-settle HP, `MELEE`/`RANGED`/`MAGIC` VFX markers, elevation platform offsets, `MISS` callouts, defeat state on `STAGE2_SETTLE`, and unchanged dice/tooltip assertions. Verify with `cmd.exe /c npx vitest run src/ui/combat/DiceTumblerTray.test.tsx`.

## 4. Release Metadata & Full Verification

- [x] 4.1 Bump `package.json` version from `0.34.0` to `0.35.0` and add a strictly end-user facing release note entry in `CHANGELOG.md` describing the new Shining Force style battle view in the Dice Tray (no file names, CSS details, or internal task IDs). Verify `package.json` JSON validity and changelog formatting.
- [x] 4.2 Run the full test suite (`cmd.exe /c npm test`) and production build (`cmd.exe /c npm run build`), verifying zero TypeScript, Vite, or test regressions.
