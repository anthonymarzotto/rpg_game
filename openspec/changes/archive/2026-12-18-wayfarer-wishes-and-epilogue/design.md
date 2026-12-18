# Design: Procedural Wayfarer Wishes & Falling Star's Favor Epilogue

## Context

See [proposal.md](proposal.md) for motivation and capability scope.

The current campaign layer (`src/core/campaign/`) already separates pure headless state transitions from React UI (`src/ui/camp/`):
- Recruits are generated deterministically via `generateProceduralRecruit` (`src/core/campaign/campaignFactory.ts`) -> `createRecruit` (`src/core/units/unitFactory.ts`), which is shared by starting squads, `recruitNovice` (`src/core/campaign/transitions.ts`), and `draftRivalCompanies` / AI Camp recruiting (`src/core/campaign/rivalCompany.ts`).
- `finalizeCampaignRound` (`src/core/campaign/transitions.ts`) evaluates Conjunction closure via `evaluateConjunctionEnd` (`src/core/campaign/conjunction.ts`) and freezes `CampaignState` with `conjunctionResult`.
- `ConjunctionSummaryView.tsx` already reserves `data-testid="conjunction-epilogue-slot"` inside the champion banner, and `src/App.tsx` routes concluded saves straight to `CONJUNCTION_SUMMARY`.
- `src/core/lore/codexLoader.ts` imports `docs/lore/**/*.md` via Vite `import.meta.glob`, so edits to `docs/lore/cosmology/grand_conjunction.md` and `docs/lore/cosmology/cosmic_sprites.md` flow directly into the in-game Astral Codex.

## Goals / Non-Goals

**Goals:**
- Provide a clean, zero-dependency static `MortalRegion` catalog and curated offline wish corpus whose TypeScript contracts (`source: 'corpus' | 'legacy' | 'byok'`, `regionId`, `title`, `worldMark`) plug cleanly into deferred `2D.5` (progressive 3-stage reveals), `2E.3` (per-slot World Chronicle, `seenWishIds`, Legacy Wishes), and `2E.12` (BYOK Narrative AI) without schema rewrites.
- Keep wish generation 100% deterministic (seeded PRNG), purely narrative (zero mechanical/stat bias), and rename-safe.
- Give the player genuine agency on a `#1` win via Sprite-guided Wish selection with immediate auto-save, while keeping Rival Company wishes unrevealed until a Rival wins `#1`.

**Non-Goals:**
- 3-stage progressive wish unlocks, reveal toasts, or combat telemetry hooks (`UnitRunTelemetry` / `adjacentTurnCounts` / `behavioralTags`) — deferred to `2D.1` and `2D.5`.
- Cross-Conjunction per-slot `worldChronicle`, `seenWishIds`, Legacy Wish ancestor injection, or Starfall Timeline / Mortal Realm Ledger UI — deferred to `2E.3`.
- Optional BYOK LLM generation or Settings modal — deferred to `2E.12`.
- Welcome Novice popup dialog (`I.7`), Camp `HeroCard` stat/wish redesign (`UX.27`), or the animated mouse-tracking Lantern-Lighting Vignette (`I.10`).

## Decisions

### 1. 8 Additive Lore-Aligned `MortalRegion`s (`src/data/regions.ts`)
- **Decision**: Define 8 iconic Mortal Regions derived directly from existing Firmament lore and `src/data/names.ts`:
  - `millfield` (*Millfield* — valley, orchard, agricultural)
  - `riverbend` (*Riverbend* — river, crossing, market)
  - `oakhaven` (*Oakhaven* — woodland, scholar, craft)
  - `tidewater` (*Tidewater* — coastal, harbor, seafaring)
  - `suncrest` (*Suncrest* — highland, ridge, watch)
  - `silverleaf` (*Silverleaf* — woodland, herbal, glade)
  - `cedar-crest` (*Cedar Crest* — highland, academy, timber)
  - `highland` (*Highland* — mountain, forge, artisan)
- **Data Shape**: `MortalRegion { id, name, baseSummary, tags }`.
- **Rationale**: 8 cohesive provinces are small enough that players recognize them across runs (and future `2E.3` Mortal Realm Ledgers accumulate visible history rather than staying sparse), yet broad enough for 4 competing companies. Adding regions later is strictly additive and never invalidates saves.
- **Alternative Considered**: 18+ tiny throwaway village names. Rejected because it fragments long-term world-building and dilutes region recognition.

### 2. Curated Offline Corpus Over Compositional Mad-Libs (`src/data/wishes.ts`)
- **Decision**: Author a static, zero-dependency TypeScript corpus containing:
  - ~20 everyday mortal craft origins (`WAYFARER_ORIGINS`, each optionally tagged with compatible region tags so origins match geography—e.g. *Net-Mender* in `coastal`/`river`, *Orchard Tender* in `valley`/`woodland`).
  - `40` curated Wayfarer wishes (`WAYFARER_WISH_CORPUS`, ~5 per region) with `{ id, source: 'corpus', regionId, title, summary, epilogue, worldMark }`.
  - `15` curated collective Rival Company wishes (`RIVAL_WISH_CORPUS`, 5 per banner family: `crimson` Civic Watches/Freeblades, `teal` Craft Guilds/Wardens/Voyagers, `violet` Academies/Circles) with `{ id, source: 'corpus', colorFamily, title, summary, epilogue, worldMark }`.
- **Generalized `worldMark`**: Replaces rigid `landmarkAdded` with a warm 1-line chronicle imprint that supports physical landmarks, communal restorations, *and* personal blessings equally well.
- **Rationale**: Curated prose reads significantly warmer and avoids robotic Mad-Libs seams while staying lightweight (~15–20 KB) and expandable to 150–200+ wishes in future data-only passes.
- **Alternative Considered**: Runtime clause-stitching grammar (`Need + Stake + Aftermath`). Rejected in favor of curated templates for higher writing quality and direct alignment with the `2E.3` / `2E.12` corpus pipeline.

### 3. Lean Per-Entity Attachment & Rename-Safe Epilogue Rendering (`src/core/campaign/wishes.ts`)
- **Decision**:
  - On `Unit` (`src/core/types/unit.ts`): add optional `readonly background?: WayfarerBackground`, keeping `regionId` solely on `WayfarerWish` (no duplicate `regionId` on `WayfarerBackground`):
    ```ts
    export interface WayfarerWish {
      readonly id: string;
      readonly source: 'corpus' | 'legacy' | 'byok';
      readonly regionId: string;
      readonly title: string;
      readonly summary: string;
      readonly worldMark: string;
    }

    export interface WayfarerBackground {
      readonly origin: string;
      readonly wish: WayfarerWish;
    }
    ```
  - Player recruits created in `createCampaign` and `recruitNovice` receive a deterministic `WayfarerBackground` via `generateWayfarerBackground(rng, { usedWishIds, usedRegionIds })`, prioritizing unused wish IDs (and unused regions while available) across `campaign.roster`.
  - Trial Guardians (`pyramidEncounter.ts`) and Rival roster units (`draftRivalCompanies`, `runRivalCampPhase` where `factionOverride === null`) omit `background` (`undefined`), keeping save payloads compact.
  - On `RivalCompany` (`src/core/campaign/rivalCompany.ts`): add `readonly companyWish: RivalCompanyWish` (`{ id, source: 'corpus', colorFamily, regionId, title, summary, worldMark }`), mapped cleanly from each `RIVAL_COMPANY_CATALOG` entry's home `regionId` (`riverbend-watch -> riverbend`, `oakhaven-scholars -> oakhaven`, etc.).
  - **Rename-Safe Rendering**: Epilogue prose templates live in `src/data/wishes.ts` (keyed by `wish.id`) and are interpolated on the fly via `renderWayfarerWishEpilogue(unit, companyName)` using the hero's live `unit.name` (plus `{firstName}`, `{origin}`, `{regionName}`, `{companyName}`). If a wish ID is not found in the static corpus (e.g., future `byok` or custom fixture), fall back gracefully to `wish.summary` + `wish.worldMark`.
  - **Rival Epilogue Spotlight**: `resolveRivalEpilogue(rival)` picks the rival's highest-level roster unit (tiebroken by unit threat, then roster order) as `spotlightUnitName` and formats `{companyName}`, `{regionName}`, and `{championUnit}` with zero unresolved tokens.

### 4. Minimal Canonical Closure State, Derived Epilogue & Auto-Save
- **Decision**:
  - Following `2C.1`'s minimal-canonical-state convention, extend `ConjunctionResult` (`src/core/campaign/conjunction.ts`) with only **one** optional field:
    ```ts
    export interface ConjunctionResult {
      readonly concludedAtRound: number;
      readonly concludedAt: number;
      readonly reason: ConjunctionEndReason;
      readonly winnerCompanyId: string;
      readonly decidedByLot: boolean;
      readonly grantedWishUnitId?: string;
    }
    ```
  - **Pure Runtime Derivation (`resolveConjunctionEpilogue(campaign): ResolvedWishEpilogue | null`)**: Computes the display epilogue object (`recipientType`, `recipientId`, `recipientName`, `companyName`, `origin?`, `spotlightUnitName?`, `regionId`, `regionName`, `wishId`, `source`, `title`, `summary`, `epilogue`, `worldMark`) deterministically from the frozen `CampaignState`:
    - When `winnerCompanyId !== 'player'` (Rival `#1` win): resolves immediately from the winning `RivalCompany`'s `companyWish` + top veteran, with zero extra fields persisted on `ConjunctionResult`.
    - When `winnerCompanyId === 'player'` and `grantedWishUnitId` is `undefined`: returns `null` (signaling `ConjunctionSummaryView` to render the Wish Picker).
    - When `winnerCompanyId === 'player'` and `grantedWishUnitId` is set: looks up that unit in `campaign.roster` and renders their live name, origin, region name, title, summary, epilogue prose, and `worldMark` (with a deterministic fallback if a synthetic test fixture unit lacks `background`).
  - Add pure transition `grantFallingStarWish(state: CampaignState, unitId: string): CampaignState` in `src/core/campaign/transitions.ts` (or `conjunction.ts`):
    - Validates `state.conjunctionResult` exists, `winnerCompanyId === 'player'`, `grantedWishUnitId === undefined`, and `unitId` exists in `state.roster`.
    - Returns an immutable `CampaignState` with `conjunctionResult.grantedWishUnitId = unitId` and `updatedAt` refreshed.
  - **UI & Persistence Wiring**:
    - Pass `onGrantWish: (unitId: string) => void` into `ConjunctionSummaryView` from `src/App.tsx`.
    - `App.tsx` applies `grantFallingStarWish(campaignState, unitId)`, updates `campaignState`, and immediately invokes `commitCompletedRoundAutoSave(activeSlotId, nextCampaign, saveCampaignSlot, refreshSlots)` so the chosen `grantedWishUnitId` persists to IndexedDB.
    - Because `handleRoundResultsResolved` already auto-saves the concluded `CampaignState` before entering `ConjunctionSummaryView` and `resolveCampaignEntryView` routes any save with `conjunctionResult` straight back to `CONJUNCTION_SUMMARY`, clicking `Return to Title` (or refreshing the tab) before or after picking a Wish cleanly restores the exact summary state on reload.
    - Inside `ConjunctionSummaryView`:
      - When `isPlayerChampion && !epilogue`: render the **"Guide the Falling Star's Favor"** roster selector inside the champion banner (`conjunction-epilogue-slot`), allowing the player to click any Wayfarer card to select and click **"Guide the Falling Star's Favor"** to lock their choice. Disable `Begin New Conjunction` with a gentle helper note until bestowed; keep `Inspect Final Board` and `Return to Title` enabled.
      - Whenever `epilogue` is non-null (Player post-selection OR Rival `#1` win): render the **Falling Star's Favor Epilogue Card** displaying recipient identity (token/crest, name, origin/region or company/veteran), Chronicle title, epilogue prose, and the `worldMark` highlight strip.

### 5. Save Schema Bump (`SAVE_VERSION = 9 -> 10`) & Import Validation
- **Decision**: Bump `SAVE_VERSION` from `9` to `10` in `src/core/storage/types.ts`.
- **Rationale**: `CampaignState` now persists `Unit.background` (on player roster units), `RivalCompany.companyWish` (required on every drafted rival), and optional `ConjunctionResult.grantedWishUnitId` (populated after player wish selection). Following established repo policy (`2A`, `2B.3b`, `2C.1`), incompatible older saves (`<= 9`) are cleanly invalidated rather than migrated.
- **Validation Updates in `src/core/storage/exportImport.ts`**:
  - Add pure type guards (`isValidWayfarerBackground`, `isValidRivalCompanyWish`) exported from `src/core/campaign/wishes.ts` and called by `importCampaignJson`:
    - Every `roster` unit's `background` must be `undefined` or a valid `WayfarerBackground` with a non-empty `origin` and valid `wish` (`id`, `source`, `regionId`, `title`, `summary`, `worldMark`).
    - Every `rivalCompanies` entry must carry a valid `companyWish` (`id`, `source`, `colorFamily`, `regionId`, `title`, `summary`, `worldMark`).
    - If `conjunctionResult.grantedWishUnitId` is present, verify it is a non-empty string matching an existing unit ID in `campaign.roster` and `conjunctionResult.winnerCompanyId === 'player'`.
- **Storage Test Updates**:
  - Update `src/core/storage/exportImport.test.ts` and `src/core/storage/saveManager.test.ts` to expect `SAVE_VERSION = 10`, reject version `9` envelopes as incompatible, verify round-trip serialization of `Unit.background`, `RivalCompany.companyWish`, and `ConjunctionResult.grantedWishUnitId`, and reject malformed `companyWish`, `background`, and unknown/invalid `grantedWishUnitId` payloads.

### 6. Hero Progression Drawer Presentation (`HeroProgressionDrawer.tsx`)
- **Decision**: Render a compact, warm narrative strip inside `HeroProgressionDrawer` (under the header identity or top of the overview area) showing:
  - `{origin} of {regionName}` (e.g., `Orchard Tender of Millfield`)
  - `✦ {wish.title}` + `"{wish.summary}"`
- Omit the strip cleanly if `hero.background` is `undefined`. Do not alter `HeroCard` or `HeroMiniCard` (kept uncluttered for `UX.27`).

### 7. Firmament Lore Sync
- **Decision**: Update `docs/lore/cosmology/grand_conjunction.md` and `docs/lore/cosmology/cosmic_sprites.md` with a concise beat explaining that when a company claims the **Falling Star's Favor**, its **Cosmic Sprite** guides the descending starlight to the chosen companion's lantern/wish, which the Conjunction's heavens fulfill. Verify existing Astral Codex loader tests pass without regressions.

## Risks / Trade-offs

- **Risk**: Existing unit tests or fixtures constructing manual `RivalCompany` or `SaveEnvelope` mocks may fail validation after bumping `SAVE_VERSION` to `10` and requiring `companyWish` on rivals.
  -> **Mitigation**: Audit all tests constructing `RivalCompany` or `SaveEnvelope` fixtures (`exportImport.test.ts`, `saveManager.test.ts`, `ConjunctionSummaryView.test.tsx`, `LivingPyramidView.test.tsx`, `transitions.test.ts`, `App.test.tsx`) and update them alongside `SAVE_VERSION = 10`.
- **Risk**: Long rosters (e.g., 10+ player recruits) could make the Wish Picker on `ConjunctionSummaryView` tall.
  -> **Mitigation**: Style the Wish Picker as a compact responsive 2-column grid with max-height internal scroll so the summary screen remains scannable and the confirm CTA stays clearly visible.
- **Risk**: Template placeholder typos (`{name}`, `{regionName}`, `{championUnit}`) could leak raw braces into player-facing prose.
  -> **Mitigation**: Add an exhaustive Vitest corpus integrity test that formats every single Wayfarer wish and Rival wish entry and asserts zero `{` or `}` characters remain in rendered outputs and every `regionId` resolves in `MORTAL_REGIONS`.

## Migration Plan

- Bump `SAVE_VERSION` from `9` to `10`. Existing browser saves at version `9` or earlier are flagged as incompatible in `SaveSlotDrawer` with the standard clear-slot option (no automatic data migration).
- No backend or deployment pipeline changes required; static `npm run build` bundles `src/data/regions.ts`, `src/data/wishes.ts`, and updated `docs/lore/` markdown automatically.
