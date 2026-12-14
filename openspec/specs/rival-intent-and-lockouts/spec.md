# Rival Intent and Lockouts Specification

## Purpose

Defines deterministic per-round AI Rival Company target selection on the Living Pyramid, emergent frontier scoring with tunable clash sensitivity, strict 1v1 (2-rival) Rival-vs-Rival triangle lockouts, and round-start intent refreshes.

## Requirements

### Requirement: Deterministic Per-Round Rival Intent Selection
The system SHALL deterministically select at most one open, reachable Living Pyramid triangle (`< 3★` within that company's frontier) for each active Rival Company at round start using the campaign's current seed and stage. Repeating intent planning with identical board state, rival companies, stage, and seed SHALL produce identical rival intent assignments.

#### Scenario: Planning intents deterministically on a new campaign
- **WHEN** per-round rival intents are planned twice for the same newly created campaign state, seed, and stage
- **THEN** both runs assign the exact same target triangle to each of the 3 Rival Companies
- **AND** every assigned target triangle belongs to that rival's open reachable frontier and has Star Rank below `3★`

#### Scenario: Rival company with no open reachable triangles
- **WHEN** every triangle inside a Rival Company's frontier is permanently locked at `3★` Ascendant Sanctuary (or already capped at 2 rival intents)
- **THEN** that Rival Company records no target (`null`) for the round without throwing an error

### Requirement: Emergent Frontier Scoring and Tunable Clash Sensitivity
The system SHALL score each Rival Company's eligible open triangles using natural strategic signals—discipline lean alignment, triangle tier depth, current Star Rank and flip/lock opportunity modulated by active squad maturity (`avgActiveLevel`) and net loss deficit (`defeats - victories` capped at `5`), roster style preference, and small seeded jitter—plus an optional tunable clash sensitivity bias defaulting to `0` (neutral) so Rival-vs-Rival clashes emerge naturally from competing priorities.

#### Scenario: Round 1 corner preference by discipline lean
- **WHEN** 3 newly drafted Rival Companies with distinct `FORCE`, `FINESSE`, and `FOCUS` leans plan intents on a fresh Round 1 board where only `warrior`, `thief`, and `wizard` are reachable
- **THEN** each rival scores its matching discipline corner highest (`warrior` for `FORCE`, `thief` for `FINESSE`, `wizard` for `FOCUS`), making Round 1 clashes possible under seeded variance while remaining unlikely by default

#### Scenario: Increasing clash sensitivity raises Rival-vs-Rival overlap
- **WHEN** rival intent planning is run across multiple seeds with a positive clash bias override compared against neutral (`0`) and negative overrides on boards with overlapping rival frontiers
- **THEN** positive clash bias increases the frequency of 2-rival overlaps on shared open triangles, while negative clash bias reduces overlap frequency

#### Scenario: Active squad maturity gates early-round 2★ and 3★ Guardian challenges
- **WHEN** an all-Novice active squad (`avgActiveLevel = 0`) evaluates a `0★` Dormant triangle against an otherwise identical `2★` Radiant triangle (next challenge `3★`)
- **THEN** the Novice squad scores the `0★` Dormant ground higher than the `2★ -> 3★` challenge
- **AND** once the squad matures (`avgActiveLevel >= 2`) with a non-losing record, it scores the `2★ -> 3★` Sanctuary lock higher than `0★` Dormant

#### Scenario: Net loss deficit shifts slumping rivals toward 1★ recovery bouts
- **WHEN** a veteran Rival Company carries a net losing record (`defeats > victories`, such as `2-7`)
- **THEN** its frontier scoring adds positive recovery weight to `0★ -> 1★` targets and reduces weight on `1★ -> 2★` and `2★ -> 3★` challenges proportional to `min(5, defeats - victories)`, steering it toward safer `1★` wins until it recovers toward `.500`

### Requirement: Strict 1v1 Rival-vs-Rival Lockout Cap
The system SHALL cap rival intent assignments at strictly 2 Rival Companies per triangle so no 3rd Rival Company targets an already-locked triangle. Any triangle targeted by 2 Rival Companies in the same round SHALL be derived as a Rival-vs-Rival Lockout (`Rival Bout: A vs. B`) preventing the player from staging that triangle for the round.

#### Scenario: Capping overlapping intents at two rivals per triangle
- **WHEN** two Rival Companies have already selected the same open triangle during round-start intent planning and a third Rival Company has at least one other open reachable triangle
- **THEN** the already-locked triangle is excluded from the third Rival Company's eligible candidates and the third rival selects a different open triangle

#### Scenario: Deriving a Rival-vs-Rival lockout from board intents
- **WHEN** `'rival-1'` and `'rival-2'` both hold active intents on `knight` while `'rival-3'` holds an active intent on `sorcerer`
- **THEN** `knight` is reported as a Rival-vs-Rival lockout between `'rival-1'` and `'rival-2'`
- **AND** `sorcerer` is reported as a single-rival intent for `'rival-3'` and is not locked out

### Requirement: Shared Global Round Clock Intent Refresh
The system SHALL initialize round-start rival intents when creating a new campaign and SHALL refresh rival intents deterministically for `Round N+1` after both campaign Victory and campaign Defeat, excluding any newly locked `3★` Ascendant Sanctuaries.

#### Scenario: Refreshing intents after campaign victory
- **WHEN** a campaign resolves a victorious bout advancing from Round 1 to Round 2
- **THEN** `pyramidBoard.rivalIntents` is refreshed deterministically for Round 2 against the updated board, post-camp rival rosters, and next seed, excluding any newly locked `3★` triangles

#### Scenario: Refreshing intents after campaign defeat
- **WHEN** a campaign resolves a defeat advancing from Round 1 to Round 2
- **THEN** `pyramidBoard.rivalIntents` is refreshed deterministically for Round 2 against the updated board, post-camp rival rosters, and next seed, excluding any newly locked `3★` triangles
