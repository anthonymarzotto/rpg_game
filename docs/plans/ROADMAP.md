# Astral Tactics — Strategic Roadmap

> **The Architectural North Star**: Every gameplay mechanic, AI decision model, and data pipeline is implemented and verified first as pure headless TypeScript logic in `src/core/` before integrating with the React + SVG + CSS presentation tier.

---

## Horizon 1: Combat Feel & Tactical Clarity (✅ Completed)

**Goal**: Transform the combat experience from "mechanically functional" to "tactile, clear, and perfectly balanced."

1. **Unit Inspection & State Visibility** (✅ Completed):
   * Click-to-pin unit inspection cards during combat for both allies and enemies.
   * Interactive hover tooltips for active conditions (`POISON`, `BURN`, `STEALTH`, `CHALLENGED`, stat buffs).
   * Transparent enemy ability preview (view threat range, primary attacks, remaining AP).
2. **Tactical Facing Control** (✅ Completed):
   * Post-move facing selection: upon moving to a destination hex, prompt a directional wheel/arrow to set unit orientation before ending the action or taking follow-up actions.
3. **Initiative & Combat Tempo Balance** (✅ Completed):
   * Break the "player-always-acts-first" tempo lock. Add randomized initial CTB ticks, agility modifiers, or enemy ambush conditions.
   * Rebalance Rogue/Thief action economy to prevent disproportionate turn frequency and XP accumulation compared to Fighters and Mages.
4. **Progression Smoothing** (✅ Completed):
   * Alleviate the friction of using basic Novice skills to grind off-archetype XP via flexible skirmish XP allocation (Harvest Distribution).

---

## Horizon 2: The Living Pyramid & Tactical World

**Goal**: Replace linear stage progression with **The Living Pyramid** (a 100-triangle territory league built for 5–10 minute play bursts), supported by tactical terrain variety and ambient micro-lore.

1. **The Living Pyramid — Core Campaign Game Loop**:
   * Full phased breakdown & bite-sized implementation milestones live in [`docs/plans/LIVING_PYRAMID_PLAN.md`](LIVING_PYRAMID_PLAN.md) *(exploration archive in [`docs/plans/archive/GAME_LOOP_OPTIONS.md`](archive/GAME_LOOP_OPTIONS.md))*:
     * **Phase 2A — The Living Pyramid Board *(Core)***: 100-triangle Living Pyramid dialog, company-wide unlocked-constellation + 1-step reach, themed encounters + normalized T5–9 scaling, usage-based + scaled bonus Harvest XP, and Global Star Ranks (`0★ -> 3★` complete lockout).
     * **Phase 2B — Rival Companies & Territory League *(Core)***: 3 free-roaming AI Rival Companies with persistent leveled rosters, telegraphed Intent Banners, voluntary Face-Offs, Rival-vs-Rival lockouts, Pyramid Lens toggle, `3★` permanent lockouts, and additive depth-weighted League Points.
     * **Phase 2C — Conjunction Closure & Wish Finale *(Core)***: Conjunction end trigger, winner summary + **Begin New Conjunction** loop reset, and Procedural Wayfarer Wishes / Falling Star's Favor epilogue.
     * **Phase 2D — Showmanship, Telemetry & Bylaws**: Per-unit combat telemetry, post-match Ratings & Bout MVP (`I.2`), unlockable Titles, optional Handicap Dares, and Milestone Festival Bylaws (25/50/75 stars).
     * **Phase 2E — Further Refinements & Optional Spice**: Sprite's Master Atlas, *Continue After the Bell* overtime sandbox, Persistent Home Registry & Elder Mentors, Drifting Starlight Bounties, Active Squad Resonance, Lamarckian Rival Counter-Adaptation, Post-Bout AI-Par Grade (`I.3`), and post-playtest Kindled-Territory Reach evaluation.
2. **Ambient Micro-Lore & Narrative Framing**:
   * Maintain a **gameplay-first, zero-friction** narrative style aligned with the finalized campaign loop:
     * **Battle Barks**: 1-sentence floating combat whispers triggered on key events (entering stealth, blood frenzy, killing blows).
     * **Shard & Class Epigraphs**: Short, poetic lore fragments embedded in ability tooltips and Constellation cards.
3. **Tactical Terrain Hexes & Environmental Hazards (`src/core/grid/terrain.ts`)**:
   * *(Visual foundation — procedural pixel-art biome surfaces & dormant `water`/`lava` texture generators — tracked in `ACTIVE.md` as **UX.30**.)*
   * Expand the hex grid beyond basic obstacles and elevation terraces to support distinct tactical terrain types:
     * **Hazard Hexes**: Void fissures, magma pools, lava, and toxic miasmas dealing damage or applying status conditions (`BURN`, `POISON`) upon entry or turn end.
     * **Impeding Terrain**: Water/rivers, astral mire, crystal rubble, and ice sheets increasing movement AP costs (e.g. 2 MP to enter) or inducing involuntary slides.
     * **Cover & Concealment**: Obscuring mist clouds and dense astral brush screening ranged Line of Sight or conferring defensive evasion bonuses.
     * **Resonance Glyphs**: Leyline nodes and recovery fonts granting temporary AP, ward recharge, or damage amplification while occupied.
   * **Open Design Decisions for Water / Lava & Hazards**:
     * *Traversability & Connectivity*: Impassable vs. elevated MP cost; arena generator must guarantee no isolated walkable "islands" across all spawns and lanes.
     * *Line of Sight*: Decouple `blocksLoS` from `!isWalkable` in `Arena` so projectiles and spells can cross flat/recessed water and lava tiles.
     * *Displacement & Leaping*: Define knockback/pull outcomes into water or lava (forced stop vs. hazard entry/plunge) and whether leaping abilities (e.g. Dragoon `Aerial Vault`) clear liquid hexes.
     * *Status & Damage Timing*: On-entry vs. start-of-turn vs. end-of-turn triggers (e.g. lava `BURN`/damage, water extinguishing `BURN` or slowing).
     * *AI Awareness*: Update `src/core/ai/heuristics.ts` so enemies avoid hazard tiles and value displacing targets into them.

---

## Horizon 3: Sensory Juice, Visual Dice & Audio Engine

**Goal**: Give every tactical choice visceral physical feedback.

1. **Visual Dice Tumbler Tray** (✅ Completed — Moved to ACTIVE.md):
   * Procedural 2.5D tumbling dice banner animating attack checks and damage rolls, landing on values with kinetic screen impacts, advantage discard styling, and hit outcome stamps.
2. **Procedural & Synthesized Audio**:
   * Lightweight Web Audio API or audio sprite sound engine:
     * Dice rolling and clattering on the tray.
     * Kinetic impact sounds (blade clash, blunt thud, wall slam, spell burst).
     * Interface sounds (hex selection, turn chimes, condition popups).
     * Dynamic victory fanfare and ambient astral drone.
3. **Tactile Screen Effects**:
   * Directional screen-shake on wall collisions and critical strikes.
   * Polished bezier floating combat text (Physical: orange, Magic: violet, Healing: emerald, DoTs: crimson).

---

## Horizon 4: Expanded Roster & Boss Behemoths

**Goal**: Scale the 100-class pyramid and introduce massive adversaries.

1. **Tier 4 Class Packages (6 Classes)**
   * Dragoon, Shield Bearer, Ballistician, Philanderer, Arcanist, Theurge.
3. **Multi-Hex Boss Behemoths**:
   * Multi-tile astral entities occupying 2–3 contiguous hex footprints with custom directional arcs and multi-phase action economies.
4. **Higher Pyramid Horizons**:
   * Progressive authoring of Tier 5–9 class nodes advancing toward the geometric centroid (*Bard* `3, 3, 3`).

---

## 💡 Future Small Enhancements (Quality of Life & Micro-Polish)

Small, targeted enhancements and visual polish to evaluate in future tuning passes:

* **In-Place Unit Reorientation**: Allow clicking the active player unit token while in `IDLE` mode to open the compass ring and pivot facing for 0 AP at any time during their turn (outside of post-move).
* **Combat Arc Preview Shading**: Subtly tint the 3 forward hexes (FRONT cone) in cyan and the rear hex (REAR blind spot) in crimson when hovering a directional chevron on the compass ring to visualize defensive coverage.

---

## 🔮 Future Systems Exploration (Unscheduled)

Broad mechanical concepts to prototype and evaluate after the core run loop is established:

* **Rivals**: Enemies that flee at low HP threshold, level up, and return in later sectors with higher threat budgets, counter-abilities, and persistent battle history. Upon ascending to Rival status, enemies evolve from procedural astral adjective titles (e.g. *Ash Novice* or *Ash Thief*) into true individual names with notorious epithets (e.g. *Vael the Sneaky*).
* **Camp Tutoring**: Veterans training Novices in Camp by passing on earned archetype XP while sitting out trials for a set number of rounds.
* **Wayfarer Aging & Mortality**: Units aging after each skirmish, progressing through age brackets with changing stat modifiers, and eventually retiring into Constellation legends.
* **Stat tracking**: *(Promoted to Horizon 2 Phase 2D — see [`LIVING_PYRAMID_PLAN.md`](LIVING_PYRAMID_PLAN.md#phase-2d--showmanship-telemetry--tournament-spice)).* Track stats per unit: total damage, damage per skill, hits, misses, grazes, crits, hexes moved, damage soaked, etc.
* **Achievements per unit to unlock titles**: *(Promoted to Horizon 2 Phase 2D — see [`LIVING_PYRAMID_PLAN.md`](LIVING_PYRAMID_PLAN.md#phase-2d--showmanship-telemetry--tournament-spice)).* >100 kills, >x soaked damage, >x soaked damage on allies, >x damage done, >x times in battle with lower level allies, etc.
* **Large-Scale 20v20 Battles (Alternate Mode)**: Dedicated oversized-map skirmish mode (`Radius 6+`) for longer sittings, keeping core Living Pyramid bouts snappy for work-break play.
* **Progression & Shard Balance Simulation**: Automated headless simulation harness testing Wayfarer stat progression curves across Levels 1–9, and systematically measuring how socketed Augment Shards (e.g. Bloodbound Shard, Kinetic Shards, Ward Batteries) scale ability damage, time-to-kill (TTK), and class balance across long campaign runs.

