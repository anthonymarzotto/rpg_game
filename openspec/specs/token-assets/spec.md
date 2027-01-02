# Token Assets Specification

## Purpose
Provides centralized resolution, preloading, and display styling for unit pixel tokens, multi-directional sprites, and class badge palettes across tactical combat and camp UI surfaces.

## Requirements

### Requirement: Pixel Token Asset Whitelist and Resolution
The system SHALL resolve pixel sprite token paths for all authored classes across Novice, Tier-1, Tier-2, Tier-3, and Tier-4 classes (Warrior, Cavalier, Knight, Berserker, Highwayman, Warlock, Thief, Infiltrator, Cat Burglar, Witch, Sorcerer, Wizard, Shieldbearer, Dragoon, Ballistician, Philanderer, Theurge, and Arcanist) using 8-directional rotation assets for both `male` and `female` unit presentations under `${BASE_URL}assets/tokens/pixel/<classNo>_<race>/<gender>/rotations/<direction>.png`, falling back gracefully (exact race/gender -> alternate gender same race -> human same gender -> human male -> vector fallback `null`) when specific sprite sets are unavailable.

#### Scenario: Resolving female pixel tokens for any authored class
- **WHEN** `resolveTokenAssetPath` is called for a unit whose `gender` is `'female'` and active class is an authored class (e.g., Warrior `00`, Ballistician `65`, Theurge `79`, Arcanist `96`)
- **THEN** the system resolves the corresponding pixel sprite URL from `${BASE_URL}assets/tokens/pixel/<classNo>_human/female/rotations/<direction>.png` matching the unit's facing direction

#### Scenario: Resolving Tier-4 Shieldbearer pixel tokens
- **WHEN** `resolveTokenAssetPath` is called for a unit whose active class is Shieldbearer
- **THEN** the system resolves the corresponding pixel sprite URL from `${BASE_URL}assets/tokens/pixel/05_human/<gender>/rotations/<direction>.png` matching the unit's gender and facing direction

#### Scenario: Resolving Tier-4 Philanderer pixel tokens
- **WHEN** `resolveTokenAssetPath` is called for a unit whose active class is Philanderer
- **THEN** the system resolves the corresponding pixel sprite URL from `${BASE_URL}assets/tokens/pixel/84_human/<gender>/rotations/<direction>.png` matching the unit's gender and facing direction

#### Scenario: Resolving Tier-4 Theurge pixel tokens
- **WHEN** `resolveTokenAssetPath` is called for a unit whose active class is Theurge
- **THEN** the system resolves the corresponding pixel sprite URL from `${BASE_URL}assets/tokens/pixel/79_human/<gender>/rotations/<direction>.png` matching the unit's gender and facing direction

#### Scenario: Resolving Tier-4 Arcanist pixel tokens
- **WHEN** `resolveTokenAssetPath` is called for a unit whose active class is Arcanist
- **THEN** the system resolves the corresponding pixel sprite URL from `${BASE_URL}assets/tokens/pixel/96_human/<gender>/rotations/<direction>.png` matching the unit's gender and facing direction

#### Scenario: Resolving Tier-3 hybrid pixel tokens
- **WHEN** `resolveTokenAssetPath` is called for a unit whose active class is Cavalier, Berserker, Highwayman, Warlock, or Witch
- **THEN** the system resolves the corresponding pixel sprite URL from `${BASE_URL}assets/tokens/pixel/<classNo>_human/<gender>/rotations/<direction>.png` matching the unit's gender and facing direction

#### Scenario: Resolving relative BASE_URL for GitHub Pages subpath deployment
- **WHEN** `resolveTokenAssetPath` or `getUnitTokenUrls` constructs pixel sprite URLs in a Vite build configured with `base: './'`
- **THEN** all returned URLs are prefixed with the normalized Vite `BASE_URL` and omit any legacy `/Idle/` directory segment

#### Scenario: Graceful fallback for ungenerated sprites
- **WHEN** `resolveTokenAssetPath` is called for a class without generated pixel assets
- **THEN** the system returns `null`, allowing the UI to render the procedural vector token fallback

#### Scenario: Defensive default when unit gender is omitted
- **WHEN** `resolveTokenAssetPath` is called for a legacy unit whose `gender` field is undefined
- **THEN** the resolver defaults to `'male'` without throwing an error

### Requirement: Class Badge Color Palettes
The system SHALL provide distinct, accessible primary and border color palettes for all authored classes and export a lookup helper that resolves the appropriate palette with a graceful fallback for unmapped classes.

#### Scenario: Resolving badge palette for Tier-4 Shieldbearer
- **WHEN** `getClassBadgePalette` is requested for `shield-bearer`
- **THEN** the system returns the class's dedicated Slate Iron primary (`#334155`) and Emerald border (`#10b981`) hex colors

#### Scenario: Resolving badge palette for Tier-4 Philanderer
- **WHEN** `getClassBadgePalette` is requested for `philanderer`
- **THEN** the system returns the class's dedicated Velvet Rose primary (`#9f1239`) and Rose Crimson border (`#f43f5e`) hex colors

#### Scenario: Resolving badge palette for Tier-4 Theurge
- **WHEN** `getClassBadgePalette` is requested for `theurge`
- **THEN** the system returns the class's dedicated Empyrean Azure primary (`#1e3a8a`) and Celestial Gold border (`#f59e0b`) hex colors

#### Scenario: Resolving badge palette for Tier-4 Arcanist
- **WHEN** `getClassBadgePalette` is requested for `arcanist`
- **THEN** the system returns the class's dedicated Deep Arcane Violet primary (`#5b21b6`) and Geometric Emerald border (`#10b981`) hex colors

#### Scenario: Resolving badge palette for Tier-3 classes
- **WHEN** `getClassBadgePalette` is requested for `cavalier`, `berserker`, `highwayman`, `warlock`, or `witch`
- **THEN** the system returns the class's dedicated primary and border hex colors

#### Scenario: Resolving badge palette for Tier-2 classes
- **WHEN** `getClassBadgePalette` is requested for `knight`, `infiltrator`, or `sorcerer`
- **THEN** the system returns distinct primary and border hex colors tailored to their archetypes

#### Scenario: Fallback for unknown class
- **WHEN** `getClassBadgePalette` is requested for an unknown or undefined class ID
- **THEN** the system returns a neutral slate fallback palette without error

### Requirement: Unit Status Card Badge Theming
The combat status overlay SHALL render unit class badges styled dynamically according to the unit's active class badge palette.

#### Scenario: Displaying active unit status card
- **WHEN** an active combatant's unit card is displayed in `UnitStatusCard`
- **THEN** the class role badge displays the unit's current level and class name with styling derived from the unit's class badge palette

### Requirement: Exact-Case Gendered Pixel Token Asset Parity
Every pixel token entry registered in `AVAILABLE_PIXEL_TOKENS` (covering both `male` and `female` variants across Novice and all 20 authored classes — 21 token sets total, including Weapon Master `06_human`, Pugilist `04_human`, Ballistician `65_human`, and Theurge `79_human`) SHALL have matching exact-case asset directories and rotation PNG files on disk at `public/assets/tokens/pixel/<classNo>_<race>/<gender>/rotations/<direction>.png` for all 8 standard directions (`east`, `north-east`, `north`, `north-west`, `west`, `south-west`, `south-east`, `south`), with no legacy `Idle/` subdirectory, ensuring consistent rendering across both Windows development servers and case-sensitive GitHub Pages hosts.

#### Scenario: All whitelisted male and female pixel tokens pass exact-case disk parity validation
- **WHEN** the pixel token asset test suite inspects every whitelisted class and gender variant in `AVAILABLE_PIXEL_TOKENS`
- **THEN** every class folder `<classNo>_<race>` contains exact-case lowercase `male` and `female` subdirectories, each containing an exact-case `rotations` directory with all 8 rotation PNG files present on disk

#### Scenario: Theurge and Ballistician pixel tokens resolve to exact-case gendered files on disk
- **WHEN** `resolveTokenAssetPath` is called for a male or female Theurge (`79_human`) or Ballistician (`65_human`)
- **THEN** the resolved URL `${BASE_URL}assets/tokens/pixel/<classNo>_human/<gender>/rotations/<direction>.png` matches exact-case subdirectories and existing PNG files on disk

### Requirement: Clean Production Asset Distribution
Production builds SHALL exclude non-runtime documentation and generator metadata files (`metadata.json`, `README.md`) from `dist/assets/` while preserving all runtime pixel sprite, obstacle, campfire, and background assets, and generator metadata prompt records SHALL match each variant's gender.

#### Scenario: Production dist excludes non-runtime asset metadata
- **WHEN** `npm run build` produces the `dist/` bundle
- **THEN** all runtime sprite PNGs, `campfire.gif`, and `background1..3.webp` exist under `dist/assets/`
- **THEN** zero `metadata.json` or `README.md` files are emitted under `dist/assets/`

### Requirement: Single-Source ClassPackage Token and Palette Derivation
Pixel token availability (`AVAILABLE_PIXEL_TOKENS`) and class badge color palettes (`CLASS_BADGE_PALETTES`) SHALL be derived dynamically from registered `ClassPackage` metadata (`hasPixelTokens`, `badgePalette`) keyed strictly by canonical kebab-case `ClassId`, without parallel hardcoded class whitelists or hyphenless alias keys, and a Vitest parity suite SHALL verify that every authored package has valid badge colors, resonant loadout legality, and all 16 gendered rotation PNGs on disk.

#### Scenario: Newly authored class package automatically registers badge palette and pixel tokens
- **WHEN** a new `ClassPackage` declares `badgePalette` and `hasPixelTokens: true` in `src/data/packages/`
- **THEN** `getClassBadgePalette(pkg.classId)` returns its declared palette and `resolveTokenAssetPath` resolves its `<no>_human/<gender>/rotations/<dir>.png` assets without editing `src/ui/combat/tokenAssets.ts`

#### Scenario: Authored class parity test verifies coverage automatically
- **WHEN** the class package parity test suite runs via `npm test`
- **THEN** every registered authored `ClassPackage` is verified to have a valid `badgePalette`, a `validateUnitLoadout`-passing `defaultResonantLoadout`, and all 16 exact-case `male`/`female` rotation PNGs present on disk
