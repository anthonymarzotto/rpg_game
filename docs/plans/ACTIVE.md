# Active Focus & Sprint Board

> **How to use this file**: Keep this open while playing and coding. Track active work in **Next Up**, note bugs and thoughts in the **Playtest Scratchpad**, and clear completed items at the start of each session.

---

## 🔨 In Progress
Nothing in progress.

---

## 🎯 Next Up/Chores
- [ ] **Horizon 2 — Phase 2B: Rival Companies & Territory League** *(see [`LIVING_PYRAMID_PLAN.md`](LIVING_PYRAMID_PLAN.md#phase-2b--rival-companies--territory-league-core-4-company-competition))*
   - [ ] **2B.2**: Telegraphed Intent Banners, Rival-vs-Rival Lockouts & Pyramid Lens Toggle — round-start colored Intent Banners on open triangles, 2-rival lockout indicators (`"Rival Bout: A vs. B"`), and a compact Lens Toggle (`Territory` | `My Reach` | `Rival A` | `Rival B` | `Rival C`).
   - [ ] **2B.3**: Head-to-Head Face-Offs, Territory Flipping, `3★` Locks & Additive League Scoring — live Rival Face-Offs against staged rival rosters, off-screen Rival bout resolution, Shared Global Round Clock (advancing on Victory & Defeat), strictly additive depth/Star-Rank League Points, `3★` lockouts, and a compact League Standings bar.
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
- [ ] **Chore — Nested OpenSpec Capabilities**: Decide on a nested `<capability-path>` layout (e.g., `classes/tier-5/<class>` and optionally migrating existing flat `tier-3-*` / `tier-4-*` specs) before `openspec/specs/` grows past 60+ top-level directories during Tier 5 work.
- [ ] **Chore — OpenSpec Spec Warning Cleanup**: Clean up the 98 `Requirement text is very long (>500 characters)` warnings across 27 existing specs flagged by `openspec validate --all` by tightening requirement prose and moving examples/edge cases into `#### Scenario:` blocks (can be batched with the nested-capabilities pass).
- [ ] **Chore — Vite Production Bundle Chunk-Size Warning (`npm run deploy`)**: Address the Vite `>500 kB` minified bundle warning (`dist/assets/index-*.js` is ~964 kB / 291 kB gzip) via dynamic `import()` code-splitting (e.g., lazy-loading localhost-only dev views and heavy modals) and/or `build.rollupOptions.output.manualChunks`.

---

## 🎨 UX Updates
- [ ] **UX.15**: Make Vanguard Squad area in Post Trial XP distribution dialog scrollable.
- [ ] **UX.27**: Most Character Cards don't show the most relevant information.
   - In the Vanguard I want to see important stats like Force/Finesse/Focus, Armor, Ward, Evasion, etc. The HP bar is much too prominent given that all units are full HP here. XP is not too important.
   - In the Character Details dialog, here I do want to see more info about XP. It would also be nice to see all their stats in here as well.
   - In a Trial, the Target Preview card does not show the target's HP even though many other cards here do. It also says "Soak" which could probably be more accurately Armor/Ward depending the type of attack.
   - None of the Unit detail cards inside a Trial seem to show Force/Focus/Finesse.
   - Need a general pass over all the places that we show unit stats and assess what really is important to see there.
- [ ] **UX.29**: Gender-Aware Class Sprite Preview: When inspecting unlocked or upcoming class nodes in the Hero Progression Drawer's Constellation Chart, preview the pixel sprite rendered with that Wayfarer's gender so players can see what their hero will look like before ascending.
- [ ] **UX.31**: Remove the pin details card in a bout. Replace with launching the full Unit Details dialog.
- [ ] **UX.32**: Consolidate Attack Roll/Damage tooltips in Combat Log to one tooltip.
- [ ] **UX.33**: In the "Room on the Dais" square in the Staging Dais, maybe we can show some recommended units that would fit.
- [ ] **UX.34**: Upgrade The Nexus Hearth. Have it show all units on the Dais around the campfire, all other units around the outside. They can be milling about, moving around. Hovering a unit shows their stats, clicking opens the unit details as now.

---

## 🐛 Bugs
- [ ] **B.23**: Making raised hexes translucent for seeing behind them is not consistent, seems like sometimes random ones will dim. Need a bout export to provide details.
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
- [ ] **I.6**: Only use unlocked classes in Bouts. Use the same Levelling Up methodology as the Tier 5-9 classes.
- [ ] **I.7**: On Welcoming a new wayfarer, pop up a dialog that presents them along with their wish.
- [ ] **I.8**: `3★` Ascendant Boss Battles: Elevate `3★` Sanctuary bouts into distinct boss encounters featuring multi-hex bosses and bespoke arena/encounter mechanics (hooking into `2A.4`'s `challengeStarRank` encounter context).
- [ ] **I.9**: Shining Force Clash View Polish (follow-up after `I.5` playtest): critical-hit speed-lines/flash-frame cut-ins, in-diorama status/knockback callouts (e.g. `POISONED`, `KNOCKBACK`), and multi-target AoE silhouettes.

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
