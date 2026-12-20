# Design: Field Guide & Onboarding (`field-guide-and-onboarding`)

## Context

See `proposal.md` for motivation and scope. Existing building blocks we reuse directly:
- `src/core/lore/codexParser.ts` and `src/core/lore/types.ts` already parse markdown frontmatter, epigraphs, headings, paragraphs, nested lists, inline bold/italic/links, and fenced ASCII diagrams.
- `src/ui/common/AstralCodexModal.tsx` already implements the master-detail glassmorphic reader modal, cross-link navigation, and Escape/backdrop dismissal.
- `src/ui/common/CosmicSprite.tsx` already renders the animated companion sprite (`size="sm"` fits cleanly in a compact hint banner).
- `src/ui/combat/useCombatSimulation.ts` already demonstrates browser-scoped `localStorage` persistence (`STORAGE_KEY_SAVED_FORMATIONS`) outside `CampaignState`.

## Goals / Non-Goals

**Goals:**
- Reuse the existing markdown parser and modal shell so maintaining gameplay guides means editing small markdown files in `docs/guide/`.
- Keep `docs/lore/` 100% pure worldbuilding while exposing both `Field Guide` and `World Lore` inside one unified modal opened via a single `Field Guide` HUD trigger.
- Eliminate the confirmed `I.4` new-player traps without changing core combat rules (turn start stays `IDLE`, Move stays a `1 AP` action).
- Keep onboarding hint persistence decoupled from campaign saves (`SAVE_VERSION` stays `10`).

**Non-Goals:**
- No lock-step scripted tutorial battle or forced click-hijacking overlays.
- No changes to combat standee visuals or faction pedestal colors (current nameplates, gender sprites, and Initiative hover halos already address standee clarity).
- No changes to `CampaignState`, `SaveEnvelope`, or `SAVE_VERSION`.

## Decisions

### 1. Unified Two-Shelf Codex Modal (`Field Guide` | `World Lore`)
- **Decision**: Extend `AstralCodexModal` with `CodexShelf = 'guide' | 'lore'`, defaulting `initialShelf = 'guide'`. Render a segmented shelf toggle (`Field Guide` | `World Lore`) in the modal header.
  - On the `Field Guide` shelf: load entries from `docs/guide/*.md` sorted by frontmatter `order`, omit category filter chips (since there are 6 curated journey-ordered topics), and render a compact `Reset Tips` action in the shelf sidebar/header.
  - On the `World Lore` shelf: preserve existing `All` + category chips, `world-overview`-first sorting, and cross-link resolution across `docs/lore/**/*.md`.
- **Entry Points**: Replace the Start Screen and Nexus `Astral Codex` buttons with a single `Field Guide` button, and add a `Field Guide` button to the `CombatArena` top utility bar (passing `initialShelf="guide"` and `initialEntryId="combat-and-ap"`).
- **Alternatives Considered**: Two separate modals (`Field Guide` + `Astral Codex`) or two separate header buttons. Rejected to avoid duplicating reader UI and to keep header chrome uncluttered.

### 2. Separate `docs/guide/` Compendium & Optional `order` Frontmatter
- **Decision**: Add `readonly order?: number` to `CodexFrontmatter` in `src/core/lore/types.ts` and parse integer `order` in `parseFrontmatter`. Add a sibling loader (`src/core/lore/guideLoader.ts`) using `import.meta.glob('../../../docs/guide/**/*.md', { query: '?raw', import: 'default', eager: true })` and sorting by `order ?? Number.MAX_SAFE_INTEGER`, then `title`.
- **Guide Files (`docs/guide/`)**:
  1. `01_quick_start.md` (`id: quick-start`, `order: 1`)
  2. `02_squad_and_dais.md` (`id: squad-and-dais`, `order: 2`)
  3. `03_living_pyramid_and_conjunction.md` (`id: living-pyramid-and-conjunction`, `order: 3`)
  4. `04_combat_and_ap.md` (`id: combat-and-ap`, `order: 4`)
  5. `05_positioning_and_tactics.md` (`id: positioning-and-tactics`, `order: 5`)
  6. `06_xp_and_ascension.md` (`id: xp-and-ascension`, `order: 6`)
- **Rationale**: Keeps `docs/lore/` strictly worldbuilding while reusing 100% of `codexParser.ts`, inline cross-link rendering, and ASCII diagram support.

### 3. Staging Dais Vacant Slot Self-Teaching UX
- **Decision**: Update `ActiveSquadDockProps` with optional `hasFittingReserve?: boolean`, `onRecruitNovice?: () => void`, and `onOpenGuide?: (entryId: string) => void`.
  - In the header, render a subtle `?` button invoking `onOpenGuide('squad-and-dais')`.
  - In the vacant slot (`vacant-budget-slot`):
    - Replace `${remaining} pts remaining in Trial Budget` with `${remaining} pts open on the Dais`.
    - When `hasFittingReserve` is true: hint `"Stage a Wayfarer from Campfire Commons"`.
    - When `!hasFittingReserve && remaining >= BASE_RECRUIT_THREAT && onRecruitNovice`: show `"No resting Wayfarers fit yet"` and a direct **`+ Welcome a Novice`** button (explicitly omitting any `(10 pts)` label so recruiting reads as free).
- **Rationale**: Directly resolves the Stage 2 confusion where Campfire Commons is empty and `40 pts remaining in Trial Budget` looked like spendable currency.

### 4. Harvest `Focus Level-Ups` Deterministic Allocator
- **Decision**: Replace `autoFillPool(retainedPool, squadUnitIds)` in `HarvestDistributionModal.tsx` with a pure `focusLevelUpPool(retainedPool, squadUnits)` helper (exporting it for unit testing):
  - For each archetype `arch` in `['fighter', 'rogue', 'mage']` with `pool = retainedPool[arch] > 0`:
    - Evaluate each staged unit's `currentLevel`, `isMaxLevel = currentLevel >= MAX_LEVEL`, `threshold = LEVEL_XP_THRESHOLDS[currentLevel] ?? 5`, and `base = unit.progression?.accumulatedXp?.[arch] ?? 0`.
    - Partition eligible (non-max-level, `base < threshold`) units and sort by:
      1. `needed = threshold - base` ascending (closest to crossing threshold first)
      2. `base` descending (units already investing in that stat win ties)
      3. original staged squad order (deterministic tiebreaker)
    - Allocate `Math.min(remaining, needed)` to each candidate in order so as many units as possible cross `threshold`.
    - If `remaining > 0` after all candidates are satisfied (or all units are already at threshold/max), pour the remainder onto the first non-max-level unit with highest existing `base` in that stat (fallback: `squadUnits[0]`).
- **UI**: Relabel the button `⚡ Focus Level-Ups`, add a compact inline tip (`Tip: Focus one stat on a Wayfarer to reach Req XP and Ascend.`) with a `?` button opening `xp-and-ascension`.
- **Rationale**: Teaches optimal XP play in one click while guaranteeing 100% pool depletion so the confirm button always unlocks.

### 5. Lightweight First-Time Cosmic Sprite Hints (`localStorage`)
- **Decision**: Create a tiny pure module `src/core/storage/onboardingHints.ts` (zero React dependencies, safe in jsdom/SSR when `localStorage` is unavailable) managing `OnboardingHintId`:
  - `'nexus-intro'` -> links to `'quick-start'`
  - `'pyramid-intro'` -> links to `'living-pyramid-and-conjunction'`
  - `'combat-ap-move'` -> links to `'combat-and-ap'`
  - `'harvest-xp'` -> links to `'xp-and-ascension'`
  - Storage key: `'astral_tactics_dismissed_hints_v1'` storing a JSON string array of dismissed IDs.
  - Exports: `readDismissedHints()`, `isHintDismissed(id)`, `dismissHint(id)`, `resetAllHints()`, plus a simple custom event (`window.dispatchEvent(new Event('astral-hints-updated'))`) so mounted `SpriteHintBanner` instances react immediately when `Reset Tips` is clicked inside the modal.
- **UI Component**: `src/ui/common/SpriteHintBanner.tsx` renders a compact, cozy, non-blocking pill/card with `<CosmicSprite size="sm" />`, concise 1–2 sentence guidance, a `Read Guide` link button, and a `Got it` / `✕` dismiss button.
  - Placement:
    - `nexus-intro`: top of `CampHub` `Campfire` view (above Hearth/Dais).
    - `pyramid-intro`: top of `LivingPyramidView`.
    - `combat-ap-move`: floating subtly just above `ActionBar` during `phase === 'PLAYER_ACTION'` (never blocks hex grid or buttons; keeps `actionMode === 'IDLE'`).
    - `harvest-xp`: top of `HarvestDistributionModal` body (above pool ribbon).

### 6. Persistence & `SAVE_VERSION` Impact
- **`SAVE_VERSION` remains `10`**. Neither `CampaignState` nor `SaveEnvelope` is modified, so `importCampaignJson` validation and existing save slot tests require zero schema migration.

## Risks / Trade-offs

- **Combat Arena modal z-index & Escape key interaction** -> Ensure `AstralCodexModal` renders above both `CombatArena` overlays and `HarvestDistributionModal` (`z-index` higher than harvest backdrop), and stop Escape propagation or check modal open state so pressing `Escape` closes the Field Guide without accidentally cancelling an active ability selection or closing another modal underneath.
- **Existing tests referencing `Astral Codex` button text or `Distribute Evenly`** -> Update affected component tests (`StartScreen.test.tsx`, `CampHub.test.tsx`, `AstralCodexModal.test.tsx`, `ActiveSquadDock.test.tsx`, `HarvestDistributionModal.test.tsx`, `CombatArena.test.tsx`) to reflect the unified `Field Guide` button, `Focus Level-Ups`, and updated Dais copy.
- **Test isolation with `localStorage` hints** -> Clear `STORAGE_KEY_DISMISSED_HINTS` in hint tests, and ensure `SpriteHintBanner` is non-blocking so existing interaction tests in `CampHub`, `CombatArena`, and `HarvestDistributionModal` continue to pass cleanly.
