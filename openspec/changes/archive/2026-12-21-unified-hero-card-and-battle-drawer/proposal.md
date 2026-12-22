# Proposal: Unified Hero Card & Read-Only Battle Drawer (`UX.27` + `UX.31`)

## Why

Across Camp and Tactical Combat, unit cards currently surface mismatched or misplaced statistics: the Staging Dais emphasizes a permanently full HP bar and Force/Finesse/Focus XP bars instead of the derived combat stats (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) and passives that drive squad selection; the Hero Progression Drawer omits derived combat stats and hides XP progress unless a hero is already level-ready; in-combat active vs. hovered unit cards use inconsistent layouts (with hovered cards dropping `SPD` and HP bars); the Target Preview omits target HP and uses generic `Soak` wording; and the secondary pinned inspection card duplicates ability inspection in a cramped overlay. Unifying unit presentation around **derived combat stats on tactical cards** and **Triad attributes & XP in progression views**—while replacing the in-battle pinned card with a read-only Hero Progression Drawer—makes every surface readable, consistent, and immediately actionable.

## What Changes

- **Unified Hero Card (Staging Dais, Battle Active Unit, Battle Hovered Unit)**:
  - Introduce a consistent card structure with token avatar, name, level/class title, an identical 6-column derived combat stat strip (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`), and equipped `Passives`.
  - On the **Staging Dais**, replace the loud full-width HP bar with a compact `❤️ HP` pill (Option A) and remove the three Force/Finesse/Focus XP progress bars, keeping Threat `Pts`, passive-inclusive derived stats (matching turn-1 combat values), `✦ ASCENSION READY!` callout when ready, and `Inspect`/`✦ Ascend`, `Swap`, `Rest` actions.
  - In **Battle**, render both the **Active Unit** and any **Hovered Unit** with the same unified card grammar (live HP bar, Initiative, AP where applicable, faction framing, buff/debuff stat tinting, passives with live readiness/counters, and active condition/modifier badges).
- **Hero Progression Drawer — Vitals & Disciplines Strip + Read-Only Battle Mode**:
  - Add a dedicated 2-row **Vitals & Disciplines Strip** directly below the drawer header displaying all derived combat stats (`HP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`, including passive bonuses in Camp or live effective modifiers + condition badges in Battle) alongside always-visible `Force / Finesse / Focus` ranks and XP progress bars for player heroes.
  - Extend `HeroProgressionDrawer` with `readOnly` and optional `combatUnit` support so it can open from Combat for **both allies and enemies**, hiding Camp-only editing controls (rename, dev XP, Ascension spend box, loadout selectors, shard socketing/unsocketing, and enemy-irrelevant XP/wish chrome) while displaying live combat HP, effective stats, active conditions, and in-trial modified abilities via `getEffectiveAbility`.
- **Replace In-Battle Pinned Card (`UX.31`) & Separate Click Interactions**:
  - Remove the persistent pinned unit card overlay and pinned-card selection state from `UnitStatusCard`, `CombatArena`, and `useCombatSimulation`.
  - Clicking an **Initiative Ribbon chip** pans/centers the camera on that visible unit only (without opening a drawer or pinning).
  - Clicking a visible **battlefield unit** in `IDLE` mode opens the **Read-Only Hero Progression Drawer** for that unit (ally or enemy).
  - During **Deployment Phase**, hovering any unit previews the unified Hero Card for quick scouting while allied left-clicks continue to stage/swap formation hexes (and enemy left-clicks may open the Read-Only Drawer without conflicting with deployment).
- **Target Preview & Harvest Modal Polish**:
  - Display target current/max HP (with a slim bar) on single-target **Target Preview** cards, and replace `(Soak: N)` with `(Armor: N)` for physical attacks and `(Ward: N)` for magical attacks.
  - Display each hero's current `Force / Finesse / Focus` attribute rank alongside the discipline steppers in the post-bout **Harvest Distribution Modal** (`Share Trail Experience`).
  - Keep `HeroMiniCard` in Campfire Commons minimal as-is.
- **Version Assessment (SemVer)**:
  - **Target Version**: `0.43.0` (Minor bump from `0.42.1`).
  - **Rationale**: Delivers backward-compatible player-facing UI/UX capabilities (unified combat-stat Hero Card, full-stats & XP Progression Drawer, read-only in-battle unit details drawer replacing pinned cards, and Target Preview / Harvest enhancements) with no breaking save schema changes (`SAVE_VERSION` remains `10`).

## Capabilities

### New Capabilities

_(None — all requirements refine existing Camp, Hero Progression Drawer, Arena Timeline UX, and Campaign Progression capabilities.)_

### Modified Capabilities

- `camp-hub`: Update `Active Vanguard Display` so Staging Dais hero cards display compact HP, passive-inclusive derived combat stats (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`), and equipped passives (removing per-archetype XP bars while retaining Threat `Pts` and the `✦ ASCENSION READY!` callout).
- `hero-progression-drawer`: Add always-visible derived combat vitals and Triad attribute + XP progress display in the drawer, and add read-only in-battle inspection mode supporting both allied and hostile `CombatUnit` snapshots (live HP, effective stats, active conditions, and in-trial effective abilities).
- `arena-timeline-ux`: Unify active and hovered `UnitStatusCard` layout with the shared Hero Card, replace pinned inspection card behavior with launching the read-only Hero Progression Drawer on battlefield unit click while scoping Initiative Ribbon clicks to camera panning, and upgrade Target Preview with target HP and `Armor`/`Ward` mitigation labels.
- `campaign-progression`: Update `Post-Trial Harvest XP Allocation Interface` so each discipline stepper displays the hero's current `Force`, `Finesse`, or `Focus` attribute rank alongside XP allocation controls.

## Impact

- **Core**: Widen the existing `getEffectiveStat` / `getEffective*` helpers in `src/core/combat/effectiveVitals.ts` to accept out-of-combat `{ unit, passives }` inputs (reusing the exact same passive-inclusive stat calculation across Camp and Combat without adding a duplicate helper), plus expose mitigation label/type (`Armor` vs. `Ward`) and target HP cleanly in `src/core/combat/targetPreview.ts`. No `CampaignState` or `SAVE_VERSION` changes.
- **UI**:
  - New/shared unified card component & CSS consumed by `src/ui/camp/HeroCard.tsx` and `src/ui/combat/UnitStatusCard.tsx`.
  - `src/ui/camp/HeroProgressionDrawer.tsx` & `.css` (Vitals & Disciplines Strip + `readOnly` & `combatUnit` mode).
  - `src/ui/combat/CombatArena.tsx`, `src/ui/combat/useCombatSimulation.ts`, `src/ui/combat/InitiativeRibbon.tsx`, `src/ui/combat/HexGridSvg.tsx` (remove pinned card state/ring; wire battlefield click to read-only drawer and ribbon click to camera pan).
  - `src/ui/combat/HarvestDistributionModal.tsx` & `.css` (current attribute rank badges).
- **Docs & Tests**: Update component tests (`HeroCard.test.tsx`, `HeroProgressionDrawer.test.tsx`, `UnitStatusCard.test.tsx`, `CombatArena` / `useCombatSimulation` / `HarvestDistributionModal` tests, `targetPreview.test.ts`), review and update affected `docs/guide/*.md` Field Guide articles and `SpriteHintBanner` copy if needed, and update `CHANGELOG.md` + `package.json` (`0.43.0`).
