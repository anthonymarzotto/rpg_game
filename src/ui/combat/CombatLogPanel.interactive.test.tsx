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
});
