# Active Focus & Sprint Board

> **How to use this file**: Keep this open while playing and coding. Track active work in **Next Up**, note bugs and thoughts in the **Playtest Scratchpad**, and clear completed items at the start of each session.

---

## 🔨 In Progress
- [ ] **C5.1**: Pugilist (`openspec/changes/tier-5-pugilist`)

---

## 🎯 Next Up/Chores
- [ ] Tier 5 Classes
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
- [ ] **Chore — Vite Production Bundle Chunk-Size Warning (`npm run deploy`)**: `RivalCampLab` is now dev-only/lazy-loaded and `CHANGELOG.md` is lazy-loaded (~90 kB saved; `dist/assets/index-*.js` is ~1,043 kB / 314 kB gzip). Address the remaining `>500 kB` warning via further route/modal code-splitting (`CombatArena`, `AstralCodexModal`) and/or `build.rollupOptions.output.manualChunks`.

---

## 🎨 UX Updates
- [ ] **UX.15**: Make the Staged Wayfarers area in the Share Trail Experience (Post-Bout XP distribution) dialog scrollable.
- [ ] **UX.29**: Gender-Aware Class Sprite Preview: When inspecting unlocked or upcoming class nodes in the Hero Progression Drawer's Constellation Chart, preview the pixel sprite rendered with that Wayfarer's gender so players can see what their hero will look like before ascending.
- [ ] **UX.32**: Consolidate Attack Roll/Damage tooltips in Combat Log to one tooltip.
- [ ] **UX.33**: In the "Room on the Dais" square in the Staging Dais, maybe we can show some recommended units that would fit.
- [ ] **UX.34**: *(Follow-up polish on shipped `NexusHearth`)* Expand The Nexus Hearth campfire scene with richer hover stat readouts and ambient milling animations around the campfire for staged and resting Wayfarers.

---

## 🐛 Bugs
- [ ] **B.23**: Making raised hexes translucent for seeing behind them is not consistent, seems like sometimes random ones will dim. Need a bout export to provide details.
- [ ] **B.26**: Units on the AI team should not override existing CHALLENGE status from other units. I.e. If Knight 1 challenges Lucien, Knight 2 should not come in and re-challenge Lucien.
- [ ] **B.27**: "Unyielding Stance" is listed as a generic "Roll penalty" in the Attack Roll tooltip.

---

## 💡 Ideas
- [ ] **I.1**: Persist the last trial's combat log. Can help with identifying all kinds of things like AI behaviour enhancements.
- [ ] **I.6**: Only use unlocked classes in Bouts. Use the same Levelling Up methodology as the Tier 5-9 classes.
- [ ] **I.7**: On Welcoming a new wayfarer, pop up a dialog that presents them along with their wish.
- [ ] **I.8**: `3★` Ascendant Boss Battles: Elevate `3★` Sanctuary bouts into distinct boss encounters featuring multi-hex bosses and bespoke arena/encounter mechanics (hooking into `2A.4`'s `challengeStarRank` encounter context).
- [ ] **I.9**: Shining Force Clash View Polish (follow-up after `I.5` playtest): critical-hit speed-lines/flash-frame cut-ins, in-diorama status/knockback callouts (e.g. `POISONED`, `KNOCKBACK`), and multi-target AoE silhouettes.
- [ ] **I.10**: Conjunction Summary Lantern-Lighting Vignette (visual follow-up to `2C.2`): gather all company Wayfarers holding unlit lanterns on the Conjunction Summary screen with the Cosmic Sprite tracking the cursor (like in the Nexus Hearth), lighting the chosen Wayfarer's lantern when the player guides the Falling Star's Favor to them.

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
