import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ActiveSquadDock } from './ActiveSquadDock';
import { Unit } from '../../core/types/unit';

function makeMockUnit(id: string, name: string): Unit {
  return {
    id,
    name,
    gender: 'male',
    race: 'human',
    faction: 'PLAYER',
    baseAttributes: { force: 0, finesse: 0, focus: 0 },
    effectiveVitals: { maxHp: 20, maxAp: 3, movement: 3, armor: 0, defenseDc: 10 },
    progression: {
      unitId: id,
      currentLevel: 0,
      constellation: [],
      accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
      archetypePoints: { fighter: 0, rogue: 0, mage: 0 }
    },
    loadout: {
      activeClassId: 'novice',
      signatureAbilityId: 'strike',
      wildcardAbilityIds: [],
      wildcardPassiveIds: []
    },
    starterAbilityIds: ['strike']
  } as unknown as Unit;
}

describe('ActiveSquadDock Component', () => {
  it('renders hero cards, clear squad capacity copy, and direct free Welcome Novice CTA when no reserve fits', () => {
    const squad = [makeMockUnit('h1', 'Roland'), makeMockUnit('h2', 'Lyra')];
    const html = renderToStaticMarkup(
      <ActiveSquadDock
        activeSquad={squad}
        stage={1}
        onInspectHero={vi.fn()}
        onBenchHero={vi.fn()}
        onSwapHero={vi.fn()}
        hasFittingReserve={false}
        onRecruitNovice={vi.fn()}
        onOpenGuide={vi.fn()}
      />
    );

    expect(html).toContain('The Staging Dais');
    expect(html).toContain('20 / 40 Pts (2 Staged)');
    expect(html).toContain('Roland');
    expect(html).toContain('Lyra');
    expect(html).toContain('Room on the Dais');
    expect(html).toContain('20 pts open on the Dais');
    expect(html).not.toContain('pts remaining in Trial Budget');
    expect(html).toContain('data-testid="dais-recruit-novice-btn"');
    expect(html).toContain('+ Welcome a Novice');
    expect(html).not.toContain('(10 pts)');
    expect(html).toContain('data-testid="dais-help-btn"');
    expect(html).toContain('data-testid="vacant-dais-help-btn"');
    expect(html).toContain('>How Squad Points Work<');
    expect(html).not.toContain('for free');
    expect(html).not.toContain('Ascend a staged hero');
  });

  it('prompts staging from Campfire Commons without Welcome button when a reserve Wayfarer fits', () => {
    const squad = [makeMockUnit('h1', 'Roland')];
    const html = renderToStaticMarkup(
      <ActiveSquadDock
        activeSquad={squad}
        stage={1}
        onInspectHero={vi.fn()}
        onBenchHero={vi.fn()}
        onSwapHero={vi.fn()}
        hasFittingReserve={true}
        onRecruitNovice={vi.fn()}
      />
    );

    expect(html).toContain('30 pts open on the Dais');
    expect(html).toContain('Stage a resting Wayfarer from Campfire Commons');
    expect(html).not.toContain('data-testid="dais-recruit-novice-btn"');
  });

  it('shows swap/ascend copy without Welcome CTA when fewer than 10 pts remain open', () => {
    const squad = [makeMockUnit('h1', 'Roland'), makeMockUnit('h2', 'Lyra')];
    const html = renderToStaticMarkup(
      <ActiveSquadDock
        activeSquad={squad}
        deploymentBudget={25}
        onInspectHero={vi.fn()}
        onBenchHero={vi.fn()}
        onSwapHero={vi.fn()}
        hasFittingReserve={false}
        onRecruitNovice={vi.fn()}
      />
    );

    expect(html).toContain('5 pts open on the Dais');
    expect(html).toContain('Swap or Ascend a Wayfarer to use the remaining capacity.');
    expect(html).not.toContain('data-testid="dais-recruit-novice-btn"');
  });

  it('renders legacy fixed slots when maxSquadSize is specified without budget', () => {
    const squad = [makeMockUnit('h1', 'Roland'), makeMockUnit('h2', 'Lyra')];
    const html = renderToStaticMarkup(
      <ActiveSquadDock
        activeSquad={squad}
        maxSquadSize={3}
        onInspectHero={vi.fn()}
        onBenchHero={vi.fn()}
        onSwapHero={vi.fn()}
      />
    );

    expect(html).toContain('2 / 3');
    expect(html).toContain('Roland');
    expect(html).toContain('Lyra');
    expect(html).toContain('Open Dais Spot');
  });

  it('renders all 3 hero cards without vacant hint when squad uses full budget', () => {
    const squad = [
      makeMockUnit('h1', 'Roland'),
      makeMockUnit('h2', 'Lyra'),
      makeMockUnit('h3', 'Vael')
    ];
    const html = renderToStaticMarkup(
      <ActiveSquadDock
        activeSquad={squad}
        deploymentBudget={30}
        onInspectHero={vi.fn()}
        onBenchHero={vi.fn()}
        onSwapHero={vi.fn()}
      />
    );

    expect(html).toContain('30 / 30 Pts (3 Staged)');
    expect(html).toContain('Roland');
    expect(html).toContain('Lyra');
    expect(html).toContain('Vael');
    expect(html).not.toContain('Room on the Dais');
  });
});
