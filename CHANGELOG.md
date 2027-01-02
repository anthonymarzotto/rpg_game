# Changelog

All notable changes to Astral Tactics are documented in this file.

## [0.46.0] - 2027-01-02

### First Tri-Hybrid Class: The Weapon Master & Fluid Arsenal Cycling
- **New Tier 5 Class — Weapon Master (3 Force, 1 Finesse, 1 Focus)**: Welcome the first Tri-Hybrid class to the Constellation and Living Pyramid! The **Weapon Master** is a versatile frontline tactician who weaves polearms, side-daggers, and astral tempering into an unbroken multi-weapon rhythm:
  - **Bill-Hook & Cleave** (*Signature, 1 AP, Range 2*): Adapts seamlessly to distance—at **Range 1**, its sweep cleaves an adjacent frontal foe for bonus physical damage; at **Range 2**, its hooked tip reels the target **1 hex** closer on a Solid or Critical hit.
  - **Feinting Dirk** (*Domain, 1 AP, Range 2*): Flicks a nimble Finesse-guided side-dagger that opens **Exposed** for 1 turn on Solid or Critical hits, setting up Advantage for your follow-up strikes and teammates.
  - **Aether Temper** (*Domain, 1 AP, Range 2, once per turn*): Traces a focused astral rune along your own weapon or a nearby ally's armament, converting their next physical strike to **Magical** damage targeting **Resolve** with an upgraded damage die while keeping their martial scaling.
  - **Fluid Arsenal** (*Innate Passive*): Landing distinct attack abilities across turns (Graze, Solid Hit, or Critical Hit) builds a 3-weapon cycle—your 2nd distinct attack gains **+1 Attack Roll and +1 damage**, and your 3rd gains **+2 Attack Roll and +2 damage** before triggering **Tempo Surge** (**+25 Initiative**, **+1 Armor**, and **+1 Ward** for 1 turn) and resetting. Repeating an already-used attack breaks the cycle, while misses and non-attacks preserve your progress.
- **Combat HUD Arsenal Trackers & Field Guide Updates**: Active weapon-cycle progress now appears directly on unit status cards, standee status bubbles (with hover tooltips listing tracked abilities and upcoming bonuses), and the Action Bar passive tray. Target previews also highlight impending climax strikes and warn before repeating an attack that would break an active cycle, and the **Field Guide** now covers weapon-cycling passives and ally weapon tempering.

## [0.45.0] - 2026-12-30

### Tier 5 Debut: The Pugilist, Staggered Condition & Multi-Strike Combos
- **New Tier 5 Class — Pugilist (3 Force, 2 Finesse)**: Welcome the first authored Tier 5 class to the Constellation and Living Pyramid! The **Pugilist** is a relentless bare-knuckle infighter built around rapid combinations, guard-breaking hooks, and compact footwork:
  - **Flurry of Blows** (*Signature, 2 AP*): Unleashes three rapid independent strikes against an adjacent contender, stopping early if the target yields.
  - **Body Blow** (*Domain, 1 AP*): Drives a rib-cracking hook that strips **-2 Armor** for 2 turns while priming your combo rhythm.
  - **Bob & Weave** (*Domain, 1 AP, once per turn*): Slips up to 2 hexes across walkable terrain—honoring obstacles, rough terrain, and Bastion phalanx lines—while raising a tight **+2 Armor / +1 Evasion** guard for 1 turn.
  - **Infighter's Cadence** (*Innate Passive*): Every consecutive melee Solid or Critical hit on the same contender this turn builds **Cadence** (**+2 Attack Roll** per stack, up to 2 stacks) and inflicts **Staggered** on the 2nd qualifying hit.
- **New Status Condition — Staggered**: A contender afflicted with **Staggered** opens their next turn with **-1 AP** (`2 AP` instead of `3 AP`) before recovering—and allies can cleanse it beforehand with abilities such as **Absolution** to restore full tempo.
- **New Astral Augment Shard — Knockout Shard**: Added **Knockout Shard** to the Affliction shard catalog for melee single-target attacks, inflicting **Staggered** for 1 turn on Critical Hits.
- **Rapid Multi-Strike Clash Diorama & Chronicle Cards**: Multi-strike combinations now unfold inside a single rapid clash diorama with a live strike strip, beat-by-beat HP updates, **Cadence** and **Staggered** callouts, staggered battlefield damage popups, and one unified Astral Chronicle card detailing every strike's roll and damage breakdown.

## [0.44.0] - 2026-12-23

### Tactical Preview Accuracy & Smarter Combat AI
- **Accurate Augmented Attack Previews**: Hovering targets in battle now accurately previews Astral Shard effects—including expanded breath cones, piercing lines, and clustered burst damage—as well as conditional passive bonuses so predicted hit rates and damage ranges match live combat resolution.
- **Smarter AI Tactical Awareness**: Opposing contenders and rival companies now account for in-combat ability augmentations (such as **Spell Sculpt** and **Zeroed In**), honor active **Charmed** allegiances when choosing targets, and factor live movement and defensive modifiers into their decisions.
- **Smoother Combat Roll & Tooltip Presentation**: Battlefield defeat visuals now remain synchronized until the dice clash animation finishes, and hover tooltips layer cleanly across Camp and Combat screens.
- **Consistent Save & Bout Import Validation**: Corrupted or incomplete saved campaigns and exported bout snapshots are now detected consistently when loading or importing.

## [0.43.2] - 2026-12-23

### Class Title & Description Polish
- **Consistent Title Case for Compound Classes**: Standardized the capitalization of hyphenated class titles across the Constellation, Living Pyramid, and Combat HUD (**Shield-Bearer**, **Cat-Burglar**, **Blade-Singer**, **Battle-Priest**, **Trap-Master**, **Dream-Walker**, and **Shadow-Mancer**).
- **Updated Highwayman Description**: Refreshed the **Highwayman** Constellation description to match the tone and active combat kit of the Firmament.
- **Unified Status Descriptions**: Synchronized condition icons, titles, and rule descriptions across unit status cards, ability tooltips, and the Astral Chronicle.

## [0.43.1] - 2026-12-23

### Combat & UI Polish
- **Stealth vs. Burn & Poison Consistency**: Turn-start **Burn** damage now reliably breaks active **Stealth** (and logs the reveal in the Combat Log), while turn-start **Poison** damage continues to preserve **Stealth** as intended.
- **Condition Badge & Floating Text Clarity**: Fixed the **Mortal Ebb** status badge so its full name is always shown without truncation, and fixed negative stat change callouts above units to display cleanly (for example, `-2` instead of `+-2`).
- **Consistent Class Titles Across Every Screen**: Multi-word and compound classes such as **Cat Burglar**, **Shieldbearer**, and **Bladesinger** now display clean, consistent titles without stray hyphens across Camp, the Living Pyramid, Post-Trial XP sharing, and the Combat HUD.
- **Sharper Typography, Dice Rendering & Overlay Layering**: Restored distinct display, UI, and monospace numeric typography across HUD panels, fixed multi-die gradient rendering during Advantage and Disadvantage rolls, and ensured drawers, modals, and tooltips always layer cleanly above background controls.
- **Faster Initial Load**: Release Notes now load on demand when opened from the Start Screen rather than during initial startup.

## [0.43.0] - 2026-12-21

### Unified Wayfarer Cards & In-Battle Contender Inspection
- **Consistent Wayfarer Cards Across Camp & Battle**: The Staging Dais, Active Unit HUD, and Hovered Unit HUD now share one cohesive Wayfarer Card showcasing portrait, level and class, compact HP (or a live HP bar and Initiative readout in battle), all six derived combat stats (**EVA**, **RES**, **ARM**, **WRD**, **MOV**, and **SPD**—including equipped passive bonuses), and active passives. Staging Dais cards stay clean and tactical, highlighting **Ascension Ready** without cluttering cards with XP bars.
- **Full Vitals & Always-Visible XP in the Constellation Drawer**: Opening a Wayfarer's **Constellation Drawer** now displays a dedicated **Combat Vitals & Disciplines** strip with every derived stat alongside always-visible **Force**, **Finesse**, and **Focus** ranks and XP progress bars—even before a Wayfarer is ready to Ascend.
- **Read-Only Constellation Inspection in Battle**: Replaced the cramped pinned unit card with direct battle inspection—click any visible ally or opposing contender on the battlefield to open their full read-only **Constellation Drawer** showing live HP, buffed or debuffed stats, active conditions, passives, and abilities. Clicking portraits along the **Initiative Ribbon** now smoothly centers the camera on that contender.
- **Clearer Target Previews & Post-Bout XP Allocation**: Target Previews now display the target's current and maximum HP with a visual bar and label flat damage reduction accurately as **Armor** (physical) or **Ward** (magical) instead of generic Soak. On the **Share Trail Experience** screen, each Wayfarer's current **Force**, **Finesse**, and **Focus** ranks now appear alongside their XP steppers.

## [0.42.1] - 2026-12-21

### Attributes & Combat Stats Field Guide
- **New Field Guide Topic — Attributes & Combat Stats**: Added a seventh section to the in-game **Field Guide** explaining how **Force**, **Finesse**, and **Focus** shape your Wayfarers' stats on Ascension, what every combat stat (**HP**, **AP**, **EVA**, **RES**, **ARM**, **WRD**, **MOV**, and **SPD**) does during a bout, and how attack rolls, Grazes, Critical Hits, Armor, and Ward resolve—complete with quick cross-links from **Squad & Dais**, **Positioning & Tactics**, and **XP & Ascension**.
- **Hero Progression Drawer Cosmic Sprite Tip**: Opening a Wayfarer's **Constellation Drawer** now shows a gentle, dismissible Cosmic Sprite tip summarizing Force, Finesse, and Focus with a one-click **Read Guide** button that opens **Attributes & Combat Stats** right over the drawer without losing your place.

## [0.42.0] - 2026-12-19

### Field Guide, Unified Astral Codex & First-Time Wayfarer Onboarding
- **In-Game Field Guide & Unified Astral Codex**: Replaced the standalone Codex button with a single **Field Guide** button on the Start Screen, in The Nexus, and right inside the **Combat Arena**. Inside, switch freely between six journey-ordered gameplay guides (**Quick Start**, **Squad & Dais**, **Living Pyramid & Conjunction**, **Combat & AP**, **Positioning & Tactics**, and **XP & Ascension**) and the full **Astral Codex** lore compendium—plus quick **?** help buttons on the Staging Dais, Living Pyramid, and Post-Trial Harvest screen that jump straight to the matching topic.
- **Gentle Cosmic Sprite Tips**: New players now receive brief, dismissible first-time tips from their Cosmic Sprite when first visiting The Nexus, opening the Living Pyramid, taking their first turn in combat (highlighting the 3 AP pool and 1 AP Move action), and sharing Post-Trial XP. Tips remember dismissal automatically and can be re-enabled anytime via **Reset Tips** inside the Field Guide.
- **Focus Level-Ups in Post-Trial Harvest**: Replaced **Distribute Evenly** with **Focus Level-Ups**, which concentrates each discipline's XP pool onto the staged Wayfarers closest to reaching their Ascension threshold first—paired with a clear inline tip so new players immediately see the power of focusing stats.
- **Clearer Staging Dais Capacity**: Updated the open Dais slot copy to clearly show remaining squad capacity, and added a direct **+ Welcome a Novice** button right on the Dais whenever no resting Wayfarer fits yet.

## [0.41.0] - 2026-12-18

### Wayfarer Wishes & Falling Star's Favor Epilogues
- **Origins, Homelands & Quiet Hopes**: Every Wayfarer who joins your Company now arrives from one of eight Mortal Regions across the realm below—such as **Millfield**, **Riverbend**, **Oakhaven**, or **Tidewater**—carrying an everyday craft background and a personal wish for home. Open any hero's **Progression Drawer** in Camp to read their origin and heartfelt hope.
- **Guide the Falling Star's Favor**: When your Company finishes `#1` and claims the **Falling Star's Favor**, your Cosmic Sprite invites you to choose which Wayfarer's wish will be illuminated and fulfilled before starting a new Conjunction. Your choice is saved automatically and honors any custom hero name you chose during the journey.
- **Falling Star's Favor Epilogue Cards**: Whether your Company or a Rival Company rises highest, the **Conjunction Finale** now reveals a warm **Epilogue Card** describing how the victorious band's wish brightened the mortal realm below—complete with a lasting **World Mark**—so every Conjunction closes as a shared celebration.
- **Updated Astral Codex Lore**: Expanded the in-game **Astral Codex** entries on the Grand Conjunction and Cosmic Sprites to reflect how each guiding Sprite carries the Falling Star's Favor to the companion whose lantern it lights.
- **Save Format Update**: To store Wayfarer origins, personal wishes, and Falling Star's Favor epilogue choices, older pre-update campaign saves are retired on launch and can be cleared cleanly from the Company Chronicles drawer before starting a fresh Company.

## [0.40.1] - 2026-12-17

### Living Pyramid Lens Clarity & Visual Polish
- **Cleaner Territory & Company Lenses**: The default **Territory** lens now focuses cleanly on multi-company ownership without overlapping reach borders, while **My Reach** and each **Rival Company** lens use one unified color view—highlighting that company's claimed grounds (including permanently locked **3★ Ascendant Sanctuaries**) in full banner color, softly tinting reachable grounds in that company's hue, and dimming out-of-reach triangles out of the way.
- **At-a-Glance Steal Targets**: When viewing **My Reach** or a Rival Company's lens, reachable grounds currently held by another company display their **★ / ★★** stars in the current holder's banner color so contested targets stand out without cluttering the map.
- **Crisper Frontier Borders & Lens-Aware Legend**: Unlocked (solid) and open-reach (dashed) borders now sit cleanly inside each triangle so neighboring tiles never overlap or clip one another, and the board legend updates automatically to match whichever lens is active.

## [0.40.0] - 2026-12-14

### Conjunction Closure, Final Standings & Begin New Conjunction
- **Conjunction Decree Goal (`First to 45 LP`)**: Every Conjunction now races toward an active **Conjunction Decree** visible right in Camp and atop the Living Pyramid standings strip. Once any company reaches **45 League Points** at the close of a round—or all 100 constellation triangles are sealed as **3★ Ascendant Sanctuaries**—the Conjunction concludes and crowns the highest-ranked company with the **Falling Star's Favor**.
- **Fair Starlight Lot Tiebreaker**: If two, three, or all four companies finish completely tied across League Points, Head-to-Head victories, locked 3★ Sanctuaries, and controlled territory, a fair **Starlight Lot** settles the final order rather than defaulting to your company.
- **Conjunction Finale Summary & Final Board Archive**: Completing the concluding round transitions from Round Results directly into a celebratory **Conjunction Finale** screen showcasing the crowned champion, final four-company standings and Head-to-Head record, Conjunction highlights, and a read-only **Inspect Final Board** view so you can admire the finished Living Pyramid before resetting.
- **Begin New Conjunction & Concluded Chronicles**: Start a fresh Round 1 Conjunction directly in your active Company slot with **Begin New Conjunction**, or choose **Return to Title** to keep the concluded Conjunction archived in Company Chronicles with a **Concluded** trophy badge and **View Finale** button.
- **Save Format Update**: To support Conjunction Decrees and concluded Conjunction records, older pre-update campaign saves are retired on launch and can be cleared cleanly from the Company Chronicles drawer before starting a fresh Company.

## [0.39.0] - 2026-12-13

### Live Four-Company Territory League & Rival Face-Offs
- **Live Rival Face-Offs with Symmetric Stakes**: Staging any open Living Pyramid triangle bearing a single Rival Company's Intent Banner now launches a head-to-head **Rival Face-Off** against that rival's actual staged Wayfarers at equal squad budget. Whoever wins claims the star rank, earns **1 / 2 / 3 League Points**, records a Head-to-Head victory, and seals a permanent **3★ Ascendant Sanctuary** on three-star clashes—while the defeated side earns zero League Points and retains half its combat experience.
- **Shared Global Round Clock & Post-Bout Round Results**: Every completed bout—whether Triumph or Yield—now advances the tournament to the next shared **Round**, stepping through all off-screen Rival Company skirmishes and rival camp growth inside a new **Round Results** recap dialog (with an instant **Reveal All** option) before revealing updated four-company standings and refreshing next-round Rival Intents.
- **Live League Standings & Head-to-Head Everywhere**: Check the four-company race without losing your place. The **Living Pyramid** now displays a compact standings strip whose **Details** toggle opens the full League Table (including **1★ / 2★ / 3★** Claims Won and round-over-round movement arrows) and **Head-to-Head** matrix as a floating overlay without shrinking the board, and clicking any company pill switches your scouting lens. In **Camp**, a new **#Rank · LP** pill beside the Round indicator opens the full standings and Head-to-Head overlay right where you are.
- **Automatic Post-Round Saving & Save Format Update**: Completed rounds now auto-save to your active Company slot as soon as Round Results conclude while keeping the manual **Save** button for mid-camp adjustments. To store Territory League standings and Head-to-Head records, older pre-update campaign saves are retired on launch and can be cleared cleanly from the Company Chronicles drawer before starting a fresh Company.

## [0.38.0] - 2026-12-12

### Territory League Scoring & Rival Bout Groundwork
- **Territory League Scoring Foundations**: Laid the groundwork for competitive four-company Territory League scoring—awarding additive League Points by Star Rank (**1★ = 1 pt**, **2★ = 2 pts**, **3★ = 3 pts**), tracking each company's Star-Rank claims won alongside Head-to-Head win-loss records, and ranking standings with tiebreakers and round-over-round movement arrows.
- **Rival Bout Simulation & Smarter Rival Growth**: Added the underlying tactical bout resolution engine that lets Rival Companies play out real skirmishes against Trial Guardians and one another, earn authentic combat experience from their abilities, slot cross-discipline wildcards on pure Tier 1–2 classes to avoid getting stuck in a single discipline, and pace their **2★**/**3★** challenges as their rosters mature and recover from losses.
- **Smoother Trial Guardian Scaling Curve**: Replaced the abrupt early-stage Guardian threat spike and flat late-stage cap with a smooth proportional scaling curve—keeping Round 1's opening captain trial intact while smoothing Rounds 2–10 and scaling late-game Guardians gradually up to keep high-tier squads challenged.

## [0.37.0] - 2026-12-10

### Rival Intent Banners, Rival-vs-Rival Lockouts & Pyramid Lens Toggle
- **Telegraphed Rival Intent Banners**: At the start of each round, all three Rival Companies now pin colored banner pennants onto the open constellation triangles they plan to contest, giving you full-board visibility before staging your next bout.
- **Rival-vs-Rival Lockouts**: Whenever two Rival Companies target the same triangle in a round, that ground displays a crossed-swords **Rival Bout** emblem and locks out to your company for the round while the two rivals contend for it.
- **Company-Colored Territory Map**: Claimed 1★, 2★, and permanently locked 3★ Ascendant Sanctuary triangles now light up in their owning company's banner palette—your golden banner alongside each rival's Crimson, Teal, and Violet colors—with clear rival company names shown in every triangle's claim history.
- **Pyramid Lens Toggle & Rival Scouting**: Switch effortlessly between **Territory**, **My Reach**, and any individual **Rival Company** lens above the Living Pyramid. Peeking at a rival's lens highlights their open frontier and current round target while opening a compact Rival Scouting card showing their active vanguard and reserves.
- **Save Format Update**: To support telegraphed rival intents on the Living Pyramid board, older pre-update campaign saves are retired on launch and can be cleared cleanly from the Company Chronicles drawer before starting a fresh Company.

## [0.36.0] - 2026-12-08

### Traveling Rival Companies & League Foundations
- **Drafted Rival Companies Each Conjunction**: Every new Conjunction now drafts three traveling Rival Companies from across The Firmament—drawn from distinct Crimson, Teal, and Violet guild banners so every rival keeps its signature identity while standing apart from your golden company banner.
- **Persistent, Evolving Rival Rosters**: Rival Companies now begin alongside you with four Level-0 Novices and carry distinct roster strategies—from tight elite vanguards to broad multi-class fellowships—with Force, Finesse, and Focus leans that can shift from Conjunction to Conjunction. Between rounds, rivals follow the same progression rules as your company, advancing Wayfarers, unlocking new constellations, equipping classes and augment shards, and filling Readiness for upcoming league competition.
- **Save Format Update**: To support persistent Rival Companies in each Conjunction, older pre-update campaign saves are retired on launch and can be cleared cleanly from the Company Chronicles drawer before starting a fresh Company.

## [0.35.1] - 2026-12-08

### Initiative Roll Balance Fix
- **Accurate Opening Initiative Rolls**: Fixed an issue where opening turn-order protection could display impossible initiative rolls above 20 in the combat log and battlefield roll badges. Opening initiative adjustments now stay strictly within the 1–20 dice range, favor the fastest eligible combatant for smaller adjustments, and keep pre-battle readiness bonuses separate from your roll.

## [0.35.0] - 2026-12-08

### Shining Force Style Battle View in the Dice Tray
- **Cinematic Over-the-Shoulder Clash View**: Attack and defense rolls in the Dice Tray now play out on a 2.5D over-the-shoulder battle stage above the rolling dice, framing your Wayfarer in the foreground facing opposing fighters across the arena's cosmic sky—whether you are launching an attack or weathering an enemy strike.
- **Biome & Elevation Ground Platforms**: Both combatants stand on terrain platforms matched to their battlefield biome and tile surface, visually rising or lowering to reflect high-ground and low-ground elevation advantages.
- **Classic Dual HP Bars & Delivery Animations**: Both combatants display classic HP bars alongside the active ability banner and target defense. Melee lunges with steel slash arcs, ranged projectile streaks, and arcane casting sigils with energy bursts now synchronize directly with your attack and damage rolls, complete with evasive sidesteps on misses, impact shake and floating damage callouts on hits, and smooth HP bar drain without adding any extra wait time.

## [0.34.0] - 2026-12-07

### Escalating Living Pyramid Star Ranks, Sanctuary Lockouts & Territory Expansion
- **Escalating 1★ to 3★ Trial Grounds**: Open constellation triangles below 3★ now escalate automatically on every return visit—advancing from **0★ Dormant** to **1★ Kindled**, **2★ Radiant**, and **3★ Ascendant**. Higher Star Ranks field stronger enemy forces (**+15% enemy threat** at 2★ Radiant and **+30% enemy threat** at 3★ Ascendant) led by tougher higher-tier champions rather than extra Novice filler.
- **Permanent 3★ Ascendant Sanctuary Lockout**: Winning a triangle at **3★ Ascendant** permanently seals it as an **Ascendant Sanctuary**, locking ownership and removing it from future bouts for the remainder of the Conjunction.
- **Claimed Territory Opens Neighboring Grounds**: Winning and claiming any trial ground now immediately opens its touching neighboring constellations for your Company, even if none of your Wayfarers have unlocked that class yet—letting your victories carve a living path across all 100 stars alongside your heroes' unlocked constellations.
- **Clearer Star Rank Scouting & History**: The Living Pyramid summary bar now tracks permanently locked **3★ Sanctuaries**, the node inspector lists each triangle's full chronological **1★–3★ claim history** alongside next-challenge threat previews, and both the Staged Recon sidebar and Campfire scouting popover show the exact Star Rank you are about to challenge.

## [0.33.0] - 2026-12-06

### Class-Themed Living Pyramid Trials & Four-Wayfarer Opening Squad
- **Class-Themed Trial Grounds**: Every constellation triangle on the Living Pyramid now fields opposing warbands anchored to that ground's class and Force, Finesse, and Focus discipline identity—giving you a real tactical reason to scout each ground and tailor your company's formation and class loadouts before stepping onto the arena.
- **Strict Discipline Lineages**: Single-discipline grounds draw strictly from that discipline's martial, agile, or arcane lineage and scale up into higher-tier elites as your expedition deepens, while dual-discipline grounds exclude the absent third discipline completely—including any Novice attendants fighting alongside them.
- **All 100 Trial Grounds Playable Through Tier 9**: Deeper Tier 5–9 constellation grounds now scale opposing veterans to true high-tier levels and attributes using their closest lineage classes, ensuring every triangle on the board offers a balanced, distinct high-level skirmish right away.
- **Expanded Trial 1 Opening**: New Companies now begin with **4 Novices** and a **40-point Trial 1 Readiness** budget, facing a real **Warrior**, **Thief**, or **Wizard** captain backed by two discipline-matched Novices on your very first bout.

## [0.32.0] - 2026-12-05

### Interactive Living Pyramid Board & Full-Width Campfire Hub
- **Full-Page Living Pyramid View**: Explore all 100 constellation trial grounds across The Firmament in a dedicated full-screen board view alongside **Campfire**. Hover any triangle to preview its class tier, discipline recipe, Star Rank, and reachability; click to pin any star (including beyond-reach constellations to see which adjacent classes open the way) and stage open grounds for your next bout.
- **Twin-View Nexus & Top-Bar Embarkation**: Switch seamlessly between **Campfire** and **Living Pyramid** from the persistent Nexus header. Your staged trial ground and **Enter Bout** action now live right in the top bar—accessible from either view—while detailed enemy scouting appears beside the Pyramid board once a ground is staged.
- **Full-Width Campfire Sanctuary**: Removed the old side war-room panel from Campfire, giving the glowing hearth, The Staging Dais, and Campfire Commons full room to breathe.
- **Explicit Trial Selection & First-Star Kindling**: Starting a new Company or returning from victory now invites you to choose your next open constellation ground on the Living Pyramid before embarking (replacing random trial re-rolling). Winning a bout on a Dormant ground kindles it to **1★** for your Company, while falling in a trial leaves your staged ground ready for a rematch or a different choice.

## [0.31.0] - 2026-12-04

### Living Pyramid Foundations & Save Format Update
- **Living Pyramid Groundwork**: Laid the foundation for the upcoming **Living Pyramid**—connecting all 100 constellation trial grounds across The Firmament so your Company's unlocked constellations and permanent Novice roots chart reachable paths and record star claims across every triangle.
- **Save Format Update**: To support the new Living Pyramid board state, older pre-update campaign saves are retired on launch and can be cleared cleanly from the Company Chronicles drawer before starting a fresh Company.

## [0.30.0] - 2026-12-01

### Pixel-Art Battlefield Terrain & Biomes
- **Four Distinct Combat Biomes**: Every tournament trial now takes place across one of four textured pixel-art environments—**Meadow**, **Volcanic Highlands**, **Desert**, and **Glacier**—giving each skirmish its own atmosphere while keeping crisp hexagon boundaries.
- **Layered Elevation Terraces & Cliffs**: Raised terrain now shifts visually across elevation tiers (from valley grass and dunes up to sunlit turf, terracotta sandstone, scorched caldera ridges, and wind-swept snow caps), backed by shaded rocky cliff faces and matching overhanging ledges so height differences read at a glance.
- **Subtle Ground Details & Clear Tactical Highlights**: Walkable hexes feature subtle pixel tufts, pebbles, and ice glints that stay clear of ruins and movement previews, while movement range, attack previews, and deployment highlights layer transparently over the terrain with crisp contrast even on bright desert and glacier maps.

## [0.29.0] - 2026-11-30

### Female & Male Wayfarer Sprites & Expanded Naming
- **Male & Female Sprites for Every Class**: Added full 8-directional female pixel art sprites alongside male sprites across all 19 playable and rival classes—from Novices through Tier 4 specialists—so both your company and opposing contenders appear with varied visual silhouettes around The Nexus Hearth and on the hex arena.
- **Mixed-Gender Starting Companies & Camp Recruits**: Every new campaign now begins with a mixed-gender Trial 1 trio of Novices, making opening squads immediately more distinct on the battlefield, while subsequent camp recruits and rival contenders draw evenly from both male and female variants.
- **Expanded Female Wayfarer Naming**: Added a curated collection of everyday-fantasy female first names matched to The Firmament's setting, paired automatically with hometown surnames and starlight epithets whenever female Wayfarers join your company.
- **Copy Polish**: Updated the Witch's *Misfortune Ward* description and rival company naming (*Millfield Bannerguard*) to fit both male and female contenders cleanly.

## [0.28.0] - 2026-11-29

### Tier 4 Astral Augment Shards & Redesigned Shard Selection
- **Eleven New Astral Augment Shards**: Expanded the Wayfarer Milestone shard forge with tactical augments inspired by Tier 4 classes and missing utility roles:
  - **Power**: *Adaptive Shard* (tests the lower of Evasion or Resolve), *Arcing Shard* (softens low-ground attack penalties by 1 tier on ranged attacks), and *Fractal Shard* (bonus damage against isolated foes or splash damage against clustered formations).
  - **Geometry**: *Beckoning Shard* (pulls distant enemies 1 hex closer), *Breath Shard* (+1 AP cost to reshape a single-target attack into a 4-hex forward cone with unscaled dice damage), and *Skewer Shard* (impales the unit directly behind your target for unscaled collateral damage).
  - **Affliction**: *Disorient Shard* (spins foes 180° away to expose their rear arc), *Glare Shard* (-2 Attack Roll for 1 turn), and *Marking Shard* (-2 Evasion for 1 turn).
  - **Support**: *Purifying Shard* (cleanses negative status conditions on ally or self abilities) and *Tempo Shard* (+15 Initiative on ally or self abilities).
- **Shard Balance & Class Identity Pass**: Removed seven legacy shards that overlapped Signature abilities, innate Class Passives, or strictly dominated simpler shards (*Bastion*, *Bloodbound*, *Carapace*, *Anchorite*, *Repelling*, *Buckshot*, and *Hold-Up*) so active classes keep their distinct identities. Standardized all timed shard effects to **1 turn**, narrowed *Concussion Shard* to Speed reduction so *Mire Shard* owns Movement slows, and aligned *Cleave Shard* with unscaled collateral dice damage.
- **Categorized Shard Forge & Custom Socketing Picker**: Reorganized all 37 shards into four balanced tabs (**Power**, **Geometry**, **Affliction**, and **Support**, alongside **All**) sorted alphabetically with compatibility labels, `+1 AP` cost indicators, and disabled **Owned** markers so you never forge unusable duplicates. In the Hero Progression Drawer, socketing shards onto ability slots now opens a rich popover displaying compatible shards first with full descriptions and disabled reasons for incompatible ones.
- **Save Format Update**: Due to the removed legacy shards, older campaign saves are invalidated on launch and can be cleared cleanly from the Archives drawer.

## [0.27.1] - 2026-11-27

### Stealth Concealment, Battlefield Clarity & Combat Log Polish
- **True Enemy Stealth Concealment**: Hostile contenders who slip into **Stealth** (such as with *Smoke Veil*) now genuinely vanish from the hex arena—hiding their token, health bar, nameplate, status icons, active turn ring, and movement coordinates until spotted or struck. Their turn slot stays veiled in the Initiative Ribbon without leaking their position, hidden tiles remain selectable for movement, and stepping into a concealed opponent automatically spots and halts you right in front of them. Your own stealthed Wayfarers remain softly visible so you can still plan around them.
- **Crisp Active Turn Ring**: The active contender's golden floor halo now cleanly follows only the currently acting unit across every turn without leaving lingering glow trails behind on previous actors.
- **Elevated Status Tooltips**: Hovering active status pills on Character Cards or status bubbles above battlefield contenders now renders tooltips cleanly above the Initiative Ribbon and top bar so they are never tucked behind HUD overlays.
- **Dragoon Friendly-Fire Consistency**: *Dragon Dive*'s landing shockwave, *Wyrmflame Breath*'s fire cone, and *Piercing Thrust*'s rear-hex strike now follow standard friendly-fire rules and warn you in Target Preview when an ally is in the line of fire (while still respecting protective effects like *Exclusion Matrix*).
- **Cleaner Combat Log Cards & Tooltips**: Attack cards in the **Astral Chronicle** now fold the hit outcome directly into a color-coded, icon-marked roll chip—freeing up header space for full ability names—and consistently show clear labels (**Critical Hit**, **Solid Hit**, **Graze**, **Miss**) inside roll and splash hover tooltips. Buff and condition descriptions also wrap cleanly inside their tooltip frames.

## [0.27.0] - 2026-11-26

### The Nexus Hearth & Cosmic Sprite
- **Living Campfire Hearth in The Nexus**: Added a twilight stone-plaza hearth above **The Staging Dais** featuring a crackling animated campfire and your traveling company gathered around the flames. Staged Wayfarers stand closest to the fire in a warm golden glow, Ascension-ready companions sparkle with starlight, and Wayfarers leisurely stroll around the hearth—with resting companions occasionally wandering off toward the plaza edges and strolling back in. Clicking any Wayfarer by the fire opens their progression drawer directly.
- **Luminous Cosmic Sprite Companion**: Your guiding **Cosmic Sprite** now glows softly above the title on the Start Screen and floats warmly around **The Nexus Hearth**, gently drifting toward whichever Wayfarer you hover and sharing a quiet starlight whisper when clicked.
- **Vertical Campfire Commons Grid**: **Campfire Commons** now arranges resting Wayfarers in a clean multi-row grid that scrolls vertically instead of horizontally, making larger companies much easier to browse.

## [0.26.0] - 2026-11-26

### Astral Codex & Firmament Worldbuilding
- **In-Game Astral Codex**: Added the **Astral Codex**—a new lore compendium accessible directly from the Start Screen and **The Nexus** header. Browse entries across **World**, **Cosmology**, **Factions**, and **Bestiary**, explore the Triad of Guiding Stars, and jump seamlessly between topics using clickable inline cross-links and **Related Entries** tags.
- **Firmament Tournament Framing & Naming**: Refreshed menus, camp hubs, bout screens, tooltips, and procedural Wayfarer and Rival Company names to reflect the hopeful twilight tournament world of **The Firmament**—introducing **The Staging Dais**, **Campfire Commons**, **Starlight Chart**, unified **Initiative** wording, and honorable **Yielded** (`🏳️`) outcomes.
- **Twilight Indigo & Warm Lantern Palette**: Restyled screens, panels, cards, and modals in deeper twilight indigo and violet tones accented with warm lantern gold and rose-nebula highlights while keeping battlefield readability crisp.

## [0.25.2] - 2026-11-25

### Zeroed In Visibility & Passive HUD Polish
- **Zeroed In Character Card & Token Tooltips**: Active **Zeroed In** stacks now appear directly on your Ballistician's Character Card (active, inspected, pinned, and target views) and reveal their full mechanical breakdown—including current stacks, bonus Range, Attack Roll, Evasion penalty, and the 3-stack AoE radius boost—when hovering the telescope (`🔭`) status bubble above the unit on the battlefield.
- **Live Passive Stack Counters & Turn-End Feedback**: The **Zeroed In** passive chip now displays its telescope icon, live `(1/3)`–`(3/3)` stack counter, and active glow in both the Character Card and Action Bar (alongside live **Coiled Apex** height indicators in the Action Bar), shows an active calibration badge in Target Preview while aiming, and emits a `Zeroed In (N/3)` turn-end callout whenever you end a turn stationary.

## [0.25.1] - 2026-11-25

### Battlefield Status Clarity & Action Bar Lockout Feedback
- **Distinct Battlefield Status Icons**: Units afflicted with **Mortal Ebb** (`🕯️`), **Charmed** (`💘`), or **Blinded** (`🕶️`) now display their own icons and red debuff borders above their battlefield tokens instead of sharing the golden sparkle icon used for **Henosis**.
- **Disabled Action Bar Lockout Explanations**: Abilities that cannot currently be cast—such as **Henosis** while your Theurge already has an active vessel, once-per-turn skills already used this turn (like *Blood Frenzy*, *Spell Sculpt*, and *Siege Barrage*), or abilities you lack AP for—are now disabled in the Action Bar. Hovering over a disabled skill still reveals its full description alongside a clear notice explaining why it is unavailable (including which ally currently holds *Henosis*).

## [0.25.0] - 2026-11-25

### Astral Augment Shard Compatibility & Timing
- **After-Action Stealth Timing**: Socketing **Shadow Shard** onto attacks (such as *Sneak Attack*) now cleanly triggers *after* the attack resolves—breaking any prior Stealth during the strike and cloaking your hero afterward, opening up hit-and-vanish synergies when paired with a second disengagement shard like *Recoil Shard* or *Impact Shard*. Ability tooltips now clearly label post-action effects as **After Action**.
- **Clear Shard Compatibility Rules**: Every Astral Augment Shard now enforces sensible compatibility with the ability in its slot (for example, damage shards require damaging attacks, *Aether Shard* requires physical attacks, *Supernova Flare* requires hostile area-of-effect abilities, *Cleave* and *Trample* require melee single-target attacks, and universal shards like *Shadow*, *Bastion*, and *Anchorite* work on any skill).
- **Camp Socketing Guidance, Legacy Protection & Feedback**: Incompatible shards still appear in each slot's socketing menu as disabled entries with a concise reason explaining what the shard needs. Switching active classes or editing loadouts automatically returns any incompatible shards to your hero's shard inventory while keeping compatible shards socketed, older saves automatically ignore incompatible shards in battle, and rejected loadout changes now display a clear inline notice in the Hero Progression Drawer.
- **Multi-Target Area, Cone & Barrage Infusions**: On-hit shard infusions (such as *Venom*, *Pyre*, *Impact*, *Hex*, *Toll*, and *Static*) now apply to every enemy struck inside area-of-effect blasts, cone attacks, and *Siege Barrage* detonations while respecting per-target Graze and Miss outcomes (including *Wyrmflame Breath*'s Burn now following the standard Graze rule). Fallen area targets vacate their hex immediately before knockbacks resolve, self-buff shards on area abilities trigger once per action without leaking onto cone enemies, and *Siege Barrage* knockbacks reliably push from the original launch position, prevent double-hits within a volley, and break Stealth on collision or fall damage.
- **1-Hex Ranged Recoil**: *Recoil Shard* and *Buckshot Shard* now work cleanly on ranged single-target attacks as well as melee strikes, always stepping your hero back by exactly 1 hex.

## [0.24.0] - 2026-11-24

### New Tier 4 Class: Arcanist
- **Geometric & Mathematical Spellcaster**: Introduced the **Arcanist** (Tier 4: 0 Fighter, 1 Rogue, 3 Mage), completing the Tier 4 class roster with a dedicated pixel sprite and deep-arcane-violet-and-emerald class badge. The Arcanist wields precision geometry to weave spells cleanly around teammates and exploit structural flaws in enemy formations.
- **Exclusion Matrix Passive**: Friendly units never block Line of Sight for your magical abilities, and your hostile area-of-effect attacks and splashes never harm or debuff friendly units—allowing you to drop area spells directly onto engaged teammates without friendly fire.
- **Refractive Array (Signature)**: Projects a geometric blast across a 1-hex radius dealing magical damage against Resolve. Allies caught inside the blast are spared, and each spared ally refracts an extra magical strike onto enemies inside the blast, spreading across the lowest-health foes first.
- **Adaptive Formula**: Fires a calibrated arcane bolt that automatically tests whichever of the target's Evasion or Resolve is lower, updating dynamically as you hover over different foes on the battlefield.
- **Distributive Proof**: Channels a branching equation against Resolve—against an isolated foe with no adjacent allies, leaves them **Exposed** for 1 turn on hit; against a clustered foe with adjacent allies, distributes magical splash damage to surrounding units.

## [0.23.1] - 2026-11-23

### Combat & Visual Bug Fixes
- **Source-Bound Status Cleanup**: Active **Challenged**, **Charmed**, and **Henosis** effects now clear immediately if the combatant who applied them is defeated—releasing charmed units back to their original side, ending vessel blessings without triggering *Mortal Ebb*, and recording a cleared status card in the Combat Log.
- **Coiled Apex Visibility & Accuracy**: Armed *Coiled Apex* virtual height now displays on the Dragoon's status card, overhead token bubble, target preview, and turn-end floating text, persists across non-attacking turns until the next attack, and grants the intended +2 high-ground hit bonus without unintentionally granting Advantage.
- **Combat Log Tooltip Wrapping**: Long effect descriptions in Combat Log tooltips—such as *Graze Mitigation*—now wrap cleanly inside the tooltip frame instead of overflowing horizontally.
- **Theurge Token Visibility**: Fixed a display issue that prevented the Tier 4 Theurge's pixel sprite from appearing on the battlefield and across UI cards.

## [0.23.0] - 2026-11-23

### New Tier 4 Class: Theurge
- **Celestial Conduit**: Introduced the **Theurge** (Tier 4: 1 Fighter, 0 Rogue, 3 Mage), a divine-arcane support specialist with a dedicated pixel sprite and empyrean-azure-and-gold class badge who channels celestial power into a chosen mortal vessel, purifies afflictions, and calls down solar judgment from the firmament.
- **Henosis (Signature) & Mortal Ebb**: Elevates a target ally or the Theurge into a divine vessel for 2 turns, granting +2 Attack Roll, +2 Armor, +2 Ward, +1 Move, and +1 Speed. Only one vessel can hold *Henosis* from a Theurge at a time (if the vessel falls in battle, the blessing becomes available again immediately). When *Henosis* expires after 2 turns, the vessel enters **Mortal Ebb** for 1 turn (-1 Attack Roll, -1 Armor, -1 Ward, -1 Move, and -1 Speed) and cannot receive *Henosis* again until recovered, though the Theurge may bless a different unit in the meantime.
- **Absolution**: Bestows a cleansing rite of starlight upon an ally or self within 3 hexes, purging all active negative status conditions (Poison, Burn, Exposed, Blinded, Challenged, and Telemetry—excluding Mortal Ebb) while boosting the recipient's CTB initiative gauge by +20 ticks.
- **Empyrean Pillar**: Calls down a vertical column of solar fire from the zenith that ignores low-ground elevation penalties, dealing magical damage against Resolve and delaying the target's CTB initiative gauge by 20 ticks on a Solid or Critical Hit.
- **Theurgic Synergy Passive**: Whenever the bearer scores a Solid Hit or Critical Hit with a magical attack (excluding Grazes), a 1-hex ring of celestial radiance erupts around their active *Henosis* vessel—or around the bearer themselves if no vessel is active—dealing 1 magical damage to all adjacent enemies.

## [0.22.0] - 2026-11-21

### New Tier 4 Class: Philanderer
- **Silver-Tongued Charmer**: Introduced the **Philanderer** (Tier 4: 0 Fighter, 3 Rogue, 1 Mage), a dashing Rogue/Mage specialist with a dedicated pixel sprite and velvet-rose class badge who turns enemy formations inside out through flattery, luring glances, and mirror-bright dazzles.
- **Captivating Presence Passive**: Projects a dazzling frontal glamour across a 3-hex forward arc. Any enemy standing within 3 hexes in front of the Philanderer suffers -2 to their Attack Roll on all attacks, whether targeting the Philanderer or an ally.
- **Billet-Doux (Signature)**: Flicks a perfumed love letter sealed with a crimson rose at a target up to 3 hexes away, testing Finesse against the target's Resolve. A Solid Hit inflicts **Charmed** for 1 turn—temporarily switching the enemy to your team and handing you direct control of their next turn—while a Critical Hit extends the charm to 2 turns, and a Graze leaves them **Exposed**.
- **Beckoning Glance**: Catches an enemy's eye from up to 3 hexes away to pull them 1 hex toward the Philanderer (including off elevated ledges for fall damage), force them to face him, and leave them **Exposed**.
- **Looking-Glass Glare**: Angles a polished hand mirror to fire a beam of starlight for magical damage that inflicts **Blinded** for 1 turn, imposing Disadvantage on the target's attacks, restricting their maximum targeting range to 1 hex, and preventing them from spotting hidden units.

## [0.21.0] - 2026-11-19

### Pre-Combat Tactical Deployment & Smarter Starting Formations
- **Interactive Vanguard Deployment Phase**: Trials now open in a dedicated pre-combat deployment phase before initiative dice are rolled. You can inspect the battlefield topography and enemy positions, select any of your deployed heroes, and click any highlighted West deployment tile to move them or click another ally to swap positions before clicking **Begin Trial**.
- **Remembered Squad Formations**: Once you confirm your squad's starting positions, your layout is automatically remembered for future trials of the same arena size. An **Auto-Arrange** button is also available during deployment to reset your squad into a balanced tactical formation at any time.
- **Expanded Full-Span Deployment Zones with High-Ground Perches**: Starting deployment zones on both sides of the arena now span the full North-to-South height of the battlefield with elevated terrace perches available inside the deployment zone, giving large squads plenty of room to spread out and offering ranged units immediate high-ground vantages.
- **Role-Aware Enemy Starting Formations**: Enemy squads now organize their starting positions by combat role—anchoring frontline fighters and Shield-bearers forward in the center lanes, positioning mages, supports, and artillery on screened or elevated backline perches, and deploying agile skirmishers on the outer North and South flank wings.

## [0.20.0] - 2026-11-18

### New Tier 4 Class: Ballistician
- **Siege Artillery Specialist**: Introduced the **Ballistician** (Tier 4: 1 Fighter, 3 Rogue), our first physical long-range sniper class with a dedicated pixel sprite and emerald-and-crimson class badge. All Ballistician siege abilities operate beyond a 1-hex melee blind spot (Range 2–4).
- **Zeroed In Passive**: Ending a turn without moving, teleporting, or being displaced builds up to 3 stacks of *Zeroed In*, granting +1 Range on ranged abilities, +1 Attack Roll, and -1 Evasion per stack. Reaching 3 stacks also expands the blast radius of area-of-effect abilities by +1 hex. Any movement, teleport, or forced displacement immediately clears all stacks.
- **Siege Barrage (Signature)**: Launches a high-angle volley that marks a target hex cluster on the battlefield, crashing down at the start of the Ballistician's next turn for heavy physical area damage. Airborne volleys still land even if the Ballistician is displaced or defeated.
- **Shrapnel Canister**: Lobs a fragmentation flare that immediately strips Stealth from concealed enemies in the blast zone and blankets the area in *Shrapnel Rubble* rough terrain for 2 turns, increasing movement costs by +2 MP per hex and trapping enemies inside incoming bombardments.
- **Sighting Bolt**: Fires an immediate tracer bolt that inflicts *Exposed* and marks the target with *Quadrant Telemetry* for 2 turns, granting all allied ranged and spell attackers +2 Range while bypassing low-ground elevation and ranged cover penalties against that enemy.
- **Battlefield Zone Overlays & Smarter Enemy Tactics**: Active *Siege Barrage* target zones and *Shrapnel Rubble* rough terrain now render directly on the arena grid with hover tooltips, and enemy AI now actively tries to escape marked bombardment zones.

## [0.19.0] - 2026-11-15

### Unified Ability Cards & Dynamic Augment Highlighting
- **Consistent Ability Descriptions Everywhere**: Ability cards across Camp (Combat Manifest, Class & Waypoint Inspectors, and Domain Skill Drafts) and Trials (Action Bar tooltips and Pinned Unit cards) now share a unified layout combining pure thematic flavor, scannable stat pills, and clear human-readable effect descriptions.
- **Dynamic Shard & Combat Primer Highlighting**: Socketed Astral Augment Shards and active in-battle primers (such as *Blood Frenzy* and *Spell Sculpt*) now update ability stats, costs, and added effects live everywhere—including fixing an issue where socketed shard indicators did not appear on Action Bar buttons and tooltips during Trials. Modified stats and effects are color-coded so in-battle boosts stand out over permanent shard augments.
- **Pinned Unit Skill Tooltips**: Selecting a unit in battle now displays a concise one-line mechanical summary for each equipped skill on their card, with the full detailed ability tooltip appearing on hover.

## [0.18.0] - 2026-11-13

### Compact Effect Pills & Hover Breakdowns
- **Color-Coded Effect Badges**: Combat Log entries now summarize conditions, knockbacks, wall slams, falls, stat buffs, turn-gauge shifts, area splash hits, and roll context modifiers as compact, color-coded pills instead of long bracketed text strings.
- **Instant Effect Details on Hover**: Hovering over any effect pill in the Combat Log reveals a floating tooltip with the full mechanical breakdown, including damage-over-time rates, durations, defense targets, remaining HP, and multi-stat modifiers.

## [0.17.3] - 2026-11-13

### Astral Chronicle Readability & Event Card Polish
- **Cleaner Attack & Damage Summary**: Combat Log entries now place the attack roll ahead of the resulting damage and display concise final results at a glance, while hovering over either number reveals the full dice and modifier breakdown.
- **Cone & Area Spell Hover Breakdowns**: Ground-targeted area and cone spells such as *Wyrmflame Breath* and *Arcane Blast* now display the same interactive attack roll breakdown tooltip on hover, and *Wyrmflame Breath* entries clearly note applied Burn effects on each enemy caught in the flames.
- **Formatted Status Defeat & Zone of Control Cards**: Combatants defeated by Burn or Poison ticks now receive a dedicated Defeated card naming the condition that felled them, and movements halted by a Shield-bearer's Phalanx Front now appear as styled Zone of Control cards visible when filtering by either combatant.

## [0.17.2] - 2026-11-13

### Cleaner Battlefield Callouts & Ability Shout Polish
- **Accurate Movement & Swap Callouts**: Fixed an issue where several movement and positioning abilities mistakenly displayed "KNOCKBACK!" floating text over the acting unit. *Ride-Through*, *Lance Charge*, and *Dragon Dive* now keep the attacker's self-movement quiet (while *Lance Charge* continues to call out "KNOCKBACK!" on the pushed enemy).
- **Shield-bearer Intercept Callout**: *Intercept Step* now displays "INTERCEPT!" cleanly over the Shield-bearer alone instead of shouting "KNOCKBACK!" over both units, leaving the rescued ally's floating text focused on their gained Armor bonus.
- **Acrobatic Vault Callout**: *Rooftop Vault* now calls out "VAULT!" instead of "TELEPORT!" when leaping across obstacles and cliffs.

## [0.17.1] - 2026-11-13

### Enemy Tactical Decision-Making & Battle Dice Variety
- **True Encounter Dice Progression**: Fixed an issue where enemy turns could repeatedly draw from the same opening roll sequence instead of advancing through a continuous, battle-wide stream of rolls. Encounters now maintain one shared random seed throughout the full battle and record that seed in exported battle summaries.
- **Smarter Opening Advances & Flanking**: Enemy squads now advance steadily from turn one instead of halting behind ridges or skipping early movement for minor buffs, and advancing fighters spread out into flanking lanes instead of bunching behind allies or charging solo into an entire defender line.
- **Sharper Support & Skirmisher Coordination**: Shield-bearers now reserve swap maneuvers to rescue endangered teammates, Knights lead squads with stronger multi-ally rallies and close into melee range to press Challenged foes with *Pommel Strike*, Cat Burglars save *Flash Powder* and vaults for genuine ambush opportunities, and Dragoons more reliably conserve final momentum for *Coiled Apex* vantage strikes.

## [0.17.0] - 2026-11-11

### Clash Dice Tray Duel Stage & Damage Breakdown Tooltips
- **Clash Duel Stage & Token Animations**: The dice tray header now showcases a head-to-head duel between the attacking and defending combatants with directional battle sprites, target health tracking, and synchronized clash reactions—including attack lunges, evasive sidesteps on misses, impact shakes on hits, and a clear Defeated state when a blow drops a combatant to zero health.
- **Tri-State Dice Tray Mode for Enemy Turns**: The combat header Dice Tray toggle now cycles between *All*, *Player*, and *Off*. When set to *All*, enemy attacks also open the Clash Dice Tray so you can follow incoming enemy strikes and see exactly how frontline battles unfold without missing sudden unit defeats.
- **Spoiler-Free Dice Rolls & Paced Reveals**: Attack scores and damage totals now wait until the tumbling dice land before revealing the final numbers, building tabletop suspense while still allowing you to click or press Space at any time to skip ahead.
- **Complete Damage Math & Breakdown Tooltips**: The dice tray damage equation now explicitly displays target Armor and Ward soak alongside dice rolls and bonuses. Hovering the damage calculation in either the Dice Tray or the Astral Chronicle opens a detailed breakdown popover listing base dice, critical bonuses, attribute scaling, passive traits, and defensive soak.

## [0.16.0] - 2026-11-10

### Tier 4 Adversaries in Late Campaign Trials
- **High-Threat Adversaries**: Hostile enemy squads in mid-to-late campaign trials (Stage 5 and beyond) can now feature formidable Tier 4 adversaries, including soaring Dragoons and fortified Shield-bearers.
- **Dynamic Encounter Pacing**: High-threat sector trials assemble diverse 4-to-5 unit hostile formations anchored by elite adversaries backed by nimble skirmishers and support units, providing dynamic tactical challenges without overwhelming swarm sizes.
- **Combat Parity Tuning**: Rebalanced combat statistics and damage scaling across class tiers to ensure starter and mid-tier classes remain competitive and viable choices alongside advanced specializations throughout your expedition.
- **Knight Tactical Duel Synergy**: The Knight's concussive *Pommel Strike* now gains a +2 attack roll bonus when striking Challenged targets, reliably punishing adversaries who answer the commander's taunt.

## [0.15.0] - 2026-11-10

### Tier 4 Dragoon & Aerial Vaulting
- **New Advanced Class — Dragoon**: Unlocked through the warrior's constellation with three Fighter masteries and one Mage discipline (`3 Fighter, 0 Rogue, 1 Mage`), the Dragoon combines heavy polearm tactics, draconic incantations, and soaring aerial maneuvers to dominate the battlefield from above.
- **Dragon Dive**: Take to the air in a soaring trajectory that vaults over intervening obstacles, chasms, and combatants, descending behind your quarry with a devastating physical strike while unleashing a concussive shockwave splash that staggers surrounding foes.
- **Piercing Thrust**: Drive your spear forward with pinpoint accuracy, punching through a frontline adversary to strike an aligned enemy directly behind them in a single clean puncture.
- **Wyrmflame Breath**: Exhale an expanding four-hex cone of incandescent dragonfire across the arena, scouring enemy resolve and setting targets ablaze with lingering Burn damage over time.
- **Coiled Apex Passive**: Patiently conserve momentum between maneuvers. Unspent Action Points at the end of your turn coil into virtual vantage height, granting high-ground attack accuracy bonuses and heightened impact damage on your subsequent assault.
- **Pixel Sprite & Dragon Badge Palette**: The Dragoon takes the field equipped with directional pixel battle animations and a regal Deep Dragon Violet and Radiant Crimson class badge.

## [0.14.1] - 2026-11-09

### Trial Threat Balance & In-Camp Reconnaissance
- **Stage-Anchored Trial Threat**: Enemy incursion strength is now calibrated directly to the stage deployment budget plus approximately one additional adversary of the highest available tier for that stage, preventing runaway enemy swarm sizes in mid-to-late campaign trials regardless of your roster size or pending ascensions.
- **In-Camp Trial Re-Scry**: You can now re-roll the pending stage trial directly from the Expedition War Room in Camp using the new Re-roll Trial button, refreshing hostile enemy compositions and arena terrain with a fresh astral seed before embarking.

## [0.14.0] - 2026-11-08

### Tier 4 Shield-bearer & Phalanx Defense
- **New Advanced Class — Shield-bearer**: Harness the power of the celestial constellation node with the new Tier 4 Shield-bearer. Built as a heavy frontline bulwark, this guardian anchors your battle line with impenetrable defensive stances and ally bodyguarding.
- **Bastion Plant Stance**: Plant your reinforced kite shield into the hex ground to gain substantial physical armor, hold your ground against advancing enemies with a frontal Zone of Control, and shield rearward allies from incoming ranged fire.
- **Tactical Intercept Step**: Swiftly switch positions with an ally under pressure within 3 hexes, pulling vulnerable comrades to safety while fortifying their armor.
- **Concussive Melee Slam**: Stun and slow adjacent foes with a punishing shield strike that pins targets in place without displacing them.
- **Unyielding Stance & Phalanx Aura**: Stand immovable against knockbacks, pulls, and forced displacements while projecting a protective aura that imposes attack penalties on enemies striking adjacent allies.
- **Pixel Sprite & Emblem Palette**: The Shield-bearer arrives complete with multi-directional animated pixel battle tokens and a bespoke Slate Iron and Emerald class badge emblem.
- **Four New Astral Augment Shards**: Forge and socket new tactical augment modules discovered from the Shield-bearer constellation:
  - **Bastion Shard**: Plants an immovable phalanx perimeter upon executing an ability, granting bonus armor and projecting a Zone of Control that halts advancing foes.
  - **Interchange Shard**: Warps tactical positioning by swapping coordinates with your target upon landing a hit or casting a support ability on an ally.
  - **Concussion Shard**: Delivers a jarring bludgeon daze that penalizes enemy movement and speed for two turns on strike.
  - **Anchorite Shard**: Grounds your center of gravity, granting complete immunity to knockbacks and forced displacement alongside defensive armor and resolve boosts.

## [0.13.0] - 2026-11-07

### Combat Chronicle Theming & Battlefield Filtering
- **Faction-Themed Chronicle Cards**: Action entries in the Astral Chronicle now proudly display allegiance colors—radiant celestial cyan for party wayfarers, void crimson for enemy combatants, and warm amber for neutral or environmental forces. Hero units generated across your campaign now correctly showcase party borders and name highlights.
- **Structured Hazard & Fall Cards**: Plunging off cliff edges and falling from high terrain now generates dedicated chronicle hazard cards detailing impact damage and remaining vitals, replacing generic plain text. Acrobatic trait reactions—such as the Cat Burglar's Feline Grace negating fall damage—now render as structured passive reaction cards.
- **Chronicle Unit Filter**: An interactive filter in the Astral Chronicle header allows you to focus the combat log on any specific combatant to easily review their individual attacks, maneuvers, and received effects, complete with helpful status guidance when no events have been recorded.

## [0.12.1] - 2026-11-06

### Vanguard Deployment Flexibility & War Room Polish
- **Flexible Wayfarer Deployment & Withdrawal**: You can now freely deploy, withdraw, or swap wayfarers between The Enclave and The Vanguard even when your squad is or will be over Threat budget (for example, reorganizing after promotions in Camp), allowing you to adjust your strike team step-by-step.
- **Wayfarer Threat Value Badges**: Character cards in both The Vanguard and The Enclave now display each wayfarer's exact threat rating (e.g., 10 Pts, 25 Pts) directly alongside their name, making squad planning intuitive without having to guess point costs.
- **Streamlined War Room Readiness**: Cleaned up the Expedition War Room display by moving verbose threat overage notices into a helpful hover tooltip on the Enter Trial button, keeping the interface uncluttered while the trial gate safely stays locked until your Vanguard is within budget.

## [0.12.0] - 2026-11-05

### Arena Camera Panning & Tactical Navigation
- **Freeform Battlefield Panning**: Hold and drag the right mouse button across the arena to smoothly pan the camera anywhere on the map, keeping every flank and perimeter hex within clear view even at high zoom.
- **Keyboard Arrow Navigation**: Nudge the battlefield camera in any direction using the keyboard arrow keys for effortless tactile map control.
- **Turn Queue Focus**: Clicking any wayfarer or enemy chip along the Initiative Ribbon pins their combat card and smoothly glides the camera directly to their position on the battlefield.
- **Clean Active Indicator**: Streamlined the active unit indicator to a crisp, static golden pedestal halo without distracting animated ripples.
- **Instant View Reset**: A unified reset button in the header bar quickly recenters the battlefield and restores magnification to default.
- **Deep Celestial Parallax**: The starfield background shifts subtly as you pan across the arena, enhancing the feeling of commanding your squad across the astral void.

## [0.11.0] - 2026-11-04

### Combat Turn Pacing & Timeline Clarity
- **Animated Timeline Gauge Rings**: Initiative chips along the turn queue ribbon now feature circular progress rings (cyan for party allies, rose for enemy combatants) that fill clockwise as initiative builds toward each combatant's next action.
- **Paced Turn Transitions**: When the battle clock advances across ticks to determine who acts next, transitions now animate smoothly over approximately one second so you can visually watch gauges fill and track turn order progression in real time.
- **Active Unit Beacon Waves**: When a combatant takes the stage, an expanding celestial ripple pulses outward from their pedestal base, making it immediately clear who is active across large battlefields.
- **Turn Start & End Call-Outs**: Clear floating notifications announce the start of each turn ("My Turn!" for allies, unit name for foes) and cleanly distinguish between concluding a turn with zero unspent AP versus banking unused Action Points for bonus initiative.
- **Combat Chronicle Turn Banners**: Prominent horizontal turn divider headers now clearly separate distinct turns in the combat log while preserving every detail, tooltip, and roll breakdown within each turn's action cards.

## [0.10.0] - 2026-11-03

### Army-Building Deployment & Dynamic Battlefields
- **Point-Based Vanguard Deployment**: Replaced the rigid 3-wayfarer limit with a flexible deployment points budget that scales as you advance through sectors. Spend your budget on an elite strike team of promoted champions or command a wider detachment of agile auxiliaries.
- **Dynamic Arena Sizing**: Battle maps now dynamically expand to match the scale of engagement, beginning with focused close-quarters arenas in early trials and broadening to vast 91-hex battlegrounds when large forces clash.
- **Tougher, Coordinated Enemy Squads**: Enemy incursions now deploy diverse combat teams with multiple advanced classes working in tandem rather than solitary champions.
- **Resonant Enemy Class Kits**: Advanced enemy combatants now arrive wielding tactical domain techniques and passive masteries drawn from their class lineage rather than basic starter spells.
- **Stable Astral Reconnaissance**: Swapping or tuning wayfarers in the Nexus retains your scouted enemy intelligence in the War Room, ensuring transparent expedition planning before entering trials.

## [0.9.3] - 2026-11-03

### Combat Text Readability
- **High-Contrast Text**: Floating combat numbers and popups now feature clear dark outlines, ensuring they are easy to read over terrain and spell effects.
- **Cleaner Placement**: Floating combat text now spawns higher above character tokens, keeping unit health and status icons visible.
- **Visual Impact Hierarchy**: Critical hits and heavy spells now stand out with larger, bold impact text, while routine hits and buffs stay compact and unobtrusive.
- **Anti-Overlap Stacking**: Multiple damage numbers or combat events occurring on the same tile now neatly stack vertically instead of overlapping.
- **Smooth Scaling Animations**: Combat popups now smoothly scale and settle into place during action resolutions.

## [0.9.2] - 2026-11-02

### Combat Fixes & Roll Breakdown Tooltips
- **Retreat Movement & Elevation**: Retreating now respects vertical terrain—units take fall damage when tumbling off steep cliffs and cannot climb impossible heights during a retreat.
- **Cat Burglar Vaulting**: Cat Burglars can now vault over low obstacles and scale cliff ledges when retreating.
- **Friendly Fire Targeting Fix**: Offensive single-target abilities (such as **Challenging Shout**) can no longer accidentally target friendly allies.
- **Attack Roll Breakdown Tooltips**: Hovering over attack roll chips in the combat log or dice tray now shows an instant breakdown of the calculation, including stats, elevation bonuses, auras, and active status effects.

## [0.9.1] - 2026-10-30

### Critical Damage & Combat Log Polish
- **Explicit Critical Hit Breakdown**: Critical hit rolls now clearly display maximized base damage alongside bonus rolled dice and modifiers.
- **Cleaner Roll Math**: Attack roll bonuses and penalties are now formatted cleanly in combat logs and roll chips.
- **Narrative Log Ordering**: The combat log now records the attack action before listing reactive status changes and outcomes.
- **Challenge Defied Alert**: When an enemy ignores a challenge, a distinct **Challenge Defied** card highlights the defiance in the combat log.

## [0.9.0] - 2026-10-29

### Animated Dice Tray & Roll Presentation
- **Visual Polyhedral Dice Tray**: Added an animated celestial dice tray at the top of the combat screen showing 3D dice rolls for attacks and damage.
- **Two-Stage Roll Sequences**: Attacks roll the d20 check against the target's defense, followed by damage dice rolling for successful hits.
- **Advantage & Disadvantage Visuals**: Rolling with Advantage or Disadvantage now rolls two d20s simultaneously, highlighting the winning die and striking out the discarded one.
- **Dynamic Outcome Stamps**: Rolls land with kinetic animations and distinct visual stamps for Critical Hit, Solid Hit, Graze, and Miss.
- **Fast-Forward & Skip**: Press Space, Enter, or click anywhere to immediately skip or speed up dice animations.
- **Dice Tray Toggle**: Enable or disable the animated dice tray anytime using the toggle button in the combat header.

## [0.8.0] - 2026-10-28

### Movement Path & Elevation Indicators
- **Stepping Stone Path Preview**: Hovering over reachable tiles lifts the proposed movement path into elevated stepping stones with soft lighting and shadows.
- **Step Number Badges**: Each tile along the planned path shows a numbered badge reflecting total Action Point cost.
- **Cliff Hazard Warnings**: Steps that lead over steep cliffs display danger badges and estimated fall hazard damage.
- **Destination Indicator**: The final arrival hex pulses with an animated destination ring.
- **Reduced Visual Clutter**: Coordinate text along the active path is hidden while planning movement for a cleaner view.

## [0.7.2] - 2026-10-28

### Post-Battle Spoils & Hero Progression
- **Redesigned Spoils Screen**: Replaced the cramped layout with an organized squad roster dock and detailed hero inspector.
- **Spacious Discipline Steppers**: Force, Finesse, and Focus skill allocations now feature larger, more accessible stepper controls.
- **Clean Number Displays**: Experience point allocation counters now display clean, easy-to-read numbers.
- **Promotion Readiness Badges**: Heroes eligible for rank promotion now illuminate with gold readiness badges and star indicators.
- **Proceed Button Guidance**: Hovering over the disabled continue button now explains remaining experience point allocations needed before advancing to camp.

## [0.7.1] - 2026-10-27

### Combat Polish & Interface Feedback
- **Facing Compass Visibility**: Facing direction arrows now always render on top of unit models so they are never blocked by tall figures.
- **Skirmish Movement Notice**: Tactical repositioning moves now display a dedicated **RETREAT!** floating text banner.
- **Infiltrator AI Targeting**: Enemy Infiltrators now correctly prioritize self-buffing spells like **Smoke Veil** on themselves instead of teammates.
- **Area-of-Effect Feedback**: Ground-targeted area spells now show the spellcasting roll and difficulty score alongside total splash damage.
- **Status Event Log Cards**: The combat log now features dedicated cards for stealth breaks and damage-over-time effects like burning and poison.
- **Discipline Badges**: Ability cards in the Hero Progression drawer now display color-coded discipline badges for Force, Finesse, and Focus.

## [0.7.0] - 2026-10-26

### Combatant Inspection & Tooltips
- **Pin Any Combatant**: Click any ally, enemy, or timeline portrait to pin their full status card in the secondary display.
- **Inspect Equipped Skills & Turn Progress**: Check a pinned unit's equipped skills, Action Points, and upcoming turn order timing.
- **Informative Status Badges**: Condition icons on unit cards and battlefield figures show remaining duration, who applied the effect, and active modifiers at a glance.
- **Zero-Delay Tooltips**: Hover over status badges or passive traits anywhere on the screen to view clear descriptions and rule effects.
- **Battlefield Status Bubbles**: Hovering over status bubbles directly above units on the grid displays full details without losing your current target.
- **Right-Click to Cancel**: Right-clicking anywhere on the battlefield cancels current ability targeting. Close pinned inspection cards with Escape or by clicking open ground.

## [0.6.0] - 2026-10-25

### Ruins Obstacles & Battlefield Cover
- Added ancient ruins obstacles with pixel-art standees and shadows across elevated battlefield tiles.

### Knight Commander Kit Rework
- Reworked the Knight into a tactical Commander archetype focused on battlefield control.
- Added the **Exposed** condition: Enemies that attack someone other than their challenger suffer increased vulnerability on the next attack against them.
- Enhanced **Lead the Charge** to grant bonus Attack, Speed, and Movement to nearby allies.
- Added bonus damage to **Pommel Strike** when striking challenged foes.
- Added visual status badges and card integration for the Exposed condition.

### Smarter Enemy AI
- Enemy AI now prioritizes high-value backline casters despite low-ground penalties.
- Enemies intelligently use movement-slowing abilities to disrupt your party's advance.
- Enemies take advantage of cliff edges to push heroes off ledges for fall damage.

### Class Mobility & Abilities
- Hero loadouts now maintain signature class abilities in their primary slots.
- Thief's **Shadow Step** now requires level ground for teleportation.
- Cat-Burglar's **Rooftop Vault** leap range increased to 3 tiles with vertical cliff scaling and bonus Evasion.

### World Lore Codex
- Added the in-game Lore Codex featuring background stories and faction histories.

### Area-of-Effect Spells
- Added ground-targeted **Arcane Blast** spells that can target open hexes to catch multiple foes.

## [0.5.0] - 2026-10-23

### Class Balance
- **Sneak Attack**: Adjusted to reward true flanking positioning with +1d6 precision damage.
- **Witch Kit**: Rebalanced **Poppet Needle** damage, enhanced **Baleful Hex** with turn delay and poison, and updated **Witch's Talisman** with bonus Speed and Ward.

### Stealth Mechanics & Detection
- Enemies now actively monitor their frontal vision arc, spotting stealthy units that cross their sightline.
- Added combat log alerts when stealth is broken or when enemies spot your heroes.
