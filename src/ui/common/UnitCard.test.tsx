import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { UnitCard, buildUnitStatEntries } from './UnitCard';
import { createRecruit } from '../../core/units/unitFactory';
import { UNYIELDING } from '../../data/packages/warrior';
import { CombatUnit } from '../../core/combat/types';

describe('Unified UnitCard Component', () => {
  it('renders camp variant with compact HP pill, 6-column derived stats, and passives without a full-width HP bar', () => {
    const unit = createRecruit('hero-1', 'Garrick');
    const stats = buildUnitStatEntries({ unit, passives: [UNYIELDING] });

    const html = renderToStaticMarkup(
      <UnitCard
        mode="camp"
        unit={unit}
        headerRight={<span>10 Pts</span>}
        subtitleRight={<span className="unit-card-hp-pill">❤️ {unit.effectiveVitals.maxHp} HP</span>}
        stats={stats}
        passives={[{ passive: UNYIELDING, testId: 'camp-passive-unyielding' }]}
      />
    );

    expect(html).toContain('Garrick');
    expect(html).toContain('10 Pts');
    expect(html).toContain(`❤️ ${unit.effectiveVitals.maxHp} HP`);
    expect(html).not.toContain('data-testid="unit-card-hp-bar"');
    expect(html).toContain('EVA');
    expect(html).toContain('RES');
    expect(html).toContain('ARM');
    expect(html).toContain('WRD');
    expect(html).toContain('MOV');
    expect(html).toContain('SPD');
    expect(html).toContain('Unyielding');
    // Unyielding adds +1 Armor over Recruit's base 0 Armor
    expect(html).toContain('data-testid="unit-stat-armor"');
  });

  it('renders combat variant with live HP bar, Initiative readout, and buffed/debuffed stat styling', () => {
    const unit = createRecruit('hero-2', 'Lyra');
    const combatUnit: CombatUnit = {
      unit,
      faction: 'PLAYER',
      currentHp: 8,
      currentAp: 2,
      initiativeGauge: 72,
      isDefeated: false,
      inBattleXp: { fighter: 0, rogue: 0, mage: 0 },
      activeModifiers: [
        { stat: 'armor', value: 2, durationTurns: 2 },
        { stat: 'speed', value: -2, durationTurns: 1 }
      ],
      activeConditions: [],
      abilityModifiers: [],
      abilities: [],
      passives: [UNYIELDING],
      facing: 0
    };

    const stats = buildUnitStatEntries(combatUnit, { unit, passives: [UNYIELDING] });

    const html = renderToStaticMarkup(
      <UnitCard
        mode="combat"
        unit={unit}
        faction="PLAYER"
        topBannerLabel="Active"
        headerRight={<span>Initiative: 72/100</span>}
        currentHp={8}
        maxHp={unit.effectiveVitals.maxHp}
        stats={stats}
        passives={[{ passive: UNYIELDING, testId: 'combat-passive-unyielding' }]}
      />
    );

    expect(html).toContain('data-testid="unit-card-hp-bar"');
    expect(html).toContain(`HP: 8 / ${unit.effectiveVitals.maxHp}`);
    expect(html).toContain('Initiative: 72/100');
    expect(html).toContain('stat-buffed');
    expect(html).toContain('stat-debuffed');
  });
});
