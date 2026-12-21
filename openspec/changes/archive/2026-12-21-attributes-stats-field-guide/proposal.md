# Proposal

## Why

The in-game Field Guide introduced in `v0.42.0` walks players through the core loop, AP economy, positioning, and Ascension, but never explains what the three core attributes (`Force`, `Finesse`, `Focus`) actually scale or what each derived combat stat (`HP`, `AP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) does during a bout. Players inspecting a Wayfarer or choosing an Ascension path in the Hero Progression Drawer currently have no in-game reference connecting those disciplines to combat outcomes.

## What Changes

- **New Field Guide Part 7 (`Attributes & Combat Stats`)**:
  - Add `docs/guide/07_attributes_and_stats.md` (`id: attributes-and-stats`, `order: 7`) documenting:
    - How `Force`, `Finesse`, and `Focus` grow on Ascension (`+1` per level in that discipline) and how each scales derived vitals (`ARM`, `EVA`, `SPD`, `MOV` per 3 Finesse, `RES`, `WRD`), attack/damage modifiers, and Level-based `Max HP` (`12 + 5 * Level`) plus off-node Wayfarer Attunements.
    - What each combat HUD stat (`HP`, `AP`, `EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) governs in battle.
    - How attack rolls (`d20 + attribute + modifiers` vs. `EVA` or `RES`), Hit/Graze/Crit/Miss thresholds, and `ARM`/`WRD` soak resolve.
  - Add concise cross-links to `07_attributes_and_stats.md` from `02_squad_and_dais.md`, `05_positioning_and_tactics.md`, and `06_xp_and_ascension.md`.
  - Update the `Field Guide` modal subbar copy to reflect the dynamic topic count (`1–7`).
- **Dismissible Cosmic Sprite Hint in the Hero Progression Drawer**:
  - Add a fifth browser-scoped `OnboardingHintId` (`hero-stats`) to `src/core/storage/onboardingHints.ts` (re-enabled by `Reset Tips`, zero `CampaignState` / `SAVE_VERSION` changes).
  - Render a non-blocking `SpriteHintBanner` inside `HeroProgressionDrawer` when `onOpenGuide` is wired from `CampHub`, briefly summarizing how `Force`, `Finesse`, and `Focus` shape combat stats with a `Read Guide` button that opens the unified Field Guide modal directly to `Attributes & Combat Stats` (`attributes-and-stats`) above the drawer without closing it or losing drawer state.

### Version Bump Assessment

- **Target Version**: `0.42.1` (Patch bump from `0.42.0`)
- **Rationale**: Backwards-compatible documentation and onboarding polish expanding the existing Field Guide with a 7th reference article and adding a dismissible Cosmic Sprite tip in the Hero Progression Drawer, with no gameplay rule changes and no `SAVE_VERSION` change (`SAVE_VERSION` remains `10`).

## Capabilities

### New Capabilities
<!-- None; extends the existing onboarding-and-field-guide capability. -->

### Modified Capabilities

- `onboarding-and-field-guide`: Expands the Journey-Ordered Field Guide Compendium from six to seven ordered articles by adding `7. Attributes & Combat Stats` (`attributes-and-stats`), and expands Dismissible First-Time Cosmic Sprite Hints from four to five moments by adding the Hero Progression Drawer `hero-stats` hint linking directly to `Attributes & Combat Stats`.

## Impact

- **Docs / Content**: New `docs/guide/07_attributes_and_stats.md`; small cross-link updates to `docs/guide/02_squad_and_dais.md`, `docs/guide/05_positioning_and_tactics.md`, and `docs/guide/06_xp_and_ascension.md` (`docs/lore/` remains untouched).
- **Core (`src/core/storage/`)**: Add `'hero-stats'` to `ONBOARDING_HINT_IDS` in `src/core/storage/onboardingHints.ts` and cover it in `onboardingHints.test.ts`.
- **UI (`src/ui/`)**:
  - `src/ui/common/AstralCodexModal.tsx`: Update Field Guide subbar text to derive the topic range from loaded guide entries (`1–7`).
  - `src/ui/camp/HeroProgressionDrawer.tsx` & `.css`: Accept optional `onOpenGuide?: (entryId: string) => void` and render the dismissible `hero-stats` `SpriteHintBanner` linking to `attributes-and-stats`.
  - `src/ui/camp/CampHub.tsx`: Pass `openGuide` to `HeroProgressionDrawer` as `onOpenGuide`.
- **Tests**: Update `guideLoader.test.ts`, `AstralCodexModal.test.tsx`, `onboardingHints.test.ts`, `HeroProgressionDrawer.test.tsx`, and `CampHub.test.tsx`.
- **Persistence**: No `CampaignState` or `SAVE_VERSION` changes (`SAVE_VERSION` remains `10`); `hero-stats` dismissal persists in browser `localStorage` under `astral_tactics_dismissed_hints_v1`.
