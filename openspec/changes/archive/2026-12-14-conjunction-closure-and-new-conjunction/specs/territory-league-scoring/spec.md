# Spec Delta

## MODIFIED Requirements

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
