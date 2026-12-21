# Tasks

## 1. Field Guide Part 7 & Cross-Links

- [x] 1.1 Create `docs/guide/07_attributes_and_stats.md` (`id: attributes-and-stats`, `order: 7`, `category: guide`, `unlock_condition: default`) using parser-safe Markdown (epigraph, fenced ```` ```text ```` overview chart, bullet lists, and ordered attack-resolution steps) documenting live-engine `Force`, `Finesse`, `Focus` scaling (`ARM`, `EVA`, `SPD`, `MOV` per 3 Finesse, `RES`, `WRD`), Level-based `Max HP` (`12 + 5 * Level`) + Wayfarer Attunements, all 8 combat HUD vitals (`HP`, `AP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`), and Hit/Graze/Crit/Miss resolution; verify `src/core/lore/codexLoader.test.ts` continues to exclude guide entries from `docs/lore/`.
- [x] 1.2 Add concise cross-links and `related_entries` references to `attributes-and-stats` in `docs/guide/02_squad_and_dais.md`, `docs/guide/05_positioning_and_tactics.md`, and `docs/guide/06_xp_and_ascension.md`, and update `src/core/lore/guideLoader.test.ts` to assert all 7 articles load in order `1..7` with every inline link and `related_entries` ID resolving cleanly; verify `npx vitest run src/core/lore/guideLoader.test.ts` passes.
- [x] 1.3 Update the Field Guide subbar copy in `src/ui/common/AstralCodexModal.tsx` to derive the topic range dynamically from loaded guide entries (`1–7`) and update `src/ui/common/AstralCodexModal.test.tsx` to assert `codex-entry-btn-attributes-and-stats` renders and deep-links cleanly; verify `npx vitest run src/ui/common/AstralCodexModal.test.tsx` passes.

## 2. Hero Progression Drawer Dismissible Stats Hint

- [x] 2.1 Add `'hero-stats'` to `ONBOARDING_HINT_IDS` in `src/core/storage/onboardingHints.ts` and add unit test coverage in `src/core/storage/onboardingHints.test.ts` verifying dismissal persistence and `resetAllHints()` restoration for `'hero-stats'`; verify `npx vitest run src/core/storage/onboardingHints.test.ts` passes.
- [x] 2.2 Add optional `onOpenGuide?: (entryId: string) => void` to `HeroProgressionDrawerProps` in `src/ui/camp/HeroProgressionDrawer.tsx`, render a non-blocking `<SpriteHintBanner hintId="hero-stats" guideEntryId="attributes-and-stats" onOpenGuide={onOpenGuide} className="drawer-stats-hint" ... />` above `.hero-drawer-content` when `onOpenGuide` is provided, style `.drawer-stats-hint` compactly in `src/ui/camp/HeroProgressionDrawer.css`, and wire `onOpenGuide={openGuide}` in `src/ui/camp/CampHub.tsx`; add/update component tests in `src/ui/camp/HeroProgressionDrawer.test.tsx` and `src/ui/camp/CampHub.test.tsx` verifying banner rendering, dismissal, and deep-linking to `attributes-and-stats` above the open drawer, and verify `npx vitest run src/ui/camp/HeroProgressionDrawer.test.tsx src/ui/camp/CampHub.test.tsx` passes.

## 3. Release Notes, Version Bump & Full Verification

- [x] 3.1 Bump `package.json` version from `0.42.0` to `0.42.1` and add a strictly end-user-facing `0.42.1` entry to `CHANGELOG.md` summarizing the new `Attributes & Combat Stats` Field Guide section and the dismissible Hero Progression Drawer tip; verify `npx vitest run src/ui/start/changelogParser.test.ts` passes.
- [x] 3.2 Run `npm test` and `npm run build` and verify the full test suite and TypeScript + Vite production build pass with zero errors.

## Workflow follow-up

- Run `openspec-verify-change` after implementation is complete.
- Archive the change with `openspec-archive-change` (which runs `openspec validate "attributes-stats-field-guide"` and syncs the updated `onboarding-and-field-guide` spec).
