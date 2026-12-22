# Tasks

## 1. Core Vitals & Target Preview Metadata

- [x] 1.1 Widen the existing `getEffectiveStat` and `getEffective*` (`Evasion`, `Resolve`, `Armor`, `Ward`, `Move`, `Speed`) helpers in `src/core/combat/effectiveVitals.ts` (and `isBastionStanceActive` / `isDisplacementImmune` if needed) to accept a structural `{ unit, passives?, activeModifiers?, activeConditions?, zeroedInStacks?, isDefeated? }` input so Camp and Combat reuse the exact same passive-inclusive stat calculation; verify with unit tests covering out-of-combat units with passives like *Unyielding*, *Quickstep*, and *Arcane Aegis*.
- [x] 1.2 Extend `TargetPreview` and `computeTargetPreview` in `src/core/combat/targetPreview.ts` to include `targetCurrentHp`, `targetMaxHp`, and `mitigationType` (`'Armor' | 'Ward'`), replacing `(Soak: N)` in `damageRange` with `(Armor: N)` for physical attacks and `(Ward: N)` for magical attacks, and verify by updating and passing `src/core/combat/targetPreview.test.ts`.

## 2. Shared Unified Hero Card (Camp Dais + Battle HUD)

- [x] 2.1 Create the shared presentational `UnitCard` component (`src/ui/common/UnitCard.tsx` and `src/ui/common/UnitCard.css`) supporting Camp and Combat variants with identical portrait token, name, level/class badge, 6-column derived stat strip (`EVA | RES | ARM | WRD | MOV | SPD`, with buff/debuff emphasis in combat), and `PASSIVES` row (reusing `PassiveBadgeItem`), and verify rendering via targeted unit tests.
- [x] 2.2 Refactor `src/ui/camp/HeroCard.tsx` (and `HeroCard.css`) to render through `UnitCard` in Camp mode: show Threat `Pts`, compact `❤️ HP` pill (no full-width HP bar), passive-inclusive derived stats, equipped passives, optional `✦ ASCENSION READY!` banner, and Dais action buttons (`Inspect`/`✦ Ascend`, `Swap`, `Rest`), removing the 3 Force/Finesse/Focus XP bars; update and pass `src/ui/camp/HeroCard.test.tsx`.
- [x] 2.3 Refactor `src/ui/combat/UnitStatusCard.tsx` (and `src/ui/combat/CombatArena.css`) so both the Active Unit card and Hovered Unit card render through `UnitCard` in Combat mode (portrait token, live HP bar, `Initiative: X/100` readout, AP, 6-column effective stats including `SPD`, live passives, and active condition badges), remove the pinned-card rendering block and `pinnedUnitCu` / `onUnpinUnit` props, and render target HP + slim HP bar and `Armor`/`Ward` labels on Target Preview; update and pass `src/ui/combat/UnitStatusCard.test.tsx`.

## 3. Hero Progression Drawer — Vitals & Disciplines Strip + Read-Only Battle Mode

- [x] 3.1 Add the 2-row **Vitals & Disciplines Strip** beneath the header in `src/ui/camp/HeroProgressionDrawer.tsx` (and `HeroProgressionDrawer.css`) showing derived combat vitals (`HP`, `AP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`, passive-inclusive in Camp) and always-visible `Force`, `Finesse`, and `Focus` ranks with XP progress bars and next-level thresholds (`MAX` at cap) for player heroes; update and pass `src/ui/camp/HeroProgressionDrawer.test.tsx`.
- [x] 3.2 Extend `HeroProgressionDrawer` with `readOnly?: boolean`, `combatUnit?: CombatUnit`, and `allCombatUnits?: ReadonlyMap<string, CombatUnit>` props (making `campaign` and `onUpdateCampaign` optional in read-only mode): display live HP/AP, modified combat stats, active condition badges, and `getEffectiveAbility`-evaluated Combat Manifest (with fallback to `combatUnit.abilities` / `combatUnit.passives`), hide all Camp editing controls and enemy-irrelevant XP/wish chrome, and handle `Escape`/backdrop dismissal cleanly; verify with component tests in `HeroProgressionDrawer.test.tsx` covering both allied and hostile combatants.

## 4. Battle Inspection Wiring (Replacing Pinned Card)

- [x] 4.1 Remove `pinnedUnitId` state, pin-clearing logic, and pinned selection ring plumbing from `src/ui/combat/useCombatSimulation.ts`, `src/ui/combat/InitiativeRibbon.tsx`, and `src/ui/combat/HexGridSvg.tsx`, updating `InitiativeRibbon` chip clicks to pan/center the camera on visible units only (preserving hostile `STEALTH` concealment), and verify with updated `useCombatSimulation` / `InitiativeRibbon` / `HexGridSvg` tests.
- [x] 4.2 Wire `src/ui/combat/CombatArena.tsx` so clicking any visible battlefield unit in `IDLE` mode (and clicking visible hostile units during `DEPLOYMENT` phase, while keeping allied clicks for formation swap/staging) opens the read-only `HeroProgressionDrawer` for that `CombatUnit`, automatically closing the drawer if an inspected hostile unit enters `STEALTH`, and verify via `CombatArena` component tests.

## 5. Harvest Distribution Modal & Field Guide Docs

- [x] 5.1 Update `src/ui/combat/HarvestDistributionModal.tsx` (and `HarvestDistributionModal.css`) to display each hero's current `Force`, `Finesse`, and `Focus` attribute rank alongside the discipline stepper labels, and verify with updated tests in `src/ui/combat/HarvestDistributionModal.test.tsx`.
- [x] 5.2 Review and update affected Field Guide articles (`docs/guide/02_squad_and_dais.md`, `docs/guide/04_combat_and_ap.md`, `docs/guide/06_xp_and_ascension.md`, `docs/guide/07_attributes_and_stats.md`) and any `SpriteHintBanner` copy so they accurately describe derived stats on the Staging Dais, always-visible XP & stats in the Hero Drawer, clicking battlefield units to inspect their read-only details, and clicking the Initiative Ribbon to pan the camera; verify no stale references to pinned cards or Dais XP bars remain.

## 6. Release Metadata & Full Verification

- [x] 6.1 Update `CHANGELOG.md` with a strictly end-user facing `0.43.0` entry describing the unified Hero Cards, full-stat/XP Hero Drawer, read-only in-battle unit inspection, Target Preview HP & Armor/Ward clarity, and Harvest attribute indicators, and bump `package.json` version from `0.42.1` to `0.43.0`; verify `changelogParser` tests pass.
- [x] 6.2 Run the full test suite (`cmd.exe /c npm test`) and production build (`cmd.exe /c npm run build`), verifying zero TypeScript, Vite, or Vitest failures.

## Workflow follow-up

- Run `openspec-verify-change` after implementation to verify spec compliance and Field Guide alignment.
- Run `openspec validate "unified-hero-card-and-battle-drawer"` and archive the change once verified, removing `UX.27` and `UX.31` from `docs/plans/ACTIVE.md`.
