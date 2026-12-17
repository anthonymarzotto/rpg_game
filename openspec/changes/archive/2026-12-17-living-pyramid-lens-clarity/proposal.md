# Proposal

## Why

In the Living Pyramid view, switching from `Territory` to `My Reach` or a Rival Company lens currently keeps every claimed triangle painted in its claiming company's full banner color and every `0★` triangle painted in its Force/Finesse/Focus discipline color, while triangle borders juggle ownership color, `3★` lock state, unlocked class state, open reach, and rival intents all at once. On top of that, `My Reach` uses different highlight/border rules than Rival lenses (even dimming the player's own `3★` locked sanctuaries), adjacent triangles overpaint each other's shared-edge strokes, and the legend never adapts to the active lens—making company lenses noisy and hard to read at a glance.

## What Changes

- **Strict Lens Visual Separation (Option A)**:
  - **`Territory` lens** becomes a clean political ownership map: claimed (`1★`–`3★`) tiles render in their owning company's banner palette, unclaimed (`0★`) tiles stay dark archetype-tinted glass (with player-reachable corners/open tiles subtly legible by fill brightness and label), and reach/unlock dashed borders are omitted so gridlines stay calm and uncluttered (while `3★` locked sanctuaries, Staged highlights, and Rival Intent/Lockout overlays remain clear).
  - **Company lenses (`My Reach` + each Rival Company)** use one unified, company-scoped visual grammar: tiles owned by the focused company (`1★`–`3★`, including `3★` locked sanctuaries) render in that company's solid banner ramp; reachable tiles not owned by the focused company (`0★` dormant or `1★`–`2★` held by another company) render with a soft translucent tint of the focused company's color so the entire frontier reads as one cohesive silhouette; and beyond-reach tiles drop competing colors to a uniform dark slate.
  - **Foreign Holder Cue on Reachable Tiles**: When a tile inside the focused company's reach is currently held (`1★`–`2★`) by a *different* company, its `★` / `★★` star pips render in the current holder's bright banner accent color so players can immediately spot steal/contest opportunities without breaking the company-lens silhouette.
- **Unify `My Reach` with Rival Lenses**: Treat `My Reach` as the player's symmetric Company lens (Gold/Amber palette), keeping the player's own `3★` locked sanctuaries lit and applying the exact same fill, border, and focus rules as Rival Company lenses.
- **Dedicated Inset Frontier Border Layer**: Precompute slightly inset inner triangle vertices in `geometry.ts` and render active frontier borders (solid for company-unlocked classes, dashed for open non-unlocked reach, plus crisp `3★` sanctuary frames) in a dedicated non-interactive SVG layer above the tile mosaic so neighboring triangles never overpaint or clip shared edges.
- **Lens-Aware Legend**: Replace the static player-gold legend in `LivingPyramidView` with a compact legend that adapts to `Territory` vs. Company lenses (tinted dynamically to the focused company's palette).

### Versioning

- **Target Version**: `0.40.1` (**patch** bump from `0.40.0`).
- **Rationale**: Pure UI visual clarity and polish to existing Living Pyramid lenses and legend; introduces no new gameplay mechanics, data models, or save-schema changes.

## Capabilities

### New Capabilities
*(None)*

### Modified Capabilities
- `living-pyramid-view`: Update board rendering, company-colored territory vs. company-lens fill/border separation, `My Reach` symmetry with Rival lenses, non-overlapping inset frontier border rendering, and lens-aware legend requirements.

## Impact

- `src/ui/pyramid/geometry.ts` & `src/ui/pyramid/geometry.test.ts`: Add precomputed `insetPointsStr` on `TriangleGeometry` for crisp non-overlapping inner borders.
- `src/ui/pyramid/LivingPyramidSvg.tsx` & `src/ui/pyramid/LivingPyramidSvg.css`: Separate `Territory` vs. unified Company lens fill/star-pip/border rules, add dedicated `lp-borders-layer` above `lp-mosaic-layer`, and refine star-pip contrast styling.
- `src/ui/camp/LivingPyramidView.tsx`, `src/ui/camp/LivingPyramidView.css`, & `src/ui/camp/LivingPyramidView.test.tsx`: Render a compact lens-aware legend and update/expand component tests covering `Territory`, `My Reach`, Rival lenses, foreign-holder star pips, inset borders, and legend states.
- `package.json` & `CHANGELOG.md`: Patch bump to `0.40.1` with a concise player-facing release note.
