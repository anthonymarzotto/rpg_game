# Spec Delta

## MODIFIED Requirements

### Requirement: Stand and Deliver! Execution
The system SHALL provide a domain combat ability `Stand and Deliver!` costing 1 AP with range 1–2 that contests an enemy target using `Finesse` against `Resolve`, delaying the target's CTB initiative gauge by 20 ticks and applying `-2 Armor` for 2 turns on hit.

#### Scenario: Stand and deliver execution
- **WHEN** a unit executes `Stand and Deliver!` on an enemy unit at distance 1 or 2 and lands a Solid Hit or Critical Hit rolling Finesse against target Resolve
- **THEN** the action consumes 1 AP
- **THEN** the target's CTB initiative gauge is delayed by 20 ticks
- **THEN** the target receives an active stat modifier of `-2 Armor` lasting for 2 turns
