# Design

## Context

See `proposal.md` for motivation and scope. The existing codebase provides:
- Pure headless 100-triangle Living Pyramid graph and company reachability (`src/core/campaign/pyramidBoard.ts`), already parameterized by `ownerId` and `roster: readonly Unit[]`.
- Stage Deployment Budget and unit threat math (`src/core/campaign/threatBudget.ts`), with Novice = `10` threat, Tier `k` = `10 + 15 * k`, and Stage budgets `40 -> 80 -> 120 -> 160 -> 200 -> +20/stage`.
- Progression and loadout rules (`src/core/progression/pyramid.ts`, `src/core/progression/harmonization.ts`, `src/core/units/loadout.ts`), where `CLASS_CATALOG` contains all 100 classes (Tiers 1–9) while `CLASS_PACKAGES` currently contains 18 authored classes (Tiers 1–4).
- Campaign transitions (`src/core/campaign/transitions.ts`) currently bound directly to `CampaignState`, and a localhost-only Dev Modes menu in `src/App.tsx` (`isLocalhost()`).

## Goals / Non-Goals

**Goals:**
- Model persistent Rival Companies with consistent catalog identities/colors across Conjunctions and shifting per-Conjunction personalities.
- Share a single progression implementation between Player Camp and AI Camp so rival Wayfarers follow identical XP thresholds, attribute/vital formulas, off-node milestones, and loadout validation rules.
- Keep Level 5–9 rival units 100% legal and combat-ready (`resolveUnitLoadout` succeeds) even while Tiers 5–9 class packages remain unauthored.
- Expose deterministic tuning levers (`RivalCampTuning`) and a structured trace log (`campLog`) so both Vitest multi-round simulations and the localhost-only `RivalCampLab` can inspect and calibrate AI progression directly.

**Non-Goals:**
- Round-start triangle selection, Intent Banners, Rival-vs-Rival lockouts, or Pyramid Lens Toggle (`2B.2`).
- Live Face-Off encounter staging, off-screen Rival bout simulation, Shared Global Round Clock on defeat, or League Point awarding/standings UI (`2B.3`).
- Lamarckian loss-signature adaptation (`2E.6`)—keep `RivalCampTuning` cleanly extensible for it without building loss tracking now.

## Decisions

### 1. Firmament Rival Company Catalog Grouped into 3 Banner Color Families
- **Decision**: Define `RIVAL_COMPANY_CATALOG` in `src/data/names.ts` (12 named companies, 4 per color family: `crimson`, `teal`, `violet`), with `RIVAL_COMPANY_NAMES` derived from it for backward compatibility with existing bout title generation. Each entry stores `{ catalogId, name, colorFamily, primaryHex, lightHex, darkHex }`.
- **Rationale**: Every named company keeps a consistent visual identity across Conjunctions, while drafting 1 company from each of the 3 color families guarantees high visual contrast on every Pyramid board—distinct from each other and from Player Gold (`#d97706` / `#f59e0b`).
- **Alternatives Considered**:
  - *3 hardcoded companies*: Simpler, but makes every Conjunction feel identical and limits multi-Conjunction variety.
  - *Randomly assigning colors to names per run*: Breaks recurring identity recognition across Conjunctions.

### 2. Per-Conjunction Drafting, Persistent Company Identity & Shifting Personalities
- **Decision**: `draftRivalCompanies(seed, options)` deterministically drafts 1 company from each color family (filtering out any entry matching `playerCompanyName`), assigns IDs `rival-1`, `rival-2`, `rival-3`, shuffles `rosterStyle` across `['TALL', 'BALANCED', 'WIDE']`, and shuffles `disciplineLean` across `['FORCE', 'FINESSE', 'FOCUS']` (`DisciplineLean`, mapped to internal `Archetype` `'FIGHTER' | 'ROGUE' | 'MAGE'` only at the progression API boundary). Each company starts with 4 Level-0 Novices with `faction: undefined`, mixed-gender guarantee (matching `createCampaign`), `activeSquadIds` containing all 4 units, `leaguePoints: 0`, and `record: { victories: 0, defeats: 0 }`. A shared `usedNames` set initialized with the player's starting squad prevents duplicate first names across all 4 starting companies.
- **Rationale**: Ensures every Conjunction naturally features all 3 roster archetypes and mild coverage across all 3 Pyramid wings while letting recurring named guilds evolve era-to-era. Leaving `faction` unset on persisted Rival units cleanly separates persistent company membership (`RivalCompany.id`) from bout-time combat sides (`'PLAYER'` vs `'ENEMY'`), which `placeSquadTactically` already stamps when building an `EncounterDefinition`—so Rival-vs-Rival and Rival-vs-Guardian simulated bouts in `2B.3` never collide as `ENEMY`-vs-`ENEMY` and require no invasive changes to the combat engine's `Faction` union.
- **Alternatives Considered**:
  - *Setting `faction: 'ENEMY'` on rival units*: Breaks symmetry in Rival-vs-Rival and Rival-vs-Guardian bouts where both sides would carry `'ENEMY'`.
  - *Adding company IDs directly to the `Faction` union*: Leaks campaign company identity into combat AI, aura, charm, objective, and arena deployment code that expects binary `'PLAYER'`/`'ENEMY'` combat sides.

### 3. Extract Shared Unit-Level Progression Helpers
- **Decision**: Extract pure unit-level helpers in `src/core/campaign/transitions.ts` (`advanceUnitArchetypeLevel` and `applyValidatedUnitLoadout`) and add an optional `faction?: Faction` parameter (default `'PLAYER'` for player camp recruits, passed `undefined` for rival recruits) to `generateProceduralRecruit` in `src/core/campaign/campaignFactory.ts`. Both `allocateCampArchetypePoint`/`updateCampUnitLoadout` and `runRivalCampPhase` call these shared functions.
- **Rationale**: Guarantees Player Camp and AI Camp can never drift on XP threshold deduction, attribute increments, `computeDerivedVitals`, `applyWayfarerAttunement`, `earnedShards`, or `validateUnitLoadout`.
- **Alternatives Considered**:
  - *Wrapping `RivalCompany` in a fake `CampaignState` adapter*: Fragile and couples AI Camp to unrelated fields like `currentEncounter` and `history`.

### 4. Headless AI Camp Phase Pipeline (`runRivalCampPhase`)
- **Decision**: Implement `runRivalCampPhase(company, { stage, earnedPartyXp, rng, tuning, registry, providers })` returning `{ company: RivalCompany, campLog: readonly string[], summary: RivalCampSummary }` as a 5-stage pure pipeline:
  1. **Constellation-Aware Max-Dump Harvest XP & Iterative Ascension**:
     - For each non-zero archetype pool (`fighter`, `rogue`, `mage`), iteratively select the highest-scoring non-capped unit (`currentLevel < MAX_LEVEL`), dump `min(remainingPool, xpNeededForNextLevel)` into that unit (or dump leftover pool when no unit can cross threshold), and immediately ascend any unit whose chosen archetype reached threshold via `advanceUnitArchetypeLevel`.
     - Candidate unit scoring blends:
       - **Roster Style weight**: `TALL` strongly favors highest-level core units (pushing top 3–4 heroes fast); `WIDE` favors lower-level/cheaper-threshold units (broadening early-tier coverage); `BALANCED` prioritizes fewest remaining XP needed to level.
       - **Constellation Unlock bonus (`constellationBias`)**: Rewards steps whose next `(fighter, rogue, mage)` coordinate unlocks a real catalog class, with extra bonus if that class is not yet in `getCompanyUnlockedClasses(roster)` (actively expanding Pyramid reach) and if it is authored.
       - **Discipline Lean bonus (`disciplineLeanWeight`)**: Mild tie-breaker favoring units aligned with the company's `disciplineLean` (without locking out off-discipline builds).
     - **Off-Node Resolution**: Whenever an ascension lands on an off-node coordinate (`isOffNodeCoordinate`), choose `wayfarer_zenith` on tri-centroids or the attunement matching the unit's highest attribute (`wayfarer_bastion` / `wayfarer_stride` / `wayfarer_ward`), and choose either an eligible uncollected Domain Ability (`getEligibleDomainUnlocks`) or a compatible Astral Augment Shard (`ASTRAL_AUGMENT_SHARDS` filtered by `evaluateShardCompatibility` against the unit's base abilities) controlled by `offNodeShardChance`.
  2. **Readiness-Filling Novice Recruiting**:
     - Every company—regardless of `rosterStyle`—must be able to reach its full Stage Deployment Budget without getting starved by a tight roster cap (since Stage budgets grow rapidly from `40 -> 80 -> 120 -> 160 -> 200 -> +20/stage`, often outpacing core unit level-ups just as in human play).
     - After ascensions, pack the existing roster under `getStageDeploymentBudget(stage)`. While unused Readiness `>= BASE_RECRUIT_THREAT` (`10`) and `roster.length < effectiveMaxRosterCap` (defaulting to the `18`-unit combat safety ceiling `MAX_PYRAMID_ENEMY_UNITS`, overridable in `RivalCampTuning` for lab experiments), recruit fresh Level-0 Novices (`faction: undefined`) via `generateProceduralRecruit` until remaining Readiness `< 10` (or the safety ceiling is hit).
     - Tall vs. Balanced vs. Wide divergence comes naturally from **XP concentration (`coreFocusCount`) and squad packing**: `TALL` concentrates XP onto its top `coreFocusCount` (`3–4`) aces so their threat grows quickly and naturally requires fewer filler Novices (benching old filler Novices as aces ascend), whereas `WIDE` promotes cheaper early thresholds across more units so higher headcount and broader constellations fill the exact same Readiness budget.
  3. **Combat-Ready Validated Auto-Loadout**:
     - Pick `activeClassId`: highest-tier class in `unit.progression.constellation` that has an authored `ClassPackage` (`getPackage(id)` defined), breaking ties by most recently unlocked; fall back to `'novice'`. Unauthored Tier 5–9 classes stay in `unit.progression.constellation` for Pyramid reachability and full stat scaling.
     - Pick up to 2 `wildcardAbilityIds`: pull from unlocked non-signature, non-active-core abilities (domain abilities from other constellation classes + `unlockedAbilityIds` + `starterAbilityIds`), prioritizing unlocked abilities matching `DEFAULT_CLASS_RESONANT_LOADOUTS[activeClassId]` and the unit's dominant stat.
     - Pick 1 `wildcardPassiveIds`: prefer an unlocked non-innate class passive from `constellation`, falling back to `'momentum'`.
     - Socket `earnedShards` into `slotAugments` (slots `0..4`, max 2 shards/slot) using `evaluateShardCompatibility` against `getSlotBaseAbilities`.
     - Validate final loadout through `applyValidatedUnitLoadout` (`validateUnitLoadout`).
  4. **Stage Budget Squad Packing**:
     - Select `activeSquadIds` strictly `<= getStageDeploymentBudget(stage)` with at least 1 unit:
       - `TALL`: Sort by level descending (then threat descending), greedily pack.
       - `BALANCED`: Pack top 2–3 highest-level anchors first, then greedily fill remaining Readiness to maximize utilization.
       - `WIDE`: Prefer higher legal headcount (e.g., pack mid/low-cost promoted units alongside a captain to maximize squad breadth within budget).
  5. **Auto-Scaled Harvest XP Helper (`estimateStageHarvestXp`)**:
     - Export a pure helper estimating typical Win (100%) and Defeat (50%) Harvest XP pools scaled by stage & active squad composition (biased mildly by the squad's archetype profile), used by both headless simulation tests and `RivalCampLab`'s presets.

### 5. `CampaignState` & Save Persistence (`SAVE_VERSION = 6`)
- **Decision**: Add `readonly rivalCompanies: readonly RivalCompany[]` to `CampaignState`, populate it deterministically inside `createCampaign`, bump `SAVE_VERSION` from `5` to `6`, and validate `Array.isArray(campaign.rivalCompanies)` (with required `id`, `name`, `roster`, `activeSquadIds` checks) in `importCampaignJson`.
- **Rationale**: Matches `2A.1`'s pattern of wiring new board/league state directly into `CampaignState` with a clean version bump (no legacy migration layer required).

### 6. Localhost-Only Rival Camp Lab (`src/ui/dev/RivalCampLab.tsx`)
- **Decision**: Add `'DEV_RIVAL_LAB'` to `AppView` in `src/App.tsx`, exposed only inside the existing `isDevEnvironment` (`isLocalhost()`) Dev Modes menu alongside `DEV_SANDBOX`. The component holds isolated local React state (never writing to `campaignState` or IndexedDB) and reuses `<LivingPyramidSvg />` with an empty Dormant board to render the selected rival's live `companyUnlockedIds` and `reachableIds`.
- **Rationale**: Zero production UI surface, zero risk of corrupting player saves, and immediate visual feedback on how tuning levers shape rival rosters and Pyramid frontiers.

## Risks / Trade-offs

- **[Risk] Save Compatibility Break (`SAVE_VERSION = 5 -> 6`)** -> Pre-version-6 saves are intentionally invalidated on load/import and flagged as clearable, matching established Horizon 2 save policy; update all storage/campaign test fixtures for `SAVE_VERSION = 6`.
- **[Risk] Iterative XP Dump Loop Termination** -> Guard the distribution loop with explicit termination whenever `remainingXp <= 0` or no unit has `currentLevel < MAX_LEVEL`, and assert non-negative integer XP inputs.
- **[Risk] Tall/Wide Divergence Not Obvious on Short Runs** -> Calibrate default `RivalCampTuning` constants (`coreFocusCount`, level priority weights, constellation bias) via 10–15 round headless Vitest simulations asserting measurable separation in max unit level, active headcount, and distinct unlocked constellation breadth while confirming all 3 styles consistently utilize available Readiness (`unused < 10`).
- **[Risk] Unauthored T5–9 Loadout Crashes** -> Enforce authored-class filtering in auto-loadout and assert `resolveUnitLoadout` succeeds for every unit in multi-round simulations reaching Levels 5–9.

## Migration Plan

- Bump `SAVE_VERSION` in `src/core/storage/types.ts` from `5` to `6`. Existing browser IndexedDB saves at version `5` will cleanly report as incompatible/clearable in the Start Screen Save Slot Drawer.
- No runtime data migration is required.
