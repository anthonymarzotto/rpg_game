# Proposal

## Why

With the end-to-end main game loop complete (`v0.41.0`), early friend playtesting revealed that first-time players lack an in-game way to learn core systems and trip over a few silent UI traps (not realizing Move costs 1 AP, mistaking remaining Dais points for currency to buy a character, and using "Distribute Evenly" in Post-Trial Harvest instead of focusing XP toward a level threshold). Adding a lightweight Field Guide, targeted self-teaching UX fixes, and a handful of dismissible first-time Cosmic Sprite hints makes the game welcoming to share with friend groups without building a brittle scripted tutorial.

## What Changes

- **Unified Astral Codex (`Field Guide` + `World Lore`)**:
  - Replace the separate `Astral Codex` header trigger with a single **`Field Guide`** button across the Start Screen, The Nexus, and **Combat Arena** (where the Codex was previously hidden), opening the unified modal directly to a new **`Field Guide`** shelf alongside a **`World Lore`** shelf toggle.
  - Keep `docs/lore/**/*.md` strictly worldbuilding and add 6 journey-ordered gameplay guide articles in `docs/guide/*.md`:
    1. `Quick Start`
    2. `Squad & Dais`
    3. `Living Pyramid & Conjunction`
    4. `Combat & AP`
    5. `Positioning & Tactics`
    6. `XP & Ascension`
  - Support deep-linking directly to a shelf and guide entry (`shelf` + `entryId`), plus subtle `?` deep-link triggers on the Staging Dais, Living Pyramid, and Harvest Distribution modal.
- **Self-Teaching UX Fixes (`I.4`)**:
  - **Staging Dais vacant slot**: Replace the `"pts remaining in Trial Budget"` copy with clear squad-capacity language (`pts open on the Dais`), add a `?` link to `Squad & Dais`, and display a direct `+ Welcome a Novice` action (without a `(10 pts)` price tag, since welcoming is free) whenever no reserve Wayfarer fits the remaining capacity.
  - **Harvest Distribution modal**: Replace `Distribute Evenly` with **`Focus Level-Ups`** (concentrates each stat pool onto the staged units closest to crossing their level threshold first), add a concise one-line focus tip, and include a `?` deep-link to `XP & Ascension`.
- **4 Lightweight First-Time Cosmic Sprite Hints**:
  - Add a dismissible, non-blocking Cosmic Sprite hint card stored in browser `localStorage` (no `SAVE_VERSION` bump) with a `Reset Tips` control inside the `Field Guide` shelf, appearing once at four key onboarding moments (each linking straight to its matching Field Guide article):
    1. First visit to The Nexus (`Quick Start`)
    2. First visit to the Living Pyramid (`Living Pyramid & Conjunction`)
    3. First Combat Turn 1 — explaining the 3 AP pool and clicking Move for 1 AP (`Combat & AP`)
    4. First Harvest Distribution modal (`XP & Ascension`)

### Version Bump Assessment

- **Target Version**: `0.42.0` (Minor bump from `0.41.0`)
- **Rationale**: Introduces new user-facing features (Field Guide shelf with 6 gameplay guides, unified Codex access in Combat Arena, Focus Level-Ups XP allocation, actionable Staging Dais onboarding slot, and dismissible Cosmic Sprite first-time hints) in a backwards-compatible manner without changing saved campaign schemas (`SAVE_VERSION` remains `10`).

## Capabilities

### New Capabilities

- `onboarding-and-field-guide`: Journey-ordered Field Guide markdown compendium (`docs/guide/`), deep-linkable `?` help triggers, self-teaching Staging Dais vacant-slot and Harvest `Focus Level-Ups` UX enhancements, and `localStorage`-persisted dismissible first-time Cosmic Sprite hints with tip reset.

### Modified Capabilities

- `astral-codex`: Unifies the modal into two top-level shelves (`Field Guide` and `World Lore`), replaces Start Screen and Nexus entry points with a single `Field Guide` button, adds Combat Arena access opening directly to the `Field Guide` shelf, and supports explicit numeric entry ordering and programmatic shelf/entry deep-linking.

## Impact

- **Docs / Content**: New `docs/guide/` directory containing 6 ordered markdown guide files (`docs/lore/` remains untouched).
- **Core (`src/core/lore/`)**: Extended `CodexFrontmatter` with optional `order`, guide compendium loader (`guideLoader.ts`), and pure `localStorage`-backed hint state helpers (`onboardingHints.ts` under `src/core/storage/` or `src/ui/common/`).
- **UI (`src/ui/`)**:
  - `src/ui/common/AstralCodexModal.tsx` & `.css`: Two-shelf header (`Field Guide` | `World Lore`), `Reset Tips` button, deep-link props (`initialShelf`, `initialEntryId`).
  - `src/ui/common/SpriteHintBanner.tsx` & `.css`: Reusable dismissible Cosmic Sprite hint bar with `"Read Guide"` link.
  - `src/ui/start/StartScreen.tsx`, `src/ui/camp/CampHub.tsx`, `src/ui/combat/CombatArena.tsx`: Single `Field Guide` button entry points and first-time hint triggers.
  - `src/ui/camp/ActiveSquadDock.tsx`, `src/ui/camp/LivingPyramidView.tsx`, `src/ui/combat/HarvestDistributionModal.tsx`: Clarified Dais vacant slot + direct Welcome Novice action, `?` deep-links, and `Focus Level-Ups` algorithm.
- **Persistence**: No `CampaignState` or `SAVE_VERSION` changes; hint dismissals persist in browser `localStorage`.
