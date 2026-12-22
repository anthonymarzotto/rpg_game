import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { InitiativeRibbon, dispatchRibbonUnitSelect } from './InitiativeRibbon';
import { createRadialArena } from '../../core/grid/templates';
import { createRecruit } from '../../core/units/unitFactory';
import { createCombatState } from '../../core/combat/resolver';

describe('InitiativeRibbon Component', () => {
  function setupTestState() {
    const arena = createRadialArena(3);
    const hero = createRecruit('hero-1', 'Alden', { faction: 'PLAYER' });
    const bandit = createRecruit('bandit-1', 'Bandit A', { faction: 'ENEMY' });

    arena.setUnitPosition('hero-1', { q: -1, r: 0 });
    arena.setUnitPosition('bandit-1', { q: 1, r: 0 });

    const state = createCombatState(arena, [hero, bandit], 'hero-1');
    return { state, hero, bandit };
  }

  it('renders minimalist hourglass anchor without redundant TURN QUEUE text', () => {
    const { state } = setupTestState();

    const html = renderToStaticMarkup(
      <InitiativeRibbon state={state} />
    );

    expect(html).toContain('initiative-ribbon-container');
    expect(html).toContain('initiative-label-box');
    expect(html).toContain('⏳');
    expect(html).not.toContain('TURN QUEUE');
  });

  it('renders projected turns with active NOW badge, turn numbers, and full names without truncation', () => {
    const { state } = setupTestState();

    const html = renderToStaticMarkup(
      <InitiativeRibbon state={state} />
    );

    expect(html).toContain('chip-active');
    expect(html).toContain('NOW');
    expect(html).toContain('chip-turn-index');
    expect(html).toContain('chip-player');
    expect(html).toContain('chip-enemy');
    expect(html).toContain('Alden');
    expect(html).toContain('Bandit A');
  });

  it('applies chip-highlighted class when highlightedUnitId matches', () => {
    const { state } = setupTestState();

    const html = renderToStaticMarkup(
      <InitiativeRibbon
        state={state}
        highlightedUnitId="bandit-1"
        onHoverUnit={vi.fn()}
      />
    );

    expect(html).toContain('chip-enemy chip-highlighted');
    expect(html).not.toContain('chip-player chip-highlighted');
  });

  it('does not apply chip-highlighted when highlightedUnitId is null', () => {
    const { state } = setupTestState();

    const html = renderToStaticMarkup(
      <InitiativeRibbon
        state={state}
        highlightedUnitId={null}
        onHoverUnit={vi.fn()}
      />
    );

    expect(html).not.toContain('chip-highlighted');
  });

  it('renders informative chip tooltip with name, level, class, and HP without raw CTB initiative', () => {
    const { state } = setupTestState();

    const html = renderToStaticMarkup(
      <InitiativeRibbon state={state} />
    );

    // Hero tooltip: Alden • Level 0 Novice • HP: 12/12
    expect(html).toContain('Alden • Level 0 Novice • HP: 12/12');
    expect(html).not.toContain('(Initiative:');
    expect(html).not.toContain('CTB');
  });

  it('renders turn order matching seeded 1d20 initiative rolls on encounter start', async () => {
    const { MockDiceRoller } = await import('../../core/combat/dice');
    const arena = createRadialArena(3);
    const hero = createRecruit('campaign-hero', 'Hero', { faction: 'PLAYER' });
    const bandit = createRecruit('enemy-bandit', 'Bandit', { faction: 'ENEMY' });
    arena.setUnitPosition('campaign-hero', { q: -1, r: 0 });
    arena.setUnitPosition('enemy-bandit', { q: 1, r: 0 });

    // Bandit rolls 19, Hero rolls 2 -> Bandit acts first!
    const mockRoller = new MockDiceRoller({ d20Rolls: [2, 19] });
    const state = createCombatState(arena, [hero, bandit], undefined, undefined, undefined, mockRoller);

    const html = renderToStaticMarkup(<InitiativeRibbon state={state} />);
    expect(state.activeUnitId).toBe('enemy-bandit');
    expect(html).toContain('chip-active');
    expect(html).toContain('Bandit');
  });

  it('renders shared party pool badge with Force, Finesse, and Focus XP counters', () => {
    const { state } = setupTestState();
    state.partyXpPool = { fighter: 3, rogue: 2, mage: 1 };

    const html = renderToStaticMarkup(<InitiativeRibbon state={state} />);
    expect(html).toContain('ribbon-party-xp');
    expect(html).toContain('⚡');
    expect(html).toContain('data-testid="ribbon-xp-frc"');
    expect(html).toContain('3');
    expect(html).toContain('2');
    expect(html).toContain('1');
    expect(html).toContain('Squad Combat XP Pool: 3 Force, 2 Finesse, 1 Focus');
  });

  it('renders circular SVG progress rings around chip avatars filling clockwise based on gauge', () => {
    const { state, bandit } = setupTestState();
    // bandit is not currently active, set gauge to 50
    state.units.get(bandit.id)!.initiativeGauge = 50;

    const html = renderToStaticMarkup(<InitiativeRibbon state={state} />);

    // Renders SVG gauge ring
    expect(html).toContain('chip-gauge-ring');
    expect(html).toContain('chip-gauge-track');
    expect(html).toContain('chip-gauge-fill');

    // Circumference for r=18: 2 * Math.PI * 18 ≈ 113.1
    // Active player unit (hero) has 100% gauge -> stroke-dashoffset: 0
    expect(html).toContain('class="chip-gauge-fill player"');
    expect(html).toContain('stroke-dashoffset="0"');

    // Enemy unit with 50% gauge -> stroke-dashoffset: 113.1 * 0.5 = 56.55
    expect(html).toContain('class="chip-gauge-fill enemy"');
    expect(html).toContain('stroke-dashoffset="56.55"');
  });

  it('renders veiled chip-stealthed styling and suppresses highlight/HP leak for concealed hostile STEALTH enemies (B.4)', () => {
    const { state, bandit } = setupTestState();
    state.units.get(bandit.id)!.activeConditions.push({
      type: 'STEALTH',
      durationTurns: 2,
      sourceUnitId: bandit.id
    });

    const html = renderToStaticMarkup(
      <InitiativeRibbon
        state={state}
        highlightedUnitId={bandit.id}
      />
    );

    expect(html).toContain('chip-stealthed');
    expect(html).toContain('Bandit A • Concealed');
    expect(html).not.toContain('chip-highlighted');
    expect(html).not.toContain('chip-pinned');
  });

  it('dispatches onSelectUnit (camera pan only) for visible units and suppresses it for concealed STEALTH enemies', () => {
    const onSelectUnit = vi.fn();

    dispatchRibbonUnitSelect('hero-1', false, onSelectUnit);
    expect(onSelectUnit).toHaveBeenCalledTimes(1);
    expect(onSelectUnit).toHaveBeenCalledWith('hero-1');

    onSelectUnit.mockClear();
    dispatchRibbonUnitSelect('bandit-stealthed', true, onSelectUnit);
    expect(onSelectUnit).not.toHaveBeenCalled();
  });
});

