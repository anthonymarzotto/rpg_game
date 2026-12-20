# Tasks

## 1. Field Guide Content & Core Compendium Loaders

- [x] 1.1 Extend `CodexFrontmatter` (`src/core/lore/types.ts`) and `parseFrontmatter` (`src/core/lore/codexParser.ts`) to parse an optional numeric `order` field, and verify with unit tests in `src/core/lore/codexParser.test.ts` covering numeric ordering and omitted `order`.
- [x] 1.2 Author the 6 journey-ordered markdown guide documents in `docs/guide/` (`01_quick_start.md`, `02_squad_and_dais.md`, `03_living_pyramid_and_conjunction.md`, `04_combat_and_ap.md`, `05_positioning_and_tactics.md`, `06_xp_and_ascension.md`) with clear, cozy gameplay guidance and cross-links while leaving `docs/lore/` untouched; verify every file has valid frontmatter (`id`, `title`, `category: guide`, `order: 1..6`, `related_entries`, `summary`).
- [x] 1.3 Create `src/core/lore/guideLoader.ts` (and `guideLoader.test.ts`) to load `docs/guide/**/*.md`, sort entries ascending by `order` (1 through 6), and verify `codexLoader.test.ts` still loads strictly `docs/lore/` entries with zero guide leakage.
- [x] 1.4 Create `src/core/storage/onboardingHints.ts` (and `onboardingHints.test.ts`) with pure `localStorage`-backed helpers (`readDismissedHints`, `isHintDismissed`, `dismissHint`, `resetAllHints`) for the four hint IDs (`nexus-intro`, `pyramid-intro`, `combat-ap-move`, `harvest-xp`) and safe fallback when `localStorage` is unavailable; verify with unit tests.

## 2. Unified Codex Modal (`Field Guide` & `World Lore`)

- [x] 2.1 Upgrade `src/ui/common/AstralCodexModal.tsx` and `AstralCodexModal.css` with top-level shelf switching (`Field Guide` | `World Lore`), default `initialShelf="guide"`, programmatic `initialEntryId` deep-linking, `Reset Tips` action on the `Field Guide` shelf, and high z-index + Escape key isolation; verify by updating and running `src/ui/common/AstralCodexModal.test.tsx`.
- [x] 2.2 Create `src/ui/common/SpriteHintBanner.tsx`, `SpriteHintBanner.css`, and `SpriteHintBanner.test.tsx` rendering a compact, non-blocking `<CosmicSprite size="sm" />` hint banner with a `Read Guide` action and dismiss control that stays synced with `resetAllHints()`; verify component tests pass.

## 3. Start Screen, Camp Hub & Staging Dais Onboarding UX

- [x] 3.1 Replace the `Astral Codex` button with a single `Field Guide` button in `src/ui/start/StartScreen.tsx` (opening the unified modal to `Field Guide` / `quick-start`); verify with updated `src/ui/start/StartScreen.test.tsx`.
- [x] 3.2 Update `src/ui/camp/ActiveSquadDock.tsx` (and `.css`) to replace `"pts remaining in Trial Budget"` copy with clear squad-capacity wording (`pts open on the Dais`), add a `?` deep-link button to `squad-and-dais`, and render a direct free `+ Welcome a Novice` button (no point-cost label) inside the vacant Dais slot when no reserve Wayfarer fits; verify with updated `src/ui/camp/ActiveSquadDock.test.tsx`.
- [x] 3.3 Update `src/ui/camp/CampHub.tsx` and `src/ui/camp/LivingPyramidView.tsx` to replace the header `Astral Codex` button with a single `Field Guide` button, wire deep-link `?` triggers (Dais -> `squad-and-dais`, Pyramid -> `living-pyramid-and-conjunction`), and render the `nexus-intro` and `pyramid-intro` `SpriteHintBanner`s; verify with updated `src/ui/camp/CampHub.test.tsx` and `src/ui/camp/LivingPyramidView.test.tsx`.

## 4. Combat Arena & Harvest Distribution Onboarding UX

- [x] 4.1 Add a single `Field Guide` button to the `src/ui/combat/CombatArena.tsx` top bar (opening the unified modal to `Field Guide` / `combat-and-ap` without disrupting turn state) and render the non-blocking `combat-ap-move` `SpriteHintBanner` on `PLAYER_ACTION` turns (keeping turn start in `IDLE`); verify with updated `src/ui/combat/CombatArena.test.tsx`.
- [x] 4.2 Update `src/ui/combat/HarvestDistributionModal.tsx` (and `.css`) to replace `Distribute Evenly` (`autoFillPool`) with `Focus Level-Ups` (`focusLevelUpPool` concentrating each stat pool onto staged units closest to crossing `Req XP`), add the concise inline focus tip + `?` deep-link to `xp-and-ascension`, and render the `harvest-xp` `SpriteHintBanner`; verify with updated `src/ui/combat/HarvestDistributionModal.test.tsx`.

## 5. Release Notes, Version Bump & Full Verification

- [x] 5.1 Bump `package.json` version from `0.41.0` to `0.42.0` and add a strictly end-user-facing `0.42.0` entry to `CHANGELOG.md` summarizing the new Field Guide, unified Lore shelf, Focus Level-Ups, Dais clarity, and Cosmic Sprite tips; verify `changelogParser.test.ts` passes.
- [x] 5.2 Run `cmd.exe /c npm test` and `cmd.exe /c npm run build` and verify all unit/component tests pass and the production TypeScript + Vite bundle builds cleanly with zero errors.

## Workflow follow-up

- Run `openspec-verify-change` after implementation is complete.
- Archive the change with `openspec-archive-change` (removing completed `I.4` from `docs/plans/ACTIVE.md`).
