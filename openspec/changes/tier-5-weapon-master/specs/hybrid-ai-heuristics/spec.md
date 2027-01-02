# Spec Delta

## ADDED Requirements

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
