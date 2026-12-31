// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { CombatLogPanel } from './CombatLogPanel';
import { CombatLogEntry } from '../../core/combat/types';

describe('CombatLogPanel Interactive Unit Filter', () => {
  afterEach(() => {
    cleanup();
  });

  const heroEntry: CombatLogEntry = {
    turnNumber: 1,
    actorUnitId: 'hero-1',
    faction: 'PLAYER',
    affectedUnitIds: ['hero-1', 'boss-1'],
    actionId: 'slash',
    message: 'Hero used Slash on Boss.',
    metadata: {
      type: 'ATTACK',
      actor: 'Hero',
      ability: 'Slash',
      target: 'Boss',
      hitOutcome: 'SOLID_HIT',
      damageTotal: '5'
    }
  };

  const bossEntry: CombatLogEntry = {
    turnNumber: 2,
    actorUnitId: 'boss-1',
    faction: 'ENEMY',
    affectedUnitIds: ['boss-1', 'minion-1'],
    actionId: 'rally',
    message: 'Boss rallied Minion.',
    metadata: {
      type: 'BUFF',
      actor: 'Boss',
      ability: 'Rally',
      target: 'Minion',
      effects: [
        { kind: 'MODIFIER', label: 'Rally', entries: [{ stat: 'Attack', value: 1 }] }
      ]
    }
  };

  it('filters cards to only relevant actions when a specific unit is selected', () => {
    const { container } = render(
      <CombatLogPanel
        logEntries={[heroEntry, bossEntry]}
        turnNumber={2}
      />
    );
    const select = container.querySelector('select.log-unit-select') as HTMLSelectElement;
    expect(select).not.toBeNull();

    // Filtering to hero-1: Slash visible, Rally hidden
    fireEvent.change(select, { target: { value: 'hero-1' } });
    expect(container.textContent).toContain('Slash');
    expect(container.textContent).not.toContain('Rally');

    // Filtering to minion-1: Rally visible (affected), Slash hidden
    fireEvent.change(select, { target: { value: 'minion-1' } });
    expect(container.textContent).toContain('Rally');
    expect(container.textContent).not.toContain('Slash');
  });

  it('displays empty state hint when a unit with zero matching actions is selected', () => {
    const { container } = render(
      <CombatLogPanel
        logEntries={[heroEntry, bossEntry]}
        turnNumber={2}
        combatants={[
          { id: 'hero-1', name: 'Hero' },
          { id: 'boss-1', name: 'Boss' },
          { id: 'spectator-1', name: 'Spectator' }
        ]}
      />
    );
    const select = container.querySelector('select.log-unit-select') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'spectator-1' } });

    expect(container.textContent).toContain('No actions logged for Spectator yet.');
    expect(container.textContent).not.toContain('Slash');
    expect(container.textContent).not.toContain('Rally');
  });

  it('supports filtering ZONE_OF_CONTROL cards by guardian unit', () => {
    const entry: CombatLogEntry = {
      turnNumber: 5,
      actorUnitId: 'enemy-skirmisher',
      faction: 'ENEMY',
      affectedUnitIds: ['enemy-skirmisher', 'player-shieldbearer'],
      actionId: 'zone_of_control_halted',
      message: "🛡️ [Zone of Control] Ash Stalker's advance was halted by Bastion's Phalanx Front!",
      metadata: {
        type: 'ZONE_OF_CONTROL',
        actor: 'Ash Stalker',
        guardian: 'Bastion',
        ability: 'Phalanx Front'
      }
    };

    const { container } = render(
      <CombatLogPanel logEntries={[entry]} turnNumber={5} />
    );
    const select = container.querySelector('select.log-unit-select') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'player-shieldbearer' } });

    expect(container.innerHTML).toContain('log-zoc-card');
    expect(container.innerHTML).toContain('faction-enemy');
    expect(container.textContent).toContain('🛡️ ZONE OF CONTROL');
    expect(container.textContent).toContain('Ash Stalker');
    expect(container.textContent).toContain('Bastion');
    expect(container.textContent).toContain('Phalanx Front');
  });

  it('renders unified multi-strike ATTACK card with nested per-strike rows, tooltips, and Cadence/Stagger tags', () => {
    const flurryEntry: CombatLogEntry = {
      turnNumber: 3,
      actorUnitId: 'pug-1',
      faction: 'PLAYER',
      affectedUnitIds: ['pug-1', 'foe-1'],
      actionId: 'flurry_of_blows',
      message: 'Pugilist used Flurry of Blows on Raider for 12 total damage.',
      metadata: {
        type: 'ATTACK',
        actor: 'Pugilist',
        ability: 'Flurry of Blows',
        target: 'Raider',
        hitOutcome: 'SOLID_HIT',
        damageTotal: '12',
        targetHp: 25,
        targetMaxHp: 37,
        strikeBreakdowns: [
          {
            strikeIndex: 1,
            targetHpBefore: 37,
            targetHpAfter: 33,
            cadenceStacksAfter: 1,
            diceBreakdown: {
              d20Rolls: [12],
              keptD20: 12,
              advantage: 'NORMAL',
              netModifier: 2,
              totalScore: 14,
              targetDefense: 12,
              defenseType: 'Evasion',
              hitOutcome: 'SOLID_HIT',
              damageDice: [{ sides: 4, roll: 3 }],
              damageModifier: 3,
              totalDamage: 4,
              modifierBreakdown: [{ label: 'Finesse', value: 2, source: 'ATTRIBUTE' }],
              damageBreakdownComponents: [{ label: '1d4', value: 3, source: 'DICE' }]
            }
          },
          {
            strikeIndex: 2,
            targetHpBefore: 33,
            targetHpAfter: 29,
            cadenceStacksAfter: 2,
            triggeredStagger: true,
            diceBreakdown: {
              d20Rolls: [10],
              keptD20: 10,
              advantage: 'NORMAL',
              netModifier: 4,
              totalScore: 14,
              targetDefense: 12,
              defenseType: 'Evasion',
              hitOutcome: 'SOLID_HIT',
              damageDice: [{ sides: 4, roll: 3 }],
              damageModifier: 3,
              totalDamage: 4,
              modifierBreakdown: [
                { label: 'Finesse', value: 2, source: 'ATTRIBUTE' },
                { label: "Infighter's Cadence (1x)", value: 2, source: 'MODIFIER' }
              ],
              damageBreakdownComponents: [{ label: '1d4', value: 3, source: 'DICE' }]
            }
          },
          {
            strikeIndex: 3,
            targetHpBefore: 29,
            targetHpAfter: 25,
            cadenceStacksAfter: 2,
            diceBreakdown: {
              d20Rolls: [4],
              keptD20: 4,
              advantage: 'NORMAL',
              netModifier: 6,
              totalScore: 10,
              targetDefense: 12,
              defenseType: 'Evasion',
              hitOutcome: 'MISS',
              damageDice: [],
              damageModifier: 3,
              totalDamage: 0,
              modifierBreakdown: [{ label: 'Finesse', value: 2, source: 'ATTRIBUTE' }]
            }
          }
        ]
      }
    };

    const { container, getByTestId } = render(
      <CombatLogPanel logEntries={[flurryEntry]} turnNumber={3} />
    );

    expect(getByTestId('log-multi-strike-badge').textContent).toContain('3 Strikes');
    expect(getByTestId('log-strike-list')).toBeDefined();
    expect(getByTestId('log-strike-row-1').textContent).toContain('14 vs DC 12');
    expect(getByTestId('log-strike-row-1').textContent).toContain('Cadence ×1');
    expect(getByTestId('log-strike-row-2').textContent).toContain('⚡ Staggered');
    expect(getByTestId('log-strike-row-3').textContent).toContain('Missed');
    expect(container.textContent).toContain('12 dmg (Total)');
  });
});
