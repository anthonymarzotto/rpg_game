# Tasks

## 1. Remove Obsolete Architecture Docs & Trim `CLASS_PYRAMID.md`

- [ ] 1.1 Relocate the 3 core architectural layer rules (no DOM in `src/core/`, headless Vitest execution, unidirectional state flow) into `AGENTS.md` and a concise orientation into `README.md`, then delete `docs/architecture/CLASS_PACKAGES.md`, `docs/architecture/GAMEPLAY.md`, and `docs/architecture/ARCHITECTURE.md`; verify via `rg` that zero non-archive docs or source files link to the deleted files.
- [ ] 1.2 Trim `docs/architecture/CLASS_PYRAMID.md` by removing stale §2 progression rules while keeping the 100-class master table, tier partition table, and 10-row tessellation / edge-adjacency formulas (§3, §3.1, §3.2); verify no links to deleted `GAMEPLAY.md` remain.

## 2. Update Root, Design, Guide & Planning Docs

- [ ] 2.1 Update `README.md` to replace the broken `docs/plans/DEVELOPMENT_PLAN.md` link with `ACTIVE.md`, `ROADMAP.md`, and `LIVING_PYRAMID_PLAN.md`, fix the tech stack description (pixel sprites + WebP backgrounds, plain CSS + `tokens.css` rather than CSS Modules), link `DESIGN.md`, `GLOSSARY.md`, `docs/guide/`, and `docs/lore/`, and document `npm run dev`/`test`/`build`/`sim*`; verify every markdown link resolves on disk.
- [ ] 2.2 Update `DESIGN.md` to replace machine-local `file:///c:/Repos/rpg_game/...` links with relative links, remove nonexistent `--color-class-*` tokens (retaining archetype tokens and referencing `ClassPackage` palettes), fix `public/assets/art/` to `public/assets/backgrounds/`, update sprite rotation documentation to 8-directional, and verify all referenced paths/tokens exist in `src/`.
- [ ] 2.3 Align the League Points formula (`1★ = 1, 2★ = 2, 3★ = 3`, zero depth weighting, zero Face-Off bonus) across `docs/architecture/GLOSSARY.md`, `docs/plans/ROADMAP.md`, and `docs/plans/LIVING_PYRAMID_PLAN.md`, mark Phases `2A–2C` completed in `ROADMAP.md`, remove stale `UX.30`/`Bloodbound Shard` references, and update `LIVING_PYRAMID_PLAN.md` to reflect the shipped twin-view Nexus tab; verify consistency against `src/core/campaign/leagueScoring.ts`.
- [ ] 2.4 Remove the hardcoded `(88 Classes)` count from the heading in `docs/PIXEL_TOKEN_PROMPTS.md`, clarify adjacent (1-hex) Front-arc Stealth spotting in `docs/guide/05_positioning_and_tactics.md`, clean legacy wording (`UX.15`, `UX.34`) in `docs/plans/ACTIVE.md`, and prefix `AGENTS.md` §5 with an explicit "When running in a Windows local sandbox" guard; verify `guideLoader` tests pass.
- [ ] 2.5 Parameterize the hardcoded `12x12` heading in `src/core/combat/crossClassMatchups.ts` (`${classCount}x${classCount}`), run `npm run sim:matrix` to regenerate `docs/reports/1v1_cross_class_matrix.md`, and verify the output header reads `18x18`.

## 3. OpenSpec Governance & Final Verification

- [ ] 3.1 Update `openspec/config.yaml` to require checking existing `openspec/specs/` for overlapping requirements before creating new ones (emitting `MODIFIED`/`REMOVED` deltas), add `DESIGN.md` / `GLOSSARY.md` sync checks, and add `Quick Start` and `Attributes & Combat Stats` to the `docs/guide/` topic list; verify `openspec validate --all` succeeds.
- [ ] 3.2 Run `npm test`, `npm run build`, and `openspec validate "audit-phase-2-docs-and-spec-sync"` to verify all tests, Field Guide/Codex loaders, and spec deltas pass cleanly. (No version bump or `CHANGELOG.md` entry required.)
