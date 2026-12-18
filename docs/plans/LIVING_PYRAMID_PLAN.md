# Horizon 2 Plan: The Living Pyramid (100-Triangle Territory League)

> **Architectural North Star**: Every domain rule, board state transition, AI rival progression step, and telemetry counter is built and unit-tested first as pure headless TypeScript in `src/core/` before integrating into the React + SVG + CSS UI tier.
>
> **Status**: Committed Horizon 2 direction (selected from [`archive/GAME_LOOP_OPTIONS.md`](archive/GAME_LOOP_OPTIONS.md), combining **Option 2: The Living Pyramid** with curated elements from Options 3, 7, and 8).

---

## 1. Core Design Pillars & Constraints

* **Short-Burst Session Fit**: Designed for 5–10 minute work breaks. One glance at the color-coded 100-triangle SVG Pyramid communicates rival targets, locked bouts, star ranks, and your highest-value next move.
* **Non-Roguelike Structure & Additive Scoring**: No Slay-the-Spire DAG node map, no stale "pick 1 of 3" filler, and no run-ending permadeath. **League Points are strictly additive**: winning a bout awards League Points (scaled by triangle depth and Star Rank, plus Face-Off and Dare bonuses), while losing a bout awards `0` points (letting rivals pull ahead in standings and territory) and retains 50% Harvest XP.
* **100% Native Firmament Lore**: The 100 triangles are **Constellation Trial Grounds** across The Firmament; your Cosmic Sprite senses starlight bridges between touching stars; Dormant stars are guarded by Trial Guardians; 3 Rival Companies compete alongside you for the **Falling Star's Favor**.
* **Natural Tier-9 Runway**: 100 triangles escalating up to `3★` yields up to **300 total possible battles** across a single Pyramid—giving plenty of room to climb from Novices to Tier 9 and spend meaningful bouts piloting high-tier builds before the Conjunction closes.

---

## 2. How a Round Plays (At a Glance)

1. **Camp & Squad Preparation**: Between rounds, the player stays in Camp (recruiting Novices, leveling up, equipping classes/wildcards/shards, setting active squad within Readiness) and opens **The Living Pyramid Dialog** from Camp to scout the board and pick the round's triangle. *(First-pass UX; exact long-term navigation layout can be refined after playtesting.)*
2. **Rivals Telegraph Intent**: All 3 Rival Companies place visible colored **Intent Banners** on the open triangles they plan to challenge this round. If two rivals pick the same triangle, that triangle is **locked out** to the player while those two rivals vie for it off-screen.
3. **Player Picks Any Open Triangle (Below `3★`)**: Any triangle opened by your company's unlocked constellations (the 3 Novice corners plus any unlocked class and its touching edge-neighbors)—whether dormant, yours, or a rival's—is always challenged at **`currentStarRank + 1`** (`1★`, `2★`, or `3★`):
   * *`0★` Dormant -> `1★` Kindled*: First-clear bout vs. class-themed Trial Guardians (plus First-Clear Bonus).
   * *`1★` -> `2★` Radiant / `2★` -> `3★` Ascendant*: Higher-difficulty bout to upgrade your own triangle or **flip and upgrade** a rival's triangle. Whoever wins a triangle at **`3★`** locks it permanently as an **Ascendant Sanctuary**—**locked out completely** from all further challenges for the rest of the Conjunction.
   * *Single Rival's Intent Banner*: Clicking an open triangle bearing one rival's Intent Banner launches a **Head-to-Head Rival Face-Off** against that rival's persistent leveled roster for bonus League Points (with optional **Handicap Dare** once Phase 2D lands).
4. **Bout, League Points & Usage-Based Harvest XP**:
   * **On Victory**: Claim/flip/upgrade the triangle, earn **additive League Points** (scaled by triangle depth, Star Rank, and any Face-Off/Dare bonuses—serving as the primary strategic payoff for tougher `2★` / `3★` challenges), and distribute **100% of usage-based Harvest XP** (`partyXpPool` from abilities cast in combat, which naturally grows in tougher `2★` / `3★` bouts) plus any future Phase `2D`/`2E` modifiers.
   * **On Defeat**: Earn `0` League Points (no points lost), triangle state does not change, and retain **50% of usage-based Harvest XP**.
5. **World Advances (Shared Global Round Clock)**: Whether the player won or yielded, the tournament advances to the next shared **Round** (`Round N -> Round N+1`), bumping Readiness and Pyramid Guardian scaling uniformly for all 4 companies (preventing yield-farming time freezes and keeping Rival Face-Off budgets equal); uncontested and locked rival bouts resolve off-screen, rival rosters run their AI Camp Phase, and Milestone Bylaws (Phase 2D) / Drifting Surges & Lamarckian adaptation (Phase 2E) update as those layers come online. *(Solo Phase 2A keeps `Trial N` static on defeat for easy retries until Phase 2B rivals arrive; re-evaluate feel during 2B playtesting.)*

---

## 3. Implementation Phases & Bite-Sized Deliverables

Each subpoint below is scoped to roughly **a few hours of focused work**, delivers **standalone verifiable or playable value**, and can be implemented as an individual OpenSpec change or PR.

* **Core Game Loop (`2A` + `2B` + `2C` — 9 deliverables):** Delivers the complete playable 4-company Living Pyramid Territory League from first Novice bout through Conjunction closure, the Falling Star's Favor Wish epilogue, and starting a New Conjunction.
* **Tournament Spice & Refinements (`2D` + `2E`):** Layers showmanship, telemetry, Dares, Bylaws, Master Atlas completionism, overtime play, cross-era legacy, and optional spice cleanly on top of the finished core loop.

---

### Phase 2A — The Living Pyramid Board *(Core Solo Board)*

*Phase Goal: Replace linear stage progression with the interactive 100-triangle Living Pyramid, themed encounters, and global `0★ -> 3★` Star Ranks.*

* [X] **2A.1 — Pyramid Adjacency Graph & Reachability Engine (`src/core/campaign/pyramidBoard.ts`)**
  * Build pure-TS physical edge-neighbor graph for all 100 triangles matching [`src/ui/pyramid/geometry.ts`](../../src/ui/pyramid/geometry.ts) (`Warrior -> Knight -> Cavalier/Berserker`, `Wizard -> Sorcerer -> Witch/Warlock`, `Thief -> Infiltrator -> Cat-burglar/Highwayman`, etc.).
  * Define board state (`PyramidBoardState`) and reachability rules: Novices open the 3 corners (`warrior`, `thief`, `wizard`); company-wide unlocked `constellation` (never equipped `activeClassId`) opens those classes plus their touching edge-neighbors (always 1 step beyond unlocked classes, excluding locked `3★` triangles).
  * Integrate cleanly into `CampaignState` (no backward compatibility—invalidate existing saves) with full Vitest unit tests.
  * *Standalone Value*: Verified, deterministic 100-triangle board engine ready to power UI and AI.

* [X] **2A.2 — Interactive Living Pyramid Full-Page View & Twin-View Camp Hub (`src/ui/camp/LivingPyramidView.tsx`)**
  * Open the 100-triangle SVG Pyramid as a dedicated full-size **dialog** launched from Camp (rather than cramping it inside the Expedition War Room panel), clearly distinguishing Dormant (`0★`), Open/Reachable, Kindled/Radiant (`1★ / 2★`), and Locked (`3★`) states.
  * Add hover/pin node preview showing class name, tier, `(Force, Finesse, Focus)` recipe, current Star Rank, and First-Clear status; clicking an open triangle stages an encounter using the existing `generateStageEncounter` (deterministically seeded per triangle) back in Camp/War Room so the player can review recon and adjust their squad before embarking.
  * *Standalone Value*: Immediately playable 100-triangle selection end-to-end using existing encounter generation, while preserving full Camp customization before embarking.

* [X] **2A.3 — Class-Themed Encounters & Normalized T5–9 Scaling (`src/core/campaign/pyramidEncounter.ts`)**
  * Replace the `2A.2` generic encounter fallback with themed enemy squads anchored to the selected triangle's class and `(Force, Finesse, Focus)` identity, scaled to current Stage Deployment Budget (`40 -> 80 -> 120 -> 160 -> 200`, 4 starting Novices vs. `45` pts Trial 1 captain bout).
  * For unauthored Tier 5–9 triangles, generate normalized high-level squads by leveling up the closest authored ancestor class by the `(Force, Finesse, Focus)` delta (keeping real class names/sprites, zero injected shards) so all 100 triangles are playable immediately.
  * *(First-Clear Star Bonus deferred to Phase 2E.)*
  * *Standalone Value*: Choosing *which* triangle to challenge meaningfully changes opponent composition without breaking the existing usage-based XP model.

* [X] **2A.4 — Global Escalating Star Ranks (`0★ -> 1★ -> 2★ -> 3★`), Complete `3★` Lockout & Company-Cleared Territory Reach**
  * Any reachable triangle below `3★` (dormant, player-owned, or rival-owned) is always challenged at **`currentStarRank + 1`** scaled to current Stage Budget (preventing trivial Lv.1 farming), escalating difficulty via `+15%` (`2★` Radiant) and `+30%` (`3★` Ascendant) enemy threat plus stronger elite-tier weighting. No artificial Harvest XP multiplier is added—tougher bouts naturally generate more usage-based combat XP, while the explicit reward payoff for `2★` / `3★` wins lives in Phase `2B.3` League Points.
  * Expand company reachability with strictly additive **Company-Cleared Adjacency** *(promoted from `2E.8` after playtesting)*: any triangle your company has ever cleared (`hasCompanyClearedTile`) also opens its touching edge-neighbors alongside your roster's unlocked constellations.
  * Reaching **`3★` (Ascendant Sanctuary)** permanently locks ownership and **locks the triangle out completely** from any further bouts for the rest of the Conjunction (100 triangles x 3 stars = up to 300 possible bouts per board).
  * *Standalone Value*: Unifies upgrading, flipping, and territory expansion into one crisp escalating rule with zero ping-pong loops.

---

### Phase 2B — Rival Companies & Territory League *(Core 4-Company Competition)*

*Phase Goal: Introduce 3 free-roaming AI Rival Companies with persistent leveled rosters, telegraphed Intent Banners, voluntary Face-Offs, Rival-vs-Rival lockouts, and strictly additive League Points.*

* [X] **2B.1 — Rival Company Model & Headless AI Camp Phase (`src/core/campaign/rivalCompany.ts`)**
  * Model 3 free-roaming mixed Rival Companies with distinct identities, personality leans (wide/tall & archetype preferences), persistent `Unit[]` rosters, unlocked constellations, and League Points.
  * Build a pure-TS AI Camp Phase reusing existing progression primitives (`recruitNovice`, Stage Budget squad packing, maximum-dump Harvest XP, `allocateCampArchetypePoint`, auto-loadouts) with full headless simulation tests.
  * *Standalone Value*: Computer-controlled companies authentically grow real Wayfarers from Novices across a Conjunction.

* [X] **2B.2 — Telegraphed Intent Banners, Rival-vs-Rival Lockouts & Pyramid Lens Toggle**
  * At round start, each Rival Company selects an open triangle and pins a visible colored **Intent Banner** onto the Pyramid SVG.
  * When two Rival Companies target the same triangle (with tunable clash rate), lock that triangle to the player for the round with a `"Rival Bout: A vs. B"` indicator.
  * Add a compact **Pyramid Lens Toggle** (`Territory` | `My Reach` | `Rival A` | `Rival B` | `Rival C`) to inspect any company's opened frontier and roster.
  * *Standalone Value*: Full-information board visibility before committing to a bout.

* [X] **2B.3a — Headless League Engine, Additive Scoring & Rival Camp Lab Live Sim (`v0.38.0`)**
  * Track per-faction `inBattleXp` (`partyXpPool` still `PLAYER`-only), add equal-cap Rival Face-Off & Rival-vs-Rival encounter builders, pure headless tactical bout runner (80-turn cap tiebreaker, `elapsedMs` telemetry), strictly additive `1★ = 1 / 2★ = 2 / 3★ = 3` League Points (0 Face-Off LP bonus), Claims Won tallies, symmetric Head-to-Head ledger, tiebroken Standings with `▲ / ▼ / —` movement arrows, reusable `LeagueStandingsPanel`, and Rival Camp Lab Live League Sim mode.
  * Playtest-tuned `WIDE` anti-monoculture progression/seeding, mono-archetype Tier 1–2 off-discipline wildcards, smooth proportional hostile bonus scaling (`15% -> 25%`), and squad-maturity / `lossDeficit` `1★` recovery intent weighting.
* [X] **2B.3b — Live Campaign Face-Offs, Shared Global Round Clock, Round Results Modal & Expandable League Standings UI (`v0.39.0`)**
  * Clicking a triangle bearing a single Rival's Intent Banner launches a live **Rival Face-Off** against that rival's actual staged roster at `currentStarRank + 1` with symmetric Win/Defeat territory, LP, H2H, and real combat XP stakes.
  * Wired `2B.3a`'s off-screen bout resolution + AI Camp Phase into live campaigns (`SAVE_VERSION = 8`), transitioning to a **Shared Global Round Clock** (`Round N`) advancing on both Victory and Defeat with bound-slot auto-save.
  * Added the frame-stepped post-bout **Round Results** recap modal (`1.5s` initial pause + `1s` per rival bout, with `Reveal All`), embedded the floating-overlay **League Standings & H2H Panel** with lens-switching pills in Living Pyramid, and added an interactive `#Rank · X LP` pill opening an in-place Standings & H2H overlay in Camp Hub.
  * *Standalone Value*: Full 4-company competitive territory race live in campaign play.

---

### Phase 2C — Conjunction Closure & Wish Finale *(Core Ending & New Conjunction Loop)*

*Phase Goal: Close out each Conjunction cleanly with a crowned winner, a heartfelt Wish epilogue, and the ability to begin a fresh Conjunction.*

* [X] **2C.1 — Conjunction Decree End Trigger, Summary & Begin New Conjunction (`v0.40.0`)**
  * Implemented an extensible `ConjunctionDecree` model (`src/core/campaign/conjunction.ts`) starting with `LP_TARGET` defaulting to `45 LP` (plus `100/100` `3★` `BOARD_EXHAUSTED` fallback), evaluated at end of round in `finalizeCampaignRound` with a deterministic N-way **Starlight Lot** tiebreaker across all 2-, 3-, or 4-way full ties (`SAVE_VERSION = 9`).
  * Surfaced the active LP goal across Camp Hub and Living Pyramid, added the Round Results Conjunction Finale handoff, built `ConjunctionSummaryView` (derived standings, champion banner with `2C.2` epilogue seam, H2H matrix, read-only Final Board modal), added concluded-slot badges in Company Chronicles, and wired same-slot **Begin New Conjunction** restart (`Return to Title` preserves the concluded slot).
  * *Standalone Value*: Completes the full playable Conjunction start-to-finish-to-restart cycle.

* [ ] **2C.2 — Procedural Wayfarer Wishes & Falling Star's Favor Epilogue**
  * Introduce a starter catalog of ~8 lore-aligned `MortalRegion`s (`src/data/regions.ts`, additive-only for future regions) and a curated offline vertical-slice corpus (`~36–48` Wayfarer wishes + `~12–18` collective Rival Company wishes, expandable to `150–200+` without code changes).
  * Use a purely narrative, future-proof wish contract (`id`, `source: 'corpus' | 'legacy' | 'byok'`, `regionId`, `origin`, `title`, `summary`, `epilogue`, and a generalized 1-line `worldMark` covering landmarks, communal restorations, or personal blessings), surfaced for player Wayfarers in `HeroProgressionDrawer` (Rival wishes remain hidden unless that Rival wins `#1`).
  * Wire `ConjunctionSummaryView` so on a Player `#1` win, your Cosmic Sprite guides the **Falling Star's Favor** to a chosen Wayfarer (`Begin New Conjunction` waits until bestowed), persisting `grantedWish` (`SAVE_VERSION` bump) and revealing their Epilogue Card; on a Rival `#1` win, auto-grant their collective Company Wish with an Epilogue Card showing the mortal world improve below. Sync Firmament lore (`grand_conjunction.md`, `cosmic_sprites.md`) to describe the Sprite guiding the Favor.
  * *Standalone Value*: Gives every Conjunction a warm, agency-rich narrative climax aligned with Firmament lore while laying the exact data foundation for `2D.5`, `2E.3`, and `2E.12`.

---

### Phase 2D — Showmanship, Telemetry & Tournament Spice

*Phase Goal: Unify per-unit combat telemetry, MVP ratings (`I.2`), unlockable Titles, optional Handicap Dares, and Milestone Festival Bylaws into one clean layer.*

* [ ] **2D.1 — Per-Unit Combat Telemetry & Career Stat Ledger (`src/core/combat/telemetry.ts`)**
  * Track per-unit bout and career stats directly from combat resolution events: damage dealt (total & per ability), damage soaked, kills, hits/grazes/crits/misses, hexes moved, knockback wall-slams/plunges, yields, wins alongside lower-level allies, `trialsParticipated`, `adjacentTurnCounts` (turns ended adjacent per ally), and derived `behavioralTags` (e.g., `protector`, `wanderer`, `resilient`).
  * Persist career totals on each `Unit` and add deterministic Vitest coverage.
  * *Standalone Value*: Unified telemetry foundation powering ratings, Titles, Handicap Dares, and `2D.5` telemetry-shaped Wish reveals.

* [ ] **2D.2 — Post-Match Ratings, Bout MVP (`I.2`) & Unlockable Unit Titles**
  * Add a concise post-bout Unit Performance & **Bout MVP** card alongside Harvest Distribution.
  * Implement milestone achievement rules unlocking permanent unit Titles (e.g., *the Bulwark*, *Cliffbreaker*, *Shadowbane*, *Mentor*) displayed on Camp cards and Hall of Fame entries.
  * *Standalone Value*: Gives every Wayfarer visible personality and career honors across the Conjunction.

* [ ] **2D.3 — Optional Handicap Dares (Face-Offs & Star Upgrades)**
  * Generate 1 optional **Handicap Dare** on Rival Face-Offs and `2★ / 3★` upgrades, evaluated cleanly against `2D.1` bout telemetry (*"Field a Novice"*, *"Zero units yield"*, *"No 2-AP skills"*, *"Win within par turns"*).
  * Add a single opt-in toggle in the War Room; clearing an accepted Dare awards bonus League Points, scaled bonus Harvest XP, and/or an Augment Shard.
  * *Standalone Value*: On-demand tactical risk/reward and comeback mechanics with zero mandatory overhead.

* [ ] **2D.4 — Milestone Festival Bylaws (25 / 50 / 75 Kindled Stars)**
  * Proclaim 1 curated **Festival Bylaw** whenever total kindled triangles cross **25, 50, and 75** (capped at 2–3 active per Conjunction; e.g., *Gravity Tax*, *No Cowards*, *Starlight Haste*), wired into combat/scoring hooks with a compact active-Bylaws indicator.
  * *Standalone Value*: Creates distinct Early/Mid/Endgame acts and ensures every Conjunction plays differently.

* [ ] **2D.5 — Progressive 3-Stage Wish Reveals & Telemetry-Shaped Stage 3**
  * Expand `2C.2`'s wish model into 3 progressive reveal stages (`Stage 1` surface desire on arrival -> `Stage 2` expanded context -> `Stage 3` full motive), adding locked/lit stage indicators (`1/3` stars) in the Hero Inspector and subtle open-up notifications when a Wayfarer unlocks a new stage.
  * Wire Stage 3 unlocks into `2D.1` telemetry (`adjacentTurnCounts`, `behavioralTags`, ascended class/tier) so Stage 3 text dynamically weaves in a Wayfarer's closest battlefield ally (`{allyName}`) or ascended class (`{className}`).
  * *Standalone Value*: Turns Wayfarer wishes into living character arcs that deepen organically as companions fight side by side.

---

### Phase 2E — Further Refinements & Optional Spice

*Phase Goal: High-leverage post-MVP enhancements that drop cleanly onto the finished Living Pyramid loop without blocking or complicating the core experience.*

* [ ] **2E.1 — Sprite's Master Atlas (Cross-Conjunction Completionism)**
  * Persist an account-wide **Sprite's Master Atlas** (`100/100` triangles, `300/300` stars) in IndexedDB tracking every triangle and Star Rank cleared by the player during active Conjunctions, paired with a dedicated Atlas trophy view.
  * *Standalone Value*: Gives completionists a permanent cross-era goal without cluttering the core Conjunction loop.

* [ ] **2E.2 — Continue After the Bell (Overtime Sandbox)**
  * Add a **Continue After the Bell** option to the Conjunction summary screen so players can keep playing on the finished board to clear/upgrade remaining unlocked (`< 3★`) triangles (and optionally re-open rival-locked `3★` tiles exclusively in overtime sandbox) and experiment with Tier 9 squads.
  * Strictly flag overtime sessions so **any clears or upgrades earned after "Continue After the Bell" do NOT contribute to the Sprite's Master Atlas**, preserving live-Conjunction Atlas prestige.
  * *Standalone Value*: Zero-pressure Tier 9 sandbox and single-board completionism on demand.

* [ ] **2E.3 — Per-Slot World Chronicle, Legacy Wishes, Elder Mentors & Immortal Rival Sprites**
  * Persist per-save-slot `worldChronicle` (`ChronicleEntry[]` capturing Conjunction number, winning Wayfarer or Rival Company, `regionId`, `wishTitle`, granted text, and `worldMark`) and per-slot `seenWishIds` inside the slot's save envelope so multi-Conjunction history travels cleanly with JSON export/import and never repeats wishes until the pool cycles (Rival wishes are only marked used if that Rival actually wins `#1`).
  * Add a two-tab **World Chronicle** view from Camp: **Starfall Timeline** (chronological record of past Conjunctions and winners) and **Mortal Realm Ledger** (the `MortalRegion` roster showing each region's base summary and accumulated `worldMark` blessings/landmarks—structured with optional `{ x, y }` coordinates for a future visual Living World map).
  * Add a curated **Legacy Wish** pool (`~30–40` templates referencing `{ancestorName}`, `{ancestorClass}`, and `{worldMark}` from prior Chronicle entries in that region), promote retiring Wish recipients into non-fielded **Elder Mentors** at The Nexus, and preserve Immortal Rival Sprites + lifetime win-loss ledgers (with unchosen companions' descendants returning 50 winters later).
  * *Standalone Value*: Connects multi-Conjunction play into a persistent, self-contained centuries-spanning Firmament chronicle per save slot.

* [ ] **2E.4 — Drifting Starlight Bounties / Exhibitions**
  * After each bout, rotate temporary drifting surges onto 1–2 open, non-locked (`< 3★`) triangles (e.g., bonus Harvest XP multiplier or Augment Shard drop) and render pulsing beacon indicators on the Pyramid SVG.
  * *Standalone Value*: Keeps partially-cleared regions of the Pyramid dynamic and creates instant 5-minute work-break targets.

* [ ] **2E.5 — Active Squad Resonance Bonus**
  * Award a small bonus (e.g., extra Harvest XP or enemy intel preview) when deploying at least one active hero who has unlocked an adjacent star on the Pyramid.
  * *Standalone Value*: Light thematic reward for matching squad composition to the challenged triangle without restricting access.

* [ ] **2E.6 — Lamarckian Rival Counter-Adaptation**
  * Record simple tactical loss signatures whenever the player defeats a Rival Company (e.g., beaten predominantly by Magical/Burn damage, Flanking/Stealth, or Melee/Knockback).
  * Feed adaptation weights into that Rival Company's subsequent AI Camp Phase (e.g., investing in Ward/Focus + Warding Shards, Shield-bearer/Armor, or Confrontation/Force-Facing) and surface a crisp badge (e.g., *"Ward-Adapted"*) on their Rival card.
  * *Standalone Value*: Rivals visibly learn from your favorite tactics and evolve into genuine Nemeses across the Conjunction.

* [ ] **2E.7 — Post-Bout AI-Par Tactical Grade (`I.3`)**
  * At bout end, run one fast headless AI replay on the completed encounter's exact seed and squads to compare turns elapsed and surviving HP against AI par, surfacing a **"Sprite's Insight" Grade** (plus small Style Bonus when outplaying AI par).
  * *Standalone Value*: Lightweight tactical feedback loop for players and a continuous benchmark for AI heuristics.

* [X] **2E.8 — Kindled-Territory Reach Expansion *(Promoted into `2A.4`)***
  * Promoted into `2A.4` following playtesting (`B.25`) as strictly additive **Company-Cleared Adjacency** (`hasCompanyClearedTile`), so clearing a triangle opens its touching edge-neighbors for that company even if no hero has unlocked that class yet.

* [ ] **2E.9 — Multi-Company Battle Royale Bouts (3-Way / 4-Way Triangle Clashes)**
  * Lift the Phase 2B 2-rival lockout cap so 3 or all 4 companies targeting the same contested triangle can collide in a multi-faction Battle Royale skirmish (3-way or 4-way free-for-all arena), expanding tactical chaos on high-value inner triangles.
  * *Standalone Value*: Turns hotly contested center triangles into memorable multi-company free-for-all spectacles.

* [ ] **2E.10 — Expanded Conjunction Decrees (Receding Starlight, Three Seals & Spatial Goals)**
  * Expand `2C.1`'s Conjunction Decree framework beyond the initial LP-threshold decree with additional seeded or player-selected victory conditions:
    * *Receding Starlight*: After mid-Conjunction, outer rings softly fade to locked Resting Starlight inward toward the Tier 7–9 core, funneling all 4 companies into late-game Face-Offs.
    * *The Three Seals & The Heart*: 3 mid-tier Seal triangles (one per Force/Finesse/Focus wing) must be locked at `3★` to unseal the center (`Bard`, `#42`) for the decisive push.
    * *Board & Territory Decrees*: e.g., *Age of Sanctuaries* (N global `3★` locks), *The Starlight Bridge* (connect two Pyramid edges with continuous claimed territory), *The Wide Horizon* (N kindled triangles), or a *Starfall Twilight* final-rounds countdown.
  * *Standalone Value*: Gives each Conjunction a distinct strategic identity and spatial arc across replays.

* [ ] **2E.11 — Stepladder Gauntlet Playoff Finale (`3v4 -> vs. 2 -> vs. 1`)**
  * Add a post-Decree championship gauntlet seeded by final League Standings (zero XP awarded in playoff bouts): Seeds `#3 vs. #4` -> winner faces `#2` -> winner challenges `#1` for the Falling Star's Favor.
  * Reuses equal-cap Rival Face-Off staging for player matches and headless `rivalBoutResolver` for AI-vs-AI bracket matches—rewarding `#1` with a double-bye straight to the Championship while giving every finishing seed a playable shot at the Wish.
  * *Standalone Value*: Adds a dramatic, playable playoff climax where regular-season League seeding carries real weight.

* [ ] **2E.12 — Optional BYOK Narrative AI Wish Generation & Corpus Expansion**
  * Add a strictly client-side, opt-in Bring-Your-Own-Key (BYOK) wish generator (`src/services/byokWishClient.ts`) outputting the exact same `WayfarerWish` contract (`source: 'byok'`), configured via a "Narrative AI (Optional)" Settings section (`localStorage` key storage, "Test Key" button, browser-only privacy note).
  * Feed unit name, `MortalRegion.baseSummary`, last 3 slot `ChronicleEntry` records for that region, and `2D.1` telemetry into a strict JSON-schema prompt; cache results immediately on the unit in IndexedDB and silently fall back to the offline corpus on any network error, rate limit, or malformed JSON. Also track expanding the offline curated corpus from the `2C.2` vertical slice (`~36–48`) toward `150–200+` wishes.
  * *Standalone Value*: Zero-backend optional AI storytelling for power users with 100% offline fallback reliability.

---

## 4. Open Design Questions (To Resolve During Implementation)

* **Camp & Pyramid Navigation Polish (`2A.2`)**: First pass opens the Living Pyramid as a dedicated full-size dialog from Camp so the 100-triangle SVG has breathing room and Camp customization stays freely accessible before embarking; revisit later whether to keep as a dialog or elevate to a dedicated top-level view.
* **Conjunction End Condition (`2C.1` — Resolved for MVP)**: Implemented as an extensible **Conjunction Decree** framework defaulting to `First to 45 LP` (with a `100/100` `3★` board-exhaustion fallback and N-way Starlight Lot tiebreaker); additional decrees (*Receding Starlight*, *Three Seals & The Heart*, board/spatial goals) and *Stepladder Gauntlet* playoffs are tracked in `2E.10` and `2E.11`.
* **Bonus Harvest XP Scaling (`2D.3` / `2E.4`)**: `2A.4` intentionally keeps usage-based `partyXpPool` unmultiplied (tougher `2★`/`3★` fights already generate more organic combat XP); reserve explicit Harvest XP modifiers for optional Handicap Dares (`2D.3`) and Drifting Surges (`2E.4`).
* **Shared Global Round Clock on Defeat (`2B.3`)**: Initial `2B` design advances the shared Round clock (Readiness + Pyramid Guardian scaling + Rival turns) on both Victory and Defeat so Face-Offs stay equal-cap and players cannot yield-farm while freezing rivals; playtest in `2B` to confirm recovering after 1–2 early losses feels fair.
* **League Point Curve (`2B.3`)**: Tune depth weights (Tier 1..9) and Star Rank multipliers (`1★`, `2★`, `3★`) plus Face-Off bonuses so escalating to `2★` Radiant and locking `3★` Ascendant Sanctuaries serves as the primary risk/reward payoff and inner-triangle comebacks stay exciting without making early outer clears irrelevant.
* **Deferred Wish & Chronicle Tuning (`2D.5` / `2E.3` / `2E.12`)**: Resolve when implementing those later phases: (1) Stage 2 & Stage 3 reveal triggers (e.g., trials fought vs. tier reached) and whether Stage 3 is pre-generated at recruitment or finalized dynamically on unlock; (2) exact `behavioralTags` list and thresholds in `2D.1`; (3) whether unlocking Stage 3 stays purely narrative or grants a minor flavor perk; (4) Legacy Wish trigger chance and eligibility (any past winner vs. high-tier/Tier-9 veterans); and (5) BYOK provider support (Gemini API only vs. generic OpenAI-compatible endpoint + model selector).

---

## 5. Related Parallel & Future Tracks

* **`3★` Ascendant Multi-Hex Boss Battles**: Long-term elevation of `3★` Sanctuary bouts into bespoke boss encounters featuring multi-hex enemies and unique boss/arena mechanics (hooking directly into `2A.4`'s parameterized `challengeStarRank` encounter context).

* **Tactical Terrain Hexes & Environmental Hazards**: Tracked in [`ROADMAP.md`](ROADMAP.md) Horizon 2; plugs directly into `2A.3` themed triangle arenas and `2D.4` Festival Bylaws.
* **Tall vs. Wide Action Economy Tuning**: Evaluate tier-scaled AP/tempo, outnumbered bonuses, or soft squad-size caps alongside Readiness once `2A`/`2B` playtesting begins (see archived notes in [`archive/GAME_LOOP_OPTIONS.md`](archive/GAME_LOOP_OPTIONS.md)).
* **Large-Scale 20v20 Battles**: Reserved for a future alternate gameplay mode (*Grand Clash / Sandbox Skirmish*) so core Living Pyramid bouts stay snappy (3v3–6v6) for work-break play.
