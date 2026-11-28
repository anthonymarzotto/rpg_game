## MODIFIED Requirements

### Requirement: Dragon Dive Execution
The system SHALL provide a signature combat ability `Dragon Dive` costing 2 AP with range 2–3 hexes that vaults over intervening units, obstacles, and cliffs, landing adjacent to the target (prioritizing the far hex in the target's rear arc, with fallback to the near hex along the trajectory), dealing primary physical damage and emitting a secondary kinetic shockwave that follows standard AoE friendly-fire rules (striking all adjacent living units except the actor, unless an explicit friendly AoE exclusion modifier such as `Exclusion Matrix` applies).

#### Scenario: Successful Dragon Dive vault to far hex
- **WHEN** a unit executes `Dragon Dive` targeting an enemy at distance 2 or 3 hexes where the hex directly behind the enemy along the approach line is unoccupied and walkable
- **THEN** the action costs 2 AP
- **THEN** the actor leaps through the air ignoring intervening obstacles and units to occupy the far hex in the target's rear arc
- **THEN** the actor faces the target
- **THEN** an attack roll is resolved against the target's Evasion attribute
- **THEN** on a solid hit or critical hit, the attack deals `1d6 + Force` physical damage
- **THEN** all living units (hostile or friendly, excluding the actor and primary target) occupying hexes adjacent to the landing hex contest the attack roll and take `1d4` physical shockwave splash damage unless friendly AoE exclusion applies

#### Scenario: Dragon Dive shockwave hits friendly unit adjacent to landing hex
- **WHEN** a Dragoon without friendly AoE exclusion executes `Dragon Dive` and an allied unit occupies a hex adjacent to the landing hex
- **THEN** the Target Preview includes that ally in the shockwave blast target list marked as a friendly-fire warning
- **THEN** upon execution, the ally contests the shockwave roll and suffers `1d4` physical shockwave damage on hit or graze

#### Scenario: Dragon Dive fallback to near hex when rear is obstructed
- **WHEN** a unit executes `Dragon Dive` targeting an enemy where the far rear hex is occupied or impassable, but the near hex along the approach trajectory is open
- **THEN** the actor lands in the near hex directly in front of the target
- **THEN** the primary attack and splash shockwave resolve normally

#### Scenario: Dragon Dive rejected when target is surrounded
- **WHEN** a unit attempts to execute `Dragon Dive` on an enemy whose adjacent hexes are all occupied or impassable
- **THEN** the action validation rejects the execution with a descriptive reason stating the target is surrounded

### Requirement: Piercing Thrust Execution
The system SHALL provide a domain combat ability `Piercing Thrust` costing 1 AP with range 2 hexes along a straight hex ray, dealing physical damage to the primary target and piercing through to strike any secondary living unit (hostile or friendly) aligned directly behind them unless an explicit friendly AoE exclusion modifier applies. Target Preview SHALL surface any living unit standing in the rear pierce hex (marking allies with a friendly-fire warning).

#### Scenario: Piercing Thrust hitting aligned targets
- **WHEN** a unit executes `Piercing Thrust` against an adjacent enemy with another enemy standing directly behind them along the straight hex ray
- **THEN** the action costs 1 AP
- **THEN** the primary target takes `1d6 + Force` physical damage vs Evasion
- **THEN** the secondary enemy in the rear hex takes `1d4 + Force` physical piercing damage

#### Scenario: Piercing Thrust hitting aligned friendly unit behind target
- **WHEN** a unit without friendly AoE exclusion executes `Piercing Thrust` against an adjacent enemy while an allied unit stands directly behind that enemy along the straight hex ray
- **THEN** Target Preview includes the allied unit in the collateral target list with a friendly-fire warning
- **THEN** upon a non-missed primary attack, the allied unit in the rear hex suffers `1d4 + Force` physical piercing damage

#### Scenario: Piercing Thrust against isolated target
- **WHEN** a unit executes `Piercing Thrust` where no unit occupies the second hex along the straight ray
- **THEN** the action resolves normally against the primary target with no collateral damage emitted

### Requirement: Wyrmflame Breath Execution
The system SHALL provide a domain combat ability `Wyrmflame Breath` costing 1 AP that projects a 4-hex forward cone of draconic fire (1 hex at distance 1, and 3 fan hexes at distance 2 relative to the actor's facing), dealing magical damage vs Resolve and inflicting Burn on all living units (hostile or friendly, excluding the actor) caught in the cone according to standard AoE friendly-fire rules unless an explicit friendly AoE exclusion modifier applies.

#### Scenario: Wyrmflame Breath cone coverage
- **WHEN** a unit executes `Wyrmflame Breath`
- **THEN** the action costs 1 AP
- **THEN** an attack roll is resolved against each living unit (hostile or friendly, excluding the actor) occupying the 4 forward cone hexes using Focus vs Resolve, unless friendly AoE exclusion applies
- **THEN** each hit unit takes `1d4 + Focus` magical damage
- **THEN** each hit unit receives the `BURN` condition (1 damage per turn for 2 turns)

#### Scenario: Wyrmflame Breath catches friendly unit in cone
- **WHEN** a Dragoon without friendly AoE exclusion targets `Wyrmflame Breath` with an allied unit inside the 4-hex forward cone
- **THEN** Target Preview lists the allied unit with a friendly-fire warning
- **THEN** AI scoring penalizes cone orientations that catch allied units
- **THEN** upon execution, the allied unit contests the Focus vs Resolve roll and suffers damage and `BURN` on hit
