# Tasks

## 1. Inset Triangle Geometry

- [x] 1.1 Add precomputed `insetPointsStr` (`INSET_FACTOR = 0.065`) to `TriangleGeometry` for all 100 tiles in `src/ui/pyramid/geometry.ts`, and verify unit tests in `src/ui/pyramid/geometry.test.ts` confirm all 100 triangles produce valid inset vertices strictly closer to each centroid than `pointsStr` (`cmd.exe /c npx vitest run src/ui/pyramid/geometry.test.ts`).

## 2. Unified Company Lens & Inset Border Layer in LivingPyramidSvg

- [x] 2.1 Refactor `src/ui/pyramid/LivingPyramidSvg.tsx` to normalize `my-reach` and Rival Company lenses into a unified `FocusedCompanyLens` pipeline (focused company banner fills for owned `1★`–`3★` tiles including `3★` locked sanctuaries, soft focused-company reach tint for reachable non-owned tiles, holder-colored `★`/`★★` star pips with `data-foreign-holder="true"` on foreign-held reachable tiles, muted dark slate fills for out-of-focus tiles, and clean neutral gridlines in `Territory` lens), and add `.lp-tile-stars--foreign` shadow styling in `src/ui/pyramid/LivingPyramidSvg.css`; verify with `LivingPyramidView.test.tsx`.
- [x] 2.2 Add the non-interactive `<g className="lp-borders-layer lp-pointer-none" data-testid="lp-borders-layer">` above `lp-mosaic-layer` in `src/ui/pyramid/LivingPyramidSvg.tsx` using `pt.triangle.insetPointsStr` (rendering only `3★` sanctuary frames in `Territory` lens, and solid unlocked / dashed open-reach / locked owned borders in Company lenses with `data-testid="pyramid-border-<id>"`), and update/add tests in `src/ui/camp/LivingPyramidView.test.tsx` verifying clean `Territory` borders, `My Reach` symmetry (including lit player `3★` sanctuaries), Rival lens parity, foreign-holder star pips, and inset border layer output (`cmd.exe /c npx vitest run src/ui/camp/LivingPyramidView.test.tsx`).

## 3. Lens-Aware Board Legend

- [x] 3.1 Replace the static legend in `src/ui/camp/LivingPyramidView.tsx` and update swatch styles in `src/ui/camp/LivingPyramidView.css` to render a compact lens-aware legend (`data-legend-mode="territory" | "company"`), dynamically tinted to the focused company's banner palette in `My Reach` and Rival lenses, and add component tests in `src/ui/camp/LivingPyramidView.test.tsx` verifying `Territory`, `My Reach`, and Rival legend output (`cmd.exe /c npx vitest run src/ui/camp/LivingPyramidView.test.tsx`).

## 4. Release Metadata & Full Verification

- [x] 4.1 Bump `package.json` version from `0.40.0` to `0.40.1` and add a concise, strictly end-user-facing `0.40.1` entry to `CHANGELOG.md` summarizing the clearer Territory vs. Company reach lenses, foreign-holder star markers, sharper non-overlapping frontier borders, and lens-aware legend; verify `package.json` and `CHANGELOG.md` versions match.
- [x] 4.2 Run the full test suite (`cmd.exe /c npm test`) and production build (`cmd.exe /c npm run build`) and confirm both pass with zero errors.
