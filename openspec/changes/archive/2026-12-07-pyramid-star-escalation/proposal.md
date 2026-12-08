# Proposal

## Why

Phase `2A.1`–`2A.3` delivered the 100-triangle Living Pyramid board, interactive full-page UI, and class-themed encounters, but victory reconciliation still stops at `1★` Kindled without escalating tiles to `2★` Radiant or permanently locking `3★` Ascendant Sanctuaries. In addition, playtesting surfaced a reachability friction point (**B.25**): winning and claiming a triangle (such as `Infiltrator`) did not open its touching neighbors (`Highwayman`, `Cat-Burglar`) unless a hero had already leveled into that class. Completing Phase `2A.4` closes the solo Living Pyramid board loop by unifying `0★ -> 1★ -> 2★ -> 3★` escalation, difficulty scaling, permanent `3★` lockout, and company-cleared territory expansion ahead of Phase `2B` Rival Companies.

## What Changes

- **Global Escalating Star Ranks (`0★ -> 1★ -> 2★ -> 3★`) & Complete `3★` Lockout**:
  - Replace the `1★`-only claim stub (`recordFirstStarClaim`) with a general `recordStarClaim` transition that appends `{ starRank: currentRank + 1, ownerId, round }` on victory (covering `0★ -> 1★`, `1★ -> 2★`, and `2★ -> 3★` atomically for both player and future rival companies) and clears `stagedTriangleId`.
  - Reaching `3★` (Ascendant Sanctuary) permanently locks the triangle against further claims and staging for the remainder of the Conjunction.
  - Defeats add no claim and leave the staged triangle intact at the same challenge Star Rank for retry or re-staging.
- **Company-Cleared Territory Reachability (Promotes `2E.8`, Fixes `B.25`)**:
  - Extend the strictly additive company frontier calculation so a company's open frontier is the union of:
    1. Permanent Novice corners (`warrior`, `thief`, `wizard`),
    2. Roster-unlocked constellation classes and their physical shared-edge neighbors, and
    3. Triangles the company has ever cleared (`hasCompanyClearedTile(tile, ownerId)`) and their physical shared-edge neighbors.
  - Because `hasCompanyClearedTile` checks historical clears rather than transient current ownership, reachability remains strictly additive even once Phase `2B` rivals flip tiles.
- **Star-Rank Encounter Difficulty Escalation (No Synthetic XP Multiplier)**:
  - Parameterize `generatePyramidEncounter` with `challengeStarRank` (`1 | 2 | 3`, derived as `currentStarRank + 1` when staging).
  - Scale enemy threat budgets on top of the stage baseline (`stageBudget + hostileBonus`): `1★` at `1.00x`, `2★` Radiant at `1.15x` (`+15%`, rounded to `5`-pt steps), and `3★` Ascendant at `1.30x` (`+30%`, rounded to `5`-pt steps), paired with stronger elite/higher-tier drafting bias in `assemblePyramidEnemySquad` so higher Star Ranks field tougher champions rather than extra Novice filler.
  - Attach optional `pyramidContext: { triangleId, starRank }` to `EncounterDefinition` so downstream UI and future `3★` multi-hex boss encounters can hook cleanly into Star Rank context without breaking standalone sandbox encounters or existing saves.
  - Keep existing usage-based Harvest XP (`100%` Victory / `50%` Defeat) unchanged—tougher bouts naturally generate more combat XP, while the explicit strategic payoff for `2★` / `3★` wins belongs to Phase `2B.3` League Points.
- **Living Pyramid & Camp Hub UI Signals**:
  - Add a `3★ Locked` counter to the Living Pyramid board summary bar (and a `100 / 100` all-sanctuaries-locked state).
  - Upgrade the Node Inspector to show full chronological `1★ -> 2★ -> 3★` claim history, next-challenge Star Rank & threat escalation preview (`+15%` / `+30%`, plus `Locks Sanctuary` on `3★`), target Star Rank on the staging CTA button, and updated Beyond Reach guidance (*"Unlock or claim adjacent: ..."*).
  - Surface the staged challenge Star Rank (`1★ Kindled`, `2★ Radiant`, `3★ Ascendant`) on the Living Pyramid Staged Recon card and Camp Hub's Campfire recon hover popover.
- **Version Bump (Semantic Versioning)**:
  - **Target Version**: `0.34.0` (`minor` bump from `0.33.0`).
  - **Rationale**: Adds new user-facing gameplay progression mechanics (escalating `1★ -> 2★ -> 3★` encounters, permanent `3★` Ascendant Sanctuary lockout, and territory-based map reachability) in a fully backward-compatible save format (`PyramidTileState.claims` already stores `1..3` claim histories and `EncounterDefinition.pyramidContext` is optional).

## Capabilities

### New Capabilities
- *(None — all behavioral changes extend existing Living Pyramid and Campaign specifications.)*

### Modified Capabilities
- `living-pyramid-board`: Expand company reachability to include company-cleared triangles and their touching neighbors (`hasCompanyClearedTile`), pass `challengeStarRank` (`currentStarRank + 1`) during staging, and replace `1★`-only claim recording with full `0★ -> 1★ -> 2★ -> 3★` escalating claims and permanent `3★` Ascendant Sanctuary lockout.
- `pyramid-themed-encounters`: Scale Living Pyramid enemy threat budgets (`1.00x` / `1.15x` / `1.30x`, rounded to `5`-pt steps) and elite-tier squad weighting by `challengeStarRank`, and attach optional `pyramidContext` metadata to generated encounters.
- `living-pyramid-view`: Display `3★` Locked count in the summary bar, chronological claim history and next-challenge Star Rank/threat previews in the Node Inspector, updated Beyond Reach unlock-or-claim guidance, and target Star Rank badges on staging actions and Staged Recon.
- `campaign-progression`: Update victory reconciliation to record escalating `1★ -> 2★ -> 3★` Star Rank claims on `pyramidBoard` while retaining unchanged `100%` usage-based Harvest XP on victory.
- `camp-hub`: Display the staged challenge Star Rank (`1★ Kindled`, `2★ Radiant`, `3★ Ascendant`) in the Campfire floating Staged Recon popover.

## Impact

- **Core Campaign & Combat Types**:
  - `src/core/campaign/pyramidBoard.ts` (reachability with `board` + `ownerId`, `getNextChallengeStarRank`, `recordStarClaim`, board summary helpers)
  - `src/core/campaign/pyramidEncounter.ts` (`challengeStarRank` threat multiplier, elite-tier weighting bias, `pyramidContext` attachment)
  - `src/core/campaign/transitions.ts` (`stagePyramidTriangle` deriving `challengeStarRank`, `resolveCampaignVictory` recording escalating claims)
  - `src/core/combat/encounter.ts` (optional `pyramidContext` on `EncounterDefinition`)
- **UI Layer**:
  - `src/ui/camp/LivingPyramidView.tsx` & `LivingPyramidView.css`
  - `src/ui/camp/CampHub.tsx` & `CampHub.css`
- **Persistence Compatibility**: No `SAVE_VERSION` bump required; existing `SAVE_VERSION = 5` campaigns load cleanly and immediately gain `2★`/`3★` escalation and company-cleared reachability.
- **Tests & Docs**: Unit and component tests across `pyramidBoard.test.ts`, `pyramidEncounter.test.ts`, `transitions.test.ts`, `LivingPyramidView.test.tsx`, `CampHub.test.tsx`, plus `CHANGELOG.md`, `package.json`, `docs/plans/ACTIVE.md`, and `docs/plans/LIVING_PYRAMID_PLAN.md`.
