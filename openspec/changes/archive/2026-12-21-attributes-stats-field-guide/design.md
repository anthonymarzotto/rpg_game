# Design: Attributes & Combat Stats Field Guide (`attributes-stats-field-guide`)

## Context

See `proposal.md` for motivation and scope. Existing modules and constraints shaping this design:
- `src/core/lore/guideLoader.ts` auto-discovers `docs/guide/**/*.md` via Vite `import.meta.glob` and sorts ascending by numeric frontmatter `order`.
- `src/core/lore/codexParser.ts` supports headings (`##`, `###`), attributed epigraphs (`>`), bullet lists (up to 1 nested level), ordered lists, inline formatting/links, and fenced ```` ```text ```` blocks. It does **not** parse Markdown pipe tables.
- `src/ui/common/AstralCodexModal.tsx` renders the Field Guide subbar with a hardcoded `"topics 1–6"` string and opens at `z-index: 1200` with a capture-phase `Escape` handler calling `stopImmediatePropagation()`.
- `src/ui/camp/HeroProgressionDrawer.tsx` renders at `z-index: 500` directly above `AstralCodexModal` in `CampHub.tsx` JSX order and does not currently accept `onOpenGuide`.
- `src/core/storage/onboardingHints.ts` and `src/ui/common/SpriteHintBanner.tsx` manage dismissible Cosmic Sprite hints in browser `localStorage` (`astral_tactics_dismissed_hints_v1`), synced via `ONBOARDING_HINTS_UPDATED_EVENT` when `Reset Tips` is clicked.

## Goals / Non-Goals

**Goals:**
- Document live-engine `Force`, `Finesse`, `Focus`, and derived combat stat behavior (`HP`, `AP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) accurately in a single scannable Field Guide Part 7 article.
- Reuse `SpriteHintBanner` and `onboardingHints.ts` to surface a dismissible `Attributes & Combat Stats` tip inside `HeroProgressionDrawer` without disrupting drawer state or layering.
- Keep `docs/lore/` strictly worldbuilding and keep persisted campaign schemas untouched (`SAVE_VERSION` remains `10`).

**Non-Goals:**
- No changes to combat formulas, stat scaling constants (`balance.ts` / `vitals.ts`), or class kits.
- No changes to `codexParser.ts` to add Markdown table parsing (fenced text diagram + bullet lists match existing guide style).
- No changes to `HeroCard` or `UnitStatusCard` stat layouts (tracked separately under `UX.27`).

## Decisions

### 1. Field Guide Part 7 (`docs/guide/07_attributes_and_stats.md`) & Cross-Links
- **Decision**: Add `docs/guide/07_attributes_and_stats.md` (`id: attributes-and-stats`, `order: 7`, `category: guide`, `unlock_condition: default`) formatted with an epigraph, a fenced ```` ```text ```` attribute-to-stat overview chart, bulleted explanations of `Force / Finesse / Focus` and all 8 HUD stats (`HP`, `AP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`), and a 3-step attack-resolution summary (`d20` roll vs. `EVA`/`RES`, Crit/Hit/Graze/Miss thresholds, and `ARM`/`WRD` soak).
  - Add inline relative links and `related_entries` references to `attributes-and-stats` in `02_squad_and_dais.md`, `05_positioning_and_tactics.md`, and `06_xp_and_ascension.md`.
  - Update `AstralCodexModal.tsx` subbar copy from `"topics 1–6"` to dynamic `1–${allGuideEntries.length}` (rendering `1–7` with the new guide).
- **Alternatives Considered**:
  - Inserting the guide earlier and renumbering `05`/`06` -> rejected to avoid churn and broken file references across existing links.
  - Folding stat docs into `05_positioning_and_tactics.md` and `06_xp_and_ascension.md` -> rejected because it splits attribute scaling from combat stat definitions and bloats those concise articles.

### 2. Grounding Formulas in Live Runtime Code
- **Decision**: Align every numeric rule in `07_attributes_and_stats.md` to `src/core/config/balance.ts`, `src/core/units/vitals.ts`, `src/core/combat/attackRoll.ts`, `src/core/combat/damageEngine.ts`, and `src/core/campaign/transitions.ts` rather than older illustrative notes in `docs/architecture/GAMEPLAY.md`:
  - Novices start at `0` Force / `0` Finesse / `0` Focus; each Ascension grants `+1` to the chosen discipline and `+5 Max HP` from gaining a Level (`HP = 12 + 5 * Level`, since `hpPerForce` is `0`).
  - `Force` -> `+1 ARM` per point; flat damage on most physical strikes and wall-slam collisions; hit roll on select heavy martial skills.
  - `Finesse` -> `+1 EVA`, `+1 SPD` per point, `+1 MOV` every `3` points (`3 + floor(Finesse / 3)`); hit roll on most physical/ranged strikes (and damage on agile rogue kits).
  - `Focus` -> `+1 RES`, `+1 WRD` per point; hit roll and damage on magical spells and curses.
  - Off-node Wayfarer Attunements add permanent derived-vital bonuses directly (*Bastion*, *Stride*, *Ward*, *Zenith*).
  - Attack rolls compare `1d20 + attribute + modifiers` vs. `EVA` (physical) or `RES` (magical): natural `20` (or expanded crit range) = Critical Hit; meet/beat = Solid Hit; miss by `1–5` = Graze (`50%` damage after mitigation, min `1`); miss by `6+` or natural `1` = Miss.

### 3. Hero Progression Drawer Dismissible Hint (`hero-stats`)
- **Decision**:
  - Add `'hero-stats'` to `ONBOARDING_HINT_IDS` in `src/core/storage/onboardingHints.ts` so `readDismissedHints`, `isHintDismissed`, `dismissHint`, and `resetAllHints` support it automatically.
  - Add optional `readonly onOpenGuide?: (entryId: string) => void;` to `HeroProgressionDrawerProps` and pass `onOpenGuide={openGuide}` in `CampHub.tsx`.
  - Render `<SpriteHintBanner hintId="hero-stats" guideEntryId="attributes-and-stats" onOpenGuide={onOpenGuide} className="drawer-stats-hint" ... />` inside `HeroProgressionDrawer` directly below the header/wish strip and above `.hero-drawer-content` whenever `onOpenGuide` is provided.
- **Alternatives Considered**:
  - Placing a `?` icon-only button next to the header pills without a banner -> rejected because the user specifically requested the same dismissible tip-banner pattern used in Camp, Pyramid, Combat, and Harvest.
  - Mounting a second `AstralCodexModal` inside `HeroProgressionDrawer` -> rejected because `CampHub` already owns the single `AstralCodexModal` instance mounted after `HeroProgressionDrawer` at `z-index: 1200`.

### 4. Modal Stacking & Escape Key Isolation
- **Decision**: Reuse `CampHub`'s `openGuide('attributes-and-stats')` callback. Because `AstralCodexModal` renders after `HeroProgressionDrawer` in the DOM at `z-index: 1200` (vs. drawer `z-index: 500`) and intercepts `Escape` in the capture phase (`stopImmediatePropagation`), opening the Field Guide from the drawer displays cleanly above it, and closing the Field Guide returns focus to the open drawer with all inspection state intact.

### 5. Persistence & `SAVE_VERSION` Impact
- **`SAVE_VERSION` remains `10`**. This change does not modify `CampaignState`, `SaveEnvelope`, or `importCampaignJson`. Dismissal of `'hero-stats'` persists strictly in browser `localStorage` under `astral_tactics_dismissed_hints_v1`, alongside the existing four hint IDs, and is validated by `VALID_HINT_ID_SET` in `onboardingHints.ts`.

## Risks / Trade-offs

- **Drawer vertical space with wish strip + hint banner** → Style `.drawer-stats-hint` compactly in `HeroProgressionDrawer.css` so it fits cleanly above `.hero-drawer-content` without crowding the Constellation chart or Combat Manifest, and disappears cleanly once dismissed.
- **Hardcoded 6-guide expectations in tests** → Update `src/core/lore/guideLoader.test.ts` and `src/ui/common/AstralCodexModal.test.tsx` to assert all 7 articles in order (`1..7`), including `attributes-and-stats` and cross-link resolution.
- **Backwards compatibility for drawer unit tests** → Keep `onOpenGuide` optional on `HeroProgressionDrawerProps` so existing tests that omit it render cleanly without the banner, while adding dedicated tests in `HeroProgressionDrawer.test.tsx` and `CampHub.test.tsx` verifying the `hero-stats` banner and `attributes-and-stats` deep-link.
