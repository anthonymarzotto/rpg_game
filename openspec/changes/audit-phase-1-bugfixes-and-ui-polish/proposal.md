# Proposal

## Why

A full repository consistency and architecture audit uncovered several verified gameplay, data-integrity, UI rendering, and production-bundle defects that affect players today or block Tier 5 class authoring immediately (including a latent Tier-5 duplicate-candidate bug, broken `STEALTH` DoT interactions, illegal Dragoon and sandbox loadouts, 449 silent no-op typography utility classes, z-index overlap bugs, and eager bundling of localhost dev tools and `CHANGELOG.md`). Fixing these low-risk, high-impact defects first establishes a clean, verified baseline before documentation reconciliation and deeper registry/architecture refactors.

## What Changes

- **Pyramid Tier-5 candidate safety**: Fix `getStrictEligibleHighTierClasses` in `src/core/campaign/pyramidEncounter.ts` to filter by `!packageProvider(cls.id)` instead of `cls.totalPoints >= 5`, and deduplicate `candidateDefs` by class ID so newly authored Tier 5+ classes never enter the encounter pool twice with double weight.
- **Stealth & turn-start DoT event routing**: Fix `STEALTH.onTakeDamage` in `src/core/combat/conditions.ts` to inspect the source condition / damage type rather than the mismatched `'POISON'` damage reason, and route turn-start `BURN`/`POISON` DoT ticks in `src/core/combat/turnClock.ts` through unified damage event application so `BURN` breaks `STEALTH` while `POISON` preserves it.
- **Loadout integrity fixes & test guardrails**: Replace Warrior's illegal signature `'power_strike'` in Dragoon's resonant loadout (`src/core/combat/squadSimulation.ts`) with a legal domain ability, fix all illegal unit definitions in `src/data/encounters/noviceSandbox.ts`, and add a Vitest suite asserting `validateUnitLoadout` passes across all resonant loadouts and sandbox encounters.
- **UI correctness & subtle bug fixes**:
  - Fix `'MORTAL EBB'` badge label truncation (`label.split(' ')[0]` in `src/ui/combat/conditionBadges.ts`).
  - Scope SVG `<defs>` gradient IDs with React `useId()` in `DiceTumblerTray.tsx`, `ConstellationSvg.tsx`, and `LivingPyramidSvg.tsx` so simultaneous D20s (Advantage/Disadvantage) never collide.
  - Fix `+-N` negative modifier formatting and uncleaned `setTimeout` timers in `useFloatingCombatText.ts`, `CampHub.tsx`, `TrialExportModal.tsx`, and `TrialErrorBoundary.tsx`.
  - Memoize combat log parsing in `CombatLogPanel.tsx`, replace raw/inconsistently cased class IDs across Camp/Pyramid/Combat UI with a shared `getClassDisplayName(classId)` helper backed by `CLASSES_BY_ID`, tighten `PyramidLens` union typing in `LivingPyramidSvg.tsx`, and remove dead UI props (`activeSquadUnitId`, `ActiveSquadDock.legacyMode`, `BattleDefeatModal.onRetreatToCamp`).
- **CSS utilities, tokens, collision & z-index ladder**:
  - Define `.font-mono`, `.font-ui`, `.font-display`, and `.text-danger` (or standardize on `.text-hostile`) in `src/styles/utilities.css` so all 449 existing `.tsx` usages take effect; define/alias `--color-success`/`--color-danger` and prune unused `--color-class-*` vars in `src/styles/tokens.css`.
  - Resolve the global `.mini-card-name` selector collision between `HeroMiniCard.css` and `HeroProgressionDrawer.css` and remove duplicate selectors within individual stylesheets.
  - Introduce a 6-tier semantic `--z-*` ladder (`--z-hud`, `--z-drawer`, `--z-modal`, `--z-modal-top`, `--z-tooltip`) in `tokens.css` and move `.app-dev-controls` onto `--z-hud` so it never floats above drawers or modals.
  - Add an explicit "plain CSS + `tokens.css`/`utilities.css` only (no Tailwind)" guardrail in `AGENTS.md` and `DESIGN.md`.
- **Production bundle & asset hygiene**:
  - Gate `RivalCampLab` behind `import.meta.env.DEV` + `React.lazy`, lazy-load `CHANGELOG.md?raw` on modal open, and inject `__APP_VERSION__` via Vite `define` instead of bundling `package.json` in `StartScreen.tsx` (addressing the Vite chunk-size chore in `docs/plans/ACTIVE.md`).
  - Fix the two female sprite prompt typos in `public/assets/tokens/pixel/000_human/metadata.json` and `97_human/metadata.json`, and prevent the 21 non-runtime `metadata.json` / `README.md` files under `public/assets/` from shipping into `dist/assets/`.

### Version Assessment

- **Target Version**: `0.43.1` (Patch bump from `0.43.0`)
- **Rationale**: Fixes verified combat/UI bugs (Stealth vs. Burn DoT, badge truncation, dice SVG gradient collisions, typography utility rendering, class name formatting, modal z-index layering) and shrinks the production bundle without changing public schemas or introducing new gameplay features.

## Capabilities

### New Capabilities
<!-- None — all changes refine or fix existing capabilities. -->

### Modified Capabilities
- `pyramid-themed-encounters`: Prevent newly authored Tier 5+ classes from being duplicated in encounter candidate pools.
- `combat-conditions`: Enforce unified turn-start DoT damage event application so `BURN` breaks `STEALTH` while `POISON` preserves `STEALTH`.
- `arena-timeline-ux`: Ensure accurate condition badge labels, negative modifier formatting, formatted class display names, collision-free SVG `<defs>` IDs, and semantic overlay z-index layering.
- `token-assets`: Exclude non-runtime asset metadata files from production distribution bundles while preserving exact-case sprite parity.

## Impact

- **Core**: `src/core/campaign/pyramidEncounter.ts`, `src/core/combat/conditions.ts`, `src/core/combat/turnClock.ts`, `src/core/combat/squadSimulation.ts`
- **Data & Assets**: `src/data/encounters/noviceSandbox.ts`, `public/assets/tokens/pixel/{000,97}_human/metadata.json`, Vite asset copy/build config (`vite.config.ts`)
- **UI & Styles**: `src/App.tsx`, `src/App.css`, `src/styles/tokens.css`, `src/styles/utilities.css`, `src/ui/combat/{conditionBadges.ts,DiceTumblerTray.tsx,useFloatingCombatText.ts,CombatLogPanel.tsx,UnitStatusCard.tsx,InitiativeRibbon.tsx,HarvestDistributionModal.tsx,TrialExportModal.tsx,TrialErrorBoundary.tsx,BattleDefeatModal.tsx,useCombatSimulation.ts}`, `src/ui/camp/{CampHub.tsx,HeroMiniCard.css,HeroProgressionDrawer.css,ConstellationSvg.tsx,ActiveSquadDock.tsx,ReserveBarracksTray.tsx}`, `src/ui/pyramid/{LivingPyramidView.tsx,LivingPyramidSvg.tsx}`, `src/ui/start/{StartScreen.tsx,ChangelogModal.tsx}`
- **Docs & Config**: `AGENTS.md`, `DESIGN.md`, `CHANGELOG.md`, `package.json`, `docs/plans/ACTIVE.md`
