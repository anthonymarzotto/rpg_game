# Tasks

## 1. Per-Faction In-Battle XP Tracking & Encounter Context

- [x] 1.1 Update `src/core/combat/resolver.ts` so every combatant executing an ability tagged `FIGHTER`, `ROGUE`, or `MAGE` accumulates `inBattleXp` (`Math.max(1, apCost ?? 1)`) while keeping `state.partyXpPool` strictly `PLAYER`-only, add pure `aggregateFactionInBattleXp(state, faction)` (respecting `originalFaction` when charmed), and verify unit tests in `src/core/combat/resolution.test.ts` cover both player and enemy `inBattleXp` tracking plus `partyXpPool` isolation.
- [x] 1.2 Extend `EncounterPyramidContext` in `src/core/combat/encounter.ts` with optional `rivalCompanyId?: string` and `rivalCompanyName?: string` fields and verify `tsc` and existing encounter tests compile and pass cleanly.

## 2. Pure Territory League Scoring, Claims Won, H2H Ledger & Standings

- [x] 2.1 Implement `src/core/campaign/leagueScoring.ts` with `getStarRankLeaguePoints` (`1★ = 1`, `2★ = 2`, `3★ = 3`, `0` Face-Off bonus), `computeCompanyClaimsWon` (`{ star1, star2, star3 }` derived from board claims), symmetric `HeadToHeadLedger` helpers (`createEmptyHeadToHeadLedger`, `recordHeadToHeadResult`, `getHeadToHeadRecord`), and `computeLeagueStandings` (tiebreakers: `LP -> H2H among tied -> total H2H -> 3★ Sanctuaries -> Owned Tiles -> stable order`, plus `up`/`down`/`same` rank movement and delta).
- [x] 2.2 Add deterministic Vitest coverage in `src/core/campaign/leagueScoring.test.ts` verifying additive `1/2/3` LP across tiers, preserved LP after tile flips, `1*(1★) + 2*(2★) + 3*(3★) === LP`, symmetric H2H recording, all tiebreaker tiers, and rank movement arrows across rounds.

## 3. Headless Bout Simulator & Off-Screen Rival Bout Resolver

- [x] 3.1 Implement equal-cap `buildRivalFaceOffEncounter` and `buildRivalVsRivalEncounter` in `src/core/campaign/rivalBoutResolver.ts` (cloning placed rival units with bout-local `'PLAYER'`/`'ENEMY'` faction without mutating stored `RivalCompany.roster` `faction: undefined`, tagging `pyramidContext`, and generating deterministic arena topography/biomes) and verify with unit tests in `src/core/campaign/rivalBoutResolver.test.ts` that both build cleanly into `CombatState` and preserve rival roster immutability.
- [x] 3.2 Implement `simulateHeadlessBout` (seeded AI loop with `maxTurns = 80` deterministic HP%-ratio -> surviving-count -> seeded tiebreaker, `elapsedMs` telemetry, and real per-faction `playerXp`/`enemyXp` extraction), `planOffscreenRivalBouts`, `resolveSingleOffscreenBout`, and `finalizeOffscreenRivalCampPhases` in `src/core/campaign/rivalBoutResolver.ts`, and verify determinism, turn-cap stalemate handling, Guardian win/loss claims & 100%/50% XP camp growth, Rival-vs-Rival symmetric stakes + H2H updates, and `3★` Sanctuary locks in `src/core/campaign/rivalBoutResolver.test.ts`.

## 4. Expandable League Standings Panel & Rival Camp Lab Live League Sim

- [x] 4.1 Create reusable presentational component `src/ui/camp/LeagueStandingsPanel.tsx` (and CSS) supporting collapsed 1-line Standings strip with rank movement arrows (`▲ / ▼ / —`) and expandable full view showing `Pos | Move | Company | LP | W-L | Tiles | 1★ | 2★ | 3★` plus the Head-to-Head `W-L` matrix and rival-click selection callback, with component tests in `src/ui/camp/LeagueStandingsPanel.test.tsx`.
- [x] 4.2 Extend `src/ui/dev/RivalCampLab.tsx` (and CSS) with a `Camp-Only | Live League Sim` mode toggle running an isolated 100-triangle Living Pyramid board, telegraphed rival intents, clash-bias control, frame-stepped `+1 Round` / `+5 Rounds` headless tactical bout resolution with in-progress status, per-bout and average `elapsedMs` timing telemetry, `1★/2★/3★` Guardian win-rate breakdown, `LeagueStandingsPanel`, and bout history log, with component/helper tests in `src/ui/dev/RivalCampLab.test.tsx`.

## 5. Playtest-Driven League & Scaling Refinements

- [x] 5.1 Make `RivalCampLab` vertically scrollable with a full-size `840 / 716` pyramid viewport (`src/ui/dev/RivalCampLab.css`), align Round 1 Clash Bias seed parity (`src/ui/dev/RivalCampLab.tsx`), and add explicit Rival-win and Guardian-win branch coverage in `src/core/campaign/rivalBoutResolver.test.ts`.
- [x] 5.2 Prevent real-combat `WIDE` XP monocultures in `src/core/campaign/rivalCompany.ts` (mono-archetype Tier 1–2 off-discipline wildcard slotting, `WIDE` 3-discipline active squad seeding, and `WIDE` anti-duplicate/new-class XP priority) and verify in `src/core/campaign/rivalCompany.test.ts`.
- [x] 5.3 Smooth `getStageHostileBonusThreat` (`15%` Stages 2–10 ramping to `25%` Stages 25+, Stage 1 `+5`) in `src/core/campaign/threatBudget.ts`, fix Layer 3 min-3 reserve and `750 * 1.15` rounding in `src/core/campaign/pyramidEncounter.ts`, add squad-maturity and `lossDeficit` `1★` recovery scoring in `src/core/campaign/rivalIntent.ts`, and verify in `threatBudget.test.ts`, `pyramidEncounter.test.ts`, and `rivalIntent.test.ts`.

## 6. Release Housekeeping & Full Verification

- [x] 6.1 Bump `package.json` version from `0.37.0` to `0.38.0` and add a concise, strictly end-user-facing entry to `CHANGELOG.md` summarizing the Territory League groundwork and smoothed Guardian scaling without internal filenames, task IDs, or developer-only jargon.
- [x] 6.2 Run `cmd.exe /c npm test` and `cmd.exe /c npm run build` and verify the full Vitest suite and TypeScript/Vite production build pass with zero errors.
