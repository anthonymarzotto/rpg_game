# Spec Delta

## ADDED Requirements

### Requirement: Clean Production Asset Distribution
Production builds SHALL exclude non-runtime documentation and generator metadata files (`metadata.json`, `README.md`) from `dist/assets/` while preserving all runtime pixel sprite, obstacle, campfire, and background assets, and generator metadata prompt records SHALL match each variant's gender.

#### Scenario: Production dist excludes non-runtime asset metadata
- **WHEN** `npm run build` produces the `dist/` bundle
- **THEN** all runtime sprite PNGs, `campfire.gif`, and `background1..3.webp` exist under `dist/assets/`
- **THEN** zero `metadata.json` or `README.md` files are emitted under `dist/assets/`
