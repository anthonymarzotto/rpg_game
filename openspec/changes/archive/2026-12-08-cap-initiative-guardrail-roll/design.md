# Design

## Context

See `proposal.md` for motivation and scope. In `src/core/combat/resolver.ts`, `createCombatState` initializes each unit with a `1d20` roll (`initiativeGauge = initialRoll`, `initialInitiativeRoll = initialRoll`), runs `applyPreEncounterSetup(state)` (which may add `BATTLE_START` passive gauge bonuses like Tactical Vanguard `+25` without altering `initialInitiativeRoll`), and then runs `applyInitiativeGuardrail(state)` before logging `initialInitiativeRoll` to the Turn 0 combat log and floating `🎲 <roll>` badges.

Currently, `applyInitiativeGuardrail` has three flaws:
1. It selects the opposing unit by sorting purely on raw `initiativeGauge`, ignoring effective Speed (so a slow unit with a higher raw roll can be chosen over a faster unit that is actually closer to acting).
2. It computes `neededGauge = streakFinalGauge + 1 - ticks * speedOpp` with no upper bound, allowing values like `35`.
3. It assigns both `bestOpposing.initiativeGauge = neededGauge` and `bestOpposing.initialInitiativeRoll = neededGauge`, overwriting the d20 roll with an impossible value (`> 20`) and conflating any `BATTLE_START` passive gauge bonus into `initialInitiativeRoll`.

## Goals / Non-Goals

**Goals:**
- Guarantee that `applyInitiativeGuardrail` never sets any unit's `initialInitiativeRoll` above `20`.
- Choose the opposing unit that can break the opening streak with the smallest roll increase when accounting for effective Speed, or the unit that gets closest when no valid `<= 20` roll suffices.
- Preserve `BATTLE_START` passive gauge bonuses by applying the guardrail adjustment as a delta rather than overwriting `initiativeGauge`.

**Non-Goals:**
- No second-stage reduction of streaking faction rolls (kept out to avoid multi-unit edge cases and keep the guardrail simple).
- No changes to the CTB clock formula, tie-breaker rules, combat log formatting, or floating combat text UI.

## Decisions

### Decision 1: Candidate scoring accounts for Speed and `<= 20` cap
For each living opposing unit `cu`, let `speedOpp = getEffectiveSpeed(cu)` and `currentRoll = cu.initialInitiativeRoll ?? cu.initiativeGauge`. Using `ticks` and `streakFinalGauge` for `streakingCu = opening[limit]`:
- `neededGauge = streakFinalGauge + 1 - ticks * speedOpp`
- `neededDelta = Math.max(0, neededGauge - cu.initiativeGauge)`
- `maxAllowedDelta = Math.max(0, 20 - currentRoll)`
- `appliedDelta = Math.min(neededDelta, maxAllowedDelta)`
- `shortfall = Math.max(0, neededDelta - maxAllowedDelta)`

Candidates are sorted by:
1. Lowest `shortfall` first (so any unit that can actually break the streak within `<= 20` beats a unit that cannot).
2. Lowest `neededDelta` second (preferring the gentlest roll nudge among units that can break the streak).
3. Highest `cu.initiativeGauge` as a deterministic fallback tie-breaker.

*Alternative considered*: Sorting strictly by `neededDelta` without checking `shortfall` first. Rejected because a unit with roll `18` needing `+5` (capped at `+2`, failing to break the streak) would be picked over a unit with roll `10` needing `+8` (valid at `18`, breaking the streak).

### Decision 2: Delta-based mutation preserves `BATTLE_START` passives
Apply the adjustment to the selected `bestOpposing` unit as:
- `bestOpposing.initiativeGauge += appliedDelta`
- If `bestOpposing.initialInitiativeRoll !== undefined`: `bestOpposing.initialInitiativeRoll += appliedDelta`

*Alternative considered*: Leaving `initialInitiativeRoll` untouched and only boosting `initiativeGauge` uncapped. Rejected per user preference to keep the Turn 0 roll display and underlying opening gauge consistent, natural, and strictly within `1–20`.

### Decision 3: Accept unbreakable streaks when Speed gap exceeds `[1, 20]`
If `shortfall > 0` for all opposing candidates (e.g., an all-Quickstep Rogue squad at Speed `13–14` vs. a Speed `10` squad), the best candidate still gets capped at `20` and the faster faction is allowed to keep its opening streak.

*Alternative considered*: Adding a Stage 2 pass to subtract from streaking enemy units down to `1`, or reverting the cap-to-20 boost when unbreakable. Rejected in favor of minimal complexity ("cap at 20 and call it a day").

## Risks / Trade-offs

- **Fast-vs-slow alpha strikes can still occur** -> Intentional trade-off: honors Speed investment and avoids impossible `> 20` initiative rolls.
- **Exact-tie edge case (`streakFinalGauge` vs `streakFinalGauge + 1`)** -> Using `streakFinalGauge + 1` matches the existing formula and guarantees overtaking regardless of speed/ID tie-breakers, at most costing 1 extra point of delta (still safely capped at `20`).
