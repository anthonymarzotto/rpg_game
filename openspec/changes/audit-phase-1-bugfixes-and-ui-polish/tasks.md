# Tasks

## 1. Core Combat & Campaign Bug Fixes

- [ ] 1.1 Update `getStrictEligibleHighTierClasses` in `src/core/campaign/pyramidEncounter.ts` to filter by `!packageProvider(cls.id)` and deduplicate `candidateDefs` by class ID, adding a unit test in `pyramidEncounter.test.ts` verifying an authored Tier 5 class appears only once in candidates.
- [ ] 1.2 Add `sourceConditionType` to damage context/events, route turn-start DoT damage in `src/core/combat/turnClock.ts` through `applyCombatEvents`, and update `STEALTH.onTakeDamage` in `src/core/combat/conditions.ts` so `BURN` breaks `STEALTH` while `POISON` preserves `STEALTH`; verify with unit tests in `conditions.test.ts` covering both cases plus DoT defeat cleanup.
- [ ] 1.3 Fix Dragoon's illegal `'power_strike'` wildcard in `src/core/combat/squadSimulation.ts` and fix all invalid unit definitions in `src/data/encounters/noviceSandbox.ts`, adding a Vitest integrity test asserting `validateUnitLoadout` passes on all `DEFAULT_CLASS_RESONANT_LOADOUTS` and `noviceSandbox.ts` units.

## 2. UI Correctness, Formatting & Cleanup

- [ ] 2.1 Fix `'MORTAL EBB'` truncation in `src/ui/combat/conditionBadges.ts` and `+-N` negative modifier formatting in `src/ui/combat/useFloatingCombatText.ts`; verify with updated unit tests in `conditionBadges.test.ts` and `useFloatingCombatText.test.tsx`.
- [ ] 2.2 Scope SVG `<defs>` gradient IDs via React `useId()` in `src/ui/combat/DiceTumblerTray.tsx`, `src/ui/camp/ConstellationSvg.tsx`, and `src/ui/pyramid/LivingPyramidSvg.tsx`; verify via component tests asserting distinct gradient IDs across simultaneous D20 dice.
- [ ] 2.3 Add a shared `getClassDisplayName(classId)` helper backed by `CLASSES_BY_ID` and replace raw/inconsistently cased class IDs in `CampHub.tsx`, `LivingPyramidView.tsx`, `ReserveBarracksTray.tsx`, `UnitStatusCard.tsx`, `InitiativeRibbon.tsx`, and `HarvestDistributionModal.tsx`; verify with unit/render tests for `'cat-burglar'` and `'shield-bearer'`.
- [ ] 2.4 Clean up uncleaned `setTimeout` timers in `useFloatingCombatText.ts`, `CampHub.tsx`, `TrialExportModal.tsx`, and `TrialErrorBoundary.tsx`, wrap log parsing in `useMemo` in `CombatLogPanel.tsx`, tighten `PyramidLens` union typing in `LivingPyramidSvg.tsx`, and remove dead UI props (`activeSquadUnitId`, `ActiveSquadDock.legacyMode`, `BattleDefeatModal.onRetreatToCamp`); verify existing UI tests pass.

## 3. CSS Utilities, Selector Collisions & Z-Index Ladder

- [ ] 3.1 Define `.font-mono`, `.font-ui`, and `.font-display` in `src/styles/utilities.css`, replace `.text-danger` usage in `src/ui/combat/UnitStatusCard.tsx` (or define `.text-danger`), define `--color-success`/`--color-danger` aliases and prune unused `--color-class-*` tokens in `src/styles/tokens.css`, and add an explicit "plain CSS only (no Tailwind)" guardrail in `AGENTS.md` and `DESIGN.md`; verify `npm run build` succeeds and grep confirms zero undefined `.font-*`/`.text-danger` references.
- [ ] 3.2 Resolve the `.mini-card-name` global selector collision between `HeroMiniCard.css` and `HeroProgressionDrawer.css` and deduplicate repeated selectors in `CombatArena.css` and sibling stylesheets; verify UI tests and CSS build cleanly.
- [ ] 3.3 Introduce the 5-tier semantic z-index tokens (`--z-hud`, `--z-drawer`, `--z-modal`, `--z-modal-top`, `--z-tooltip`) in `src/styles/tokens.css`, update top-level overlays (`App.css` `.app-dev-controls`, drawers, modals, portal tooltips) to reference them, and verify `.app-dev-controls` sits below all drawers and modals.

## 4. Production Bundle Splitting & Asset Hygiene

- [ ] 4.1 Gate `RivalCampLab` behind `import.meta.env.DEV` + `React.lazy` in `src/App.tsx`, lazy-load `CHANGELOG.md?raw` on modal open in `src/ui/start/ChangelogModal.tsx`, and inject `__APP_VERSION__` via `vite.config.ts` `define` (removing the `package.json` import in `StartScreen.tsx`); verify `npm run build` reduces main chunk size and `StartScreen.test.tsx`/`ChangelogModal.test.tsx` pass.
- [ ] 4.2 Fix the two female sprite prompt typos in `public/assets/tokens/pixel/000_human/metadata.json` and `97_human/metadata.json`, and add a Vite build hook in `vite.config.ts` to omit `metadata.json` and `README.md` under `dist/assets/`; verify after `npm run build` that zero `metadata.json`/`README.md` files exist in `dist/assets/` while all runtime PNG/WebP/GIF assets remain intact.

## 5. Release Notes, Verification & Integration

- [ ] 5.1 Bump `package.json` version to `0.43.1`, add a strictly end-user-facing entry to `CHANGELOG.md` (covering Stealth vs. Burn fix, badge/display-name polish, typography/layering fixes), and update the Vite chunk-size chore status in `docs/plans/ACTIVE.md`.
- [ ] 5.2 Run `npm test` and `npm run build` end-to-end and confirm all unit tests, loadout integrity checks, and production build checks pass cleanly.
