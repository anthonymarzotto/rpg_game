# Spec Delta

## ADDED Requirements

### Requirement: Single-Source ClassPackage Token and Palette Derivation
Pixel token availability (`AVAILABLE_PIXEL_TOKENS`) and class badge color palettes (`CLASS_BADGE_PALETTES`) SHALL be derived dynamically from registered `ClassPackage` metadata (`hasPixelTokens`, `badgePalette`) keyed strictly by canonical kebab-case `ClassId`, without parallel hardcoded class whitelists or hyphenless alias keys, and a Vitest parity suite SHALL verify that every authored package has valid badge colors, resonant loadout legality, and all 16 gendered rotation PNGs on disk.

#### Scenario: Newly authored class package automatically registers badge palette and pixel tokens
- **WHEN** a new `ClassPackage` declares `badgePalette` and `hasPixelTokens: true` in `src/data/packages/`
- **THEN** `getClassBadgePalette(pkg.classId)` returns its declared palette and `resolveTokenAssetPath` resolves its `<no>_human/<gender>/rotations/<dir>.png` assets without editing `src/ui/combat/tokenAssets.ts`

#### Scenario: Authored class parity test verifies coverage automatically
- **WHEN** the class package parity test suite runs via `npm test`
- **THEN** every registered authored `ClassPackage` is verified to have a valid `badgePalette`, a `validateUnitLoadout`-passing `defaultResonantLoadout`, and all 16 exact-case `male`/`female` rotation PNGs present on disk
