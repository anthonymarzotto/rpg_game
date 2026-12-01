# Design

## Context

See `proposal.md` for motivation and scope. Structurally, `Unit.gender` (`'male' | 'female'`) already exists in `src/core/types/unit.ts` and persists in IndexedDB saves, and all 11 UI surfaces render sprites exclusively through `src/ui/combat/tokenAssets.ts`. On disk, all 19 authored class folders under `public/assets/tokens/pixel/` now follow `<classNo>_human/<male|female>/rotations/<direction>.png` (with no `Idle/` subdirectory). Vite builds with `base: './'` (`vite.config.ts`) and copies `public/` verbatim into `dist/` for `gh-pages -d dist`.

## Goals / Non-Goals

**Goals:**
- Resolve pixel token URLs for both `male` and `female` sprites across all 19 authored classes via a single centralized module (`src/ui/combat/tokenAssets.ts`), keeping GitHub Pages subpath (`BASE_URL`) compatibility and exact-case Linux disk parity.
- Deterministically assign `'male' | 'female'` genders across campaign creation (guaranteeing a mixed Trial 1 squad), camp Novice recruitment, and procedural enemy generation.
- Pair generated player recruits with gender-matched first names from `src/data/names.ts` while maintaining backward compatibility for existing callers and tests.
- Clean up minor gendered copy (`witch.ts`, `RIVAL_COMPANY_NAMES`) and log the deferred class-preview stretch goal in `docs/plans/ACTIVE.md`.

**Non-Goals:**
- In-camp appearance/gender toggling or inline name reroll buttons in `HeroProgressionDrawer`.
- Gender-aware class preview sprites in the Constellation Inspector (tracked as `UX.29` in `docs/plans/ACTIVE.md` for future work).
- Recruit candidate picker UI at the Nexus Hearth (deferred to future camp design).
- Changes to `docs/PIXEL_TOKEN_PROMPTS.md` or `SAVE_VERSION` schema migrations.

## Decisions

### 1. Path-Segment Whitelist Format in `AVAILABLE_PIXEL_TOKENS`
- **Decision**: Represent entries in `AVAILABLE_PIXEL_TOKENS` as `<classNo>_<race>/<gender>` strings (e.g., `'000_human/male'`, `'000_human/female'`), built cleanly from the 19 authored class-race base IDs × `['male', 'female']` (or explicitly listed). `resolvePixelTokenBase(unit)` returns that exact `<classNo>_<race>/<gender>` segment, and both `resolvePixelRotationPath` and `getUnitTokenUrls` construct:
  `${BASE_URL}assets/tokens/pixel/${pixelBase}/rotations/${rotation}.png`
- **Fallback Chain**: Normalize `const gender = unit.gender ?? 'male'` and `const race = unit.race ?? 'human'`, then check in order:
  1. `${classNo}_${race}/${gender}`
  2. `${classNo}_${race}/${altGender}`
  3. `${classNo}_human/${gender}`
  4. `${classNo}_human/male`
  5. `null` (vector fallback)
- **Rationale**: Keeps `AVAILABLE_PIXEL_TOKENS: Set<string>` and `resolvePixelTokenBase(unit): string | null` API-compatible for callers and tests, naturally supports partial future Tier 5 sets (e.g., if a class initially only ships one gender), and makes the exact-case disk parity test straightforward (`const [folder, gender] = tokenId.split('/')`).
- **Alternative Considered**: Changing `AVAILABLE_PIXEL_TOKENS` to a `Record<string, readonly UnitGender[]>` map. Rejected because it breaks the existing `Set<string>` export contract in tests without meaningfully reducing complexity.

### 2. GitHub Pages Bundle & Case-Sensitivity Safeguard
- **Decision**: Keep Vite's `base: './'` + `public/.nojekyll` + `${BASE_URL}` prefixing unchanged, and upgrade the exact-case disk parity test in `src/ui/combat/tokenAssets.test.ts` to inspect `fs.readdirSync` exact casing at every directory level: `public/assets/tokens/pixel/<folder>`, `<folder>/<gender>`, `<folder>/<gender>/rotations`, and all 8 `<rot>.png` files, while also asserting no stray `Idle` folder is expected.
- **Rationale**: Vite automatically copies `public/` into `dist/` and cleans `dist/` on each `npm run build`, so no bundler config changes are needed. The actual failure mode on GitHub Pages (Linux) is case mismatch or stale folder naming (as occurred previously with `Idle` vs `idle` and temporarily on `65_human/Idle`). Enforcing exact-case disk parity in Vitest guarantees broken paths fail before `npm run deploy`.

### 3. Deterministic Mixed-Gender Trial 1 Squad without Slot Bias
- **Decision**: In `createCampaign` (`src/core/campaign/campaignFactory.ts`), pre-roll `squadSize` genders using `rng` (`rng() < 0.5 ? 'male' : 'female'`). If `squadSize >= 2` and all rolled genders are identical, deterministically pick an index `Math.floor(rng() * squadSize)` and flip that slot to the opposite gender before calling `generateProceduralRecruit(unitId, rng, usedNames, gender)`.
- **Decision for `generateProceduralRecruit`**: Accept an optional `gender?: UnitGender` parameter; when omitted (e.g., `recruitNovice` in `src/core/campaign/transitions.ts`), roll `rng() < 0.5 ? 'male' : 'female'` directly.
- **Rationale**: Preserves full seed determinism (verified by `campaignFactory.test.ts`), guarantees Trial 1 always showcases both male and female tokens (and improves Novice silhouette differentiation), avoids hardcoding slot 0 as always male / slot 1 as always female, and keeps camp recruits pure 50/50.
- **Alternative Considered**: Forcing alternating genders `[male, female, male]` or pure independent 50/50. Alternating feels mechanical and predictable; pure 50/50 leaves 25% of new campaigns single-gender on Trial 1.

### 4. Enemy Gender Assignment in `createEnemyUnit`
- **Decision**: Roll `const gender: UnitGender = rng ? (rng() < 0.5 ? 'male' : 'female') : 'male'` once near the top of `createEnemyUnit` (`src/core/campaign/encounterGenerator.ts`) and pass `gender` into `createRecruit` for both Novice and non-Novice branches. Keep `createRecruit` (`src/core/units/unitFactory.ts`) defaulting `options?.gender ?? 'male'` when omitted.
- **Rationale**: Leaves hundreds of deterministic unit/combat tests untouched when calling `createRecruit(...)` without an RNG or gender option, while ensuring every procedurally generated encounter in campaigns and rerolls mixes male and female enemies deterministically across all 19 classes.

### 5. Female First Names Catalog & Backward-Compatible Signature
- **Decision**: Add `FEMALE_FIRST_NAMES: readonly string[]` (~70 curated Firmament everyday-fantasy names, e.g., Lyra, Clara, Astrid, Elena, Mira, Brenna, Isolde, Freya, etc.) in `src/data/names.ts`. Extend `generateProceduralRecruitName(rng, existingNames?, gender: UnitGender = 'male')` to select its first-name pool from `gender === 'female' ? FEMALE_FIRST_NAMES : MALE_FIRST_NAMES`, filtering against already-used first names in `existingNames`. Keep `FANTASY_MALE_NAMES` re-export in `campaignFactory.ts` intact.
- **Rationale**: Keeps existing callers (`generateProceduralRecruitName(rng, existing)`) backward-compatible while ensuring female recruits always receive female names.

## Risks / Trade-offs

- **[Risk] Seeded RNG call count shifts in `createCampaign` and `generateStageEncounter`** → Rolling gender consumes 1 extra `rng()` call per unit (and 1 extra when flipping a single-gender Trial 1 trio). Existing determinism tests (`run1 === run2` for the same seed) remain valid because both runs call the same code path; any test asserting a hardcoded unit name for a fixed seed will be checked and updated if affected.
- **[Risk] Existing IndexedDB campaign saves contain all-male rosters** → Existing saves remain 100% loadable with zero schema migration because `Unit.gender` is already stored as `'male'`, and newly recruited Novices plus all newly generated encounters will immediately include female units.
- **[Risk] Duplicate or ambiguous names between `MALE_FIRST_NAMES` and `FEMALE_FIRST_NAMES`** → Curate `FEMALE_FIRST_NAMES` with zero duplicates within the array and clear alignment to The Firmament's tone; add unit tests verifying pool size (`>= 50`), non-empty entries, uniqueness, and gender-matched selection.
