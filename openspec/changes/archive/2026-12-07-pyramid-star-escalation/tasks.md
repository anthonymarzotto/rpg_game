# Tasks

## 1. Core Board Escalation, Lockout & Company-Cleared Reachability

- [x] 1.1 Add `getNextChallengeStarRank`, `getPyramidBoardStats`, and `recordStarClaim` (replacing `recordFirstStarClaim`) in `src/core/campaign/pyramidBoard.ts` so victories escalate `0★ -> 1★ -> 2★ -> 3★` atomically for any `ownerId`, permanently lock `3★` Ascendant Sanctuaries against 4th claims, and clear `stagedTriangleId`; verify with unit tests in `src/core/campaign/pyramidBoard.test.ts` covering `0★ -> 1★ -> 2★ -> 3★` escalation, rival flip + upgrade, and `3★` lockout immutability.
- [x] 1.2 Extend `getCompanyFrontier`, `getReachableTriangles`, and `isTriangleReachable` in `src/core/campaign/pyramidBoard.ts` with strictly additive Company-Cleared Adjacency (`hasCompanyClearedTile(tile, ownerId)` defaulting to `'player'`) so claiming any triangle opens its touching edge-neighbors for that company even without unlocking its class; verify in `src/core/campaign/pyramidBoard.test.ts` that claiming `infiltrator` opens `highwayman` and `cat-burglar` (fixing `B.25`), that rival flips never shrink the original clearer's frontier, and that other companies do not inherit reach from rivals' clears.

## 2. Star-Rank Encounter Scaling & Campaign Transitions

- [x] 2.1 Add optional `pyramidContext?: { readonly triangleId: string; readonly starRank: 1 | 2 | 3 }` to `EncounterDefinition` in `src/core/combat/encounter.ts`, implement `getPyramidStarThreatBudget` (`1.00x` / `1.15x` / `1.30x` rounded to `5`-pt steps) and `challengeStarRank` elite-tier weighting bias in `src/core/campaign/pyramidEncounter.ts`, and populate `pyramidContext` on generated encounters; verify with unit tests in `src/core/campaign/pyramidEncounter.test.ts` asserting exact scaled budgets, strict discipline purity across `1★`–`3★`, higher average threat/tier at `3★` vs `1★`, and `1★` determinism stability.
- [x] 2.2 Update `stagePyramidTriangle` and `resolveCampaignVictory` in `src/core/campaign/transitions.ts` to derive `challengeStarRank` via `getNextChallengeStarRank`, pass it into `generatePyramidEncounter`, and record escalating claims via `recordStarClaim` (keeping `100%` usage-based `partyXpPool` unchanged on victory and preserving staged state on defeat); verify with unit and integration tests in `src/core/campaign/transitions.test.ts` and `src/core/campaign/campaignIntegration.test.ts` walking a triangle from `0★` through `3★` lockout and rejecting re-staging once locked.

## 3. Living Pyramid View & Camp Hub UI Signals

- [x] 3.1 Update `src/ui/camp/LivingPyramidView.tsx` and `src/ui/camp/LivingPyramidView.css` to display the `3★` Locked count (and `100 / 100` all-sanctuaries-locked status) in the summary bar, chronological `1★ -> 2★ -> 3★` claim history and next-challenge Star Rank/threat escalation preview in the Node Inspector, updated Beyond Reach `"Unlock or claim adjacent: ..."` guidance, target Star Rank labels on the staging button, and target Star Rank badges in the Staged Recon card; verify with component tests in `src/ui/camp/LivingPyramidView.test.tsx`.
- [x] 3.2 Update `src/ui/camp/CampHub.tsx` and `src/ui/camp/CampHub.css` so the Campfire floating Staged Recon popover surfaces the staged challenge Star Rank (`1★ Kindled`, `2★ Radiant`, or `3★ Ascendant`, with graceful fallback for pre-`0.34.0` staged encounters lacking `pyramidContext`); verify with component tests in `src/ui/camp/CampHub.test.tsx`.

## 4. Release Notes, Version Bump & Full Verification

- [x] 4.1 Bump `package.json` version from `0.33.0` to `0.34.0`, add a strictly end-user facing `CHANGELOG.md` entry summarizing escalating `1★ -> 2★ -> 3★` Living Pyramid challenges, permanent `3★` Ascendant Sanctuary lockouts, and territory-based map expansion (no technical implementation details, file/script names, CSS rules, or internal task IDs), and mark `2A.4` and `B.25` completed in `docs/plans/ACTIVE.md` and `docs/plans/LIVING_PYRAMID_PLAN.md`; verify `package.json` version and `CHANGELOG.md` formatting.
- [x] 4.2 Run the full test suite (`cmd.exe /c npm test`) and production build (`cmd.exe /c npm run build`) and verify zero TypeScript, build, or test failures.
