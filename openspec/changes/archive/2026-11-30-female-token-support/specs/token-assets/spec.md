# Spec Delta

## MODIFIED Requirements

### Requirement: Pixel Token Asset Whitelist and Resolution
The system SHALL resolve pixel sprite token paths for all authored classes across Novice, Tier-1, Tier-2, Tier-3, and Tier-4 classes (Warrior, Cavalier, Knight, Berserker, Highwayman, Warlock, Thief, Infiltrator, Cat-burglar, Witch, Sorcerer, Wizard, Shield-bearer, Dragoon, Ballistician, Philanderer, Theurge, and Arcanist) using 8-directional rotation assets for both `male` and `female` unit presentations under `${BASE_URL}assets/tokens/pixel/<classNo>_<race>/<gender>/rotations/<direction>.png`, falling back gracefully (exact race/gender -> alternate gender same race -> human same gender -> human male -> vector fallback `null`) when specific sprite sets are unavailable.

#### Scenario: Resolving female pixel tokens for any authored class
- **WHEN** `resolveTokenAssetPath` is called for a unit whose `gender` is `'female'` and active class is an authored class (e.g., Warrior `00`, Ballistician `65`, Theurge `79`, Arcanist `96`)
- **THEN** the system resolves the corresponding pixel sprite URL from `${BASE_URL}assets/tokens/pixel/<classNo>_human/female/rotations/<direction>.png` matching the unit's facing direction

#### Scenario: Resolving Tier-4 Shield-bearer pixel tokens
- **WHEN** `resolveTokenAssetPath` is called for a unit whose active class is Shield-bearer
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

## REMOVED Requirements

### Requirement: Exact-Case Pixel Token Asset Parity
**Reason**: The legacy `public/assets/tokens/pixel/<tokenId>/Idle/rotations/<direction>.png` directory layout has been replaced by gender-partitioned subfolders (`<classNo>_<race>/<gender>/rotations/<direction>.png`) without an `Idle/` directory.
**Migration**: Replaced by `Exact-Case Gendered Pixel Token Asset Parity`, which enforces exact-case disk parity across both `male` and `female` subfolders and all 8 rotation PNG files for every whitelisted class.

## ADDED Requirements

### Requirement: Exact-Case Gendered Pixel Token Asset Parity
Every pixel token entry registered in `AVAILABLE_PIXEL_TOKENS` (covering both `male` and `female` variants across all 19 authored classes, including Ballistician `65_human` and Theurge `79_human`) SHALL have matching exact-case asset directories and rotation PNG files on disk at `public/assets/tokens/pixel/<classNo>_<race>/<gender>/rotations/<direction>.png` for all 8 standard directions (`east`, `north-east`, `north`, `north-west`, `west`, `south-west`, `south-east`, `south`), with no legacy `Idle/` subdirectory, ensuring consistent rendering across both Windows development servers and case-sensitive GitHub Pages hosts.

#### Scenario: All whitelisted male and female pixel tokens pass exact-case disk parity validation
- **WHEN** the pixel token asset test suite inspects every whitelisted class and gender variant in `AVAILABLE_PIXEL_TOKENS`
- **THEN** every class folder `<classNo>_<race>` contains exact-case lowercase `male` and `female` subdirectories, each containing an exact-case `rotations` directory with all 8 rotation PNG files present on disk

#### Scenario: Theurge and Ballistician pixel tokens resolve to exact-case gendered files on disk
- **WHEN** `resolveTokenAssetPath` is called for a male or female Theurge (`79_human`) or Ballistician (`65_human`)
- **THEN** the resolved URL `${BASE_URL}assets/tokens/pixel/<classNo>_human/<gender>/rotations/<direction>.png` matches exact-case subdirectories and existing PNG files on disk
