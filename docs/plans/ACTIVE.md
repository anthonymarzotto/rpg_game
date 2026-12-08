# Active Focus & Sprint Board

> **How to use this file**: Keep this open while playing and coding. Track active work in **Next Up**, note bugs and thoughts in the **Playtest Scratchpad**, and clear completed items at the start of each session.

---

## 🔨 In Progress
Nothing in progress.

---

## 🎯 Next Up/Chores
- [X] **Horizon 2 — Phase 2A: The Living Pyramid Board** *(see [`LIVING_PYRAMID_PLAN.md`](LIVING_PYRAMID_PLAN.md#phase-2a--the-living-pyramid-board-core-solo-board))*
   - [X] **2A.1**: Pyramid Adjacency Graph & Reachability Engine (`src/core/campaign/pyramidBoard.ts`)
   - [X] **2A.2**: Interactive Living Pyramid Full-Page View & Twin-View Camp Hub (`src/ui/camp/LivingPyramidView.tsx`)
   - [X] **2A.3**: Class-Themed Encounters & Normalized T5–9 Scaling (`src/core/campaign/pyramidEncounter.ts`) *(First-Clear Bonus deferred to Phase 2E)*
   - [X] **2A.4**: Global Escalating Star Ranks (`0★ -> 1★ -> 2★ -> 3★`), Complete `3★` Lockout & Company-Cleared Territory Reach *(promotes `2E.8`, fixes `B.25`)*
- [ ] Tier 5 Classes
   - [ ] **C5.1**: Pugilist
   - [ ] **C5.2**: Weapon Master
   - [ ] **C5.3**: Sentinel
   - [ ] **C5.4**: Cutpurse
   - [ ] **C5.5**: Acolyte
   - [ ] **C5.6**: Spy
   - [ ] **C5.7**: Sage
   - [ ] **C5.8**: Stalker
   - [ ] **C5.9**: Seer
- [ ] Add new class assets and update for female assets

---

## 🎨 UX Updates
- [X] **UX.7**: Dice Tray: Maybe we change it to click to close instead of auto close (re-assess after pacing & clash stage update).
- [ ] **UX.15**: Make Vanguard Squad area in Post Trial XP distribution dialog scrollable.
- [ ] **UX.27**: Most Character Cards don't show the most relevant information.
   - In the Vanguard I want to see important stats like Force/Finesse/Focus, Armor, Ward, Evasion, etc. The HP bar is much too prominent given that all units are full HP here. XP is not too important.
   - In the Character Details dialog, here I do want to see more info about XP. It would also be nice to see all their stats in here as well.
   - In a Trial, the Target Preview card does not show the target's HP even though many other cards here do. It also says "Soak" which could probably be more accurately Armor/Ward depending the type of attack.
   - None of the Unit detail cards inside a Trial seem to show Force/Focus/Finesse.
   - Need a general pass over all the places that we show unit stats and assess what really is important to see there.
- [ ] **UX.29**: Gender-Aware Class Sprite Preview: When inspecting unlocked or upcoming class nodes in the Hero Progression Drawer's Constellation Chart, preview the pixel sprite rendered with that Wayfarer's gender so players can see what their hero will look like before ascending.
- [X] **UX.30**: Procedural Pixel-Art Terrain & Biome Rendering (`meadow`, `volcanic`, `desert`, `glacier` with `+0/+1/+2` elevation tiers, stratified 2.5D cliffs & overhang lips, crisp bevels/micro-props, layered tactical overlays, and dormant `water`/`lava` texture generators).
- [ ] **UX.31**: Remove the pin details card in a bout. Replace with launching the full Unit Details dialog.
- [ ] **UX.32**: Consolidate Attack Roll/Damage tooltips in Combat Log to one tooltip.
- [ ] **UX.33**: In the "Room on the Dais" square in the Staging Dais, maybe we can show some recommended units that would fit.
- [ ] **UX.34**: Upgrade The Nexus Hearth. Have it show all units on the Dais around the campfire, all other units around the outside. They can be milling about, moving around. Hovering a unit shows their stats, clicking opens the unit details as now.

---

## 🐛 Bugs
- [ ] **B.23**: Making raised hexes translucent for seeing behind them is not consistent, seems like sometimes random ones will dim. Need a bout export to provide details.
- [ ] **B.24**: Look at why a unit got a 35 initiative.
- [X] **B.25**: I am on Trial 4. I have claimed Thief and just won Infiltrator. I have no Infiltrator but Highwayman and Cat-Burglar are still not accessible. Shouldn't I be able to challenge them because I claimed Infiltrator? *(Resolved in `2A.4` via Company-Cleared Territory Reach)*
- [ ] **B.26**: Units on the AI team should not override existing CHALLENGE status from other units. I.e. If Knight 1 challenges Lucien, Knight 2 should not come in and re-challenge Lucien.
- [ ] **B.27**: "Unyielding Stance" is listed as a generic "Roll penalty" in the Attack Roll tooltip.

---

## 💡 Ideas
- [ ] **I.1**: Persist the last trial's combat log. Can help with identifying all kinds of things like AI behaviour enhancements.
- [ ] **I.4**: Better onboarding/tutorial. A friend of mine was pretty lost to start. 
   - Hard to tell units apart when same class.
   - Something about using "50 for a new character, but I'm not sure how to get a new character". This might refer to Threat. On the next Trial he could use units up to 50 more threat?
   - "Distribute evenly" is really not an optimal way to spread XP in this game. Ideally its dump as much in to one stat per unit to get them to their next level.
   - He didn't know to click "Move" to take a Move action. "Its typically a default."
- [ ] **I.5**: Shining Force style attack/defense view in the Dice Tray.
- [ ] **I.6**: Only use unlocked classes in Bouts. Use the same Levelling Up methodology as the Tier 5-9 classes.
- [ ] **I.7**: On Welcoming a new wayfarer, pop up a dialog that presents them along with their wish.
- [ ] **I.8**: `3★` Ascendant Boss Battles: Elevate `3★` Sanctuary bouts into distinct boss encounters featuring multi-hex bosses and bespoke arena/encounter mechanics (hooking into `2A.4`'s `challengeStarRank` encounter context).

---

## 📝 Playtest Scratchpad

2. **Wildcard Loadout Impact on Combat Dynamics**:
   * *Observation*: In campaign generation (`createEnemyUnit`), enemies receive `wildcardPassiveIds: ['momentum']` and up to 2 starter abilities. Pure-kit benchmarks without wildcards hide natural synergies—e.g. Force units getting Advantage from `Momentum` after moving, or Cavalier using `Shield Bash` (1-hex knockback) to re-enable `Lance Charge` in close melee. Consider benchmark profiles that include standard starter wildcard3.
5. **Cavalier**:
  - What does he do after a Lance Charge? It's 2AP, so a move doesn't help. He ends up 1 space away from his target. If he doesn't start beside a target or have a ranged Resonant ability he is awkward, taking that last AP and saving it.
  - Maybe increase Ride-Through PENETRATING_STEP to 2. This gives separation to make a Lance Charge.
6. **Warlock**:
  - Warlock is good but weird. Eldritch Blast is so-so for 2AP and Hellfire Brand is strictly worse than Ignite.
7. **Knight**:
   - Lead the Charge is crazy good, scaling up with how many units it can buff. Might need to temper it by moving Speed/Move to +1 or just taking out Move entirely. As is, it makes the first turn a mad rush by whichever team has the knight (Amazing flavour, very difficult to counter without having your own Knight).
