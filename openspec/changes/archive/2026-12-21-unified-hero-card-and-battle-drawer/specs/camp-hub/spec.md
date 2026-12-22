# Spec Delta: Camp Hub

## MODIFIED Requirements

### Requirement: Active Vanguard Display
The system SHALL display the currently deployed combat squad in the Active Vanguard Staging Dais with unified hero cards indicating name, portrait token, class, level, squad weight (`Pts`), a compact HP readout, passive-inclusive derived combat stats (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`), equipped passives, and a high-visibility `✦ ASCENSION READY!` callout when any discipline XP meets the next level threshold, omitting per-archetype XP progress bars from the Dais card.

#### Scenario: Displaying deployed heroes
- **WHEN** the player enters Camp with heroes staged on The Staging Dais
- **THEN** each Dais hero card renders the hero's avatar token, name, level and class title, squad weight (`Pts`), a compact HP readout (without a full-width HP bar), a 6-column derived stat strip (`EVA`, `RES`, `ARM`, `WRD`, `MOV`, `SPD`) incorporating equipped passive stat bonuses, and equipped passive chips
- **AND** the Dais hero card SHALL NOT render per-archetype Force, Finesse, and Focus XP progress bars

#### Scenario: Passive stat bonuses reflected on Dais hero card
- **WHEN** a staged hero equips a passive with static combat stat bonuses (such as *Unyielding* `+1 ARM` or *Quickstep* `+1 MOV`, `+2 SPD`)
- **THEN** the Dais hero card's derived stat strip SHALL include those passive bonuses so the displayed values match the hero's turn-1 stats in combat

#### Scenario: Level ready notification
- **WHEN** a deployed hero has accumulated XP in any archetype meeting or exceeding their current level threshold
- **THEN** that hero's card displays a prominent `✦ ASCENSION READY!` callout badge and highlights the primary action button as `✦ Ascend`
