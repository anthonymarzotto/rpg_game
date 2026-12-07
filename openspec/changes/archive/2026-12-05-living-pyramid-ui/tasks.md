# Tasks: Living Pyramid Interactive Board View & Twin-View Camp Hub (2A.2)

## 1. Core Pyramid Staging & Basic 1★ Victory Claim Engine

- [x] 1.1 Add `derivePyramidEncounterSeed` and `recordFirstStarClaim` pure helpers to `src/core/campaign/pyramidBoard.ts`, and verify with unit tests in `src/core/campaign/pyramidBoard.test.ts` covering deterministic seed derivation across `(seed, stage, triangleId)`, `0★ -> 1★` claim appending, preserving existing `1★+` claims unchanged, and clearing `stagedTriangleId` to `null`.
- [x] 1.2 Add `stagePyramidTriangle(state, triangleId)` in `src/core/campaign/transitions.ts` (validating `isTriangleReachable`, setting `pyramidBoard.stagedTriangleId`, and generating `currentEncounter` deterministically via `derivePyramidEncounterSeed`), remove obsolete `regenerateCurrentStageEncounter`, update `createCampaign()` (`src/core/campaign/campaignFactory.ts`) and `resolveCampaignVictory()` (`src/core/campaign/transitions.ts`) for Explicit Pick (`stagedTriangleId: null`, `currentEncounter: undefined`) plus basic `1★` victory claim recording, and verify `resolveCampaignDefeat()` preserves `stagedTriangleId`, `currentEncounter`, and claims; update and run Vitest tests in `campaignFactory.test.ts`, `transitions.test.ts`, and `campaignIntegration.test.ts`.

## 2. Living Pyramid SVG & Full-Page View Component

- [x] 2.1 Implement `src/ui/pyramid/LivingPyramidSvg.tsx` and `src/ui/pyramid/LivingPyramidSvg.css` reusing `STAR_POINTS` geometry to render all 100 constellation triangles with visual states for Beyond Reach, Open (`0★`), Company-Unlocked indicator, `1★` Kindled, `2★` Radiant, `3★` Ascendant Sanctuary (Locked), Staged target highlight, and Pinned border, keeping hover interactions isolated without nested `backdrop-filter`; verify all 100 tiles and visual state markers render cleanly in unit tests.
- [x] 2.2 Implement `src/ui/camp/LivingPyramidView.tsx` and `src/ui/camp/LivingPyramidView.css` with board summary bar (`X / 100` kindled, open reachable count), hover-preview and click-to-pin Node Inspector (class name, tier, Force/Finesse/Focus recipe, Star Rank / claim summary, reachability status listing touching neighbor classes when Beyond Reach, `✦ Stage Trial Ground` button with no double-click shortcut and no First-Clear status/bonus), and Staged Recon sidebar (detected hostile token cards and enemy threat budget when staged, no filler text when unstaged); add and pass unit tests in `src/ui/camp/LivingPyramidView.test.tsx`.

## 3. Twin-View Camp Hub, Persistent Header Embarkation & Cleanup

- [x] 3.1 Refactor `src/ui/camp/CampHub.tsx` and `src/ui/camp/CampHub.css` into a full-page twin view (`Campfire` | `Living Pyramid`) with the switcher, clickable staged-target indicator pill, and budget/staging-gated `✦ ENTER BOUT` action in the persistent Camp Hub header; expand `Campfire` (`NexusHearth`, `ActiveSquadDock`, `ReserveBarracksTray`) to full width, unmount `NexusHearth` on the `Living Pyramid` view, and remove `src/ui/camp/ExpeditionWarRoom.tsx`, `ExpeditionWarRoom.css`, and `ExpeditionWarRoom.test.tsx`; update and pass `src/ui/camp/CampHub.test.tsx`.
- [x] 3.2 Update `handleDeploySquad` in `src/App.tsx` to require both `campaignState.pyramidBoard.stagedTriangleId` and `campaignState.currentEncounter` alongside active squad count and stage budget checks, and verify `src/App.test.tsx` passes cleanly.

## 4. Release Metadata, Documentation & Full Verification

- [x] 4.1 Update `docs/plans/ACTIVE.md` (reflecting the full-page Living Pyramid view description for 2A.2), bump `package.json` version from `0.31.0` to `0.32.0`, and add a strictly end-user-facing `0.32.0` entry to `CHANGELOG.md` describing the new Living Pyramid board view, full-width Campfire layout, persistent header bout embarkation, explicit trial ground selection, and first-star territory kindling without technical/internal references; verify `CHANGELOG.md` formatting and version parity.
- [x] 4.2 Run the full test suite (`cmd.exe /c npm test`) and production build (`cmd.exe /c npm run build`) and verify zero TypeScript, lint, test, or bundle errors.
