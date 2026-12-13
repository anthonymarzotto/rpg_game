# Spec Delta

## MODIFIED Requirements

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
