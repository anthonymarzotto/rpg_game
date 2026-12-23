// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { CombatArena, handleArenaContextMenu } from './CombatArena';
import { createNoviceSandboxEncounter } from '../../data/encounters/noviceSandbox';

describe('CombatArena', () => {
  afterEach(() => {
    cleanup();
  });

  it('Task 5.3: renders Export Trial button, encounter header, and is protected by TrialErrorBoundary', () => {
    const encounter = createNoviceSandboxEncounter();

    const { container } = render(
      <CombatArena
        encounter={encounter}
        onExit={vi.fn()}
      />
    );
    const html = container.innerHTML;

    // Header & controls
    expect(html).toContain('Tournament Bout');
    expect(html).toContain('Novice Sparring Bout');
    expect(html).toContain('Export Bout');
    expect(html).toContain('data-testid="btn-open-trial-export"');
    expect(html).toContain('data-testid="btn-toggle-dice-tray"');
    expect(html).toContain('🎲 Tray: ALL');
    expect(html).toContain('Reset Bout');

    // Arena container & canvas
    expect(html).toContain('combat-arena-container');
    expect(html).toContain('testbed-top-bar');
  });

  it('renders arena-ribbon-dock with streamlined InitiativeRibbon and UnitStatusCard', () => {
    const encounter = createNoviceSandboxEncounter();

    const { container } = render(
      <CombatArena
        encounter={encounter}
        onExit={vi.fn()}
      />
    );
    const html = container.innerHTML;

    // Initiative Ribbon Dock
    expect(html).toContain('arena-ribbon-dock');
    expect(html).toContain('initiative-ribbon-container');
    expect(html).toContain('title="Initiative Queue"');
    expect(html).toContain('⏳');
    expect(html).not.toContain('TURN QUEUE');
    expect(html).toContain('chip-active');
    expect(html).toContain('NOW');

    // Unit Status Card Overlay
    expect(html).toContain('combat-status-overlay');
    expect(html).toContain('unit-hud-card');
  });

  it('renders procedural astral backdrop layer and vignette', () => {
    const encounter = createNoviceSandboxEncounter();

    const { container } = render(
      <CombatArena
        encounter={encounter}
        onExit={vi.fn()}
      />
    );
    const html = container.innerHTML;

    expect(html).toContain('arena-backdrop-layer');
    expect(html).toContain('arena-backdrop-vignette');
    expect(html).toContain('/assets/backgrounds/background');
    expect(html).toContain('.webp');
  });

  it('omits legacy BattleVictoryModal in campaign mode with onVictory provided', () => {
    const encounter = createNoviceSandboxEncounter();

    const { container } = render(
      <CombatArena
        encounter={encounter}
        onVictory={vi.fn()}
        onExit={vi.fn()}
      />
    );
    const html = container.innerHTML;

    expect(html).not.toContain('victory-modal-backdrop');
    expect(html).not.toContain('Trial Triumph!');
  });

  it('cancels ability targeting back to IDLE and prevents default on canvas contextmenu', () => {
    const selectAction = vi.fn();
    const preventDefault = vi.fn();

    // 1. Right click in ABILITY targeting mode cancels ability back to IDLE
    handleArenaContextMenu({ preventDefault }, 'ABILITY', selectAction);
    expect(preventDefault).toHaveBeenCalled();
    expect(selectAction).toHaveBeenCalledWith(null);

    // 2. Right click in IDLE mode prevents default browser contextmenu without canceling
    preventDefault.mockClear();
    selectAction.mockClear();
    handleArenaContextMenu({ preventDefault }, 'IDLE', selectAction);
    expect(preventDefault).toHaveBeenCalled();
    expect(selectAction).not.toHaveBeenCalled();

    // 3. Right drag (isDrag = true) suppresses ability cancellation
    preventDefault.mockClear();
    selectAction.mockClear();
    handleArenaContextMenu({ preventDefault }, 'ABILITY', selectAction, true);
    expect(preventDefault).toHaveBeenCalled();
    expect(selectAction).not.toHaveBeenCalled();

    // 4. Canvas container is rendered within CombatArena DOM layout
    const encounter = createNoviceSandboxEncounter();
    const { container } = render(<CombatArena encounter={encounter} onExit={vi.fn()} />);
    expect(container.innerHTML).toContain('arena-canvas-container');
    expect(container.innerHTML).toContain('dev-zoom-controls');
  });

  it('renders pre-combat DeploymentBar with Auto-Arrange and Begin Trial controls on opening mount (UX.5)', () => {
    const encounter = createNoviceSandboxEncounter();
    const { container } = render(<CombatArena encounter={encounter} onExit={vi.fn()} />);
    const html = container.innerHTML;

    expect(html).toContain('data-testid="deployment-bar"');
    expect(html).toContain('Opening Formation');
    expect(html).toContain('data-testid="btn-deployment-auto-arrange"');
    expect(html).toContain('Auto-Arrange');
    expect(html).toContain('data-testid="btn-begin-trial"');
    expect(html).toContain('Begin Bout');
    expect(html).toContain('deployment-zone-tile');
  });

  it('renders Field Guide trigger in top bar and shows combat-ap-move SpriteHintBanner on PLAYER_ACTION turns', () => {
    const encounter = createNoviceSandboxEncounter();
    const { container } = render(<CombatArena encounter={encounter} onExit={vi.fn()} />);
    const deployHtml = container.innerHTML;

    expect(deployHtml).toContain('data-testid="combat-codex-btn"');
    expect(deployHtml).toContain('🧭 Field Guide');
    expect(deployHtml).not.toContain('data-testid="astral-codex-overlay"');
    expect(deployHtml).not.toContain('data-testid="sprite-hint-combat-ap-move"');

    cleanup();

    // Starting directly in PLAYER_ACTION with player acting first shows IDLE ActionBar + combat-ap-move Sprite hint
    const playerFirstEncounter = {
      ...encounter,
      units: encounter.units.map((placement) =>
        placement.unit.faction === 'PLAYER'
          ? {
              ...placement,
              unit: {
                ...placement.unit,
                effectiveVitals: { ...placement.unit.effectiveVitals, speed: 99 }
              }
            }
          : {
              ...placement,
              unit: {
                ...placement.unit,
                effectiveVitals: { ...placement.unit.effectiveVitals, speed: 1 }
              }
            }
      )
    };
    const { container: actionContainer } = render(
      <CombatArena
        encounter={playerFirstEncounter}
        startInDeployment={false}
        onExit={vi.fn()}
      />
    );
    const actionHtml = actionContainer.innerHTML;
    expect(actionHtml).toContain('data-testid="combat-sprite-hint-dock"');
    expect(actionHtml).toContain('data-testid="sprite-hint-combat-ap-move"');
    expect(actionHtml).toContain('Each Wayfarer has 3 AP per turn.');
  });

  it('opens read-only HeroProgressionDrawer in battle when a visible unit is inspected and renders no pinned card (UX.31)', () => {
    const encounter = createNoviceSandboxEncounter();
    const targetEnemy = encounter.units.find((u) => u.unit.faction === 'ENEMY')!;

    const { container } = render(
      <CombatArena
        encounter={encounter}
        onExit={vi.fn()}
      />
    );

    const enemyTile = container.querySelector(
      `[data-hex-coord="${targetEnemy.coord.q},${targetEnemy.coord.r}"]`
    );
    expect(enemyTile).not.toBeNull();
    fireEvent.click(enemyTile!);

    const html = container.innerHTML;
    expect(html).toContain('data-testid="hero-progression-drawer"');
    expect(html).toContain('Opposing Contender');
    expect(html).not.toContain('data-testid="pinned-unit-card"');
    expect(html).not.toContain('data-testid="select-active-class"');
  });
});
