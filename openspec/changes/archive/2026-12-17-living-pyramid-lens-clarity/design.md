# Design

## Context

See `proposal.md` for motivation and `specs/living-pyramid-view/spec.md` for target visual behavior.

Currently, `src/ui/pyramid/LivingPyramidSvg.tsx` renders all 100 constellation triangles in a single `<g className="lp-mosaic-layer">` pass using shared vertex coordinates from `src/ui/pyramid/geometry.ts`. Across all lenses (`territory`, `my-reach`, and rival company IDs), `fill` is computed unconditionally from `ownerPalette` (or `pt.color` for `0★`), `my-reach` shares `territory`'s mixed stroke branch and dims player-owned `3★` tiles, and `LivingPyramidView.tsx` renders a static player-gold legend.

No core simulation, board logic (`src/core/campaign/pyramidBoard.ts`), `CampaignState`, or persistence (`SAVE_VERSION`) changes are required.

## Goals / Non-Goals

**Goals:**
- Separate `Territory` (multi-company ownership map with clean neutral gridlines) from Company lenses (`My Reach` + Rival Companies, single-company footprint & reach map).
- Unify `My Reach` and Rival Company lenses onto one shared `FocusedCompanyLens` rendering pipeline so both obey identical fill, `3★` sanctuary, foreign-holder star pip, and border rules.
- Eliminate shared-edge stroke clipping/overpainting by rendering active frontier and sanctuary borders in a dedicated non-interactive inset border layer (`lp-borders-layer`) above the tile mosaic.
- Adapt the board legend dynamically to `Territory` vs. Company lenses using the focused company's banner palette.

**Non-Goals:**
- Changing `CampaignState`, `PyramidBoardState`, reachability rules, rival intent logic, or `SAVE_VERSION` (remains unchanged; no storage migration or `importCampaignJson` updates needed).
- Moving `Unlocked` status to an interior icon pip (kept as solid inset border per Option A + existing spec convention).
- Computing merged outer perimeter polylines around contiguous reachable regions (inset per-tile polygons provide clean separation with minimal complexity).

## Decisions

### 1. Precomputed Inset Triangle Geometry (`src/ui/pyramid/geometry.ts`)
- **Decision**: Extend `TriangleGeometry` with a precomputed `readonly insetPointsStr: string` generated once at module initialization by interpolating each triangle vertex toward `(centroidX, centroidY)` by `INSET_FACTOR = 0.065`.
- **Rationale**: With `ROW_HEIGHT = 62`, the triangle inradius is `~20.67` SVG units. Moving vertices `6.5%` toward the centroid pulls every edge `~1.34` units inward—enough for a `1.7`-wide stroke to stay completely inside its own tile with a visible gap against an adjacent tile's inset border, without cramping `★` pips or class labels. Precomputing once avoids per-render string allocation.
- **Alternative Considered**: Rendering borders on original shared vertices in a z-sorted pass. Rejected because adjacent tiles with different border styles (e.g., solid unlocked next to dashed open reach) would still overlap on the shared edge and let one hide the other.

### 2. Unified `FocusedCompanyLens` Pipeline (`src/ui/pyramid/LivingPyramidSvg.tsx`)
- **Decision**: Normalize `activeLens !== 'territory'` into a single resolved `focusedCompany` descriptor:
  - `'my-reach'` → `id: 'player'`, `palette: PLAYER_OWNER_PALETTE`, `primaryHex: '#f59e0b'`, `lightHex: '#fde68a'`, `unlockedIds: companyUnlockedIds`, `reachableIds`.
  - Rival ID → `id: rival.id`, `palette: resolveOwnerTilePalette(rival.id, rivalsById)`, `primaryHex: rival.bannerColor.primaryHex`, `lightHex: rival.bannerColor.lightHex`, `unlockedIds: rivalUnlockedSet`, `reachableIds: rivalReachableSet`.
- **Fill & Opacity Rules**:
  - **`Territory` lens**:
    - Claimed (`1★`–`3★`): `ownerPalette.rank1Fill` (`0.78`), `rank2Fill` (`0.86`), `rank3Fill` (`0.90`).
    - Unclaimed (`0★`): `pt.color` at `0.40` if player-reachable (`0.72` if staged, `0.30` if hovered/pinned), else `0.14`.
    - Base polygon stroke: uniform subtle grid hairline (`rgba(15, 23, 42, 0.55)` on claimed tiles; `rgba(148, 163, 184, 0.22)` on unclaimed tiles; `strokeWidth = 0.9`, no `strokeDasharray`).
  - **Company lens (`My Reach` or Rival)**:
    - Owned by focused company (`ownerId === focused.id`, including `3★`): `focused.palette.rank1Fill` (`0.80`), `rank2Fill` (`0.88`), `rank3Fill` (`0.92`).
    - Reachable & not owned by focused company (`isFocusedReachable && ownerId !== focused.id`): `focused.primaryHex` at `0.24` opacity (`0.34` if staged or focused rival's intent target; `0.32` if hovered/pinned).
    - Unlocked by focused company, foreign-owned & `3★` locked (edge case where another company sealed a class this company unlocked): muted slate `#1e293b` at `0.42` opacity so the solid unlocked border remains clear without implying ownership.
    - Out of focus (neither owned, reachable, nor unlocked by focused company): uniform muted slate `#1e293b` at `0.34` opacity (`0.42` on hover/pin), stripping away competing rival and archetype colors.
- **Foreign-Holder Star Pips**:
  - When a reachable tile in a Company lens is held (`1★`–`2★`) by a *different* company (`ownerId !== focused.id`), its `★`/`★★` text uses `ownerPalette.starInk` (`#fef08a` gold, `#fda4af` crimson-light, `#5eead4` teal-light, `#c4b5fd` violet-light) at full opacity with dark text shadow (`.lp-tile-stars--foreign`) and `data-foreign-holder="true"` so steal targets stand out cleanly without polluting the polygon fill.
  - Out-of-focus claimed tiles keep muted star pips (`#94a3b8` at `0.35` opacity) for faint spatial orientation without competing against the focused frontier.
- **Labels**:
  - `Territory`: corners, player-reachable tiles, claimed tiles, intent tiles, staged, and pinned.
  - Company lens: tiles in focused scope (`owned || reachable || unlocked`), focused intent target, staged (in `my-reach`), pinned, and hovered.
- **Alternative Considered**: Desaturating rival fills inside reach lenses via SVG filters (`feColorMatrix`). Rejected because dimmed/desaturated hues across 4 companies still create visual noise and muddy contrast compared to a single clean reach tint + bright holder-colored star pips.

### 3. Dedicated Inset Border Layer (`lp-borders-layer`)
- **Decision**: Add `<g className="lp-borders-layer lp-pointer-none" data-testid="lp-borders-layer">` directly between `lp-mosaic-layer` and `lp-intents-layer`, rendering `<polygon points={pt.triangle.insetPointsStr} fill="none" ... />` for tiles with an active border state:
  - **`Territory` lens**: only `3★` locked sanctuaries render a crisp inset frame (`ownerPalette.lockedStroke`, `strokeWidth = 1.6`). Zero dashed/solid reach borders appear in `Territory`.
  - **Company lens**:
    - `isFocusedUnlocked` → solid `focused.lightHex`, `strokeWidth = 1.7` (`data-border-style="solid"`).
    - `isFocusedReachable && !isFocusedUnlocked` → dashed `focused.lightHex` at `0.88` opacity, `strokeWidth = 1.45`, `strokeDasharray="4.5 2.8"` (`data-border-style="dashed"`).
    - `isLocked && isOwnedByFocused && !isFocusedUnlocked` → solid `focused.palette.lockedStroke`, `strokeWidth = 1.6` (`data-border-style="locked"`).
  - Preserve `data-border-style` (`'solid' | 'dashed' | 'locked' | 'muted'`) on each tile `<g>` and attach `data-testid="pyramid-border-${classId}"` to rendered inset border polygons so existing and new tests can assert border rendering unambiguously.
- **Rationale**: Separates polygon fills from semantic borders cleanly, guarantees borders are never clipped by subsequent tiles in DOM order, and keeps intent banners (`lp-intents-layer`) and hover/pin/staged outlines (`lp-highlights-layer`) strictly on top.

### 4. Lens-Aware Legend (`src/ui/camp/LivingPyramidView.tsx` & `.css`)
- **Decision**: Render `.lp-legend` with `data-legend-mode={activeLens === 'territory' ? 'territory' : 'company'}`:
  - `territory`: `0★ Open`, `1★–2★ Claimed`, `3★ Locked`, `Staged`, `⚔ Rival Bout`.
  - `my-reach` / `<rivalId>`: dynamically styled swatches using the focused company's `primaryHex` / `lightHex` — `Owned`, `Open Reach` (tinted + dashed), `Unlocked` (solid border), `Holder ★` (star glyph), plus `Staged` (in `my-reach`) or `⚑ Intent` (in a Rival lens).
- **Rationale**: Eliminates the mismatch where switching lenses changed border/fill semantics while the legend stayed frozen on Player gold swatches.

## Risks / Trade-offs

- **Fresh Round-1 Board Discoverability in `Territory` Lens**: Removing dashed reach borders from `Territory` could make the 3 starting corners (`Warrior`, `Thief`, `Wizard`) slightly subtler on Round 1 before any claims exist. → **Mitigation**: Keep `0★` player-reachable tiles visibly brighter (`0.40` archetype fill vs. `0.14` beyond-reach) with full white class labels, and show `0★ Open` in the `Territory` legend.
- **Star-Pip Contrast on Foreign-Held Reachable Tiles**: Colored `★`/`★★` glyphs on a translucent company-tinted fill must stay readable for all 4 × 3 company pairs (e.g., violet pips on crimson tint). → **Mitigation**: Use each holder's bright `starInk` (`lightHex` / `#fef08a`) paired with a dark drop-shadow (`text-shadow: 0 1px 3px rgba(7, 10, 24, 0.95)`) and keep the reach tint soft (`0.24` opacity) against the dark board backdrop.
- **Existing Test Expectations on Default `Territory` Lens**: `LivingPyramidView.test.tsx` currently asserts `data-border-style="solid"` / `"dashed"` and `stroke-dasharray="4.5 2.8"` on the default `'territory'` lens. → **Mitigation**: Update that test to verify clean gridlines in `'territory'` and solid/dashed inset borders in `'my-reach'` and Rival lenses, matching the updated `living-pyramid-view` spec.
