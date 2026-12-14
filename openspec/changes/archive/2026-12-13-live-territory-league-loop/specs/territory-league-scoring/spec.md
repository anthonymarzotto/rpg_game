# Spec Delta

## ADDED Requirements

### Requirement: Live Campaign Face-Off Resolution and Real Combat XP Handoff
The system SHALL resolve live Player-vs-Rival Face-Off bouts symmetrically, awarding the staged triangle claim (`currentStarRank + 1`), additive Star-Rank League Points (`1/2/3`), and a Head-to-Head win to whichever company wins, and passing the opposing rival's real `'ENEMY'` in-battle XP (`100%` on rival win, `50%` floored on rival loss) into its next AI Camp Phase.

#### Scenario: Player wins a live 2★ Rival Face-Off
- **WHEN** the player stages an open `1★` triangle bearing `'rival-1'`'s Intent Banner and defeats `'rival-1'` in live combat
- **THEN** the triangle appends a `2★` claim for `'player'`, `'player'` gains `2` League Points and a Head-to-Head win over `'rival-1'`
- **AND** `'rival-1'` earns `0` League Points, logs `+1` defeat, and advances its AI Camp Phase for the next round using `50%` (floored) of its real `'ENEMY'` in-battle XP pool

#### Scenario: Player loses a live 3★ Rival Face-Off
- **WHEN** the player stages an open `2★` triangle bearing `'rival-2'`'s Intent Banner and loses to `'rival-2'` in live combat
- **THEN** `'rival-2'` appends a `3★` claim locking the triangle permanently as an Ascendant Sanctuary, gains `3` League Points, `+1` victory, and a Head-to-Head win over `'player'`
- **AND** `'player'` earns `0` League Points while `'rival-2'` advances its AI Camp Phase using `100%` of its real `'ENEMY'` in-battle XP pool

### Requirement: Campaign League Standings Projection
The system SHALL compute live 4-company Campaign League Standings (`'player'` plus all 3 active Rival Companies) from the campaign's `leaguePoints`, `rivalCompanies`, `pyramidBoard`, `h2hLedger`, and persisted `previousRankByCompanyId`, returning deterministic ranks, Claims Won breakdowns, territory counts, and rank movement indicators.

#### Scenario: Projecting 4-company standings with persisted rank movement
- **WHEN** a campaign queries its League Standings after Round 3 with `previousRankByCompanyId` recording `'player'` at `#3` and `'rival-1'` at `#1`
- **THEN** the returned 4-entry standings include `'player'` and all 3 rivals sorted by LP and tiebreakers with accurate `▲ / ▼ / —` rank movement values relative to Round 2
