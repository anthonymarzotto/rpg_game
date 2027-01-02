# Hybrid AI Profiles and Tactical Primer Heuristics Specification

## Purpose

Defines autonomous AI decision heuristics, behavioral archetype mappings, tactical primer coordination, and composite move-and-act evaluation for Tier 3 hybrid classes (Cavalier, Berserker, Highwayman, Warlock, Witch).

## Requirements

### Requirement: Hybrid AI Profile Resolution
The AI decision system SHALL resolve the authoritative `AIProfile` for any combat unit from its active class package: Cavalier to `BRAWLER`, Berserker to `BRAWLER`, Highwayman to `SKIRMISHER`, Warlock to `SNIPER`, and Witch to `SUPPORT`.

#### Scenario: Authoritative profile resolution from hybrid class packages
- **WHEN** an AI-controlled combatant has an active class package of Cavalier, Berserker, Highwayman, Warlock, or Witch
- **THEN** `resolveAIProfile` returns the package's declared profile (`BRAWLER`, `SKIRMISHER`, `SNIPER`, or `SUPPORT`)

### Requirement: Ally Buff and Tempo Evaluation
The AI decision system SHALL evaluate ally-targeted and AoE squad-buffing abilities (`targetType: 'ALLY'` or `aoeRadius > 0`) during turn decision scoring, assigning utility bonuses to CTB initiative boosts and speed modifiers (`Witch's Talisman`) when targeting allied combatants engaged in melee or lagging on the CTB initiative track, scaling AoE squad rallies (`Lead the Charge`) by the number of unbuffed allies in radius, and gating `POSITION_SWAP` rescue abilities (`Intercept Step`) on pulling threatened allies back from danger. The AI SHALL assign zero utility to initiative-boosting effects if the allied target's initiative gauge is already at or near maximum (>= 80) or if the ally currently has an active positive speed modifier. Composite move-and-buff candidate scores SHALL NOT suppress pure movement approach candidates from being evaluated on the same destination hex.

#### Scenario: Witch casts Witch's Talisman on frontline ally
- **WHEN** an active Witch unit has 1 AP and an allied combatant within range 2 engaged in melee with an enemy and lagging on initiative (< 80)
- **THEN** the AI evaluates `Witch's Talisman` with positive utility and prioritizes granting the ally CTB acceleration and speed

#### Scenario: Repetitive initiative boost suppressed on high-tempo ally
- **WHEN** an ally currently has an initiative gauge >= 80 or already has an active positive speed modifier
- **THEN** the AI assigns zero utility score to casting `Witch's Talisman` or initiative boosts on that ally

#### Scenario: Composite move-and-buff candidate generation
- **WHEN** an active support unit has sufficient AP (>= 2) and movement to reach an ally out of base ability range
- **THEN** the AI generates and scores composite move-then-buff candidate actions

#### Scenario: Unengaged move-and-buff candidate does not suppress advancing
- **WHEN** an AI unit is outside hostile attack range and evaluates a candidate move hex from which an unengaged self or ally buff could be cast with a low net score (below the conservation threshold)
- **THEN** the AI still evaluates pure distance-closing approach movement on that destination hex and retains the higher-scoring move candidate rather than skipping its turn

#### Scenario: Support unit rallies grouped allies with Lead the Charge
- **WHEN** an AI unit with an AoE positive stat buff (`Lead the Charge`) starts a turn within blast radius of unbuffed allied units
- **THEN** `scoreBuffAbility` scales utility upward per unbuffed ally in radius so the unit casts the rally buff rather than conserving AP

#### Scenario: Shieldbearer only swaps positions to rescue a threatened forward ally
- **WHEN** an AI unit evaluates a `POSITION_SWAP` buff (`Intercept Step`) targeting an ally
- **THEN** the AI assigns zero utility if the ally is safe or further from hostile units than the actor
- **AND** awards rescue bonus utility when the ally is within range 2 of hostiles and closer to hostiles than the actor

### Requirement: Skirmisher Flank and Armor-Shred Coordination
The AI decision system SHALL prioritize using armor-reducing and CTB-delaying hold-up abilities (`Stand and Deliver!`) on high-armor enemies before executing follow-up physical attacks (`Point-Blank Buckshot`), and SHALL suppress casting `Stand and Deliver!` on the same target multiple times within the same turn.

#### Scenario: Highwayman shreds armor before follow-up attack
- **WHEN** an active Highwayman with 3 AP faces an enemy with positive Armor (> 0)
- **THEN** the AI selects `Stand and Deliver!` to strip target armor and delay their initiative gauge before spending subsequent AP on follow-up attacks

#### Scenario: Duplicate hold-up suppressed on already-primed target in same turn
- **WHEN** an active Highwayman has already executed `Stand and Deliver!` on an enemy during the current turn and retains remaining AP
- **THEN** the AI evaluates subsequent casts of `Stand and Deliver!` on that same enemy with zero primer bonus and zero utility score, directing remaining AP to follow-up attacks or alternative viable actions

#### Scenario: Skirmisher flank position seeking
- **WHEN** an active Highwayman has available movement AP and can flank an enemy
- **THEN** the AI move evaluation awards high utility bonus to repositioning into the target's Flank or Rear arc

### Requirement: Sniper Standoff and Knockback Spacing
The AI decision system SHALL direct `SNIPER` units equipped with ranged kinetic abilities (`Eldritch Blast`) to maintain standoff distance 2–3 and score knockback against approaching melee threats.

#### Scenario: Warlock repels adjacent enemy with Eldritch Blast
- **WHEN** an enemy is adjacent (range 1) to an active Warlock unit with 2 AP
- **THEN** the AI scores `Eldritch Blast` with high priority to deal damage and push the target 1 hex away into standoff range

#### Scenario: Warlock retreats to maintain preferred standoff distance
- **WHEN** a Warlock unit has movement AP and an enemy is within range 1
- **THEN** the AI prioritizes repositioning to standoff distance 2 before firing ranged spells

### Requirement: Sniper Melee Contingency Adaptation
The AI decision system SHALL direct `SNIPER` units engaged in close melee (distance 1) against high-armor targets to execute armor-bypassing melee strikes (`Pact Blade`) when displacement is blocked or unavailable.

#### Scenario: Warlock strikes armored target with Pact Blade
- **WHEN** a Warlock is adjacent to a target with high Armor where knockback is obstructed
- **THEN** the AI selects `Pact Blade` to bypass physical Armor rather than casting disadvantaged or blocked ranged spells

### Requirement: Brawler Shock Charge and Engagement Control
The AI decision system SHALL direct `BRAWLER` units equipped with rush charges (`Lance Charge`) or taunts (`Flamboyant Flourish`) to initiate straight-line shock engagements into enemy clusters and impose disadvantage on priority targets.

#### Scenario: Cavalier executes straight-line Lance Charge
- **WHEN** an active Cavalier has 2 AP and an enemy target in a clear straight line 2–3 hexes away
- **THEN** the AI selects `Lance Charge` to initiate combat, close distance, and push the target

#### Scenario: Cavalier taunts high-threat target
- **WHEN** a Cavalier is engaged in melee and has 1 AP remaining
- **THEN** the AI selects `Flamboyant Flourish` to inflict `CHALLENGED` on the enemy and boost self Evasion

### Requirement: Support Hex Sabotage and Facing Manipulation
The AI decision system SHALL direct `SUPPORT` units equipped with curses (`Baleful Hex`) and effigy manipulation (`Poppet Needle`) to debuff priority enemy targets and rotate melee enemies away from friendly lines.

#### Scenario: Witch executes Poppet Needle to force facing reversal
- **WHEN** an enemy combatant is threatening an ally and within range 1–3 of an active Witch
- **THEN** the AI scores `Poppet Needle` to inflict damage, shred Resolve, and rotate the target's facing 180° away from the front line

### Requirement: Declarative Ability AI Hints and Role Metadata
The combat ability contract SHALL support optional declarative AI metadata (`aiHint`) specifying tactical roles (`PRIMER`, `FINISHER`, `DISRUPTION`, `UTILITY`, `DEFENSIVE`) and combo sequencing parameters (required follow-up attack category, minimum combined AP threshold, bonus scoring weight).

#### Scenario: Ability declares primer metadata
- **WHEN** an ability definition declares `aiHint` with role `PRIMER` and follow-up prerequisites
- **THEN** downstream AI decision modules can inspect the metadata without inspecting ability identifiers or class packages

#### Scenario: Wildcard ability retains AI metadata across classes
- **WHEN** a unit equips an ability through a wildcard loadout slot
- **THEN** the ability's `aiHint` is retained and utilized identically by the actor's AI controller regardless of their active class package

### Requirement: Generic Primer Combo Evaluation
The AI decision system SHALL evaluate any ability declaring primer metadata by checking whether the actor has sufficient remaining AP and at least one valid, affordable follow-up ability that can target an enemy within range. When these conditions are satisfied, the AI SHALL award the declared primer utility bonus.

#### Scenario: Primer ability prioritized when follow-up attack is viable
- **WHEN** an AI-controlled actor has sufficient AP for both the primer ability and an in-range follow-up attack
- **THEN** the primer ability is scored with its bonus utility and prioritized for execution

#### Scenario: Primer ability penalized or zeroed when follow-up is unavailable
- **WHEN** an AI-controlled actor lacks the AP required for a follow-up attack or has no hostile targets in range of a follow-up
- **THEN** the primer ability does not receive the primer bonus score

### Requirement: Universal Modifier Non-Redundancy Guards
The AI decision system SHALL evaluate target active modifiers and active conditions before selecting abilities that apply stat debuffs, buffs, or conditions. The AI SHALL assign zero score to effects that attempt to re-apply an active modifier to a stat already modified in the same direction, attempt to inflict `CHALLENGED` on a target already challenged by the actor, or attempt to apply `STEALTH` to an actor that currently possesses an active `STEALTH` condition. Additionally, abilities with zero base damage and zero primary utility SHALL NOT receive auxiliary tactical positioning scores (focus-fire or standoff bonuses) that would cause them to clear the AP conservation threshold. Secondary kinetic utility (`CTB_DELAY`) on non-damaging abilities SHALL NOT bypass non-redundancy guards when targeting a foe that already has the negative stat modifier active from the same actor.

#### Scenario: Hostile attack-roll debuff not repeated on debuffed enemy
- **WHEN** an enemy combatant currently has an active negative attack-roll modifier
- **THEN** the AI assigns zero utility to abilities whose sole or primary hostile effect is an attack-roll penalty against that enemy

#### Scenario: Duplicate hold-up with CTB delay suppressed on shredded foe
- **WHEN** an enemy combatant currently has an active negative armor modifier applied by the actor
- **THEN** the AI assigns zero utility to re-casting non-damaging armor shred abilities (`Stand and Deliver!`) on that same target even if the ability contains a CTB delay component

#### Scenario: Challenging shout not repeated on already challenged target
- **WHEN** an enemy combatant currently has an active `CHALLENGED` condition where `sourceUnitId` matches the actor's ID
- **THEN** the AI assigns zero utility to abilities applying `CHALLENGED` against that enemy

#### Scenario: Allied defensive buff not repeated on buffed ally
- **WHEN** a friendly combatant currently has an active positive modifier on armor, ward, or evasion
- **THEN** the AI assigns zero utility to re-applying that same positive stat buff on that target

#### Scenario: Smoke Veil not repeated when already stealthed
- **WHEN** an AI-controlled actor currently has an active `STEALTH` condition
- **THEN** the AI assigns zero utility to `Smoke Veil` and any other ability whose primary effect is applying `STEALTH` to self

#### Scenario: Zero-damage zero-utility debuffs do not clear AP conservation
- **WHEN** an ability evaluates with zero damage and zero net utility against valid targets
- **THEN** auxiliary scores for focus-fire and standoff are zeroed
- **THEN** total action score remains below the AP conservation threshold (4.0), causing the actor to conserve remaining AP

### Requirement: Turn Execution Resilience and Action Validation Fallback
The AI decision and execution system SHALL validate candidate actions using authoritative engine rules (`canMove` for movement and `canExecuteAbility` for abilities) before execution, and SHALL evaluate ability affordability against effective AP costs (`getEffectiveAbility().apCost`). If an action fails validation or encounters an execution error during an AI turn, the system SHALL NOT throw an unhandled exception or abort the turn sequencer. Instead, the system SHALL record a diagnostic log entry, halt further action attempts for that turn, conserve remaining unspent AP for CTB recovery, and guarantee via a `try / finally` contract that `endActiveTurn` is executed so the CTB initiative clock advances to the next unit.

#### Scenario: AI action validation failure falls back to AP conservation cleanly
- **WHEN** an AI unit attempts an action that fails validation (such as insufficient AP, blocked path, or obstructed charge ray)
- **THEN** the action is aborted without throwing an unhandled exception
- **THEN** remaining AP is banked with standard CTB recovery (+20 gauge per AP) and the turn concludes cleanly

#### Scenario: AI turn sequencer guarantees endActiveTurn on unexpected error
- **WHEN** an unexpected runtime exception occurs during the execution of an AI turn
- **THEN** the turn sequencer catches the exception, logs diagnostic details, and executes `endActiveTurn` in its finally block to ensure the CTB clock advances

### Requirement: Consecutive Turn Reactivity
The combat simulation and turn sequencing interface SHALL support consecutive turns taken by the same AI unit. When an active unit conserves AP and wins the CTB clock again (remaining the active unit for the subsequent turn), the reactive interface SHALL trigger and sequence the new turn without stalling, tracking turn advancement through the encounter's turn number. State updates emitted during intermediate steps within a turn SHALL NOT cancel or re-trigger the ongoing turn execution.

#### Scenario: Support unit banks AP and immediately executes subsequent turn upon winning CTB clock
- **WHEN** an AI support unit banks AP and subsequently wins the CTB clock again for the next turn
- **THEN** the simulation interface detects the turn increment and executes the unit's subsequent turn with full 3 AP without freezing or requiring user intervention

#### Scenario: Action state updates mid-turn do not abort ongoing turn sequencer
- **WHEN** an AI unit resolves an action (such as Move or Strike) and dispatches combat log and floating text updates
- **THEN** the reactive turn effect remains stable and continues executing subsequent actions without aborting the turn

### Requirement: In-Game AI Action Fault Diagnostics
When an AI action fails validation or cannot be resolved, the combat logging and feedback system SHALL record a structured diagnostic entry in the combat log and surface visual feedback in the combat interface. The combat log entry SHALL document the actor, attempted action, validation failure reason, and fallback AP conservation. The combat interface SHALL render a styled amber diagnostic card (`⚠️ AI FAULT`) in the Combat Log panel and dispatch an amber floating combat text alert (`⚠️ Action Fault`) directly over the actor's arena hex.

#### Scenario: Failed action generates amber diagnostic card in combat log
- **WHEN** an AI action fails validation during an automated turn
- **THEN** a diagnostic entry is appended to the combat log detailing the actor name, attempted action, and failure reason
- **THEN** the Combat Log panel renders an amber-accented card highlighting the action fault

#### Scenario: Floating text alert appears over actor on action fault
- **WHEN** an AI action fails validation during an automated turn
- **THEN** an amber floating combat text reading `⚠️ Action Fault` appears over the actor's position on the arena grid

### Requirement: Offensive Ability Self-Buff and Melee Contingency Evaluation
The AI decision system SHALL evaluate offensive abilities that grant `targetScope: 'SELF'` stat modifiers or declare `meleeContingency` hints when scoring candidate actions against enemies. When an AI actor is engaged at distance 1, attacks that provide evasive buffs, displacement retreat, or declare `meleeContingency` (such as `Gallant Flourish`) SHALL receive priority utility scoring to disengage or protect the actor.

#### Scenario: Cornered Skirmisher executes Gallant Flourish in melee
- **WHEN** an AI Skirmisher is adjacent (distance 1) to an enemy and has 1 AP
- **THEN** the AI scores `Gallant Flourish` with defensive melee contingency utility, prioritizing the attack to deal rapier damage, gain +2 Evasion, and trigger a retreat step back to standoff range 2

### Requirement: AI Ground-Targeted AoE Evaluation
The AI decision engine SHALL evaluate candidate ground hexes across reachable arena tiles for damaging abilities with `targetType: 'HEX'` and `aoeRadius > 0`. For each valid candidate hex, the AI SHALL compute the expected damage against every hostile unit within the blast radius (combining direct damage if the center is occupied with secondary splash damage across adjacent foes), and SHALL apply a severe negative penalty for each friendly unit caught in the blast radius. The AI SHALL select the target hex that maximizes net hostile damage while avoiding or heavily minimizing allied friendly fire.

#### Scenario: AI targets ground hex between multiple enemies to maximize blast splash
- **WHEN** an AI Wizard has sufficient AP for `Arcane Blast` and detects two adjacent enemies where targeting the ground hex between them catches both in the 1-hex blast radius
- **THEN** the AI generates and scores the ground hex candidate, awarding positive utility for both expected hits
- **THEN** the AI prioritizes the multi-target ground blast over a single-target cantrip

#### Scenario: AI suppresses AoE blast when allies are caught in blast radius
- **WHEN** an AI actor evaluates a candidate blast hex that would catch an allied unit in the splash radius
- **THEN** the AI applies a friendly-fire penalty that reduces the candidate action score below the AP conservation threshold or below safe single-target alternatives
- **THEN** the AI selects an alternative safe target or ability to protect the ally

### Requirement: Target Threat Priority Evaluation
The AI decision system SHALL evaluate target threat weighting during candidate action scoring to prioritize dangerous high-threat combatants (such as backline glass cannons and curse disrupters) even when low-ground vertical penalties or Disadvantage reduce base hit probability and raw expected damage. The system SHALL resolve the target's archetype via `resolveAIProfile` and award threat priority score bonuses: highest priority for `SNIPER` combatants (+8 to +10), high priority for `SUPPORT` combatants (+6 to +8), and moderate priority for `SKIRMISHER` combatants (+4), while maintaining `BRAWLER` combatants at baseline (0 bonus).

#### Scenario: AI attacks high-threat Warlock sniper despite low-ground Disadvantage
- **WHEN** an AI-controlled actor on low ground faces an enemy Warlock (`SNIPER`) holding high ground (imposing Disadvantage) and an enemy Warrior (`BRAWLER`) on equal ground
- **THEN** the target threat weighting bonus applied to the Warlock offsets the expected damage reduction from Disadvantage
- **THEN** the AI prioritizes targeting the Warlock over the durable Warrior

#### Scenario: AI prioritizes Witch support curse disrupter over durable frontline
- **WHEN** an AI actor evaluates candidate attacks between a Witch (`SUPPORT`) and a frontline Cavalier (`BRAWLER`)
- **THEN** the AI awards threat priority score bonus to targeting the Witch to disrupt debuff and tempo utility

### Requirement: Knockback Cliff Plunge and High Ground Disruption
The AI decision system SHALL evaluate kinetic displacement abilities (`KNOCKBACK`) against arena topography using authoritative collision and knockback calculation (`calculateKnockback`). When a knockback trajectory plunges an enemy unit down a ledge resulting in fall impact damage ($\Delta h \le -2$), the AI SHALL award substantial fall damage utility. Furthermore, when the target currently occupies an elevated hex holding high-ground advantage and the knockback pushes them down to lower ground, the AI SHALL award vantage disruption utility for stripping high-ground superiority.

#### Scenario: AI shoves perched sniper off high-ground ledge
- **WHEN** an active combatant with a knockback ability (such as `Eldritch Blast`) targets an elevated enemy perched on a cliff edge ($\Delta h \ge 1$)
- **THEN** the AI scores high utility for pushing the target over the ledge, factoring in calculated fall impact damage and removal of high-ground vantage

#### Scenario: Flat ground knockback without hazards receives standard spacing
- **WHEN** an active combatant evaluates a knockback ability against a target on level ground with no wall obstacles or cliffs behind them
- **THEN** the AI awards standard kinetic spacing utility without cliff-plunge or vantage disruption bonuses

### Requirement: Hostile Movement Denial and Kiting Utility
The AI decision system SHALL evaluate hostile abilities applying negative movement `STAT_MODIFIER` effects (`statModifiers.move < 0`) exclusively through dedicated movement-denial scoring in `scoreDebuffAndUtility`, without also scoring `move` inside generic negative `STAT_MODIFIER` scoring. The AI SHALL award positive utility only when the target has effective Move >= 2, SHALL add kiting utility against distant melee threats, and SHALL award zero utility when already slowed or Move < 2.

#### Scenario: Frostbite scored for movement denial against advancing melee threat
- **WHEN** an active caster unit evaluates `Frostbite` against an advancing enemy Warrior (`BRAWLER` with effective Move >= 2) located at distance 2
- **THEN** the AI awards single-pass movement-denial utility (`+6.0` base plus `+4.0` kiting = `+10.0`) without double-counting `move` in generic negative stat-modifier scoring

#### Scenario: Concussive Slam yields zero movement-denial utility against low-Move target
- **WHEN** an active `BRAWLER` evaluates `Concussive Slam` (`statModifiers: { move: -2 }`) against an enemy whose effective Move is `< 2`
- **THEN** `scoreDebuffAndUtility` awards zero movement-denial utility and does not leak a generic negative stat-modifier score

#### Scenario: Duplicate SLOW suppressed on already slowed target
- **WHEN** an enemy combatant already has an active negative movement modifier (`stat === 'move' && value < 0`)
- **THEN** the AI assigns zero utility to the movement-denial component of hostile abilities against that target

#### Scenario: Non-damaging movement debuff suppressed under non-redundancy guard
- **WHEN** an enemy combatant already has an active negative movement modifier and a candidate ability dealing no damage applies a negative `move` `STAT_MODIFIER`
- **THEN** the non-redundancy guard returns zero total score, preventing duplicate movement debuff spam

### Requirement: Self-Targeting Ability Scope Enforcement
The AI decision system SHALL evaluate abilities declared with `targetType: 'SELF'` strictly against the acting combat unit itself. The AI SHALL NOT evaluate or score abilities declaring `targetType: 'SELF'` against other allied combatants during immediate action scoring or composite move-and-act evaluations.

#### Scenario: Self-only ability not considered for teammates
- **WHEN** an AI combatant with a self-targeting ability (such as `Smoke Veil`) evaluates candidate actions while allied units are present on the battlefield
- **THEN** candidate actions are only generated for the acting unit itself at its current hex or valid movement destinations
- **THEN** no candidate actions targeting allied teammates with the self-only ability are created

#### Scenario: Self-buff evaluated for actor after movement repositioning
- **WHEN** an AI combatant evaluates composite move-and-act sequences with a self-targeting ability
- **THEN** the self-buff utility is scored for the actor at the destination coordinate and executed upon the actor

### Requirement: Melee Support Approach and Challenged Follow-Up Synergy
The AI decision system SHALL allow `SUPPORT` units possessing no ranged damaging attacks (`range >= 2`) to advance to melee engagement distance (distance 1) rather than hovering at standoff range 2, while keeping multi-target `Challenging Shout` casts unrestricted across visible enemies. Offensive abilities declaring `TARGET_CHALLENGED` conditional bonuses (`Pommel Strike`) SHALL receive bonus utility when targeting a foe currently afflicted with `CHALLENGED`.

#### Scenario: Melee-only Support unit steps into melee after buffing or challenging
- **WHEN** an AI Knight (`SUPPORT` profile with only Range 1 attacks) stands at distance 2 from a `CHALLENGED` enemy with remaining movement and `Pommel Strike`
- **THEN** the AI scores advancing to distance 1 positively so it can execute `Pommel Strike` on its next action or turn

#### Scenario: Pommel Strike prioritizes Challenged target
- **WHEN** an AI Knight evaluates `Pommel Strike` against an enemy afflicted with `CHALLENGED`
- **THEN** `scoreDebuffAndUtility` awards a combo synergy bonus for exploiting the `CHALLENGED` condition

### Requirement: Long-Range Approach Without Immediate Line of Sight
When evaluating movement for `SNIPER` and ranged `SUPPORT` units located beyond `preferredStandoffRange + 1` of hostile units, the AI SHALL award positive approach score for hexes that reduce standoff deviation even when intervening terrain blocks immediate single-step Line of Sight, while continuing to award higher priority to destination hexes that also establish direct Line of Sight.

#### Scenario: Sniper behind elevation ridge advances toward battlefield
- **WHEN** an AI `SNIPER` unit spawns more than `preferredStandoffRange + 1` hexes away from hostiles with a central ridge obstructing immediate Line of Sight
- **THEN** the AI scores reachable hexes that close distance toward `preferredStandoffRange` above the AP conservation threshold rather than skipping turns

### Requirement: Team Follow-Up Verification for Short-Duration Setup Debuffs and Anti-Isolation
For non-damaging abilities applying 1-turn negative stat debuffs or `FORCE_FACING_AWAY` (`Flash Powder`), the AI SHALL require either sufficient remaining actor AP to follow up with an attack or at least one other living allied unit within effective engagement reach (`allyMove + allyMaxAttackRange`) of the target before awarding setup utility (except when forcing an enemy already adjacent to an ally to face away defensively). Furthermore, the AI SHALL NOT spend `TELEPORT` mobility abilities on walk-reachable flat ground when no follow-up attack is enabled, SHALL apply an isolation penalty when moving or leaping into 3 or more hostiles with no allied support within 3 hexes unless securing a finishing blow, and SHALL apply an adjacent-ally crowding penalty on long-range approach moves (`distance >= 2`) to encourage flanking dispersion.

#### Scenario: Skirmisher declines solo Turn 1 dive when allies are out of follow-up reach
- **WHEN** a fast AI Cat Burglar evaluates leaping across the arena on Turn 1 into 3 or more player units to cast `Flash Powder` while all allied teammates remain out of `move + attackRange` reach
- **THEN** short-duration setup utility is withheld and the isolation penalty suppresses the suicide dive in favor of advancing closer to teammates

#### Scenario: Advancing Brawlers fan out around congested approach lanes
- **WHEN** multiple AI melee units advance toward enemies from distance 2 or greater and candidate move hexes offer equal distance reduction
- **THEN** hexes adjacent to multiple allies incur a crowding penalty, steering trailing units toward flank paths

### Requirement: Coiled Apex Final-AP Conservation Threshold
When an AI combatant possessing a `unspentApVirtualHeight` passive (`Coiled Apex`) has exactly 1 AP remaining, currently has `virtualElevation === 0`, and has at least one living hostile unit within 4 hexes, the AI SHALL elevate its effective AP conservation threshold to `15.0` so that the unit banks 1 AP for `+1 Virtual Height` and `+20` CTB initiative unless a high-value attack or finisher clears the elevated threshold.

#### Scenario: Dragoon banks final 1 AP after triple-range approach when no high-value strike is available
- **WHEN** an AI Void Dragoon ends a move at distance 3 from an enemy with 1 AP remaining and `virtualElevation === 0`
- **THEN** a low-value additional move or poke scoring below `15.0` is rejected in favor of `CONSERVE_AP`, activating `Coiled Readiness`

### Requirement: Effective Ability, Effective Vitals, and Faction-Aware AI Evaluation
AI action scoring and target selection (`decisionEngine.ts`, `heuristics.ts`) SHALL inspect resolved `effectiveAbility` (including runtime `abilityModifiers`), active combat `faction` (respecting `CHARMED` allegiance overrides), and `getEffectiveMove`/`getEffectiveArmor` consistently across immediate and move-and-act paths, and core AI turn sequencing (`executeAiTurn` and step execution) SHALL live in `src/core/ai/` rather than `src/ui/combat/`.

#### Scenario: AI scores in-combat ability modifiers accurately
- **WHEN** an AI caster holds an active in-combat `AbilityModifier` (such as `Spell Sculpt` `+1 Range / +1 AoE` or 3-stack `Zeroed In` `+1 AoE`)
- **THEN** `decisionEngine.ts` evaluates candidate hexes, AoE footprints, and effects using `effectiveAbility` rather than base `ability` properties

#### Scenario: AI respects CHARMED faction override and effective move/armor
- **WHEN** a combatant is `CHARMED` onto the opposing combat faction or has modified Move/Armor from active conditions or buffs
- **THEN** AI occupancy, targeting, reachability, and damage heuristics read live `cu.faction`, `getEffectiveMove(cu)`, and `getEffectiveArmor(targetCu)` consistently

#### Scenario: Headless and interactive AI loops share core turn sequencing
- **WHEN** `rivalBoutResolver.ts` or interactive combat executes an AI turn
- **THEN** both delegate to `src/core/ai/` turn sequencing with unified validation and fault-guard handling

### Requirement: Distinct-Ability Cycle Sequencing and Repeat-Break Avoidance
When scoring candidate actions for a combatant possessing an `abilityCycle` passive (such as `Fluid Arsenal`), the AI decision engine SHALL incorporate live step `attackRollByStep` and `flatDamageByStep` bonuses, award progression utility for advancing to a new cycle step (with elevated priority for triggering the climax reward), and apply a repeat-break penalty when an action would break an active cycle unless securing a finishing blow.

#### Scenario: AI prefers a distinct attack to advance or complete Fluid Arsenal
- **WHEN** an AI Weapon Master holds `2/3` progress (`[bill_hook_and_cleave, feinting_dirk]`) and can strike an enemy with either `bill_hook_and_cleave` (repeat) or `shield_bash` (3rd distinct weapon)
- **THEN** the AI scores `shield_bash` with step-3 accuracy/damage bonuses plus Tempo Surge completion value and penalizes `bill_hook_and_cleave` for breaking the cycle

#### Scenario: AI still takes a lethal repeat when it secures a kill
- **WHEN** a repeated attack is projected to defeat a low-HP target cleanly while non-repeating options cannot
- **THEN** lethal finishing value outweighs the repeat-break penalty so the AI secures the KO

### Requirement: Distance-Gated Effect and Ally Weapon Tempering Evaluation
The AI decision engine SHALL evaluate `AbilityEffect` distance bounds (`minDistance` / `maxDistance`) when scoring secondary effects (such as `PULL` at range 2+ vs `CLEAVE` at range 1) and SHALL score `ALLY`-targeted `PRIME_MODIFIER` weapon-tempering abilities (`Aether Temper`) for both self and nearby physical allies based on armor-versus-ward advantage and available follow-up actions.

#### Scenario: AI scores Aether Temper against armored low-Ward foes
- **WHEN** an AI Weapon Master (or a nearby physical ally within Range `2` able to attack) faces a high-Armor, low-Ward opponent (such as a Shieldbearer with `Armor 5, Ward 0`) and has AP to follow up or empower the ally
- **THEN** the AI awards positive utility to casting `Aether Temper` on the best physical attacker (self when `AP >= 2` with a physical attack in reach, or an untempered physical ally within Range `2`)
- **THEN** against a low-Armor, high-Ward target (`Ward > Armor`), the AI does not waste AP casting `Aether Temper`
