# Proposal

## Why

The anti-alpha-strike initiative guardrail in `applyInitiativeGuardrail` can currently boost a slower opposing unit's starting gauge above `20` (for example, to `35`) and overwrite `initialInitiativeRoll` with that uncapped value. This displays impossible `1d20` initiative rolls in the Turn 0 combat log and floating dice badges, and directly contradicts the `combat-initiative-rolling` spec's `1–20` roll invariant.

## What Changes

- Make the anti-alpha-strike initiative guardrail best-effort and bounded to valid `1d20` roll values (`<= 20`) instead of forcing uncapped gauge overrides.
- Select the opposing unit that can break the opening streak with the smallest roll boost (accounting for effective Speed rather than sorting purely by raw starting gauge), or the unit that gets closest when no valid `<= 20` roll can break the streak.
- Apply the capped boost as a delta to both `initialInitiativeRoll` and `initiativeGauge` so `BATTLE_START` passive gauge bonuses (such as Tactical Vanguard) are preserved and never conflated with the d20 roll.
- Update the `combat-initiative-rolling` specification to align the anti-alpha-strike guardrail requirement with the `1–20` roll bound.

## Capabilities

### New Capabilities
<!-- None -->

### Modified Capabilities
- `combat-initiative-rolling`: Relax the anti-alpha-strike guardrail requirement from an unbounded hard guarantee to a best-effort opposing-unit boost capped at a maximum `1d20` initiative roll of `20`, selecting the opposing unit needing the smallest boost based on effective Speed and preserving `BATTLE_START` passive gauge bonuses.

## Impact

- **Core Combat Engine**: `src/core/combat/resolver.ts` (`applyInitiativeGuardrail`)
- **Tests**: `src/core/combat/resolver.test.ts` (update/add coverage for Speed-aware candidate selection, the `<= 20` cap, unbreakable fast-vs-slow streaks, and `BATTLE_START` passive preservation)
- **Versioning**: Patch bump from `0.35.0` to `0.35.1` (`package.json` and `CHANGELOG.md`) — this is a backward-compatible bug fix (`B.24`) preventing out-of-range initiative rolls without introducing new features or breaking APIs.
