# Design: Unified Hero Card & Read-Only Battle Drawer (`UX.27` + `UX.31`)

## Context

See `proposal.md` for motivation and scope. Currently, unit stat presentation is split across four divergent implementations:

1. `src/ui/camp/HeroCard.tsx` renders a full-width HP bar and three Force/Finesse/Focus XP bars, with none of the six derived combat vitals (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) or passives.
2. `src/ui/camp/HeroProgressionDrawer.tsx` renders only `Force`, `Finesse`, `Focus`, `HP`, and `AP` pills in the header, omits derived combat stats, and only surfaces `accumulatedXp` when `levelStatus.isReady` is true.
3. `src/ui/combat/UnitStatusCard.tsx` renders the Active Unit with a 6-column stat strip + HP bar (and no portrait token), renders the Hovered/Inspected Unit with a 2-column stat grid missing `SPD` and an HP bar, renders a Pinned Unit expansion with equipped abilities, and renders Target Preview without target HP and with generic `(Soak: N)` phrasing.
4. `src/ui/combat/HarvestDistributionModal.tsx` renders discipline XP steppers without indicating each hero's current `Force / Finesse / Focus` attribute ranks.

In the core domain, `unit.effectiveVitals` stores attribute + level + milestone vitals, whereas in-combat `getEffectiveStat(cu, stat)` (`src/core/combat/effectiveVitals.ts`) adds `getPassiveStatModifier(cu.passives, stat)` plus active combat modifiers and conditions. Meanwhile, every enemy unit (Trial Guardians and Rival contenders) is already modeled as a full `Unit` with `progression`, `constellation`, `baseAttributes`, `effectiveVitals`, and `loadout`.

## Goals / Non-Goals

**Goals:**
- Establish a single shared `UnitCard` visual component used by the Staging Dais (`HeroCard`), Battle Active Unit card, and Battle Hovered Unit card with an identical 6-column `EVA | RES | ARM | WRD | MOV | SPD` stat strip.
- Guarantee 1-to-1 stat consistency between Camp (Dais & Hero Drawer) and turn-1 Combat by reusing the existing `getEffectiveStat` / `getEffective*` helpers in `src/core/combat/effectiveVitals.ts`.
- Make `HeroProgressionDrawer` the complete home for both Triad + XP progression and derived combat vitals in Camp, and reuse it in `readOnly` mode (with an optional live `CombatUnit` snapshot) as the sole in-battle deep inspector replacing the pinned card.
- Cleanly separate in-battle click interactions: Initiative Ribbon chip click pans camera only; visible battlefield unit click in `IDLE` mode opens the Read-Only Hero Drawer; Deployment Phase uses the unified hover card for scouting while allied clicks remain formation staging/swapping.
- Upgrade Target Preview with target HP and `Armor` / `Ward` labels, and display current Triad ranks in Harvest Distribution.

**Non-Goals:**
- No changes to `CampaignState`, `Unit`, `CombatState`, or IndexedDB persistence (`SAVE_VERSION` remains `10`; no `importCampaignJson` migration required).
- No redesign of `HeroMiniCard` in Campfire Commons (kept intentionally compact).
- No changes to combat math, class balance, AI heuristics, or progression formulas.

## Decisions

### 1. Reusing Existing `effectiveVitals.ts` Helpers for Out-of-Combat Units
- **Decision**: Widen the existing `getEffectiveStat` (and its wrappers `getEffectiveEvasion`, `getEffectiveResolve`, `getEffectiveArmor`, `getEffectiveWard`, `getEffectiveMove`, `getEffectiveSpeed`) in `src/core/combat/effectiveVitals.ts` from `CombatUnit` to a structural input type (`Pick<CombatUnit, 'unit'> & Partial<Pick<CombatUnit, 'passives' | 'activeModifiers' | 'activeConditions' | 'zeroedInStacks' | 'isDefeated'>>`), guarding `(cu.activeModifiers ?? [])` where needed. Camp components pass `{ unit, passives: resolvedPassives }` directly into the same helpers combat already uses.
- **Rationale**: `getEffectiveStat` already sums `unit.effectiveVitals[stat] + getPassiveStatModifier(cu.passives, stat)` with the exact combat stat floors (`move >= 1`, `speed >= 1`, defenses `>= 0`), and `getConditionStatModifier`, `getPassiveStatModifier`, and `isBastionStanceActive` already guard undefined arrays. Widening the parameter avoids introducing a duplicate helper and guarantees *Unyielding* (`+1 ARM`), *Quickstep* (`+1 MOV`, `+2 SPD`), *Arcane Aegis* (`+2 WRD`), etc. match turn-1 battle values 1-to-1.
- **Alternative Considered**: Creating a separate Camp vitals helper or mutating `unit.effectiveVitals` when loadout changes. Rejected because a second helper duplicates stat-floor logic, and mutating `unit.effectiveVitals` would double-count passive bonuses in combat and affect persisted save data.

### 2. Shared `UnifiedUnitCard` Presentation Component (`src/ui/common/UnitCard.tsx`)
- **Decision**: Extract a presentational `UnitCard` component used by both `HeroCard` (Camp Dais) and `UnitStatusCard` (Battle Active + Battle Hovered).
  - **Shared core**: Portrait token (`resolveTokenAssetPath`), display name, `Lv N <Class>` badge/tag, identical 6-column stat grid (`EVA | RES | ARM | WRD | MOV | SPD`), and `PASSIVES` row (reusing `PassiveBadgeItem` with live counters/ready glow in combat and static hover tooltips in Camp).
  - **Camp variant (`mode="camp"`)**: Header shows Threat `Pts` pill + compact `❤️ <maxHp> HP` pill (Option A, no full-width green HP bar); optional `✦ ASCENSION READY!` banner; footer slot renders Dais action buttons (`Inspect`/`✦ Ascend`, `Swap`, `Rest`).
  - **Combat variant (`mode="combat"`)**: Header shows faction tone (`player` / `enemy`), `Initiative: X/100` (and `AP: cur/max`), slim dynamic HP bar (`HP: cur / max`), 6-column stat strip with buff/debuff delta tinting (`stat-buffed` / `stat-debuffed` when effective stat differs from passive-inclusive base), live passive readiness badges, and active condition/modifier badges (`renderUnitStatusBadges`).
- **Rationale**: Eliminates drift between Dais, Active Unit, and Hovered Unit cards while keeping Camp actions cleanly injected via props/slots.
- **Alternative Considered**: Styling `HeroCard` and `UnitStatusCard` independently to look similar. Rejected because layout drift (like hovered cards omitting `SPD` and portraits) is the exact problem `UX.27` is fixing.

### 3. Hero Progression Drawer: Vitals & Disciplines Strip + `readOnly` Battle Mode
- **Decision**:
  - Add a two-row **Vitals & Disciplines Strip** directly below `.hero-drawer-header` (replacing the cramped 5-pill center cluster in the header):
    - **Row 1 — Combat Vitals**: `HP` (`maxHp` in Camp; `currentHp / maxHp` in Battle), `AP` (`maxAp` in Camp; `currentAp / maxAp` in Battle), `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD` (with buff/debuff tinting in Battle), plus active condition badges when a `combatUnit` is supplied.
    - **Row 2 — Disciplines & XP**: Always renders `⚔️ Force <rank>`, `🗡️ Finesse <rank>`, and `🔮 Focus <rank>`. For player heroes (`faction !== 'ENEMY'`), each discipline includes an inline XP progress bar and `xp / threshold` (or `MAX`) readout—visible at all times, not only when level-ready. For hostile units in Battle, XP bars are omitted and only the three attribute ranks are shown.
  - Extend `HeroProgressionDrawerProps` with:
    - `readOnly?: boolean` (defaults to `false`)
    - `combatUnit?: CombatUnit` (optional live combat overlay)
    - `allCombatUnits?: ReadonlyMap<string, CombatUnit>` (for condition source attribution in battle)
    - Make `campaign` and `onUpdateCampaign` optional when `readOnly` is `true` so `CombatArena` can mount the drawer directly from a `CombatUnit` without needing a `CampaignState` handle.
  - In `readOnly` mode:
    - Hide rename button, `+10 XP (Dev)`, `Ascension Ready` spend box, `✦ Attune Class` action button, dropdown `<select>` controls (render static text for Attuned Class / Resonant Abilities / Resonant Passive, and hide empty resonant slots if unoccupied on enemies), and shard socket/unsocket controls (show socketed shards as read-only badges).
    - Evaluate Combat Manifest abilities through `getEffectiveAbility(ability, combatUnit.abilityModifiers)` when `combatUnit` is present so in-trial buffs and augments render with accurate provenance highlights.
    - Close cleanly on `Escape`, backdrop click, or close button `✕`.
- **Rationale**: Single source of truth for deep hero/contender inspection across Camp and Combat (`UX.31`), with zero duplicate ability-tooltip plumbing.
- **Alternative Considered**: Building a separate single-column in-combat dossier modal. Rejected by user preference for reusing the familiar Read-Only Hero Drawer (which also lets players inspect enemy constellations and shards naturally).

### 4. Removing Pinned Card & Separating Battle Clicks
- **Decision**:
  - Remove `pinnedUnitId` / `pinnedUnitCu` / `onUnpinUnit` and the pinned selection ring/card from `useCombatSimulation`, `CombatArena`, `UnitStatusCard`, `InitiativeRibbon`, and `HexGridSvg`.
  - Introduce `inspectedDrawerUnitId: string | null` state in `CombatArena` (cleared automatically if the unit becomes concealed by hostile `STEALTH`, or on bout reset/exit).
  - **Initiative Ribbon click**: `onSelectUnit` (replacing `onPinUnit`) pans/centers the camera on the visible unit's hex only (still a no-op for hostile `STEALTH` units).
  - **Battlefield unit click**:
    - During `PLAYER_ACTION` (or `HOSTILE_TURN` / `IDLE` when not in `MOVE` or `ABILITY` targeting): clicking any visible unit (ally or enemy, including the active unit) opens the Read-Only `HeroProgressionDrawer` for that `CombatUnit`.
    - During `DEPLOYMENT`: clicking an allied unit retains formation selection/swap behavior; hovering any ally or enemy displays the unified Hover Hero Card; clicking an enemy unit opens the Read-Only `HeroProgressionDrawer` for pre-bout scouting (no conflict with West-zone ally placement).
- **Rationale**: Keeps camera navigation (`InitiativeRibbon`) and deep unit inspection (battlefield click) cleanly separated, eliminates pinned-card clutter, and preserves smooth Deployment staging.

### 5. Target Preview & Harvest Modal Updates
- **Decision**:
  - Extend `TargetPreview` (`src/core/combat/targetPreview.ts`) with optional `targetCurrentHp?: number`, `targetMaxHp?: number`, and `mitigationType: 'Armor' | 'Ward'` (derived from `effectiveAbility.damageType === 'PHYSICAL' ? 'Armor' : 'Ward'`), updating `damageRange` formatting from `(Soak: N)` to `(Armor: N)` or `(Ward: N)`. Render a slim target HP bar + `HP: cur / max` on single-target previews in `UnitStatusCard`.
  - In `HarvestDistributionModal.tsx`, display each selected hero's current attribute rank next to the discipline label (`⚔️ FORCE · 2`, `🗡️ FINESSE · 1`, `🔮 FOCUS · 0`) using `unit.baseAttributes`.

## Risks / Trade-offs

- **Modal backdrop / keyboard conflicts in Combat** → Ensure `Escape` closes the Read-Only `HeroProgressionDrawer` first before bubbling to CombatArena's `Escape` handler (e.g., `stopPropagation` or guarding arena `Escape` when the drawer is open), and ensure the drawer z-index (`500`) sits cleanly above the Initiative Ribbon and Combat HUD.
- **Enemy units with minimal or custom starter kits in `HeroProgressionDrawer`** → `HeroProgressionDrawer` should fall back gracefully to `combatUnit.abilities` and `combatUnit.passives` when rendering `readOnly` Combat Manifest for a `CombatUnit` whose runtime kit differs from static `resolveUnitLoadout` (e.g., custom test encounters or special guardians).
- **Wide test impact from removing `pinnedUnitId` and changing `HeroCard` DOM** → Existing unit tests (`HeroCard.test.tsx`, `UnitStatusCard.test.tsx`, `CombatArena.test.tsx`, `useCombatSimulation.test.tsx`, `targetPreview.test.ts`, `HeroProgressionDrawer.test.tsx`) assert old XP bars on `HeroCard`, `(Soak: N)` text, and pinned-card behavior; update them systematically to assert the new unified contract.
- **Persistence safety** → `CampaignState` and `SAVE_VERSION` (`10`) are untouched, so existing saves load seamlessly with zero migration risk.
