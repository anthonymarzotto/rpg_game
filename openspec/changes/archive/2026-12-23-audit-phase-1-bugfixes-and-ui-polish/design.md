# Design

## Context

See `proposal.md` for motivation and full bug inventory. This phase targets verified, low-risk correctness bugs, CSS/token defects, loadout hygiene, and bundle leaks without refactoring core class registries (Phase 3) or combat pipeline architecture (Phase 4). No `CampaignState` schema or `SAVE_VERSION` changes are introduced.

## Goals / Non-Goals

**Goals:**
- Fix every verified gameplay, data-integrity, and UI rendering bug identified in the audit with targeted unit/component tests.
- Restore intended typography rendering for the 449 existing `.font-*` class references and prevent future AI agents from introducing nonexistent Tailwind utilities.
- Eliminate global CSS collisions (`.mini-card-name`) and z-index overlaps via a concise 5-tier semantic `--z-*` ladder.
- Reduce production bundle size by code-splitting `RivalCampLab` and `CHANGELOG.md`, injecting `__APP_VERSION__`, and stripping non-runtime metadata from `dist/assets/`.

**Non-Goals:**
- Do NOT adopt Tailwind CSS (defining the 4 missing utility classes and adding an explicit guardrail in `AGENTS.md`/`DESIGN.md` is far simpler and avoids rewriting custom SVG/CSS).
- Do NOT bulk-tokenize bespoke hex/rgba values in procedural textures or SVG shading.
- Do NOT split large CSS/TSX files purely for line count.
- Do NOT introduce `SAVE_VERSION` migrations (save invalidation on bump remains intentional).

## Decisions

1. **Unified DoT damage routing (`turnClock.ts` + `conditions.ts`):**
   - *Choice:* Extend `CombatDamageEvent` / `DamageContext` with an optional `sourceConditionType?: ConditionType`, route turn-start DoT damage in `turnClock.ts` through `applyCombatEvents` (which invokes `onTakeDamage`), and update `STEALTH.onTakeDamage` to preserve `STEALTH` when `context.sourceConditionType === 'POISON'` and break `STEALTH` on `BURN` or direct/splash damage.
   - *Alternative considered:* Special-casing `STEALTH` removal directly inside `turnClock.ts`. Rejected because it duplicates condition lifecycle logic and bypasses `onTakeDamage` for future conditions.

2. **Semantic 5-tier `--z-*` ladder in `tokens.css`:**
   - *Choice:* Define `--z-hud: 50`, `--z-drawer: 200`, `--z-modal: 400`, `--z-modal-top: 600`, `--z-tooltip: 1000` in `src/styles/tokens.css`, apply them strictly to top-level overlay/HUD containers (moving `.app-dev-controls` to `--z-hud`), and leave local stacking-context z-indexes (`1, 2, 6, 12`) inside `DiceTumblerTray` and `NexusHearth` untouched.
   - *Alternative considered:* Migrating every CSS file to CSS Modules. Rejected as overly invasive for Phase 1.

3. **Plain CSS typography utilities + agent guardrail:**
   - *Choice:* Add `.font-display`, `.font-ui`, and `.font-mono` (mapped to `var(--font-*)`) in `src/styles/utilities.css`, migrate `UnitStatusCard.tsx:298` from `.text-danger` to `.text-hostile` (or alias `.text-danger`), define `--color-success`/`--color-danger` aliases in `tokens.css`, prune the 5 unused `--color-class-*` tokens, and document "plain CSS only, no Tailwind" in `AGENTS.md` and `DESIGN.md`.

4. **Production bundle & asset filtering (`vite.config.ts`):**
   - *Choice:* Inject `__APP_VERSION__` via Vite `define: { __APP_VERSION__: JSON.stringify(pkg.version) }` (with ambient declaration in `src/vite-env.d.ts`), lazy-load `RivalCampLab` only under `import.meta.env.DEV` (using `React.lazy` + `Suspense`), dynamically `import('../../../CHANGELOG.md?raw')` when `ChangelogModal` opens, and add a lightweight Vite `closeBundle` plugin hook that removes `metadata.json` and `README.md` under `dist/assets/` so generator metadata stays near source sprites without shipping to GitHub Pages.
   - *Alternative considered:* Relocating `metadata.json` out of `public/assets/`. Rejected so the user's external token export app requires zero path changes.

5. **Dragoon resonant loadout fix (`squadSimulation.ts`):**
   - *Choice:* Replace illegal Warrior signature `'power_strike'` with legal Fighter domain ability `'cleave'` (or `'brace'`) in Dragoon's `DEFAULT_CLASS_RESONANT_LOADOUTS` entry, and add a Vitest integrity test running `validateUnitLoadout` against every resonant loadout and `noviceSandbox.ts` unit.

## Risks / Trade-offs

- [Enabling `.font-mono`/`.font-ui`/`.font-display` changes rendered typography across 449 sites] → Visually spot-check key screens (Start Screen, Camp Hub, Combat HUD, Dice Tray) since monospace font metrics are slightly wider than system-ui; adjust any tight numeric badges if overflow appears.
- [Lazy-loading `CHANGELOG.md?raw` makes modal content async] → Render a clean fallback state during initial chunk load and ensure `ChangelogModal.test.tsx` (SSR) supports passing preloaded markdown or tests the parser directly.
- [Routing turn-start DoTs through `applyCombatEvents`] → Verify existing DoT defeat tests (`clearWhenSourceDefeated`, `DOT_DAMAGE` combat log entries, floating text) do not double-log or double-decrement HP.
