# Horizon 2: Campaign Game Loop Exploration (Archived)

> **Status**: **Archived — Decision Finalized.** Selected **Option 2: The Living Pyramid (100-Triangle Territory League & Master Atlas)**, incorporating Handicap Dares & Milestone Festival Bylaws (Option 3), Lamarckian Rival Counter-Adaptation (Option 7), and Conjunction Wish Finale / Home Registry / Elder Mentors (Option 8).
>
> See [`../LIVING_PYRAMID_PLAN.md`](../LIVING_PYRAMID_PLAN.md) for the active phased implementation plan.

---

## 1. Design Constraints & Goals

1. **Short-Burst Session Fit**: Designed to be played in brief pockets of free time (e.g., 5–10 minute work breaks). Every bout should feel rewarding on its own, and returning hours or days later should take 2 seconds to parse ("what was I doing, and what's my fun next move?").
2. **Avoid Standard Roguelike Entrapments**:
   * No Slay-the-Spire DAG node map (`Skirmish / Elite / Campfire / Shrine -> Boss -> Wipe`).
   * No stale "pick 1 of 3 encounters / pick 1 of 3 relics" filler.
   * No punishing permadeath or run-ending loss screens.
3. **Center the Game's Unique Mechanical DNA**:
   * Persistent roster (**Vanguard** + **Enclave** reserve) and **Readiness** / squad-building decisions.
   * The **100-Class Constellation Star Pyramid** (Force / Finesse / Focus, scaling up to Tier 9).
   * **Augment Shards** socketed into ability slots.
4. **Lore Is Flexible**: Current lore ([`docs/lore/world_overview.md`](../../lore/world_overview.md)) frames a cozy, non-lethal celestial tournament in **The Firmament** guided by a **Cosmic Sprite**. Options below note whether they amplify the existing lore or twist/pivot it.

---

## 2. Macro-Progression Models (How "Cycle 2+" Works)

Independent of the bout-to-bout loop, any option can plug into one of three long-term progression arcs (so players can actually experience high-tier Tier 5–9 hybrid builds without either resetting constantly or hitting an endless flat treadmill):

* **Model A — Multi-Act Escalation (Persistent Squad, Finite Finale)**: Cycle 1 covers Levels 1–3, Cycle 2 covers Levels 4–6, Cycle 3 covers Levels 7–9, culminating in a true Campaign Finale (with optional endless post-game). No wipes.
* **Model B — Generational Relay ("Ship of Theseus" Company)**: The *company* persists forever, while individual *Wayfarers* cycle out. At the end of a Cycle, 1–2 veterans earn their Wish and graduate into **Mentors / Constellation Legends** (leaving Heirlooms or tutoring perks), while mid-level Enclave units step up and fresh Novices arrive.
* **Model C — Continuous Atlas / Sandbox**: No "runs" or resets at all—one persistent world with escalating tiers, clear climax milestones, and open-ended tinkering afterward.

---

## 3. Candidate Game Loop Options

### Option 1: The Shifting Orrery (Celestial Clockwork & Gear-Jamming)
* **Lore Fit**: Amplifies current Firmament & Cosmic Sprite lore effortlessly.
* **Core Hook**: Replace maps with a live mechanical SVG Orrery of concentric spinning rings that combine to form custom bouts.
* **The Loop**:
  * Every bout advances the Orrery by 1 Beat, clicking 3–4 concentric rings forward at different speeds.
  * Where the rings align defines the active **Composite Trial**:
    * *Inner Ring*: **Arena** (elevation, hazards, cover).
    * *Middle Ring*: **Opponent** (specific Rival Company or Trial Guardian).
    * *Outer Ring*: **Celestial Tide & Stake** (e.g. Low Gravity `+2` knockback, Crimson Eclipse `2x Force XP`, Shard Shower, Friendly Wager to copy an enemy wildcard skill).
* **The Twist (Jam the Gears)**: Your Cosmic Sprite holds **Astral Pins** to lock one ring in place for 1–3 beats while the others keep rotating. You actively *engineer* dream matchups (e.g. pinning a heavy-armor squad until it rotates onto a cliff arena during a Low Gravity tide).
* **Multi-Cycle / Endgame Arc**: After ~10–12 beats, all rings snap into a **Grand Alignment** climax bout. In Era 2 (Lv 4–6), a **4th Ring** (Astral Anomalies / Hazard Modifiers) clicks onto the machine; in Era 3 (Lv 7–9), **Boss Behemoths** enter outer orbit leading to the Final Conjunction Alignment.
* **Short-Burst Fit**: Glance at the Orrery like a 3-beat weather forecast, play one 5-minute bout, pin a gear for your afternoon break, and close the tab.
* **Synergies**: Tactical terrain hazards, elevation/knockback combos, clean SVG UI.

---

### Option 2: The Living Pyramid (100-Triangle Territory League & Master Atlas)
* **Lore Fit**: 100% native match to existing Firmament lore—the 100 triangles are Constellation Trial Grounds, your Sprite senses starlight bridges between adjacent stars, Dormant stars are guarded by Trial Guardians, and Rival Companies compete across the same twilight sky for the Falling Star's Favor.
* **Core Hook**: There is no separate world map—the **100-Class Star Pyramid IS the live territory-control campaign board**, contested by your company and **~3 active Rival Companies**.
* **The Loop (Hybrid Unlocked-Constellation & Territory Expansion)**:
  * **WYSIWYG Triangle Adjacency**: Adjacency uses the **physical shared triangle edges** already laid out on the 100-triangle SVG Pyramid (`Warrior -> Knight -> Cavalier/Berserker`, `Wizard -> Sorcerer -> Witch/Warlock`, `Thief -> Infiltrator -> Cat-burglar/Highwayman`, etc.)—no fraction math or off-node dead zones.
  * **How Stars Open**: Novices always open the 3 corner stars (`Warrior`, `Thief`, `Wizard`). Expanding uses a **company-wide unlocked-constellation hybrid**: any class unlocked in *any* company member's `constellation` (never tied to currently equipped `activeClassId`) plus any triangle you have kindled opens its touching edge-neighbors. Bringing an active hero who has unlocked an adjacent star grants a small **Resonance Bonus** (e.g., extra archetype XP or enemy intel).
  * **Themed Bouts & Targeted XP**: Challenging a triangle launches a class-themed bout scaled to your current Stage / Readiness budget (unauthored Tier 5–9 triangles remain playable via normalized high-level squads derived from closest Tier 3–4 lineages + Shards until bespoke Tier 5–9 packages are authored). Winning awards **targeted Harvest XP** biased toward that triangle's `(Force, Finesse, Focus)` recipe plus a one-time **First-Clear Star Bonus** when kindling a dormant star.
  * **Re-Challenging, Star Ranks & Drifting Surges**:
    * Kindled triangles remain re-challengeable (scaled to current Stage budget—never trivial Lv.1 farming) and can be upgraded through **Star Ranks**: Kindled (`★`) -> Radiant (`★★`) -> Ascendant (`★★★`) for tougher modifiers, more points, and territory fortification.
    * **Drifting Starlight Bounties / Exhibitions**: After each bout, 1–2 kindled triangles catch temporary surges or Rival Exhibitions (e.g., `+50%` archetype XP or bonus Shards) to keep cleared wings lively.
* **The Twist (4-Company Territory Control, Telegraphed Intents & Face-Offs)**:
  * **Free-Roaming Mixed Rival Companies + Lens Toggle**: Rather than being locked to separate corners, all 3 Rival Companies start on equal footing as mixed companies (Novices opening `Warrior`, `Thief`, `Wizard` with mild company personality leans), allowing early Rival-vs-Rival and Player-vs-Rival clashes across the whole Pyramid. A UI **Pyramid Lens Toggle** (`Territory` | `My Reach` | `Rival A` | `Rival B` | `Rival C`) lets you inspect any company's opened triangles and unlocked constellations.
  * **Telegraphed Rival Intent & Voluntary Face-Offs**:
    * At the start of each round, all 3 Rival Companies place visible **Intent Banners** on the triangle they plan to challenge next.
    * **Player Intercept (Face-Off)**: If a single Rival Company has declared a triangle that you also have open access to, you may choose to challenge that triangle for a **Head-to-Head Rival Face-Off** with bonus League Points on the line (winning claims, upgrades, or flips the triangle to your banner)—or go elsewhere and let the rival resolve their bout off-screen.
    * **Rival-vs-Rival Lockout**: If **two Rival Companies** declare the same triangle (with clash frequency tunable), that triangle is **locked out** to the player for the round while those two companies vie for it head-to-head off-screen, forcing you to pivot elsewhere on the board.
  * **Depth-Weighted Scoring & `★★★` Sanctuaries**: Kindling and upgrading stars earns League Points—worth **more points deeper toward the center / higher tiers**. Losing a bout incurs a modest point penalty (no permadeath). Upgrading a triangle to **`★★★` (Ascendant Sanctuary)** permanently locks it so rivals can never flip it.
  * **Persistent AI-Leveled Rival Rosters**: Each Rival Company owns a real persistent `Unit[]` roster using the core campaign progression primitives (recruiting, Stage Budget squad packing, maximum-dump Harvest XP, `allocateCampArchetypePoint`, and auto-loadouts)—so Face-Offs pit you against the actual Wayfarers that rival company raised across the Conjunction.
* **Multi-Cycle / Endgame Arc (Conjunction Finale + Master Atlas + Overtime)**:
  * **Conjunction End (~25–35 Bouts Naturally)**: When the final triangle is claimed (or after N rounds), the Conjunction closes and the top-scoring company wins the **Falling Star's Favor** to grant a unit's Wish (integrates cleanly with Option 8's Wishes, Home Registry, and 50-winter Descendant Rivals).
  * **Sprite's Master Atlas (Cross-Conjunction Completionism)**: Every triangle *you* personally clear to `★`, `★★`, or `★★★` **during an active Conjunction** is permanently etched into your Immortal Sprite's Lifetime Master Atlas (`100/100` triangles, `300/300` stars tracked across eras).
  * **Continue After the Bell (Overtime Sandbox)**: After the Conjunction concludes and the Wish is granted, you may either start the **Next Conjunction** or **Continue After the Bell** to keep flipping rival tiles, 3-starring the entire board, and playing with Tier 9 squads—however, **any stars or unlocks earned after "Continue After the Bell" do NOT contribute to the Sprite's Master Atlas**, keeping the Master Atlas strictly earned under live Conjunction competition.
* **Short-Burst Fit**: Instant visual clarity on a 5-minute work break—one glance at the color-coded 100-triangle SVG Pyramid shows rival Intent Banners, locked Rival-vs-Rival bouts, drifting surges, and your highest-value next move.
* **Synergies**: 100-Class Pyramid SVG (`geometry.ts`), Readiness triage, Option 8 Wishes & Rival Companies, Time-to-Tier-9 pacing (~25–35 bouts naturally gives 8–15 bouts of Tier 8–9 play).
* **RANDOM THOUGHTS TO REFINE**: Combine with ideas in Option 3; Also can combine with ideas I2, I3 in ACTIVE.md, and stat tracking/achievements from ROADMAP.md.
---

### Option 3: The Celestial League & Backstage Shenanigans (Cozy Sports Season)
* **Lore Fit**: Commits 100% to the existing non-lethal tournament + Rival Companies lore.
* **Core Hook**: A living, slightly absurd tournament season (*Blaseball* / *Blood Bowl* / *Pyre* meets tactics) driven by Crowd Favor, mutating rules, and friendly rivalries.
* **The Loop**:
  * A Season features 8–10 named Rival Companies whose units actually level up along the 100-class pyramid between matches.
  * Winning earns Standings, while **Showmanship** earns **Crowd Favor** (fueling the Falling Star's Wish).
* **The Twists**:
  * **Mutating Festival Bylaws**: Every few bouts, the Heralds enact a quirky rule that sticks for the rest of the season (e.g. *Gravity Tax*: cliff-fall KOs award bonus Standing; *No Cowards*: ending adjacent to an enemy grants `+15` CTB; *Glass Cannons*: all Wards become 0, all Crits knock back 1 hex).
  * **Handicap Dares**: Accept a Rival's pre-match dare (*"Keep our Lv.1 baker alive through the bout"*, *"Win without 2-AP skills"*) for big Favor and rare Shards.
  * **Campfire Guest Loans & Trades**: Beat a rival cleanly to borrow one of their named Wayfarers for 1 match or swap socketed Shards.
* **Multi-Cycle / Endgame Arc**: **Franchise Divisions + Generational Turnover (Model B)**. Bronze Twilight (Lv 1–3) -> Silver Zenith (Lv 4–6) -> Astral Premier League (Lv 7–9) + Exhibition Behemoths. Winning a season grants your MVP their Wish and retires them into your Hall of Fame / Camp Tutor role while Rival Companies shuffle rosters and keep grudges.
* **Short-Burst Fit**: Pure episodic comedy and tactics—open the tab at lunch, see the absurd new Bylaw, take a spicy Dare for one match, check the standings.
* **Synergies**: Rival Companies, non-lethal stakes, Battle Barks.

---

### Option 4: The Chrono-Heist (Reverse-Causality Boss Sabotage)
* **Lore Fit**: *Lore pivot*—reframes the Firmament into a slick time-loop salvage heist against a collapsing Grand Conjunction.
* **Core Hook**: Flip progression backwards. Inspect an impossibly stacked Final Boss Fight on **Minute 1**, and spend short bouts sabotaging it piece by piece.
* **The Loop**:
  * Every cycle opens on a **Heist Pinboard** anchored to a massive Final Showdown (you can inspect every enemy's stats, abilities, and arena—and even challenge it on Bout 1 if reckless).
  * Every other bout is a **Causal Thread** wired directly into that Finale:
    * Raid the *Brass Foundry* -> permanently strips `-3` Armor from the Boss's Juggernaut.
    * Break the *Sky Aqueduct* -> floods the Finale's magma tiles into ice.
    * Ambush the *Mirror Vanguard* -> steals one of the Boss's signature abilities as a Wildcard.
* **The Twist (Chronal Budget & Butterfly Backlash)**: You only get **6–8 Chronal Jumps** before the Conjunction locks, *and* every thread you sever triggers a funny **Butterfly Backlash** in the Finale (drain the magma -> the Boss's Pyromancer becomes a Cryomancer inflicting `SLOW`; cut the Foundry -> the Boss starts with `+40` CTB rage).
* **Multi-Cycle / Endgame Arc**: **Escalating Case Files (Model A)**. Your persistent crew advances from Case 1 (Lv 1–3, single Boss, 4 threads) -> Case 2 (Lv 4–6, Twin Bosses with cross-talk backlashes, 6 threads) -> Case 3 (Lv 7–9, Eclipse Behemoth, 8 threads). Post-game offers procedural bite-sized Heist Contracts.
* **Short-Burst Fit**: Instant mental clarity on re-entry—glance at the pinboard, run one 5-minute sabotage op, watch the Final Boss preview mutate live.
* **Synergies**: Multi-hex Boss Behemoths, tactical terrain mutation.

---

### Option 5: The Constellation Loom (Carcassonne-Style Sky-Drawing)
* **Lore Fit**: Fits current Firmament & Constellation lore seamlessly.
* **Core Hook**: The meta-game is a cozy spatial board game played on a shared twilight sky dome.
* **The Loop**:
  * The sky holds distant **Anchor Stars** (major landmarks/wishes).
  * Pick an unclaimed star hex adjacent to your constellation and win its embedded Trial to claim it and draw a golden Constellation line.
* **The Twists**:
  * **Adjacency Alchemy**: Every claimed Star bleeds its traits into neighboring unclaimed Stars. Placing a *Pyre Star* next to a *High-Cliff Star* fuses the unclaimed hex between them into a *Volcanic Cliff Trial* dropping hybrid XP and fused Shards.
  * **Shape Resonances**: Completing sky geometries (a Triangle of 3 Force stars, a Ring around a Nebula, a Bridge between two Anchors) grants permanent company-wide perks.
  * **Rival Sky-Collisions**: After each bout, a Rival Company claims 1 star on the same sky. Intersecting lines trigger a **Crossing Bout** where the winner steals the intersection and drafts an exchange recruit.
* **Multi-Cycle / Endgame Arc**: **Multi-Dome Star Atlas (Model A)**. Completing Sky Dome 1 shrinks your finished constellation into a glowing permanent backdrop on Dome 2 (granting a passive blessing based on the shapes you drew). Completing the 3-Dome Tapestry (Lv 1–9) concludes the Grand Conjunction with a keepsake visual map.
* **Short-Burst Fit**: Feels like a tabletop board game left set up on your desk—claim one strategic star on a break and watch the golden line snap into place.
* **Synergies**: Augment Shards, SVG constellation visuals, Rival intersections.

---

### Option 6: The Starlight Docks & "Bottled Moments" (Camp-First Alchemical Economy)
* **Lore Fit**: Deepens the cozy Nexus campfire, Starlight Docks, and heartfelt mortal Wishes lore.
* **Core Hook**: Turn the RPG loop inside out—**The Nexus Camp is the main game**, and Bouts are targeted expeditions to harvest *specific combat moments* as physical ingredients.
* **The Loop**:
  * Transient visitors, sky-barges, and quirky Novices dock at The Nexus for **3–5 bouts** before drifting away on starlight currents.
  * Every Wayfarer carries a **Personal Wish** tied to their homeland.
* **The Twist (Combat Feats as Physical Currency)**: Winning isn't the only loot. Your Cosmic Sprite bottles tactical moments during combat:
  * Wall-Slam KO -> *Kinetic Echo*
  * Stealth Critical Hit -> *Shadow Thread*
  * Surviving a turn while Challenged at low HP -> *Iron Vow*
  * Spend bottled moments at the Docks to brew experimental Shards, persuade quirky visitors to join (e.g. a Novice *"Afraid of Heights: -2 Evasion on cliffs, +3 Force on ground level"*), or fulfill Wayfarer Wishes.
* **Multi-Cycle / Endgame Arc**: **Cozy Guild-Builder with Wish Finales (Model B / C)**. Fulfilling a Wayfarer's Wish triggers a bespoke **Wish Trial**; completing it graduates them home as a Legend, leaving behind a permanent **Heirloom** and upgrading The Nexus to attract higher-tier (Lv 4–9) visitors. Fulfilling a milestone set of Wishes unlocks an optional **Grand Departure** epilogue.
* **Short-Burst Fit**: Self-chosen micro-goals every break (*"I've got 5 minutes—let me run two Rogues to bottle 2 Shadow Threads before the Celestial Glassblower sails away!"*).
* **Synergies**: Wayfarer Aging/Retirement, Shard crafting, quirky squad experimentation.

---

### Option 7: The Celestial Terrarium (Enemy Ecosystem & Nemesis Breeding)
* **Lore Fit**: *Lore twist*—surreal cosmic-gardener vibe (*Monster Rancher* + *Nemesis System* + tactics).
* **Core Hook**: Tend a living bonsai garden of 4–6 persistent enemy bands orbiting your Nexus that evolve based on *how* you beat them.
* **The Loop**:
  * Choose any orbiting band in your Sky-Dome Terrarium to spar with at any time.
* **The Twists**:
  * **Lamarckian Combat Evolution**: How you defeat a band permanently mutates it *and* enriches its loot table. Burn them down with magic? Next time they grow *Cinder Wards* (+Ward, fire terrain) and drop rare *Pyre/Aether Shards*. Flank them to death? A survivor ascends into a **Named Rival** with an epithet and anti-flank passives.
  * **Cross-Pollination**: Nudge two orbiting bands together to fuse them into a bizarre hybrid encounter (Band A's arena + Band B's squad) for massive hybrid XP and dual-trait Shards.
  * **Grow Your Own Final Boss**: Intentionally cultivate and overfeed one band until it reaches **Apex Radiance**, then defeat your own creation to harvest its **Star Core**.
* **Multi-Cycle / Endgame Arc**: **Ecosystem Tier-Up (Model C)**. Harvesting a Star Core resets only that one habitat slot while upgrading the Terrarium's tier cap (unlocking higher levels, extra cross-pollination slots, and Boss Behemoth DNA)—while your other 4 bands keep mutating and holding grudges. Splicing a Force, Finesse, and Focus Core spawns the **Prismatic Behemoth** true final boss.
* **Short-Burst Fit**: Every 5-minute fight leaves a hilarious evolutionary fingerprint; you log back in eager to see what your last build mutated Band #3 into.
* **Synergies**: Named Rivals system, dynamic counter-building, Replayable tactical puzzles.

---

### Option 8: The Fifty-Winter Chronicle (Generational League, Living Wishes & Readiness Triage)
* **Lore Fit**: 100% faithful, deep expression of existing Firmament lore (`"fifty winters ago"`, one Falling Star's Favor per Conjunction, immortal Sprites, non-lethal yielding).
* **Core Hook**: An 8-company tournament Conjunction driven by **Readiness fielding triage** and **procedural Personal Wishes**, where **unchosen companions' grandchildren return 50 winters later as Rival Companies** while immortal Sprites keep lifetime score across centuries.
* **The Loop**:
  * **Tournament Structure**: 8 companies (Player + 7 Rivals) play a round-robin league (draft estimate: 3 cycles x 7 rounds = 21 rounds) followed by a Top-4 Knockout (Semifinals + Final). Off-screen matches resolve headlessly via the real engine or rating rolls.
  * **Readiness Fielding Puzzle**: Squad deployment is capped by a scaling **Readiness** budget (e.g., Novice = `10`, T1 = `25`, ... T9 = `145`) instead of a fixed unit count. Only fielded units earn XP *and* advance their Wish objectives—creating constant tension between fielding tall (win standings), fielding wide (maximize total XP), or fielding specific units to finish Wishes.
  * **Procedural Wishes & In-Bout Objectives**: Each Novice rolls an Origin (role + generated Home) producing a Wish (domain + problem + reveal facets: *Person, Memory, Complication, Truth*), an aptitude lean, and a bout Objective (e.g. *Mender*, *Bulwark*, *Steadfast*, *Swift*, *Versatile*, *Companion*). Completing objectives fills Wish pips (capped by remaining stages so late recruits stay viable), reveals story facets, and grants bonus XP outside the per-turn cap.
  * **No Run-Ending Loss**: Losing a bout simply costs a match in the standings. Losing the Conjunction means a *rival* earns the Favor and *their* wish reshapes the world.
* **The Twists (Generational Persistence)**:
  * **Unfinished Wishes Become Future Rivals**: Only **one** unit earns the Favor per Conjunction. Fifty winters later, unselected companions' **descendants/students** arrive as Rival Companies carrying those unfulfilled wishes.
  * **Immortal Sprites**: Your Sprite (and rival Sprites) persist across centuries, guiding successive generations of mortals and tracking lifetime head-to-head records.
  * **Persistent Home Registry (No Map)**: A lightweight list of named towns/villages remembers whose wells were refilled or orchards saved—even when a rival wins—and future Novices reference that living history.
  * **Mentor Hand-Off**: The Wish recipient (or highest-pip unit if a rival won) returns next Conjunction as a non-fielded Elder Mentor at the Campfire Commons granting a legacy perk.
* **Multi-Cycle / Endgame Arc**: **Generational Conjunctions (Model B — currently resets to 3 Novices)**. Each Conjunction advances the world by ~50 winters, updates the Home Registry, carries forward Rival Lineages + Sprites, and starts a new squad with the previous era's Mentor.
* **Short-Burst Fit**: Clean autosave between bouts; tournament board + next fixture + pre-bout Wish objectives give clear, cozy session framing.
* **Open Risks & Rough Edges to Refine**:
  1. *Linear Schedule Risk*: A fixed 21-round round-robin hands you opponents on a linear conveyor belt (pre-bout agency is purely *who to field*, not *what bout to shape*).
  2. *Hard Novice Reset vs. High-Tier Pyramid*: Resetting to 3 Novices every ~23 bouts risks making it hard to enjoy Tier 6–9 builds for more than a couple bouts—and 23 bouts may take weeks of work breaks before experiencing the first 50-winter turnover.
  3. *Wide vs. Tall Balance*: Without a unit-count ceiling or tuning, high Readiness could collapse into fielding swarms of cheap Novices; stalling for turn XP also needs counter-incentives (e.g., turn par / Swift objectives).
  4. *Mechanical Rival Variety*: Statelessly rebuilding rivals from `wide/tall + strength modifier` may make rematches feel similar mechanically unless rivals evolve or rules shift across cycles.

---

## 4. Quick Comparison Matrix

| Option | Core Strategic Choice | Lore Impact | Default Macro Arc | Main Risk to Watch |
| :--- | :--- | :--- | :--- | :--- |
| **1. Shifting Orrery** | Spin & pin rings to engineer composite matchups | Amplifies lore | Multi-Act (Expanding Rings) | Could feel abstract without strong Rival identity |
| **2. Living Pyramid** | Expand via unlocked constellations & edges; race 3 rivals for territory, `★★★` locks & Face-Offs | 100% native lore match | ~25–35 bout Conjunctions + Lifetime Master Atlas + Overtime | Balancing rival pacing & unauthored T5–9 guardian scaling |
| **3. Celestial League** | Adapt to mutating Bylaws, Dares & Guest Loans | Supercharges Tournament lore | Franchise Divisions + Turnover | Needs sharp Bylaw curation so rules stay fun, not chaotic |
| **4. Chrono-Heist** | Choose sabotage threads & manage Butterfly Backlashes | Sci-fantasy / Time-loop pivot | Escalating Case Files | Heavier authoring effort per Boss/Case File |
| **5. Constellation Loom** | Spatial sky placement, Adjacency Alchemy & Rival blocking | Amplifies lore | Multi-Dome Tapestry | Board-game layer must stay lightweight so combat stays star |
| **6. Bottled Moments** | Hunt specific combat feats for transient Dock visitors & Wishes | Deepens cozy Nexus lore | Guild-Builder + Wish Finales | Needs clear in-combat feat tracking UI |
| **7. Celestial Terrarium** | Cultivate enemy mutations & cross-pollinate Apex Bosses | Weird cosmic-gardener pivot | Ecosystem Tier-Up | Harder to communicate cause-and-effect clearly at a glance |
| **8. Fifty-Winter Chronicle** | Readiness triage (win vs. XP vs. Wish pips) + Generational Legacy | 100% native lore match | Generational Cycles (50-yr hops) | Linear 21-bout schedule & hard reset back to 3 Novices |

---

## 5. Promising Hybrids & Mashups

Many of the strongest pieces across Options 1–8 solve each other's weaknesses cleanly:

* **Chronicle + Shifting Orrery (8 + 1)**: Keep Option 8's 50-Winter Descendant Rivals, Wishes, Home Registry, and Readiness triage—but replace the rigid 21-round round-robin with a tighter (~10–14 beat) **Shifting Orrery** so players actively pin Rival/Arena/Tide alignments to hit Wish objectives.
* **Chronicle + Festival Bylaws (8 + 3)**: Keep Option 8's 3-cycle League, but activate a new **Festival Bylaw** (or Rival Dare) each cycle so rematches against the same 7 Rival Companies play completely differently from Cycle 1 -> Cycle 2 -> Cycle 3.
* **Chronicle + Terrarium Mutation (8 + 7)**: Let Rival Lineages **mechanically counter-adapt** to how you beat them across cycles *and* pass that counter-trait to their grandchildren 50 winters later.
* **Chronicle + Escalating Era Floors (8 + Model A/B)**: Shorten a Conjunction to ~10–14 bouts so generational turnover arrives faster in work-break play, and let Mentors / Higher Conjunctions raise the starting tier or Readiness floor so later generations live in Tiers 5–9 instead of starting fresh at 3 Novices forever.
* **Living Pyramid + Fifty-Winter Chronicle (2 + 8)**: Use Option 2's 100-triangle territory league, 3 free-roaming rivals with telegraphed Intent Banners, `★/★★/★★★` star ranks, and Master Atlas as the active Conjunction board—layered with Option 8's procedural Personal Wishes, Readiness triage, Home Registry, Immortal Sprites, and 50-winter Descendant Rivals.
* **Living Pyramid + Bottled Moments (2 + 6)**: Navigate the 100-class triangle via unlocked constellations and territory expansion while bottling specific combat feats to unlock off-node Heirlooms and fulfill Wayfarers' Personal Wishes.

---

## 6. High-Tier Playtime & Time-to-Tier-9 Runway

**Design Goal**: Avoid the classic tactical-RPG endgame cliff where a unit unlocks a Tier 9 class on the penultimate bout, gets 1 fight with it, and then the Conjunction closes.

### Baseline Findings (Headless Live-Engine Simulation)
Under current Stage Deployment Budget rules (`30, 80, 120, 160, 200, +20/stage`), linear promotion costs (`5..45` = `225` total XP), and **Maximum-Dump Harvest XP** allocation:
* **Early Climb (Tiers 1–5) Is Brisk**: Tier 1 at Bout 1, Tier 2 at Bouts 2–3, Tier 4 at Bouts 4–7, Tier 5 at Bouts 5–10.
* **Late-Game XP Volume**: Higher-stage victories yield `35–63` raw XP/bout (with `50%` retained on defeat).
* **Time to Tier 9 (When Mixed XP Flows)**:
  * *Hyper-Funnel Carry*: 1st Tier 9 around **Bouts 12–14**, 2nd Tier 9 around **Bout 25**.
  * *Greedy Max-Levelups (normal smart play)*: 1st Tier 9 around **Bouts 23–30** (right as a ~23-bout Conjunction would end).
* **Pure-Build Cap Resolved**: `MAX_ARCHETYPE_POINTS` was bumped from `5` to `10` (bounded by `MAX_LEVEL = 9`) so single-archetype squads no longer deadlock at Level 5—though hybrid Tier 9 builds still depend on generating off-archetype XP or converting overflow XP.

### Runway Options (Ensuring Real Playtime at Tiers 7–9)
1. **Standing on Ancestors' Shoulders (Generational Starting Floors)**: A single lifetime climbs Novice -> Tier 4–5 over a brisk ~12–15 bout Conjunction. In Era 2, Mentor apprentices inherit half their ancestor's Constellation progress (starting at Tier 2–3 -> hitting Tier 7–8); in Era 3, prodigies start at Tier 4–5 and spend half the Conjunction living at Tier 9.
2. **Champions' Circuit (Evergreen All-Star Playground)**: Graduated/retired Tier 7–9 heroes from past Conjunctions join a permanent **Astral Pantheon** roster that can be fielded anytime in standalone Boss Behemoth Hunts, All-Star Exhibitions, or Apex Trials.
3. **Multi-Act Careers (Decouple Mini-Climaxes from Retirement)**: Split one hero career across 3 shorter ~10-bout Acts (Bronze Twilight Lv 1–3 -> Silver Zenith Lv 4–6 -> Astral Premier Lv 7–9) with no roster wipe between Acts, giving Tier 8–9 a full 10-bout Act of its own.
4. **Reshape the XP Curve + Horizontal Mastery**: Flatten late promotion costs (e.g. `5, 10, 15, 20, 20, 20, 25, 25, 25` = `165` XP) or scale late Harvest XP so Tier 9 arrives around the 60% mark—and let capped Tier 9 units spend overflow XP on **Horizontal Mastery** (unlocking adjacent Tier 8–9 kits, bonus Wildcard/Shard slots, or spilling 100% overflow XP to bench Novices).
5. **Non-Novice Recruits & Rival Transfers**: Higher-stage/higher-era Starlight Docks attract seasoned **Journeymen (T2–T3)** or **Masters (T4–T5)** (or allow drafting a Rival's mid-tier veteran) so late recruits can actually reach Tier 9.
6. **Starlight Overcharge Previews**: Occasional special bouts or filled Wish milestones temporarily overcharge a unit `+2` Tiers along their Constellation path for 1 match, letting players test-drive Tier 7–9 kits early.

---

## 7. Related Combat & Mode Decisions to Resolve

### A. Tall vs. Wide Action Economy
* **The Issue**: Because every unit gets a flat `3 AP` per turn, each extra body adds 3 attacks, flanking angles, and body-blocking. Playtests at Stages 6–10 and our headless sim (`Compact 4-Core` at `25.9%` win rate vs. `44–46%` for flexible wider squads) confirmed that fielding smaller, higher-tier squads is currently a major action-economy disadvantage.
* **Levers to Evaluate**:
  1. **Tier-Scaled AP or Tempo**: Grant Tier 4+ / Tier 6+ heroes `+1 maxAp` (`4 AP/turn`) or boosted base Speed so elite units keep pace with swarms.
  2. **Outnumbered / Underdog Bonus**: Grant a small CTB speed or `+1 AP` *Heroic Focus* boost when a squad fields fewer units than the opponent.
  3. **Squad-Size Cap Paired with Readiness**: Pair the Readiness budget with a modest unit-slot cap (e.g. max 5–6 units in standard skirmishes) so wide Novice/T1 swarms cannot win purely through AP multiplication.

### B. Large-Scale 20v20 Battles (Alternate Mode vs. Standard Loop)
* **The Tension**: Large 20v20 battles on oversized hex maps (Radius `6+`) sound awesome to manage, but in our simulation even 14–20 enemy encounters swelled to **65–90 turns**—too slow for quick 5–10 minute work-break skirmishes.
* **Recommended Split**: Keep the core Horizon 2 campaign loop tight and snappy (e.g., 3v3 to 6v6, ~20–35 turns per bout) for work-break play, and reserve large-scale **20v20 Grand Clash** battles for a dedicated alternate gameplay mode (e.g., *Grand Melee / Sandbox Skirmish / Finale Spectacle*) when you have a longer sitting.
