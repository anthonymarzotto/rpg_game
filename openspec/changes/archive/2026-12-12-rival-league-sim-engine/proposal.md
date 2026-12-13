# Proposal

## Why

Phase 2B.2 brought telegraphed Rival Intent Banners and Rival-vs-Rival lockouts onto the Living Pyramid, but Rival Companies still remain static in live play because off-screen bouts, head-to-head encounter staging, and Territory League scoring are not built yet. Before wiring live campaign saves (`SAVE_VERSION = 8`) and Camp/Pyramid league UI in Phase 2B.3b, we need the pure headless League & Bout Simulation engine—backed by actual headless tactical combat—and a Live League Sim mode inside Rival Camp Lab so we can playtest real bout timing, AI-vs-Guardian win rates across `1★/2★/3★`, and the `1/2/3` additive League Point curve immediately.

## What Changes

- **Per-Faction In-Battle XP Tracking**: Record usage-based `inBattleXp` on every combatant executing abilities (while keeping `state.partyXpPool` strictly `PLAYER`-only) and expose a pure faction XP aggregation helper so Rival Companies earn authentic combat XP in both live Face-Offs and off-screen bouts.
- **Headless Rival Bout Simulation & Off-Screen Resolution**: Add a pure, deterministic headless tactical bout runner (with HP%-based turn-cap tiebreaker and elapsed-time reporting) plus Rival Face-Off and Rival-vs-Rival encounter builders that place real equal-cap company rosters onto deterministic Living Pyramid arenas and resolve uncontested Rival-vs-Guardian and locked Rival-vs-Rival bouts into claims, win/loss records, Head-to-Head updates, and AI Camp Phase growth.
- **Additive League Points, Head-to-Head Ledger & Standings**: Implement strictly additive Star-Rank League Points (`1★ = 1 pt`, `2★ = 2 pts`, `3★ = 3 pts`, `0` Face-Off LP bonus, `0` on defeat), per-company Claims Won (`1★ / 2★ / 3★`) tallies, a company-vs-company Head-to-Head (`H2H`) win/loss ledger, and deterministic Standings ranking with tiebreakers (`LP -> H2H wins -> 3★ Sanctuaries -> Owned Tiles`) and round-over-round rank movement (`▲ / ▼ / —`).
- **Rival Camp Lab — Live League Sim Mode**: Extend the localhost-only Rival Camp Lab workbench with a **Live League Sim** mode that runs `+1 Round` / `+5 Rounds` across a real 100-triangle Living Pyramid board with telegraphed rival intents, live headless tactical bouts, per-bout ms timing telemetry, and an expandable League Standings & H2H view.
- **No Save Schema Changes Yet**: `CampaignState` and `SAVE_VERSION = 7` remain untouched in `2B.3a`; live campaign Face-Off staging, Shared Global Round Clock, `SAVE_VERSION = 8`, Round Results modal, and Camp/Pyramid Standings UI follow directly in `2B.3b`.

## Capabilities

### New Capabilities
- `territory-league-scoring`: Pure headless Territory League scoring (`1★/2★/3★` additive LP, Claims Won breakdown, Head-to-Head ledger, Standings ranking with tiebreakers and rank movement), Rival Face-Off and Rival-vs-Rival encounter assembly, and deterministic headless tactical bout resolution for off-screen rival rounds.

### Modified Capabilities
- `campaign-progression`: Update in-battle action XP tracking so individual `inBattleXp` accumulates for all factions executing abilities while `partyXpPool` remains strictly `PLAYER`-only.
- `campaign-game-loop`: Extend localhost-only Rival Camp Lab developer scaffolding with a Live League Sim mode exercising real board intents, headless tactical bouts, timing telemetry, League Standings, and Head-to-Head stats.
- `encounter-generation`: Smooth `getStageHostileBonusThreat` into a proportional curve (`15%` early ramping to `25%` by Stage 25+) to eliminate the early Stage 2–6 difficulty cliff and late-game flat-cap decay.
- `pyramid-themed-encounters`: Align Star-Rank threat budget scenario examples with the smoothed proportional stage baseline and preserve the 3-unit minimum retainer guarantee across all budgets `>= 45`.
- `rival-company-ai-camp`: Prevent real-combat XP monocultures via mono-archetype Tier 1–2 off-discipline wildcard slotting, `WIDE` 3-discipline active squad seeding, and `WIDE` anti-duplicate/new-class XP priority.
- `rival-intent-and-lockouts`: Modulate `2★/3★` target scoring by active squad maturity (`avgActiveLevel`) and net loss deficit (`min(5, max(0, defeats - victories))`) so early Novice squads and slumping rivals pivot cleanly to `1★` recovery bouts.

## Impact

- **Core Combat**: `src/core/combat/resolver.ts`, `src/core/combat/encounter.ts` (optional `rivalCompanyId` / `rivalCompanyName` metadata on `EncounterPyramidContext`).
- **Core Campaign**: New pure headless modules under `src/core/campaign/` (e.g., `leagueScoring.ts` and `rivalBoutResolver.ts`) plus comprehensive Vitest suites.
- **Dev UI**: `src/ui/dev/RivalCampLab.tsx` (and styles/tests) for Live League Sim playtesting.
- **Persistence**: None (`SAVE_VERSION` stays at `7` until Phase `2B.3b`).
- **Versioning**: Target version **`0.38.0`** (minor SemVer bump from `0.37.0`) because this change adds new backwards-compatible core Territory League simulation/scoring capabilities and extends Rival Camp Lab without breaking existing saves.
