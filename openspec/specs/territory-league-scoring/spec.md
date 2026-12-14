# Territory League Scoring Specification

## Purpose

Defines pure headless Territory League scoring (`1★/2★/3★` additive League Points, Claims Won tallies, Head-to-Head win/loss ledgers, and tiebroken Standings with rank movement), equal-cap Rival Face-Off and Rival-vs-Rival encounter assembly, and deterministic headless tactical bout resolution for off-screen rival rounds.

## Requirements

### Requirement: Strictly Additive Star-Rank League Points
The system SHALL award strictly additive League Points on victorious Living Pyramid bouts based solely on the Star Rank won (`1★` = `1` pt, `2★` = `2` pts, `3★` = `3` pts), with zero Face-Off bonus and zero points awarded or deducted on defeat. Previously earned League Points SHALL remain intact if a claimed triangle is later flipped by another company.

#### Scenario: Awarding Star-Rank League Points across tiers and bout types
- **WHEN** a company wins a `1★`, `2★`, or `3★` bout on any Living Pyramid triangle (whether Tier 1 or Tier 9, and whether against Trial Guardians or a Rival Company)
- **THEN** the winning company earns exactly `1`, `2`, or `3` League Points respectively
- **AND** no extra Face-Off League Point bonus is added

#### Scenario: Preserving earned League Points when flipped or defeated
- **WHEN** a company that previously earned `1` LP on a `1★` triangle loses a subsequent bout or has that triangle flipped to `2★` by a rival
- **THEN** the company's League Points are never deducted (`0` LP earned on defeat)
- **AND** the flipping rival earns `2` LP for the `2★` claim

### Requirement: Claims Won Tally and Head-to-Head Ledger
The system SHALL derive per-company Claims Won counts (`1★`, `2★`, and `3★` claims earned across all triangle histories, satisfying `1*(1★) + 2*(2★) + 3*(3★) === LP`) alongside currently controlled tile counts, and SHALL maintain a symmetric Head-to-Head (`H2H`) win/loss ledger recording every head-to-head bout between any two companies.

#### Scenario: Computing Claims Won versus currently owned tiles after a flip
- **WHEN** Company A claims `warrior` at `1★` and Company B later flips `warrior` at `2★` and locks `thief` at `3★`
- **THEN** Company A reports Claims Won `{ star1: 1, star2: 0, star3: 0 }` (`1` LP) and `0` currently owned tiles
- **AND** Company B reports Claims Won `{ star1: 0, star2: 1, star3: 1 }` (`5` LP) and `2` currently owned tiles

#### Scenario: Recording symmetric Head-to-Head results
- **WHEN** a head-to-head bout resolves with `'rival-1'` defeating `'rival-2'`
- **THEN** the Head-to-Head ledger records `1` win and `0` losses for `'rival-1'` versus `'rival-2'`
- **AND** records `0` wins and `1` loss for `'rival-2'` versus `'rival-1'`

### Requirement: League Standings Ranking, Tiebreakers, and Movement
The system SHALL compute deterministic 4-company League Standings ordered by League Points descending, breaking ties sequentially by Head-to-Head wins among tied companies, total Head-to-Head wins, locked `3★` Sanctuaries, owned tiles, and a mandatory deterministic seeded Starlight Lot resolving any 2-, 3-, or 4-way tie cleanly without index bias. Each entry SHALL report rank movement (`up`, `down`, or `same`) and rank delta when prior-round ranks are supplied.

#### Scenario: Breaking a League Points tie via Head-to-Head wins
- **WHEN** `'player'` and `'rival-1'` are both tied at `6` League Points, and `'player'` holds a `1-0` Head-to-Head record against `'rival-1'`
- **THEN** `'player'` ranks ahead of `'rival-1'` in the computed League Standings

#### Scenario: Breaking a multi-company 5-criterion tie via deterministic Starlight Lot
- **WHEN** 2, 3, or all 4 companies are dead-tied across League Points, tied-group H2H wins, total H2H wins, locked `3★` Sanctuaries, and owned tiles for a given `tiebreakSeed`
- **THEN** their full relative ranking is resolved deterministically by hashing `tiebreakSeed` with each company ID rather than favoring `'player'` by input index
- **AND** repeating the calculation with the same `tiebreakSeed` produces the exact same order while varying `tiebreakSeed` can award `#1` to any of the tied companies

#### Scenario: Reporting rank movement arrows from prior standings
- **WHEN** `'rival-1'` ranked `#2` after Round 3 and ranks `#1` after Round 4 while `'player'` moves from `#1` to `#2` and `'rival-2'` remains `#3`
- **THEN** `'rival-1'` reports movement `'up'` (`+1`), `'player'` reports movement `'down'` (`-1`), and `'rival-2'` reports movement `'same'` (`0`)

### Requirement: Equal-Cap Rival Face-Off and Rival-vs-Rival Encounter Assembly
The system SHALL assemble deterministic Living Pyramid encounters for head-to-head company bouts—both Player-vs-Rival Face-Offs and Rival-vs-Rival lockouts—deploying each company's actual active squad units as-is onto a deterministically generated triangle arena and biome, tagging `pyramidContext` with `triangleId`, `starRank`, and opposing rival identity metadata when applicable.

#### Scenario: Assembling a Player-vs-Rival Face-Off encounter
- **WHEN** a Face-Off encounter is assembled for `'player'` against `'rival-1'` on `knight` at `2★` for a given stage and seed
- **THEN** the encounter places `'player'`'s active squad as `'PLAYER'` and `'rival-1'`'s exact `activeSquadIds` roster as `'ENEMY'` on a deterministic arena without adding synthetic Star-Rank threat units
- **AND** `pyramidContext` records `{ triangleId: 'knight', starRank: 2, rivalCompanyId: 'rival-1', rivalCompanyName: <rival-1 name> }`

#### Scenario: Assembling a Rival-vs-Rival lockout encounter
- **WHEN** a Rival-vs-Rival encounter is assembled for `'rival-1'` versus `'rival-2'` on `wizard` at `1★`
- **THEN** `'rival-1'`'s active squad deploys as Side A (`'PLAYER'`) and `'rival-2'`'s active squad deploys as Side B (`'ENEMY'`) on a deterministic arena and both sides validate cleanly into a playable `CombatState`

### Requirement: Deterministic Headless Tactical Bout Resolution
The system SHALL provide a pure headless tactical bout simulator that executes an encounter to completion using the existing combat AI and a seeded dice roller, returning the winning side, both sides' real usage-based `inBattleXp` pools, turns elapsed, and wall-clock execution duration in milliseconds. If a bout reaches the configured turn cap without a wipe, the system SHALL apply a deterministic tiebreaker (higher surviving HP ratio, then surviving unit count, then seeded tiebreak).

#### Scenario: Reproducible headless bout outcome and per-side XP extraction
- **WHEN** the same Living Pyramid encounter is simulated twice with an identical seed
- **THEN** both runs produce the exact same winning side, turn count, and usage-based Harvest XP pools for both `'PLAYER'` and `'ENEMY'` sides

#### Scenario: Resolving a turn-capped stalemate deterministically
- **WHEN** a headless bout reaches `maxTurns` while both sides still have surviving combatants
- **THEN** the simulator terminates cleanly without hanging and awards victory deterministically by higher surviving HP percentage (falling back to surviving unit count and seeded tiebreak)

### Requirement: Off-Screen Rival Bout Resolution and AI Camp Growth
The system SHALL resolve each non-player round bout—both uncontested Rival-vs-Guardian bouts (at `currentStarRank + 1`) and locked Rival-vs-Rival bouts—via headless tactical simulation, updating board claims (`+1★` on victory, locked at `3★`), additive League Points, win/loss and Head-to-Head records, and running each participating rival's AI Camp Phase for the next round using `100%` of their real in-battle XP on victory or `50%` (floored) on defeat.

#### Scenario: Uncontested rival wins or loses against Trial Guardians
- **WHEN** an uncontested rival targets an open `1★` triangle and wins its headless bout against `2★` Trial Guardians
- **THEN** the triangle appends a `2★` claim for that rival, the rival gains `2` League Points and `+1` victory, and runs its AI Camp Phase for `stage + 1` with `100%` of its real in-battle XP
- **AND** if the rival loses against the Guardians, the triangle claims remain unchanged, the rival gains `0` League Points and `+1` defeat, and runs its AI Camp Phase with `50%` of its real in-battle XP

#### Scenario: Locked Rival-vs-Rival bout resolves with symmetric stakes
- **WHEN** `'rival-1'` and `'rival-2'` clash on a locked `2★` triangle and `'rival-2'` wins the headless bout
- **THEN** `'rival-2'` claims the triangle at `3★` (permanently locking it as an Ascendant Sanctuary), earns `3` League Points, logs `+1` victory and a Head-to-Head win over `'rival-1'`, and advances in AI Camp with `100%` of its real in-battle XP
- **AND** `'rival-1'` earns `0` League Points, logs `+1` defeat and a Head-to-Head loss to `'rival-2'`, and advances in AI Camp with `50%` of its real in-battle XP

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
