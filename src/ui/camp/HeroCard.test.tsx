import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HeroCard } from './HeroCard';
import { Unit } from '../../core/types/unit';
import { UnitProgression } from '../../core/types/class';

interface MockUnitOverrides extends Omit<Partial<Unit>, 'progression'> {
  progression?: Partial<UnitProgression>;
}

function makeMockUnit(overrides: MockUnitOverrides = {}): Unit {
  const { progression: progressionOverride, ...restOverrides } = overrides;
  return {
    id: 'hero-1',
    name: 'Roland',
    gender: 'male',
    race: 'human',
    faction: 'PLAYER',
    baseAttributes: { force: 1, finesse: 0, focus: 0 },
    effectiveVitals: {
      maxHp: 20,
      maxAp: 3,
      speed: 10,
      move: 3,
      evasion: 10,
      resolve: 10,
      armor: 1,
      ward: 0
    },
    progression: {
      unitId: 'hero-1',
      currentLevel: 0,
      constellation: [],
      accumulatedXp: { fighter: 2, rogue: 1, mage: 0 },
      archetypePoints: { fighter: 0, rogue: 0, mage: 0 },
      milestoneSelections: {},
      ...(progressionOverride as object)
    },
    loadout: {
      activeClassId: 'novice',
      wildcardAbilityIds: [],
      wildcardPassiveIds: []
    },
    starterAbilityIds: ['strike'],
    ...restOverrides
  } as unknown as Unit;
}

describe('HeroCard Component', () => {
  it('renders derived combat stats, compact HP pill, passives, and inspect CTA without XP bars', () => {
    const unit = makeMockUnit();
    const onInspect = vi.fn();
    const html = renderToStaticMarkup(
      <HeroCard unit={unit} onInspect={onInspect} />
    );

    expect(html).toContain('Roland');
    expect(html).toContain('Lv 0 Novice');
    expect(html).toContain('10 Pts');
    expect(html).toContain('data-testid="hero-threat-hero-1"');
    expect(html).toContain('❤️ 20 HP');
    expect(html).not.toContain('data-testid="unit-card-hp-bar"');
    expect(html).toContain('EVA');
    expect(html).toContain('RES');
    expect(html).toContain('ARM');
    expect(html).toContain('WRD');
    expect(html).toContain('MOV');
    expect(html).toContain('SPD');
    expect(html).toContain('Momentum');
    // Force/Finesse/Focus XP progress bars are removed from Staging Dais cards
    expect(html).not.toContain('xp-bar-track');
    expect(html).not.toContain('Force 1');
    expect(html).toContain('Inspect');
    expect(html).not.toContain('✦ ASCENSION READY!');
  });

  it('includes equipped passive stat bonuses in the Dais derived stat strip', () => {
    const unit = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 1,
        constellation: ['warrior'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 1, rogue: 0, mage: 0 }
      },
      loadout: {
        activeClassId: 'warrior',
        wildcardAbilityIds: [],
        wildcardPassiveIds: ['quickstep']
      }
    });

    const html = renderToStaticMarkup(
      <HeroCard unit={unit} onInspect={vi.fn()} />
    );

    // Base armor 1 + Unyielding (+1 armor) = 2; base speed 10 + Quickstep (+2 speed) = 12
    expect(html).toContain('Unyielding');
    expect(html).toContain('Quickstep');
    expect(html).toMatch(/data-testid="unit-stat-armor"[^>]*>.*?<span class="unit-card-stat-val">2<\/span>/);
    expect(html).toMatch(/data-testid="unit-stat-speed"[^>]*>.*?<span class="unit-card-stat-val">12<\/span>/);
  });

  it('renders Wayfarer title on hero card when off-node milestones are achieved', () => {
    const unit = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 1,
        constellation: ['warrior'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 1, rogue: 0, mage: 0 },
        offNodeMilestones: ['1,1,0']
      },
      loadout: {
        activeClassId: 'warrior',
        wildcardAbilityIds: [],
        wildcardPassiveIds: []
      }
    });
    const html = renderToStaticMarkup(
      <HeroCard unit={unit} onInspect={vi.fn()} />
    );

    expect(html).toContain('Lv 1 Warrior • Wayfarer I');
    expect(html).toContain('25 Pts');
  });

  it('renders ASCENSION READY banner and Ascend CTA when archetype threshold is reached', () => {
    const unit = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 0,
        constellation: [],
        accumulatedXp: { fighter: 5, rogue: 1, mage: 0 },
        archetypePoints: { fighter: 0, rogue: 0, mage: 0 }
      }
    });
    const onInspect = vi.fn();
    const html = renderToStaticMarkup(
      <HeroCard unit={unit} onInspect={onInspect} />
    );

    expect(html).toContain('✦ ASCENSION READY!');
    expect(html).toContain('✦ Ascend');
  });

  it('renders disabled Rest button when canBench is false', () => {
    const unit = makeMockUnit();
    const onInspect = vi.fn();
    const onBench = vi.fn();
    const html = renderToStaticMarkup(
      <HeroCard unit={unit} onInspect={onInspect} onBench={onBench} canBench={false} />
    );

    expect(html).toContain('disabled=""');
    expect(html).toContain('Rest');
  });
});
