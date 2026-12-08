# Tasks

## 1. Initiative Guardrail Fix & Unit Tests

- [x] 1.1 Update `applyInitiativeGuardrail` in `src/core/combat/resolver.ts` to score opposing candidates by `shortfall` (within the `<= 20` roll cap) then `neededDelta` (accounting for effective Speed), and apply the capped `appliedDelta` to both `initiativeGauge` and `initialInitiativeRoll` without clobbering `BATTLE_START` passive gauge bonuses; verify existing initiative tests pass via `npx vitest run src/core/combat/resolver.test.ts`
- [x] 1.2 Add unit tests in `src/core/combat/resolver.test.ts` covering: (a) mixed-speed 3v3 matching the B.24 bout where the faster opposing unit is selected for a smaller valid boost (`<= 20`) instead of a slower unit needing `> 20`, (b) an unbreakable fast-vs-slow 3v3 where the boosted opposing roll is capped at `20` and all reported `initialInitiativeRoll` values stay within `1–20`, and (c) preserving a `BATTLE_START` passive gauge bonus while keeping `initialInitiativeRoll <= 20`; verify all tests pass via `npx vitest run src/core/combat/resolver.test.ts`

## 2. Release Notes, Version Bump & Verification

- [x] 2.1 Bump `version` in `package.json` from `0.35.0` to `0.35.1` and add a strictly end-user-facing `0.35.1` entry to `CHANGELOG.md` describing the initiative roll cap fix in plain gameplay terms; verify `package.json` and `CHANGELOG.md` reflect `0.35.1`
- [x] 2.2 Run the full test suite (`npm test`) and production build (`npm run build`) and verify both complete with zero errors
