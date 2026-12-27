import { describe, it, expect } from 'vitest';
import { getClassDisplayName } from './classDisplay';
import { formatConditionBadge } from '../combat/conditionBadges';
import { renderToStaticMarkup } from 'react-dom/server';
import { SvgD20 } from '../combat/DiceTumblerTray';

describe('UI formatting & SVG ID integrity (Phase 1)', () => {
  it('formats canonical class display names from CLASSES_BY_ID including multi-word/compound classes and Novice', () => {
    expect(getClassDisplayName(undefined)).toBe('Novice');
    expect(getClassDisplayName('novice')).toBe('Novice');
    expect(getClassDisplayName('cat-burglar')).toBe('Cat Burglar');
    expect(getClassDisplayName('shield-bearer')).toBe('Shieldbearer');
    expect(getClassDisplayName('blade-singer')).toBe('Bladesinger');
    expect(getClassDisplayName('battle-priest')).toBe('Battle Priest');
    expect(getClassDisplayName('trap-master')).toBe('Trapmaster');
    expect(getClassDisplayName('dream-walker')).toBe('Dreamwalker');
    expect(getClassDisplayName('shadow-mancer')).toBe('Shadowmancer');
    expect(getClassDisplayName('weapon-master')).toBe('Weapon Master');
    expect(getClassDisplayName('dark-knight')).toBe('Dark Knight');
  });

  it('preserves full multi-word condition tooltip name for MORTAL_EBB without truncating', () => {
    const badge = formatConditionBadge(
      { type: 'MORTAL_EBB', durationTurns: 1, sourceUnitId: 'theurge-1' },
      () => 'Theurge'
    );
    expect(badge.tooltip.name).toBe('MORTAL EBB');
    expect(badge.title).toContain('MORTAL EBB (1 turn remaining)');
  });

  it('generates distinct SVG linearGradient IDs across two simultaneous SvgD20 dice', () => {
    const html = renderToStaticMarkup(
      <div>
        <SvgD20 value={14} displayNumber={14} />
        <SvgD20 value={9} displayNumber={9} isDiscarded />
      </div>
    );
    const goldIds = Array.from(html.matchAll(/id="([^"]*facetGold[^"]*)"/g)).map((m) => m[1]);
    expect(goldIds).toHaveLength(2);
    expect(goldIds[0]).not.toBe(goldIds[1]);
  });

  it('formats negative stat modifiers cleanly without double signs in floating combat text', async () => {
    const { collectResolutionFloatingTexts } = await import('../combat/useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { STRIKE } = await import('../../data/packages/novice');

    const arena = createRadialArena(3);
    const actor = createRecruit('actor', 'Actor');
    const target = createRecruit('target', 'Target', { faction: 'ENEMY' });
    arena.setUnitPosition('actor', { q: 0, r: 0 });
    arena.setUnitPosition('target', { q: 1, r: 0 });
    const state = createCombatState(arena, [actor, target], 'actor');

    const items = collectResolutionFloatingTexts(
      state,
      {
        type: 'BUFF',
        targetUnitId: 'target',
        modifierApplied: { stat: 'armor', value: -2, durationTurns: 2 },
        events: [
          {
            type: 'STATUS_APPLIED',
            targetUnitId: 'target',
            modifier: { stat: 'armor', value: -2, durationTurns: 2 }
          }
        ]
      },
      STRIKE,
      { q: 1, r: 0 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      'target'
    );

    expect(items.some((i) => i.text === '-2 ARMOR')).toBe(true);
    expect(items.some((i) => i.text.includes('+-'))).toBe(false);
  });
});
