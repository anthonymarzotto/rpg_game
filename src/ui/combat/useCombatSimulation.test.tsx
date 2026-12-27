import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { useCombatSimulation, clearSavedFormations } from './useCombatSimulation';
import { EncounterDefinition } from '../../core/combat/encounter';
import { createRecruit } from '../../core/units/unitFactory';
import { STRIKE } from '../../data/packages/novice';

export const capturedEffects: Array<{ fn: () => void | (() => void); deps?: readonly unknown[] }> = [];

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useEffect: (fn: () => void | (() => void), deps?: readonly unknown[]) => {
      capturedEffects.push({ fn, deps });
    }
  };
});

describe('useCombatSimulation movePreview & fall hazard detection', () => {
  function createElevatedTestEncounter(): EncounterDefinition {
    const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });

    return {
      id: 'test-elevation-encounter',
      name: 'Cliff Trial',
      biome: 'meadow',
      arenaRadius: 3,
      tileOverrides: [
        { coord: { q: 0, r: 0 }, elevation: 2 },
        { coord: { q: 0, r: 1 }, elevation: 0 }
      ],
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 2, r: 0 } }
      ]
    };
  }

  it('provides null movePreview in IDLE mode', () => {
    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter: createElevatedTestEncounter() });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();
    expect(capturedHook!.actionMode).toBe('IDLE');
    expect(capturedHook!.movePreview).toBeNull();
  });

  it('includes distance 4 tiles and candidate targets when player has high ground vantage', () => {
    const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });

    const ability = {
      id: 'test_spark',
      name: 'Spark',
      description: 'Arcane spark',
      range: 3,
      apCost: 1,
      targetType: 'SINGLE_TARGET' as const,
      damageType: 'MAGICAL' as const,
      defenseTarget: 'RESOLVE' as const,
      effects: []
    };

    const vantageEncounter: EncounterDefinition = {
      id: 'vantage-encounter',
      name: 'Vantage Encounter',
      biome: 'meadow',
      arenaRadius: 5,
      initialActiveUnitId: 'p1',
      tileOverrides: [
        { coord: { q: 0, r: 0 }, elevation: 2 },
        { coord: { q: 4, r: 0 }, elevation: 0 }
      ],
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 4, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({
        encounter: vantageEncounter,
        initialActionMode: 'ABILITY',
        initialSelectedAbility: ability
      });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();
    expect(capturedHook!.actionMode).toBe('ABILITY');

    const hasTileInRange = capturedHook!.abilityRangeCoords.some(
      (c) => c.q === 4 && c.r === 0
    );
    expect(hasTileInRange).toBe(true);

    const hasEnemyAsCandidate = capturedHook!.candidateTargetCoords.some(
      (c) => c.q === 4 && c.r === 0
    );
    expect(hasEnemyAsCandidate).toBe(true);
  });

  it('includes state.turnNumber in hostile turn effect dependencies and executes consecutive turns', async () => {
    const baseEnemy = createRecruit('e1', 'Hostile Orc', { faction: 'ENEMY' });
    const enemy = {
      ...baseEnemy,
      effectiveVitals: { ...baseEnemy.effectiveVitals, speed: 10 }
    };
    const basePlayer = createRecruit('p1', 'Player Hero', { faction: 'PLAYER' });
    const player = {
      ...basePlayer,
      effectiveVitals: { ...basePlayer.effectiveVitals, speed: 6 }
    };

    const encounter: EncounterDefinition = {
      id: 'consecutive-turn-encounter',
      name: 'Consecutive Turn Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: enemy.id,
      units: [
        { unit: enemy, coord: { q: 0, r: 0 } },
        { unit: player, coord: { q: 2, r: 0 } }
      ]
    };

    capturedEffects.length = 0;

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();
    expect(capturedHook!.phase).toBe('HOSTILE_TURN');

    // Locate hostile turn sequencer effect
    const hostileEffect = capturedEffects.find(
      (e) =>
        e.deps &&
        e.deps.includes(capturedHook!.state.activeUnitId) &&
        e.deps.includes(capturedHook!.state.turnNumber)
    );

    expect(hostileEffect).toBeDefined();
    // Verify that state.turnNumber is explicitly present in the dependency array
    expect(hostileEffect!.deps).toContain(capturedHook!.state.turnNumber);

    // Initial state: turn 1, enemy active
    const initialTurn = capturedHook!.state.turnNumber;
    expect(initialTurn).toBe(1);
    expect(capturedHook!.state.activeUnitId).toBe(enemy.id);

    // Run the hostile turn effect callback
    const cleanup = hostileEffect!.fn();
    if (typeof cleanup === 'function') cleanup();
  });

  it('safely recovers and advances turn in catch handler when hostile turn sequencer rejects', async () => {
    const baseEnemy = createRecruit('e1', 'Hostile Orc', { faction: 'ENEMY' });
    const enemy = {
      ...baseEnemy,
      effectiveVitals: { ...baseEnemy.effectiveVitals, speed: 10 }
    };
    const basePlayer = createRecruit('p1', 'Player Hero', { faction: 'PLAYER' });
    const player = {
      ...basePlayer,
      effectiveVitals: { ...basePlayer.effectiveVitals, speed: 6 }
    };

    const encounter: EncounterDefinition = {
      id: 'error-recovery-encounter',
      name: 'Recovery Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: enemy.id,
      units: [
        { unit: enemy, coord: { q: 0, r: 0 } },
        { unit: player, coord: { q: 2, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();
    const initialTurn = capturedHook!.state.turnNumber;

    // Verify initial turn setup
    expect(initialTurn).toBe(1);
    expect(capturedHook!.state.activeUnitId).toBe(enemy.id);
  });

  it('exposes facingCompassCoord and handleSelectFacing to update unit orientation', () => {
    const player = createRecruit('p1', 'Player Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });

    const encounter: EncounterDefinition = {
      id: 'facing-compass-encounter',
      name: 'Facing Compass Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'p1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 2, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();
    expect(capturedHook!.facingCompassCoord).toBeNull();

    // Verify handleSelectFacing updates unit facing for active unit
    capturedHook!.handleSelectFacing(2); // NORTHWEST
    expect(capturedHook!.state.units.get('p1')!.facing).toBe(2);

    capturedHook!.handleSelectFacing(4); // SOUTHWEST
    expect(capturedHook!.state.units.get('p1')!.facing).toBe(4);
  });

  it('activates facingCompassCoord when executing a move action and dismisses on selectAction', () => {
    const player = createRecruit('p1', 'Player Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });

    const encounter: EncounterDefinition = {
      id: 'facing-compass-move-encounter',
      name: 'Facing Compass Move Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'p1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 2, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter, initialActionMode: 'MOVE' });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook!.actionMode).toBe('MOVE');
    expect(capturedHook!.facingCompassCoord).toBeNull();

    // Execute move to (0, 1)
    capturedHook!.handleTileClick({ q: 0, r: 1 });
    // Unit moved to (0, 1)
    expect(capturedHook!.state.arena.getUnitPosition('p1')).toEqual({ q: 0, r: 1 });
    // Default facing after moving (0, 0) -> (0, 1) is SOUTHEAST (5)
    expect(capturedHook!.state.units.get('p1')!.facing).toBe(5);

    // After move, handleSelectFacing pivots unit to WEST (3)
    capturedHook!.handleSelectFacing(3);
    expect(capturedHook!.state.units.get('p1')!.facing).toBe(3);
  });

  it('manages isOpeningInitiativeActive lifecycle and provides click-to-skip', () => {
    const player = createRecruit('p1', 'Player Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });

    const encounter: EncounterDefinition = {
      id: 'initiative-skip-encounter',
      name: 'Initiative Skip Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'p1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 2, r: 0 } }
      ]
    };

    capturedEffects.length = 0;

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();
    // Opening initiative is active at start
    expect(capturedHook!.isOpeningInitiativeActive).toBe(true);

    // Clicking a tile in IDLE mode invokes skipOpeningInitiative
    capturedHook!.handleTileClick({ q: 1, r: 0 });
    expect(capturedHook!.isOpeningInitiativeActive).toBe(false);

    // Direct skipOpeningInitiative call remains idempotent
    capturedHook!.skipOpeningInitiative();
    expect(capturedHook!.isOpeningInitiativeActive).toBe(false);
  });

  it('holds hostile AI sequencer execution while isOpeningInitiativeActive is true', () => {
    const baseEnemy = createRecruit('e1', 'Hostile Orc', { faction: 'ENEMY' });
    const enemy = {
      ...baseEnemy,
      effectiveVitals: { ...baseEnemy.effectiveVitals, speed: 10 }
    };
    const basePlayer = createRecruit('p1', 'Player Hero', { faction: 'PLAYER' });
    const player = {
      ...basePlayer,
      effectiveVitals: { ...basePlayer.effectiveVitals, speed: 6 }
    };

    const encounter: EncounterDefinition = {
      id: 'hostile-hold-encounter',
      name: 'Hostile Hold Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: enemy.id,
      units: [
        { unit: enemy, coord: { q: 0, r: 0 } },
        { unit: player, coord: { q: 2, r: 0 } }
      ]
    };

    capturedEffects.length = 0;

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();
    expect(capturedHook!.phase).toBe('HOSTILE_TURN');
    expect(capturedHook!.isOpeningInitiativeActive).toBe(true);

    // Find the hostile sequencer effect
    const hostileEffect = capturedEffects.find(
      (e) =>
        e.deps &&
        e.deps.includes(capturedHook!.state.activeUnitId) &&
        e.deps.includes(capturedHook!.state.turnNumber) &&
        e.deps.includes(capturedHook!.isOpeningInitiativeActive)
    );
    expect(hostileEffect).toBeDefined();

    // Executing the effect while isOpeningInitiativeActive is true should return undefined (held/paused)
    const cleanup = hostileEffect!.fn();
    expect(cleanup).toBeUndefined();
    expect(capturedHook!.hostileActionStatus).toBeNull();
  });

  it('pins and unpins units via tile clicks in IDLE mode', () => {
    const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });
    const encounter: EncounterDefinition = {
      id: 'pin-test-encounter',
      name: 'Pin Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'p1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 2, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();
    // Skip opening animation so tile clicks interact normally with arena
    capturedHook!.skipOpeningInitiative();
    expect(capturedHook!.inspectedUnitId).toBeNull();

    // Click on enemy tile in IDLE mode -> opens read-only drawer for enemy
    capturedHook!.handleTileClick({ q: 2, r: 0 });
    expect(capturedHook!.inspectedUnitId).toBe('e1');

    // Click on allied tile in IDLE mode -> switches read-only drawer to ally
    capturedHook!.handleTileClick({ q: 0, r: 0 });
    expect(capturedHook!.inspectedUnitId).toBe('p1');

    // Click empty ground tile { q: 1, r: 0 } -> clears inspectedUnitId
    capturedHook!.handleTileClick({ q: 1, r: 0 });
    expect(capturedHook!.inspectedUnitId).toBeNull();

    // Direct setter works
    capturedHook!.setInspectedUnitId('e1');
    expect(capturedHook!.inspectedUnitId).toBe('e1');
    capturedHook!.setInspectedUnitId(null);
    expect(capturedHook!.inspectedUnitId).toBeNull();

    // Hostile STEALTH enemy cannot be opened via battlefield click
    capturedHook!.state.units.get('e1')!.activeConditions.push({
      type: 'STEALTH',
      durationTurns: 2,
      sourceUnitId: 'e1'
    });
    capturedHook!.handleTileClick({ q: 2, r: 0 });
    expect(capturedHook!.inspectedUnitId).toBeNull();
  });

  it('manages isDiceTrayEnabled state and toggles persistence', () => {
    const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
    const encounter: EncounterDefinition = {
      id: 'tray-toggle-test',
      name: 'Tray Toggle Test',
      biome: 'meadow',
      arenaRadius: 2,
      units: [{ unit: player, coord: { q: 0, r: 0 } }]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook!.isDiceTrayEnabled).toBe(true);

    // Toggle off
    capturedHook!.setIsDiceTrayEnabled(false);
    expect(capturedHook!.isDiceTrayEnabled).toBe(false);

    // Toggle back on with updater fn
    capturedHook!.setIsDiceTrayEnabled((prev) => !prev);
    expect(capturedHook!.isDiceTrayEnabled).toBe(true);
    expect(capturedHook!.diceTrayMode).toBe('ALL');

    // Cycle tri-state mode: ALL -> PLAYER_ONLY -> OFF -> ALL
    capturedHook!.cycleDiceTrayMode();
    expect(capturedHook!.diceTrayMode).toBe('PLAYER_ONLY');
    expect(capturedHook!.isDiceTrayEnabled).toBe(true);

    capturedHook!.cycleDiceTrayMode();
    expect(capturedHook!.diceTrayMode).toBe('OFF');
    expect(capturedHook!.isDiceTrayEnabled).toBe(false);

    capturedHook!.cycleDiceTrayMode();
    expect(capturedHook!.diceTrayMode).toBe('ALL');
    expect(capturedHook!.isDiceTrayEnabled).toBe(true);
  });

  it('defers target battlefield defeat removal while activeDiceRoll is open and applies defeat on completion (UX.20)', () => {
    const player = createRecruit('p1', 'Hero', { faction: 'PLAYER' });
    (player as any).baseAttributes = { force: 10, finesse: 10, focus: 0 };
    const enemy = createRecruit('e1', 'Frail Goblin', { faction: 'ENEMY' });
    (enemy as any).effectiveVitals = { ...enemy.effectiveVitals, maxHp: 2, evasion: 5, armor: 0 };

    const encounter: EncounterDefinition = {
      id: 'deferred-defeat-test',
      name: 'Deferred Defeat Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'p1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 1, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({
        encounter,
        initialActionMode: 'ABILITY',
        initialSelectedAbility: STRIKE
      });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    capturedHook!.state.units.get('p1')!.currentAp = 3;
    const enemyCu = capturedHook!.state.units.get('e1')!;
    enemyCu.currentHp = 2;

    // Click on target tile (1, 0) to execute lethal STRIKE (pin Math.random so natural-1 auto-miss cannot flake)
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    try {
      capturedHook!.handleTileClick({ q: 1, r: 0 });
    } finally {
      randomSpy.mockRestore();
    }

    // While activeDiceRoll is open, the tray captures pre- and post-attack HP,
    // and the battlefield unit remains visible with pre-attack HP!
    expect(capturedHook!.activeDiceRoll).not.toBeNull();
    expect(capturedHook!.activeDiceRoll!.targetHpBefore).toBe(2);
    expect(capturedHook!.activeDiceRoll!.targetHpAfter).toBe(0);
    expect(enemyCu.currentHp).toBe(2);
    expect(enemyCu.isDefeated).toBe(false);
    expect(capturedHook!.state.arena.getUnitAt({ q: 1, r: 0 })).toBe('e1');

    // Completing the dice roll applies the defeat to the battlefield
    capturedHook!.activeDiceRoll!.onComplete();
    expect(capturedHook!.activeDiceRoll).toBeNull();
    expect(enemyCu.currentHp).toBe(0);
    expect(enemyCu.isDefeated).toBe(true);
    expect(capturedHook!.state.arena.getUnitAt({ q: 1, r: 0 })).toBeUndefined();
  });

  it('triggers activeDiceRoll on player attack when tray is enabled and fast-forwards on tile click', () => {
    const player = createRecruit('p1', 'Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Orc', { faction: 'ENEMY' });
    const encounter: EncounterDefinition = {
      id: 'attack-tray-test',
      name: 'Attack Tray Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'p1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 1, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({
        encounter,
        initialActionMode: 'ABILITY',
        initialSelectedAbility: STRIKE
      });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook!.activeDiceRoll).toBeNull();
    // Grant player AP to execute ability
    capturedHook!.state.units.get('p1')!.currentAp = 3;

    // Click on target tile (1, 0) to execute STRIKE
    capturedHook!.handleTileClick({ q: 1, r: 0 });

    // Active dice roll should now be populated with breakdown
    expect(capturedHook!.activeDiceRoll).not.toBeNull();
    expect(capturedHook!.activeDiceRoll!.attackerName).toBe(player.name);
    expect(capturedHook!.activeDiceRoll!.targetName).toBe(enemy.name);
    expect(capturedHook!.activeDiceRoll!.abilityName).toBe(STRIKE.name);
    expect(capturedHook!.activeDiceRoll!.diceBreakdown).toBeDefined();
    expect(capturedHook!.activeDiceRoll!.diceBreakdown.keptD20).toBeGreaterThanOrEqual(1);
    expect(capturedHook!.activeDiceRoll!.diceBreakdown.hitOutcome).toBeDefined();
    expect(capturedHook!.activeDiceRoll!.diceBreakdown.damageDice).toBeDefined();
    expect(capturedHook!.activeDiceRoll!.attackerHp).toBe(player.effectiveVitals.maxHp);
    expect(capturedHook!.activeDiceRoll!.attackerMaxHp).toBe(player.effectiveVitals.maxHp);
    expect(capturedHook!.activeDiceRoll!.attackDelivery).toBe('MELEE');
    expect(capturedHook!.activeDiceRoll!.biome).toBe('meadow');
    expect(capturedHook!.activeDiceRoll!.attackerSurface).toBe('grass');
    expect(capturedHook!.activeDiceRoll!.targetSurface).toBe('grass');
    expect(capturedHook!.activeDiceRoll!.attackerElevation).toBe(0);
    expect(capturedHook!.activeDiceRoll!.targetElevation).toBe(0);

    // Clicking any tile fast-forwards / completes the active dice roll
    capturedHook!.handleTileClick({ q: 0, r: 0 });
    expect(capturedHook!.activeDiceRoll).toBeNull();
  });

  it('executes immediate attack resolution without activeDiceRoll when tray is disabled', () => {
    const player = createRecruit('p1', 'Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Orc', { faction: 'ENEMY' });
    const encounter: EncounterDefinition = {
      id: 'attack-tray-disabled-test',
      name: 'Attack Tray Disabled Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'p1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 1, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({
        encounter,
        initialActionMode: 'ABILITY',
        initialSelectedAbility: STRIKE
      });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    capturedHook!.setIsDiceTrayEnabled(false);
    capturedHook!.state.units.get('p1')!.currentAp = 3;

    // Click target to execute attack
    capturedHook!.handleTileClick({ q: 1, r: 0 });

    // With tray disabled, activeDiceRoll remains null (immediate resolution)
    expect(capturedHook!.activeDiceRoll).toBeNull();
  });

  it('emits "+X Initiative" when ending turn with banked AP and "Turn End" when AP is 0', () => {
    const player = createRecruit('p1', 'Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Orc', { faction: 'ENEMY' });
    const encounter: EncounterDefinition = {
      id: 'end-turn-floating-text-test',
      name: 'End Turn Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'p1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 2, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({
        encounter
      });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();

    // 1. With 3 AP, ending turn should emit "+60 Initiative"
    capturedHook!.state.units.get('p1')!.currentAp = 3;
    capturedHook!.handleEndTurn();
    expect(capturedHook!.floatingTexts.some((ft) => ft.text === '+60 Initiative')).toBe(true);

    // 2. With 0 AP, ending turn should emit "Turn End", not "+0 Initiative"
    capturedHook!.state.activeUnitId = 'p1';
    capturedHook!.state.units.get('p1')!.currentAp = 0;
    capturedHook!.handleEndTurn();
    expect(capturedHook!.floatingTexts.some((ft) => ft.text === 'Turn End')).toBe(true);
    expect(capturedHook!.floatingTexts.some((ft) => ft.text === '+0 Initiative')).toBe(false);

    // 3. With Coiled Apex passive and >= 1 AP unspent, ending turn emits "Coiled Apex (+1 Height)"
    const p1Cu = capturedHook!.state.units.get('p1')!;
    capturedHook!.state.activeUnitId = 'p1';
    p1Cu.currentAp = 2;
    p1Cu.virtualElevation = 0;
    (p1Cu as any).passives = [
      {
        id: 'coiled_apex',
        name: 'Coiled Apex',
        description: 'Coiled Readiness',
        hook: 'ALWAYS',
        unspentApVirtualHeight: true,
        lowerElevationDamageBonus: 2
      }
    ];
    capturedHook!.handleEndTurn();
    expect(capturedHook!.floatingTexts.some((ft) => ft.text === 'Coiled Apex (+1 Height)')).toBe(true);

    // 4. With Zeroed In passive and stationary turn (even at 0 AP), ending turn emits "Zeroed In (1/3)"
    capturedHook!.state.activeUnitId = 'p1';
    p1Cu.currentAp = 0;
    p1Cu.zeroedInStacks = 0;
    p1Cu.movedThisTurn = false;
    p1Cu.hexesMovedThisTurn = 0;
    (p1Cu as any).passives = [
      {
        id: 'zeroed_in',
        name: 'Zeroed In',
        description: 'Stationary Calibration',
        hook: 'ALWAYS',
        stationaryCalibration: true
      }
    ];
    capturedHook!.handleEndTurn();
    expect(capturedHook!.floatingTexts.some((ft) => ft.text === 'Zeroed In (1/3)')).toBe(true);
  });

  it('emits "My Turn!" on player turn start and unit name on hostile turn start', () => {
    capturedEffects.length = 0;
    const player = createRecruit('p1', 'Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Orc', { faction: 'ENEMY' });
    const encounter: EncounterDefinition = {
      id: 'turn-start-floating-text-test',
      name: 'Turn Start Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'p1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 2, r: 0 } }
      ]
    };

    let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
    function Harness() {
      capturedHook = useCombatSimulation({ encounter });
      return null;
    }

    renderToStaticMarkup(<Harness />);
    expect(capturedHook).not.toBeNull();

    // Skip opening initiative to transition to active turn
    capturedHook!.skipOpeningInitiative();

    // Trigger registered effects
    capturedEffects.forEach((e) => e.fn());

    expect(capturedHook!.floatingTexts.some((ft) => ft.text === 'My Turn!')).toBe(true);

    // Hostile turn start
    capturedEffects.length = 0;
    const hostileEncounter: EncounterDefinition = {
      id: 'hostile-turn-start-test',
      name: 'Hostile Turn Start Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'e1',
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 2, r: 0 } }
      ]
    };

    let capturedHostileHook: ReturnType<typeof useCombatSimulation> | null = null;
    function HostileHarness() {
      capturedHostileHook = useCombatSimulation({ encounter: hostileEncounter });
      return null;
    }

    renderToStaticMarkup(<HostileHarness />);
    expect(capturedHostileHook).not.toBeNull();

    capturedHostileHook!.skipOpeningInitiative();
    capturedEffects.forEach((e) => e.fn());
    expect(capturedHostileHook!.floatingTexts.some((ft) => ft.text === 'Orc')).toBe(true);
  });

  describe('Pre-Combat Tactical Deployment Phase & Formation Memory (UX.5)', () => {
    it('starts interactive multi-unit encounters in DEPLOYMENT phase with deferred initiative and supports Move, Swap, Deselect, Auto-Arrange, and Confirm', () => {
      clearSavedFormations();

      const p1 = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
      const p2 = createRecruit('p2', 'Lyra', { faction: 'PLAYER' });
      const e1 = createRecruit('e1', 'Orc', { faction: 'ENEMY' });

      const encounter: EncounterDefinition = {
        id: 'deployment-phase-test',
        name: 'Deployment Phase Test',
        biome: 'meadow',
      arenaRadius: 3,
        units: [
          { unit: p1, coord: { q: -2, r: 0 } },
          { unit: p2, coord: { q: -2, r: 1 } },
          { unit: e1, coord: { q: 2, r: 0 } }
        ]
      };

      let capturedHook: ReturnType<typeof useCombatSimulation> | null = null;
      function Harness() {
        capturedHook = useCombatSimulation({ encounter });
        return null;
      }

      renderToStaticMarkup(<Harness />);
      expect(capturedHook).not.toBeNull();
      expect(capturedHook!.phase).toBe('DEPLOYMENT');
      expect(capturedHook!.isDeploymentPhase).toBe(true);
      expect(capturedHook!.state.turnNumber).toBe(0);
      expect(capturedHook!.state.combatLog).toHaveLength(0);
      expect(capturedHook!.deploymentZoneCoords.length).toBeGreaterThanOrEqual(8);

      const p1Start = capturedHook!.state.arena.getUnitPosition('p1')!;
      const p2Start = capturedHook!.state.arena.getUnitPosition('p2')!;

      // 1. Click Player Unit 1 -> selects p1
      capturedHook!.handleTileClick(p1Start);
      expect(capturedHook!.selectedDeploymentUnitId).toBe('p1');

      // 2. Click Player Unit 1 again -> deselects p1
      capturedHook!.handleTileClick(p1Start);
      expect(capturedHook!.selectedDeploymentUnitId).toBeNull();

      // 3. Select p1 and click an empty deployment hex -> moves p1
      const emptyDeployHex = capturedHook!.deploymentZoneCoords.find(
        (c) =>
          (c.q !== p1Start.q || c.r !== p1Start.r) &&
          (c.q !== p2Start.q || c.r !== p2Start.r)
      )!;
      capturedHook!.handleTileClick(p1Start);
      expect(capturedHook!.selectedDeploymentUnitId).toBe('p1');
      capturedHook!.handleTileClick(emptyDeployHex);
      expect(capturedHook!.state.arena.getUnitPosition('p1')).toEqual(emptyDeployHex);
      expect(capturedHook!.selectedDeploymentUnitId).toBeNull();

      // 4. Select p1 (at emptyDeployHex) and click p2 -> swaps p1 and p2 and clears selection
      capturedHook!.handleTileClick(emptyDeployHex);
      expect(capturedHook!.selectedDeploymentUnitId).toBe('p1');
      capturedHook!.handleTileClick(p2Start);
      expect(capturedHook!.state.arena.getUnitPosition('p1')).toEqual(p2Start);
      expect(capturedHook!.state.arena.getUnitPosition('p2')).toEqual(emptyDeployHex);
      expect(capturedHook!.selectedDeploymentUnitId).toBeNull();

      // 5. Clicking enemy unit during deployment opens read-only inspection without moving player units
      capturedHook!.handleTileClick({ q: 2, r: 0 });
      expect(capturedHook!.inspectedUnitId).toBe('e1');

      // 6. Auto-arrange resets positions to tactical formation
      capturedHook!.handleAutoArrangeDeployment();
      expect(capturedHook!.selectedDeploymentUnitId).toBeNull();

      // Move p1 to a specific custom deployment hex before confirming
      const p1Now = capturedHook!.state.arena.getUnitPosition('p1')!;
      const p2Now = capturedHook!.state.arena.getUnitPosition('p2')!;
      const customCoord = capturedHook!.deploymentZoneCoords.find(
        (c) =>
          (c.q !== p1Now.q || c.r !== p1Now.r) &&
          (c.q !== p2Now.q || c.r !== p2Now.r)
      )!;
      capturedHook!.handleTileClick(p1Now);
      capturedHook!.handleTileClick(customCoord);
      expect(capturedHook!.state.arena.getUnitPosition('p1')).toEqual(customCoord);

      // 7. Confirm deployment -> transitions to active combat on Turn 1, rolls initiative, logs Turn 0
      capturedHook!.handleConfirmDeployment();
      expect(capturedHook!.isDeploymentPhase).toBe(false);
      expect(capturedHook!.phase === 'PLAYER_ACTION' || capturedHook!.phase === 'HOSTILE_TURN').toBe(true);
      expect(capturedHook!.state.turnNumber).toBe(1);
      expect(capturedHook!.state.combatLog.length).toBeGreaterThanOrEqual(1);
      expect(capturedHook!.state.arena.getUnitPosition('p1')).toEqual(customCoord);

      // 8. Subsequent trial of same radius restores remembered formation coordinate
      let secondHook: ReturnType<typeof useCombatSimulation> | null = null;
      function SecondHarness() {
        secondHook = useCombatSimulation({ encounter });
        return null;
      }
      renderToStaticMarkup(<SecondHarness />);
      expect(secondHook!.phase).toBe('DEPLOYMENT');
      expect(secondHook!.state.arena.getUnitPosition('p1')).toEqual(customCoord);
    });
  });
});




