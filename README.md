# Astral Tactics

A celestial turn-based tactical RPG featuring a 100-class Constellation Star Pyramid, 2.5D hex-grid positional combat, and **The Living Pyramid** four-company territory league.

---

## Architecture Overview

Astral Tactics follows a strict separation between headless simulation and presentation:

* **Simulation & Campaign Core (`src/core/`)**: Pure deterministic TypeScript with zero React/DOM dependencies—hex geometry, elevation & line-of-sight, Continuous Turn-Based (CTB) initiative, ability/condition resolution, AI heuristics, Living Pyramid territory league, and storage contracts. Every rule runs headlessly in Vitest.
* **Static Game Data (`src/data/`)**: Authoritative catalogs for the 100 classes, class packages, abilities, passives, encounters, Mortal Regions, and Wayfarer wishes.
* **Presentation & UI (`src/ui/`, `src/styles/`)**: React 19 + SVG 2.5D hex arena + 8-directional pixel sprites (`64x64` PNGs) + WebP backdrops, styled with plain CSS stylesheets and custom properties in `src/styles/tokens.css` (no Tailwind CSS, no CSS Modules). State flows unidirectionally from domain state in `src/core/` into reactive React views.

---

## Tech Stack

| Category | Technology | Purpose & Rationale |
| :--- | :--- | :--- |
| **Language** | [TypeScript](https://www.typescriptlang.org/) | Strict typing, robust data contracts, high accuracy for automated testing and tooling. |
| **Bundler & Tooling** | [Vite](https://vitejs.dev/) | Sub-second HMR, optimized production builds, static asset pipeline. |
| **Simulation Core** | Pure TypeScript (Headless) | Pure domain logic with zero DOM or rendering dependencies; deterministic seeded RNG. |
| **Presentation & Arena** | React 19 + SVG + Pixel Sprites | 2.5D extruded SVG hex arena, 8-directional `64x64` pixel art standees (with vector fallback), and WebP backgrounds. |
| **HUD & Styling** | [React](https://react.dev/) + Plain CSS (`tokens.css`) | Declarative UI styled via plain `.css` stylesheets, design tokens (`src/styles/tokens.css`), and shared utilities (`src/styles/utilities.css`). |
| **Testing & Simulation** | [Vitest](https://vitest.dev/) | High-speed headless unit, integration, UI, and combat balance simulation runner. |
| **Client Persistence** | IndexedDB (`idb-keyval`) & `localStorage` | IndexedDB for 3-slot Company saves and JSON export/import; `localStorage` for user settings and onboarding hints. |

---

## Commands

* `npm run dev` — Start the local Vite development server (enables localhost-only Dev Modes and Rival Camp Lab).
* `npm test` — Run the full Vitest unit and integration test suite.
* `npm run build` — Run TypeScript typechecking (`tsc`) and build the production bundle into `dist/`.
* `npm run sim` — Run the core combat balance simulation test.
* `npm run sim:matrix` — Regenerate the cross-class 1v1 win-rate matrix (`docs/reports/1v1_cross_class_matrix.md`).
* `npm run sim:benchmarks` — Regenerate same-tier peer (`docs/reports/tier_peer_benchmarks.md`), stage-band & campaign threat-budget (`docs/reports/squad_stage_benchmarks.md`), and highest-tier parity (`docs/reports/squad_normalized_benchmarks.md`) balance reports.

---

## Documentation

### Design, Lexicon & Reference
* [Design System & Aesthetic Guide](DESIGN.md)
* [Canonical Thematic Glossary & Style Guide](docs/architecture/GLOSSARY.md)
* [100-Class Pyramid Catalog & Tessellation Math](docs/architecture/CLASS_PYRAMID.md)
* [Behavioral Specifications (`openspec/specs/`)](openspec/specs/)

### Player Field Guide & Lore (In-Game)
* [Field Guide Articles](docs/guide/)
* [Astral Codex Lore Compendium](docs/lore/README.md)

### Planning & Tracking
* [Active Focus & Sprint Board](docs/plans/ACTIVE.md)
* [Strategic Roadmap](docs/plans/ROADMAP.md)
* [Living Pyramid Horizon 2 Plan](docs/plans/LIVING_PYRAMID_PLAN.md)
