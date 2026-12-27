# Proposal

## Why

While player-facing guides (`docs/guide/`, `docs/lore/`, `CHANGELOG.md`) stayed fresh thanks to `openspec/config.yaml` guardrails, older high-level docs (`CLASS_PACKAGES.md`, `GAMEPLAY.md`, `ARCHITECTURE.md`, `CLASS_PYRAMID.md`, `README.md`, `DESIGN.md`) and several earlier `openspec/specs/` files drifted substantially from the shipped codebase. Deleting obsolete drift-prone docs, trimming `CLASS_PYRAMID.md` to its canonical 100-class geometry table, reconciling contradictory OpenSpec specs, and closing the `openspec/config.yaml` governance gap restores a single, trustworthy source of truth across documentation and specs.

## What Changes

- **Remove obsolete / duplicated architecture docs**:
  - Delete `docs/architecture/CLASS_PACKAGES.md` (redundant mirror of `src/data/packages/*.ts` and `openspec/specs/tier-*`).
  - Delete `docs/architecture/GAMEPLAY.md` (superseded by live `docs/guide/*` + `openspec/specs/*` + `src/core/config/balance.ts`).
  - Delete `docs/architecture/ARCHITECTURE.md` after relocating its 3 core layer rules (no DOM in `src/core/`, headless Vitest execution, unidirectional state flow) into `AGENTS.md` and a concise layer summary into `README.md`.
- **Trim & update remaining architecture, design, and tracking docs**:
  - Trim `docs/architecture/CLASS_PYRAMID.md` to the 100-class master table, tier partition table, and 10-row tessellation / edge-adjacency geometry math (removing stale §2 progression rules superseded by OpenSpec & Field Guide).
  - Update `README.md` to remove the broken `docs/plans/DEVELOPMENT_PLAN.md` link, fix inaccurate tech stack claims (`CSS Modules`, "no raster assets"), link active docs/plans (`ACTIVE.md`, `ROADMAP.md`, `LIVING_PYRAMID_PLAN.md`, `DESIGN.md`, `GLOSSARY.md`, `docs/guide/`, `docs/lore/`), and add `dev`/`test`/`build`/`sim*` commands.
  - Update `DESIGN.md` to replace machine-local `file:///c:/Repos/rpg_game/...` links, remove nonexistent `--color-class-*` tokens (retaining only archetype tokens and referencing `ClassPackage` palettes), fix `public/assets/backgrounds/`, update sprite rotation count to 8-directional, and document the plain-CSS / non-Tailwind convention.
  - Align the League Points formula (`1★ = 1, 2★ = 2, 3★ = 3`, zero depth weighting, zero Face-Off bonus) across `docs/architecture/GLOSSARY.md`, `docs/plans/ROADMAP.md`, and `docs/plans/LIVING_PYRAMID_PLAN.md`; mark Phases `2A–2C` completed in `ROADMAP.md`, remove stale `ACTIVE.md` / `Bloodbound Shard` references, and update `LIVING_PYRAMID_PLAN.md` to describe the shipped twin-view Nexus tab rather than a dialog.
  - Remove the drift-prone numeric count `(88 Classes)` from the heading in `docs/PIXEL_TOKEN_PROMPTS.md`.
  - Apply low-priority doc & report fixes: clarify adjacent (1-hex) Front-arc Stealth spotting in `docs/guide/05_positioning_and_tactics.md`, parameterize the hardcoded `12x12` heading in `src/core/combat/crossClassMatchups.ts` as `${classCount}x${classCount}` and regenerate `docs/reports/1v1_cross_class_matrix.md`, clean legacy wording in `docs/plans/ACTIVE.md` (`UX.15`, `UX.34`), and add a Windows-only scope guard to `AGENTS.md` §5.
- **Reconcile drifted `openspec/specs/` & strengthen `openspec/config.yaml`**:
  - Reconcile contradictions in `campaign-progression`, `camp-hub`, `encounter-generation`, `tier-3-highwayman`, `campaign-game-loop`, `off-node-progression`, and the 7 legacy single-gender class token specs (`tier-2-classes`, `tier-3-cat-burglar`, `tier-4-dragoon`, `tier-4-ballistician`, `tier-4-philanderer`, `tier-4-theurge`, `tier-4-arcanist`).
  - Update `openspec/config.yaml` to require checking existing `openspec/specs/` for overlapping requirements (emitting `MODIFIED`/`REMOVED` deltas instead of leaving contradictions), add `DESIGN.md`/`GLOSSARY.md` sync checks, and update the `docs/guide/` topic list to include `Quick Start` and `Attributes & Combat Stats`.

### Version Assessment

- **Target Version**: No version bump (`0.43.1` unchanged)
- **Rationale**: Pure documentation rationalization, OpenSpec spec reconciliation, and generator heading cleanup. The single Field Guide wording clarification (`docs/guide/05_positioning_and_tactics.md`) reflects existing shipped mechanics without altering gameplay, UI behavior, or public contracts.

## Capabilities

### New Capabilities
<!-- None — this change reconciles existing capabilities against shipped behavior. -->

### Modified Capabilities
- `campaign-progression`: Reconcile `Battle Defeat Reconciliation` with `campaign-game-loop` and `transitions.ts` (defeat advances stage, clears staged ground/encounter, and resolves rival stakes).
- `camp-hub`: Reconcile `Smart Two-Way Unit Swapping` with dynamic Trial Budget (removing the obsolete 3-hero cap), fix `Quickstep` stat bonus in `Active Vanguard Display` (`+2 SPD` only), and align recruitment/navigation copy.
- `encounter-generation`: Remove obsolete `Squad Threat Evaluation` requirement that contradicts `Stage-Scaled Threat Budget`.
- `tier-3-highwayman`: Reconcile `Stand and Deliver! Execution` with shipped `20` CTB delay rolling Finesse vs. Resolve.
- `campaign-game-loop`: Reconcile `Start Screen Navigation` button labels (`✦ Start New Company`, `✦ Resume Journey`).
- `off-node-progression`: Reconcile `Wayfarer's Zenith` eligibility (any tri-hybrid off-node) and `Spark` range (`3`).
- `tier-2-classes`: Reconcile legacy single-gender `_human_male` token requirement to `<no>_human/<gender>`.
- `tier-3-cat-burglar`: Reconcile legacy single-gender `_human_male` token requirement to `<no>_human/<gender>`.
- `tier-4-dragoon`: Reconcile legacy single-gender `_human_male` token requirement to `<no>_human/<gender>`.
- `tier-4-ballistician`: Reconcile legacy single-gender `_human_male` token requirement to `<no>_human/<gender>`.
- `tier-4-philanderer`: Reconcile legacy single-gender `_human_male` token requirement to `<no>_human/<gender>`.
- `tier-4-theurge`: Reconcile legacy single-gender `_human_male` token requirement to `<no>_human/<gender>`.
- `tier-4-arcanist`: Reconcile legacy single-gender `_human_male` token requirement to `<no>_human/<gender>`.

## Impact

- **Deleted docs**: `docs/architecture/CLASS_PACKAGES.md`, `docs/architecture/GAMEPLAY.md`, `docs/architecture/ARCHITECTURE.md`
- **Updated docs**: `README.md`, `DESIGN.md`, `AGENTS.md`, `docs/architecture/CLASS_PYRAMID.md`, `docs/architecture/GLOSSARY.md`, `docs/guide/05_positioning_and_tactics.md`, `docs/plans/ACTIVE.md`, `docs/plans/ROADMAP.md`, `docs/plans/LIVING_PYRAMID_PLAN.md`, `docs/PIXEL_TOKEN_PROMPTS.md`, `docs/reports/1v1_cross_class_matrix.md`
- **OpenSpec**: `openspec/config.yaml` and 13 synced specs under `openspec/specs/`
- **Code**: `src/core/combat/crossClassMatchups.ts` (1-line dynamic matrix heading fix)
