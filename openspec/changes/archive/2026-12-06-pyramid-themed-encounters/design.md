# Design

## Context

See `proposal.md` for motivation and scope.

Currently, `stagePyramidTriangle(state, triangleId)` in `src/core/campaign/transitions.ts` derives a deterministic seed via `derivePyramidEncounterSeed(currentSeed, stage, triangleId)` and calls the generic `generateStageEncounter(stage, activeSquad, encounterSeed)`. In `src/data/packages/index.ts`, 18 classes across Tiers 1–4 have authored `ClassPackage` definitions (3 T1, 3 T2, 6 T3, 6 T4), while the remaining 82 classes in `CLASS_CATALOG` (Tiers 5–9) are unauthored. `resolveUnitLoadout()` requires every non-Novice unit's `loadout.activeClassId` to exist in `CLASS_PACKAGES`, whereas `progression/pyramid.ts`, `units/vitals.ts`, and `threatBudget.ts` already support levels `0..9` (`MAX_LEVEL = 9`, threat `10 + level * 15`).

## Goals / Non-Goals

**Goals:**
- Build a pure, deterministic headless encounter generator (`src/core/campaign/pyramidEncounter.ts`) that turns any of the 100 Living Pyramid triangles into a tactically distinct, discipline-pure enemy squad scaled to the current stage budget.
- Keep unauthored Tier 5–9 enemies honest, readable, and rule-identical to player heroes at Levels 5–9 by leveling up the closest authored ancestor class by the `(Force, Finesse, Focus)` delta (no fake class names, no injected Augment Shards).
- Automatically upgrade any Tier 5+ triangle to its real class package the moment that class is added to `CLASS_PACKAGES`.
- Reuse `encounterGenerator.ts`'s existing arena radius, terrain topography, deployment zone, role-aware tactical placement, bout title, and deterministic random biome helpers to avoid duplicating arena logic.
- Adjust Stage 1 opening Readiness (`30 -> 40`), default starting roster (`3 -> 4` Novices), and Stage 1 hostile bonus (`+0 -> +5`, `45` pts enemy budget) so Trial 1 corners immediately feature their real Tier-1 class captain (`1 T1 + 2 themed Novices`) in a 4v3 bout.

**Non-Goals:**
- First-Clear Star Bonus rewards (deferred to Phase 2E).
- Star Rank `2★ / 3★` difficulty escalation and lockout (Phase 2A.4).
- Augment Shard injection onto enemy loadouts or fake display names for unauthored classes.
- Discipline-coupled biomes (biomes remain uniformly random per triangle seed).
- UI layout changes (Staged Recon in `LivingPyramidView` and `CampHub` already renders `Lv {level} {activeClassId}`, sprites, and threat budgets).

## Decisions

### 1. Dynamic Authored-Class Discovery & Closest Ancestor Resolution
- **Choice**: Compute authored class definitions dynamically from `CLASS_CATALOG.filter((c) => Boolean(getClassPackage(c.id)))`. For any target coordinate `targetReq = (f, r, m)` whose own `classId` has no authored package, find all authored classes `A` where `A.req.fighter <= f && A.req.rogue <= r && A.req.mage <= m`. Score candidates by:
  1. Highest `A.totalPoints` (prefer closest tier ancestor, e.g. T4 over T3),
  2. Smallest normalized L1 proportion distance `|fA/tA - f/t| + |rA/tA - r/t| + |mA/tA - m/t|`,
  3. Smallest remaining coordinate delta / deterministic RNG tie-break among exact ties (e.g. `Weapon Master (3,1,1)` ties between `Shield-bearer (3,1,0)` and `Dragoon (3,0,1)`).
- **Rationale**: Every Tier 5–9 class in the 100-class catalog has at least one T3/T4 ancestor with `A.req <= T.req`. Advancing through `A`'s lineage first and then spending `T.req - A.req` points guarantees `A.id` is legitimately inside `unit.progression.constellation`, so `activeClassId = A.id` passes `validateUnitLoadout` and `resolveUnitLoadout` cleanly, keeps real sprites/names, and auto-upgrades when `C5.1..C5.9` land.
- **Alternative considered**: Hardcoded lookup tables mapping 82 T5–9 IDs to T4 proxies + shards. Rejected as brittle to maintain when T5 classes are authored and unnecessarily complex compared to real attribute/level scaling.

### 2. Lineage Stepping Order for Normalized Enemies
- **Choice**: When advancing an enemy from `(0,0,0)` to `targetReq` via authored ancestor `A`, advance along a node-preserving path to `A.req` first (picking whichever remaining needed archetype lands on a catalog class at the next step, falling back to highest remaining deficit), and then spend the remaining `targetReq - A.req` points (highest deficit first).
- **Rationale**: Stepping `F, F, R, F` instead of `F, F, F, R` for `Shield-bearer (3,1,0)` unlocks `Warrior -> Knight -> Cavalier -> Shield-bearer` rather than hitting an off-node `(3,0,0)` dead step, giving the enemy a richer, authentic constellation of lineage wildcards.

### 3. Strict Discipline Purity Classification
- **Choice**: Partition the 100 triangles by how many disciplines are non-zero in `triangle.requirements`:
  - **Pure (1 active discipline, e.g. `Warrior (1,0,0)`, `Knight (2,0,0)`)**: Eligible authored classes have that discipline strictly dominant (`active > other1 && active > other2`). Because pure catalog classes stop at Tier 2 (`Knight`, `Infiltrator`, `Sorcerer`), using the dominant branch (`Warrior`, `Knight`, `Cavalier`, `Berserker`, `Shield-bearer`, `Dragoon` for Fighter) preserves unmistakable discipline identity while allowing late-stage revisits to field varied high-tier elites instead of identical Knight clones.
  - **Dual (2 active disciplines, e.g. `Warlock (1,0,2)`, `Paladin (5,0,4)`)**: Eligible authored classes MUST have `0` in the absent third discipline (`req[absent] === 0`), weighted by similarity to the triangle's discipline ratio.
  - **Tri-hybrid (3 active disciplines, e.g. `Weapon Master (3,1,1)`, `Bard (3,3,3)`)**: All authored classes are eligible, weighted heavily by inverse proportion distance to `(f/t, r/t, m/t)`.
- **Rationale**: Guarantees that scouting a triangle gives reliable tactical counter-play (e.g., never facing a surprise rogue flanker on a Force/Focus `Paladin` or `Warlock` tile).

### 4. Three-Layer Budget Drafting Pipeline (Model A)
- **Choice**: Keep total enemy budget equal to `getStageDeploymentBudget(stage) + getStageHostileBonusThreat(stage)` (Model A), with hard enemy cap `18` units (Radius-5 East deployment capacity):
  1. **Anchor(s)**:
     - Reserve enough budget for at least 2 retainers whenever `budget >= 45` (so `maxAnchorThreat = budget >= 45 ? budget - 20 : budget`, capping anchor level `L <= Math.floor((maxAnchorThreat - 10) / 15)`).
     - Draft `1` primary anchor (or `2` when `budget >= 240` and a second anchor leaves room for retinue).
     - If the triangle class `T` is authored and `threat(T) <= maxAnchorThreat`: draft `T` itself. On high budgets where `T` is low-tier (e.g. `budget >= 200` and `T` is T1–T2), also draft 1–2 elite branch anchors (T3–T4 or scaled T5+ along the same discipline recipe) so high-stage revisits of outer tiles remain snappy (`4–8` units) rather than turning into 14-unit swarms.
     - If `T` is unauthored (T5–9): draft a level-scaled ancestor unit targeting `min(T.totalPoints, maxAnchorLevel)` with `targetReq` proportionally scaled down if `maxAnchorLevel < T.totalPoints` (preserving strict zero disciplines!).
  2. **Thematic Retinue**:
     - Draft from the strict eligible class pool (and scaled T5+ elites when `budget >= 280` and remaining budget is large), picking tiers proportionally to remaining budget (`remaining` minus reserve) while preferring varied classes over cloning the same unit repeatedly.
  3. **On-Theme Filler**:
     - Spend remaining `25+` pts on active-discipline T1 units and final `10–20` pts on **themed Novices** whose 3 `starterAbilityIds` are chosen strictly from `NOVICE_FIGHTER_ABILITIES`, `NOVICE_ROGUE_ABILITIES`, and/or `NOVICE_MAGE_ABILITIES` matching the triangle's active disciplines (never rolling off-discipline starter spells).
- **Rationale**: Produces tight, readable 3–8 unit squads across Stages 1–15+, guarantees Stage 1 corners (`45` pts) always produce `1 real T1 Anchor (25) + 2 themed Novices (20)`, and scales seamlessly into late stages without overflowing the 18-hex deployment zone.

### 5. Stage 1 Readiness (`40`) & Starting Squad (`4` Novices)
- **Choice**:
  - `STAGE_DEPLOYMENT_BUDGETS[1]`: `30 -> 40` (yielding a clean `+40` cadence: `40, 80, 120, 160, 200`).
  - `getStageHostileBonusThreat(1)`: `0 -> 5` (yielding `45` pts Stage 1 enemy budget).
  - `createCampaign` default `initialSquadSize`: `3 -> 4` (so new campaigns fill `40/40` immediately).
  - Keep existing arena radius rule (`totalUnits >= 7 ? 5 : (stage === 1 ? 3 : 4)`), so the 4v3 Stage 1 bout runs on Radius 5.
- **Rationale**: Lets players face a real `Warrior`, `Thief`, or `Wizard` captain on Trial 1 without collapsing into a lopsided 1v3 or 2v3 action-economy blowout.

## Risks / Trade-offs

- **[Risk] Stage 1 balance on Radius 5 (4 Novices vs. 1 T1 + 2 Themed Novices)** → Mitigation: Numbers (`40` readiness, `+5` bonus, Radius 5) are centralized constants in `threatBudget.ts` and `pyramidEncounter.ts`, easy to tune after playtesting.
- **[Risk] Existing unit & integration tests assert old Stage 1 defaults (`30` budget, `0` bonus, `3` starting recruits)** → Mitigation: Update affected test suites explicitly in the implementation tasks and keep `createCampaign({ initialSquadSize: 3 })` override support intact.
- **[Risk] Pure single-discipline themed Novices on Stage 1 (e.g. Wizard corner)** → Mitigation: All 3 Mage novice abilities (`Spark`, `Frostbite`, `Minor Ward`), all 3 Fighter novice abilities (`Strike`, `Shield Bash`, `Brace`), and all 3 Rogue novice abilities (`Quick Thrust`, `Throw Dart`, `Skirmish`) have 3 distinct abilities per pool, so each themed Novice gets the full 3-ability kit of its discipline with zero duplicates.
- **[Risk] High-stage enemy threat rounding leaving 5–15 unused pts** → Mitigation: Allow tight budget packing (`<= targetBudget`, with at most `5` pts unused when `budget >= 45` because unit costs are multiples of `5` — `10, 25, 40, 55, 70, 85...` — and every multiple of `5 >= 20` is expressible as `10a + 25b`!).
