# RPG Game Design System & Aesthetic Guide

## 1. Vision & Core Philosophy

The game presents a **Hopeful Twilight Celestial Tactics** aesthetic combining two core visual pillars:
1. **Crisp Pixel Art Characters**: Retro, directionally-aware pixel art sprites (`64x64` multi-directional PNGs scaled with `image-rendering: pixelated;`) representing everyday mortal Wayfarers and Rival Company contenders with tactical personality across all 8 compass orientations (`east`, `north-east`, `north`, `north-west`, `west`, `south-west`, `south`, `south-east`).
2. **Modern Glassmorphic Tactical UI**: Sleek, high-contrast, semi-translucent twilight slate surfaces (`backdrop-filter: blur(12px)`) with warm golden lantern and tradition-colored accents that keep tactical calculations, timelines, and vitals immediately readable.

### 1.1. Thematic UI Framing Glossary

The user interface uses a cohesive celestial tournament vocabulary to frame core tactical RPG systems (for the full authoritative lexicon and copy guide, see [`docs/architecture/GLOSSARY.md`](docs/architecture/GLOSSARY.md)):

| System / Area | Thematic Term | UI Presentation & Context |
| :--- | :--- | :--- |
| **Home Skyport Hub** | **The Nexus** | Primary camp hub (`CampHub`) where the **Company** gathers, rests, and prepares for tournament bouts |
| **Active Team / Dock** | **The Staging Dais** | The raised river-stone dais where staged wayfarers prepare to take the field within the **Trial Budget** |
| **Reserves Tray** | **Campfire Commons** | Warm hearth and tent courtyards where resting wayfarers wait to be staged or welcome new Novices |
| **Playable Character** | **Wayfarer** | Everyday mortal travelers in the Company who grow through practice and camaraderie |
| **Class Progression** | **The Constellation** | The 100-class celestial star chart guided by the **Triad of Traditions** (Force, Finesse, Focus) |
| **Constellation Tooltip** | **Starlight Chart** | HUD readout inspecting requirements, passives, and active skills on constellation stars |
| **Level-Up / Advancement** | **✦ Ascension** | Milestone reached when trail experience clicks into place (`✦ ASCENSION READY`) |
| **Tactical Deck** | **Combat Manifest** | A wayfarer's attuned class package, baseline skills, and **Resonant** abilities |
| **Combat Encounter** | **Bout** | Friendly tournament match on the **Trial Grounds** (`Trial {N}`) against **Rival Companies** |
| **Bout Outcome** | **Triumph / Yield** | Victory (all rivals yield, bells sound twice) or Honorable Yield (company steps to the sidelines and regroups at The Nexus) |
| **Unit KO (0 HP)** | **Yielded (`🏳️`)** | Contenders yield honorably to the sidelines when stamina runs out—no skull/death imagery |
| **Difficulty Allowance** | **Trial Budget** | Point budget balancing the staged Company against opposing Rival Companies |
| **Turn Timeline** | **Turn Queue / Initiative** | Continuous timeline ribbon and unit Initiative gauge ordering tactical turns (never show "CTB") |
| **Off-Node Milestone** | **Starlight Waypoint** | Luminous barycentric waypoints along constellation facet edges representing off-node breakthroughs |
| **Vital Surge Selection** | **Wayfarer Attunement** | Two-step modal choices conferring permanent poise and vital enhancements (*Bastion*, *Stride*, *Ward*, *Zenith*) |
| **Ability Augmentation** | **Astral Augment Shard** | Socketable celestial shards bound to ability slots (0..4) enhancing active skills |
| **Milestone Distinction** | **Wayfarer Rank** | Dynamic wayfarer title suffix reflecting completed off-node milestones (e.g. `Warrior • Wayfarer I`) |
| **Weapon Cycle Indicator** | **Fluid Arsenal / Tempo Surge** | Cross-turn cycle badge (`Arsenal 1/3`, `Arsenal 2/3`), passive chip counter, and target-preview climax/repeat-break callouts for **Weapon Master** and cycle classes |

---

## 2. Design Tokens (`src/styles/tokens.css`)

All color values, typography choices, overlay z-index tiers, and elevation surfaces should use the CSS custom properties defined in `src/styles/tokens.css` and shared utility classes in `src/styles/utilities.css`. **Note:** This project uses plain `.css` stylesheets only — Tailwind CSS is **not** installed, so never invent Tailwind utility classes.

### 2.1. Archetype Triad & Attributes

The primary progression engine revolves around the three archetypes. Each archetype has a dedicated color signature used across XP meters, damage popups, ability cards, and constellation stars:

| Archetype | Primary Attribute | Token Variable | Hex Value | Semantic Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **Fighter** | Force | `--color-archetype-fighter` | `#ef4444` | Crimson / Rust — physical might, kinetic blows, armor |
| **Rogue** | Finesse | `--color-archetype-rogue` | `#10b981` | Emerald / Jade — speed, criticals, flanking, agility |
| **Mage** | Focus | `--color-archetype-mage` | `#8b5cf6` | Violet / Arcane — spell fields, barriers, resolve |

### 2.2. Class Highlights & Badges

Per-class badge primary and border colors are resolved dynamically via `CLASS_BADGE_PALETTES` / `getClassBadgePalette` (backed by authored class package palettes in `src/ui/combat/tokenAssets.ts`), rather than static `--color-class-*` CSS custom properties. Archetype accents continue to use `--color-archetype-fighter`, `--color-archetype-rogue`, and `--color-archetype-mage` from `src/styles/tokens.css`.

### 2.3. Tactical Factions & UI States

* **Player / Active Faction**:
  * `--color-player-active`: `#f59e0b` (Radiant Amber Gold — active turn halos, selected action outlines, `✦ ASCENSION READY` callouts)
  * `--color-player-ally`: `#06b6d4` (Luminous Cyan — friendly targeting reticles, teammate health bars, buff effects)
* **Rival / Opposing Faction**:
  * `--color-hostile`: `#ef4444` (Rival Crimson — opposing contender badges, rival turn banners, attack targeting reticles)
  * `--color-hostile-glow`: `rgba(239, 68, 68, 0.4)`
* **Vitals & Combat Resources**:
  * `--color-vital-hp`: `#22c55e` (Vitality Green)
  * `--color-vital-hp-low`: `#ef4444` (Critical Red)
  * `--color-vital-ap`: `#f59e0b` (Action Point Gold)
  * `--color-vital-ctb`: `#38bdf8` (Initiative / Turn Queue Cyan / Azure)

### 2.4. Surfaces, Elevations & Glassmorphism

* `--surface-app-bg`: `#0d0f1f` (Deep Twilight Indigo Canvas)
* `--surface-panel`: `rgba(24, 22, 46, 0.82)` (Dusty Twilight Slate Panel)
* `--surface-panel-elevated`: `rgba(38, 33, 66, 0.86)` (Lifted Dusk Violet — Cards, Active Selectors)
* `--surface-panel-soft`: `rgba(20, 18, 40, 0.65)` (Nested sub-cards, avatar frames, open dais spots)
* `--surface-overlay`: `rgba(9, 8, 22, 0.80)` (Twilight Veil Modal Backdrop)
* `--color-lantern-warm`: `#f6c478` (Warm Lantern Highlight & Glow)
* `--color-rose-nebula`: `#d896b4` (Rose-Gold Horizon & Yield Accent)
* `--border-subtle`: `rgba(226, 208, 255, 0.12)` (Default 1px twilight hairline divider)
* `--border-highlight`: `rgba(246, 211, 168, 0.28)` (Warm lantern hover state)
* `--border-focus-gold`: `#f59e0b` (Active selection ring)
* `--shadow-glass`: `0 8px 32px 0 rgba(7, 5, 20, 0.45)`
* `--blur-panel`: `blur(12px)`

### 2.5. Tactical Elevation Visuals & Badges

* **Extruded Relief**: Elevated terrain tiers display darker extruded side-wall shading to convey tactile 3D depth.
* **Elevation Badges**: Elevated terrain tiles display luminous contour badges (`+1`, `+2`, `+3`) in the hex corner.
* **Fall Hazard Indicators**: Reachable tiles incurring dangerous cliff drops ($\Delta h \le -2$) display an animated amber hazard badge (`⚠️ Fall Hazard: -X HP`) during move action hover.

### 2.6. Typography Scale

* **Display Font** (`--font-display`): `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
  * Used for: Titles, victory/defeat headers, class names, camp banners.
  * Weight: `700` or `800`, letter-spacing: `0.02em`.
* **UI Font** (`--font-ui`): `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
  * Used for: Body text, ability tooltips, dialogs, button labels.
  * Weights: `400` (body), `500` (medium), `600` (semibold).
* **Data & Numerics Font** (`--font-mono`): `'JetBrains Mono', 'Fira Code', 'Cascadia Code', ui-monospace, monospace`
  * Used for: Combat log entries, HP/AP numerical values, Initiative / timeline ticks, dice roll breakdowns.
  * Ensures clean tabular alignment of numbers in tactical combat.

### 2.7. Ability Modification & Attribution Styling

* **Action Bar Augment Indicators**:
  * Action buttons with active in-combat modifiers or socketed augment shards display an illuminated celestial glyph (`✦`) in the upper corner.
  * Discounted AP costs render in vivid emerald green (`#10b981`).
* **Hover Tooltip Attribution**:
  * Modified stats display an inline pill badge attributing the modifier: e.g. `[✦ +1 Range from Spell Sculpt]`.
  * Tooltips feature a dedicated "✦ Active Augments" footer detailing all active modifier patches and socketed shards.
* **Constellation Starlight Waypoints**:
  * Unlocked off-node waypoints render as small luminous stars ($r = 2.5–3.5$) with animated cyan glow filters along triangle facet polylines.
* **Off-Node Choice Modal**:
  * High-contrast glassmorphic modal with a progressive two-step decision card layout (Attunement selection $\rightarrow$ Specialization draft).

---

## 3. Asset & Token Guidelines

### 3.1. Primary Character Sprites: Pixel Art
* **Location**: [`public/assets/tokens/pixel/`](public/assets/tokens/pixel/)
* **Resolution**: Standardized `64x64` PNGs with transparency, clean pixel grid.
* **Rotations**: All 8 compass directions (`male` and `female` variants under `<classNo>_<race>/<gender>/rotations/`):
  * `east.png`, `north-east.png`, `north.png`, `north-west.png`, `west.png`, `south-west.png`, `south.png`, `south-east.png`.
* **CSS Display Requirement**: Always use `image-rendering: pixelated;` to avoid bilinear blurring when sprites are scaled up.
* **Scoped Preloading**: Scoped asset preloader (`preloadCombatUnitTokens`) asynchronously caches token graphics into the browser cache before combat encounters start.
* **Graceful Fallback**: If a newly added class or monster does not yet have a pixel sprite generated, the system falls back to a procedural vector circular token badge with the unit's initials and class icon.

### 3.2. Camp & Background Artwork
* Backgrounds support CSS gradients as default with clean image overrides.
* Painted background images (such as arena backdrops `background1.webp`–`background3.webp`) use `.webp` formats placed in [`public/assets/backgrounds/`](public/assets/backgrounds/).

---

## 4. How to Change Aesthetics in the Future

* **Swapping Global Fonts**: Edit `--font-display`, `--font-ui`, or `--font-mono` in `src/styles/tokens.css`.
* **Tuning Class Badge Palettes**: Update the class's badge palette entry (`CLASS_BADGE_PALETTES` / class package metadata).
* **Adjusting Arena or Camp Backdrop**: Update `--surface-app-bg` or `--surface-panel` in `src/styles/tokens.css`.
