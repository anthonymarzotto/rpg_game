# Design

## Context

See `proposal.md` for motivation. This phase rationalizes the documentation surface area by removing superseded prose mirrors (`CLASS_PACKAGES.md`, `GAMEPLAY.md`, `ARCHITECTURE.md`), trimming `CLASS_PYRAMID.md` to its non-duplicated structural math and 100-class table, reconciling 13 drifted `openspec/specs/` files with shipped behavior, and closing the `openspec/config.yaml` governance gap. No `CampaignState` or storage schema changes are made.

## Goals / Non-Goals

**Goals:**
- Reduce `docs/architecture/` to high-signal, low-drift authorities: `GLOSSARY.md`, trimmed `CLASS_PYRAMID.md` (100-class table + tessellation geometry), and `100 classes pyramid.png`.
- Relocate the 3 enduring layer rules from `ARCHITECTURE.md` into `AGENTS.md` (and a brief orientation in `README.md`) so agents and contributors still see them without maintaining a stale blueprint doc.
- Reconcile every verified contradiction in `openspec/specs/` via proper delta specs so archiving merges them cleanly into main specs.
- Prevent recurring OpenSpec drift by enforcing an existing-spec overlap search rule in `openspec/config.yaml`.

**Non-Goals:**
- Do NOT alter live gameplay formulas, League Points scoring, or class kits (this phase aligns documentation and specs to already-shipped code).
- Do NOT reorganize `openspec/specs/` into nested subdirectories (tracked separately in `docs/plans/ACTIVE.md`).
- Do NOT rewrite all 98 pre-existing `>500 char` warnings across unrelated specs (also tracked separately in `docs/plans/ACTIVE.md`), though every modified requirement in this change stays concise (`<500` chars).

## Decisions

1. **Delete rather than maintain redundant prose docs (`CLASS_PACKAGES.md`, `GAMEPLAY.md`, `ARCHITECTURE.md`):**
   - *Choice:* Remove all three files and prune incoming links in `README.md` and `CLASS_PYRAMID.md`.
   - *Alternative considered:* Auto-generating `CLASS_PACKAGES.md` and rewriting `GAMEPLAY.md`. Rejected because players already read `docs/guide/*` in-game and devs/agents read `openspec/specs/*` + TypeScript data files directly.

2. **Keep `CLASS_PYRAMID.md` strictly as geometry & 100-class reference:**
   - *Choice:* Delete §2 (XP, leveling, caps, signature rules) and retain §1 overview, §3 partition table, §3.1/§3.2 10-row tessellation + edge-adjacency formulas, and the 100-class master table.

3. **Canonical League Points alignment (`1/2/3 LP`):**
   - *Choice:* Align `GLOSSARY.md`, `ROADMAP.md`, and `LIVING_PYRAMID_PLAN.md` §§1, 2, 4 to the shipped strictly additive Star-Rank formula (`1★ = 1, 2★ = 2, 3★ = 3`, 0 depth weighting, 0 Face-Off bonus), keeping any optional future Dare mechanics clearly tagged as Phase 2D.

4. **Preventing future OpenSpec spec contradictions (`openspec/config.yaml`):**
   - *Choice:* Add explicit rules under `specs` and `lifecycle.actions.verify-change` instructing authors/agents to search `openspec/specs/` for overlapping requirements and emit `MODIFIED`/`REMOVED` deltas on existing specs whenever behavior changes, plus verify `DESIGN.md` / `GLOSSARY.md` when design tokens or player-facing terminology change.

## Risks / Trade-offs

- [Deleting `CLASS_PACKAGES.md` / `GAMEPLAY.md` / `ARCHITECTURE.md` might leave stray links in archived changes or guides] → Check all non-archive files (`README.md`, `DESIGN.md`, `AGENTS.md`, `docs/guide/*`, `docs/lore/*`, `docs/plans/*`) via `rg` and update or remove every reference; historical `openspec/changes/archive/` and `docs/plans/archive/` remain untouched as historical records.
- [Regenerating `docs/reports/1v1_cross_class_matrix.md` runs the simulation suite] → Run `npm run sim:matrix` after updating the heading template in `crossClassMatchups.ts` so the generated report stays reproducible.
