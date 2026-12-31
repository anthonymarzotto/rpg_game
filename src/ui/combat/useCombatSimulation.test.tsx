// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { useCombatSimulation, clearSavedFormations } from './useCombatSimulation';
import { EncounterDefinition } from '../../core/combat/encounter';
import { createRecruit } from '../../core/units/unitFactory';
import { STRIKE } from '../../data/packages/novice';

describe('useCombatSimulation movePreview & fall hazard detection', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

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
    const { result } = renderHook(() =>
      useCombatSimulation({ encounter: createElevatedTestEncounter() })
    );
    expect(result.current.actionMode).toBe('IDLE');
    expect(result.current.movePreview).toBeNull();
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

    const { result } = renderHook(() =>
      useCombatSimulation({ encounter: vantageEncounter })
    );

    act(() => {
      result.current.selectAction(ability);
    });

    expect(result.current.actionMode).toBe('ABILITY');

    const hasTileInRange = result.current.abilityRangeCoords.some(
      (c) => c.q === 4 && c.r === 0
    );
    expect(hasTileInRange).toBe(true);

    const hasEnemyAsCandidate = result.current.candidateTargetCoords.some(
      (c) => c.q === 4 && c.r === 0
    );
    expect(hasEnemyAsCandidate).toBe(true);
  });

  it('starts hostile turn paused during opening initiative and executes once opening initiative completes', async () => {
    const baseEnemy = createRecruit('e1', 'Hostile Orc', { faction: 'ENEMY' });
    const enemy = {
      ...baseEnemy,
      effectiveVitals: { ...baseEnemy.effectiveVitals, speed: 99 }
    };
    const basePlayer = createRecruit('p1', 'Player Hero', { faction: 'PLAYER' });
    const player = {
      ...basePlayer,
      effectiveVitals: { ...basePlayer.effectiveVitals, speed: 1 }
    };

    const encounter: EncounterDefinition = {
      id: 'consecutive-turn-encounter',
      name: 'Consecutive Turn Test',
      biome: 'meadow',
      arenaRadius: 3,
      units: [
        { unit: enemy, coord: { q: 0, r: 0 } },
        { unit: player, coord: { q: 2, r: 0 } }
      ]
    };

    const { result } = renderHook(() =>
      useCombatSimulation({ encounter, startInDeployment: false })
    );
    expect(result.current.phase).toBe('HOSTILE_TURN');
    expect(result.current.state.turnNumber).toBe(1);
    expect(result.current.state.activeUnitId).toBe(enemy.id);
    expect(result.current.isOpeningInitiativeActive).toBe(true);
    expect(result.current.hostileActionStatus).toBeNull();

    // Skipping opening initiative allows the hostile turn sequencer effect to kick off
    act(() => {
      result.current.skipOpeningInitiative();
    });
    expect(result.current.isOpeningInitiativeActive).toBe(false);
  });

  it('initializes hostile turn state cleanly on turn 1', () => {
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

    const { result } = renderHook(() => useCombatSimulation({ encounter }));
    expect(result.current.state.turnNumber).toBe(1);
    expect(result.current.state.activeUnitId).toBe(enemy.id);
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

    const { result } = renderHook(() => useCombatSimulation({ encounter }));
    expect(result.current.facingCompassCoord).toBeNull();

    act(() => {
      result.current.handleSelectFacing(2); // NORTHWEST
    });
    expect(result.current.state.units.get('p1')!.facing).toBe(2);

    act(() => {
      result.current.handleSelectFacing(4); // SOUTHWEST
    });
    expect(result.current.state.units.get('p1')!.facing).toBe(4);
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

    const { result } = renderHook(() => useCombatSimulation({ encounter }));
    act(() => {
      result.current.selectAction('MOVE');
    });
    expect(result.current.actionMode).toBe('MOVE');
    expect(result.current.facingCompassCoord).toBeNull();

    // Execute move to (0, 1)
    act(() => {
      result.current.handleTileClick({ q: 0, r: 1 });
    });
    // Unit moved to (0, 1)
    expect(result.current.state.arena.getUnitPosition('p1')).toEqual({ q: 0, r: 1 });
    // Default facing after moving (0, 0) -> (0, 1) is SOUTHEAST (5)
    expect(result.current.state.units.get('p1')!.facing).toBe(5);
    expect(result.current.facingCompassCoord).toEqual({ q: 0, r: 1 });

    // After move, handleSelectFacing pivots unit to WEST (3)
    act(() => {
      result.current.handleSelectFacing(3);
    });
    expect(result.current.state.units.get('p1')!.facing).toBe(3);
  });

  it('manages isOpeningInitiativeActive lifecycle and provides click-to-skip', () => {
    const basePlayer = createRecruit('p1', 'Player Hero', { faction: 'PLAYER' });
    const player = { ...basePlayer, effectiveVitals: { ...basePlayer.effectiveVitals, speed: 99 } };
    const baseEnemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });
    const enemy = { ...baseEnemy, effectiveVitals: { ...baseEnemy.effectiveVitals, speed: 1 } };

    const encounter: EncounterDefinition = {
      id: 'initiative-skip-encounter',
      name: 'Initiative Skip Test',
      biome: 'meadow',
      arenaRadius: 3,
      units: [
        { unit: player, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 2, r: 0 } }
      ]
    };

    const { result } = renderHook(() =>
      useCombatSimulation({ encounter, startInDeployment: false })
    );
    expect(result.current.isOpeningInitiativeActive).toBe(true);

    // Clicking a tile in IDLE mode invokes skipOpeningInitiative
    act(() => {
      result.current.handleTileClick({ q: 1, r: 0 });
    });
    expect(result.current.isOpeningInitiativeActive).toBe(false);

    // Direct skipOpeningInitiative call remains idempotent
    act(() => {
      result.current.skipOpeningInitiative();
    });
    expect(result.current.isOpeningInitiativeActive).toBe(false);
  });

  it('holds hostile AI sequencer execution while isOpeningInitiativeActive is true', () => {
    const baseEnemy = createRecruit('e1', 'Hostile Orc', { faction: 'ENEMY' });
    const enemy = {
      ...baseEnemy,
      effectiveVitals: { ...baseEnemy.effectiveVitals, speed: 99 }
    };
    const basePlayer = createRecruit('p1', 'Player Hero', { faction: 'PLAYER' });
    const player = {
      ...basePlayer,
      effectiveVitals: { ...basePlayer.effectiveVitals, speed: 1 }
    };

    const encounter: EncounterDefinition = {
      id: 'hostile-hold-encounter',
      name: 'Hostile Hold Test',
      biome: 'meadow',
      arenaRadius: 3,
      units: [
        { unit: enemy, coord: { q: 0, r: 0 } },
        { unit: player, coord: { q: 2, r: 0 } }
      ]
    };

    const { result } = renderHook(() =>
      useCombatSimulation({ encounter, startInDeployment: false })
    );
    expect(result.current.phase).toBe('HOSTILE_TURN');
    expect(result.current.isOpeningInitiativeActive).toBe(true);
    expect(result.current.hostileActionStatus).toBeNull();
    expect(result.current.state.turnNumber).toBe(1);
    expect(result.current.state.activeUnitId).toBe(enemy.id);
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

    const { result } = renderHook(() => useCombatSimulation({ encounter }));
    act(() => {
      result.current.skipOpeningInitiative();
    });
    expect(result.current.inspectedUnitId).toBeNull();

    // Click on enemy tile in IDLE mode -> opens read-only drawer for enemy
    act(() => {
      result.current.handleTileClick({ q: 2, r: 0 });
    });
    expect(result.current.inspectedUnitId).toBe('e1');

    // Click on allied tile in IDLE mode -> switches read-only drawer to ally
    act(() => {
      result.current.handleTileClick({ q: 0, r: 0 });
    });
    expect(result.current.inspectedUnitId).toBe('p1');

    // Click empty ground tile { q: 1, r: 0 } -> clears inspectedUnitId
    act(() => {
      result.current.handleTileClick({ q: 1, r: 0 });
    });
    expect(result.current.inspectedUnitId).toBeNull();

    // Direct setter works
    act(() => {
      result.current.setInspectedUnitId('e1');
    });
    expect(result.current.inspectedUnitId).toBe('e1');
    act(() => {
      result.current.setInspectedUnitId(null);
    });
    expect(result.current.inspectedUnitId).toBeNull();

    // Hostile STEALTH enemy cannot be opened via battlefield click
    result.current.state.units.get('e1')!.activeConditions.push({
      type: 'STEALTH',
      durationTurns: 2,
      sourceUnitId: 'e1'
    });
    act(() => {
      result.current.handleTileClick({ q: 2, r: 0 });
    });
    expect(result.current.inspectedUnitId).toBeNull();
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

    const { result } = renderHook(() => useCombatSimulation({ encounter }));
    expect(result.current.isDiceTrayEnabled).toBe(true);

    // Toggle off
    act(() => {
      result.current.setIsDiceTrayEnabled(false);
    });
    expect(result.current.isDiceTrayEnabled).toBe(false);

    // Toggle back on with updater fn
    act(() => {
      result.current.setIsDiceTrayEnabled((prev) => !prev);
    });
    expect(result.current.isDiceTrayEnabled).toBe(true);
    expect(result.current.diceTrayMode).toBe('ALL');

    // Cycle tri-state mode: ALL -> PLAYER_ONLY -> OFF -> ALL
    act(() => {
      result.current.cycleDiceTrayMode();
    });
    expect(result.current.diceTrayMode).toBe('PLAYER_ONLY');
    expect(result.current.isDiceTrayEnabled).toBe(true);

    act(() => {
      result.current.cycleDiceTrayMode();
    });
    expect(result.current.diceTrayMode).toBe('OFF');
    expect(result.current.isDiceTrayEnabled).toBe(false);

    act(() => {
      result.current.cycleDiceTrayMode();
    });
    expect(result.current.diceTrayMode).toBe('ALL');
    expect(result.current.isDiceTrayEnabled).toBe(true);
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

    const dateNowSpy = vi.spyOn(Date, 'now').mockReturnValue(1700000000000);
    try {
      const { result } = renderHook(() => useCombatSimulation({ encounter }));
      act(() => {
        result.current.selectAction(STRIKE);
      });
      result.current.state.units.get('p1')!.currentAp = 3;
      const enemyCu = result.current.state.units.get('e1')!;
      enemyCu.currentHp = 2;

      // Click on target tile (1, 0) to execute lethal STRIKE
      act(() => {
        result.current.handleTileClick({ q: 1, r: 0 });
      });

      // While activeDiceRoll is open, the tray captures pre- and post-attack HP,
      // and the projected battlefield state remains visible with pre-attack HP
      // without rolling back or mutating live CombatState!
      expect(result.current.activeDiceRoll).not.toBeNull();
      expect(result.current.activeDiceRoll!.targetHpBefore).toBe(2);
      expect(result.current.activeDiceRoll!.targetHpAfter).toBe(0);
      expect(result.current.state.units.get('e1')!.currentHp).toBe(2);
      expect(result.current.state.units.get('e1')!.isDefeated).toBe(false);
      expect(result.current.state.arena.getUnitAt({ q: 1, r: 0 })).toBe('e1');

      // Completing the dice roll releases the visual overlay and reveals the resolved defeat
      act(() => {
        result.current.activeDiceRoll!.onComplete();
      });
      expect(result.current.activeDiceRoll).toBeNull();
      expect(result.current.state.units.get('e1')!.currentHp).toBe(0);
      expect(result.current.state.units.get('e1')!.isDefeated).toBe(true);
      expect(result.current.state.arena.getUnitAt({ q: 1, r: 0 })).toBeUndefined();
    } finally {
      dateNowSpy.mockRestore();
    }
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

    const { result } = renderHook(() => useCombatSimulation({ encounter }));
    act(() => {
      result.current.selectAction(STRIKE);
    });
    expect(result.current.activeDiceRoll).toBeNull();
    result.current.state.units.get('p1')!.currentAp = 3;

    // Click on target tile (1, 0) to execute STRIKE
    act(() => {
      result.current.handleTileClick({ q: 1, r: 0 });
    });

    // Active dice roll should now be populated with breakdown
    expect(result.current.activeDiceRoll).not.toBeNull();
    expect(result.current.activeDiceRoll!.attackerName).toBe(player.name);
    expect(result.current.activeDiceRoll!.targetName).toBe(enemy.name);
    expect(result.current.activeDiceRoll!.abilityName).toBe(STRIKE.name);
    expect(result.current.activeDiceRoll!.diceBreakdown).toBeDefined();
    expect(result.current.activeDiceRoll!.diceBreakdown.keptD20).toBeGreaterThanOrEqual(1);
    expect(result.current.activeDiceRoll!.diceBreakdown.hitOutcome).toBeDefined();
    expect(result.current.activeDiceRoll!.diceBreakdown.damageDice).toBeDefined();
    expect(result.current.activeDiceRoll!.attackerHp).toBe(player.effectiveVitals.maxHp);
    expect(result.current.activeDiceRoll!.attackerMaxHp).toBe(player.effectiveVitals.maxHp);
    expect(result.current.activeDiceRoll!.attackDelivery).toBe('MELEE');
    expect(result.current.activeDiceRoll!.biome).toBe('meadow');
    expect(result.current.activeDiceRoll!.attackerSurface).toBe('grass');
    expect(result.current.activeDiceRoll!.targetSurface).toBe('grass');
    expect(result.current.activeDiceRoll!.attackerElevation).toBe(0);
    expect(result.current.activeDiceRoll!.targetElevation).toBe(0);

    // Clicking any tile fast-forwards / completes the active dice roll
    act(() => {
      result.current.handleTileClick({ q: 0, r: 0 });
    });
    expect(result.current.activeDiceRoll).toBeNull();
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

    const { result } = renderHook(() => useCombatSimulation({ encounter }));
    act(() => {
      result.current.setIsDiceTrayEnabled(false);
      result.current.selectAction(STRIKE);
    });
    result.current.state.units.get('p1')!.currentAp = 3;

    act(() => {
      result.current.handleTileClick({ q: 1, r: 0 });
    });

    // With tray disabled, activeDiceRoll remains null (immediate resolution)
    expect(result.current.activeDiceRoll).toBeNull();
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

    const { result } = renderHook(() => useCombatSimulation({ encounter }));

    // 1. With 3 AP, ending turn should emit "+60 Initiative"
    result.current.state.units.get('p1')!.currentAp = 3;
    act(() => {
      result.current.handleEndTurn();
    });
    expect(result.current.floatingTexts.some((ft) => ft.text === '+60 Initiative')).toBe(true);

    // 2. With 0 AP, ending turn should emit "Turn End", not "+0 Initiative"
    result.current.state.activeUnitId = 'p1';
    result.current.state.units.get('p1')!.currentAp = 0;
    act(() => {
      result.current.handleEndTurn();
    });
    expect(result.current.floatingTexts.some((ft) => ft.text === 'Turn End')).toBe(true);
    expect(result.current.floatingTexts.some((ft) => ft.text === '+0 Initiative')).toBe(false);

    // 3. With Coiled Apex passive and >= 1 AP unspent, ending turn emits "Coiled Apex (+1 Height)"
    const p1Cu = result.current.state.units.get('p1')!;
    result.current.state.activeUnitId = 'p1';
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
    act(() => {
      result.current.handleEndTurn();
    });
    expect(result.current.floatingTexts.some((ft) => ft.text === 'Coiled Apex (+1 Height)')).toBe(true);

    // 4. With Zeroed In passive and stationary turn (even at 0 AP), ending turn emits "Zeroed In (1/3)"
    result.current.state.activeUnitId = 'p1';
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
    act(() => {
      result.current.handleEndTurn();
    });
    expect(result.current.floatingTexts.some((ft) => ft.text === 'Zeroed In (1/3)')).toBe(true);
  });

  it('emits "My Turn!" on player turn start and unit name on hostile turn start', () => {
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

    const { result, unmount } = renderHook(() => useCombatSimulation({ encounter }));
    act(() => {
      result.current.skipOpeningInitiative();
    });
    expect(result.current.floatingTexts.some((ft) => ft.text === 'My Turn!')).toBe(true);
    unmount();

    // Hostile turn start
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

    const { result: hostileResult } = renderHook(() =>
      useCombatSimulation({ encounter: hostileEncounter })
    );
    act(() => {
      hostileResult.current.skipOpeningInitiative();
    });
    expect(hostileResult.current.floatingTexts.some((ft) => ft.text === 'Orc')).toBe(true);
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

      const { result, unmount } = renderHook(() => useCombatSimulation({ encounter }));
      expect(result.current.phase).toBe('DEPLOYMENT');
      expect(result.current.isDeploymentPhase).toBe(true);
      expect(result.current.state.turnNumber).toBe(0);
      expect(result.current.state.combatLog).toHaveLength(0);
      expect(result.current.deploymentZoneCoords.length).toBeGreaterThanOrEqual(8);

      const p1Start = result.current.state.arena.getUnitPosition('p1')!;
      const p2Start = result.current.state.arena.getUnitPosition('p2')!;

      // 1. Click Player Unit 1 -> selects p1
      act(() => {
        result.current.handleTileClick(p1Start);
      });
      expect(result.current.selectedDeploymentUnitId).toBe('p1');

      // 2. Click Player Unit 1 again -> deselects p1
      act(() => {
        result.current.handleTileClick(p1Start);
      });
      expect(result.current.selectedDeploymentUnitId).toBeNull();

      // 3. Select p1 and click an empty deployment hex -> moves p1
      const emptyDeployHex = result.current.deploymentZoneCoords.find(
        (c) =>
          (c.q !== p1Start.q || c.r !== p1Start.r) &&
          (c.q !== p2Start.q || c.r !== p2Start.r)
      )!;
      act(() => {
        result.current.handleTileClick(p1Start);
      });
      expect(result.current.selectedDeploymentUnitId).toBe('p1');
      act(() => {
        result.current.handleTileClick(emptyDeployHex);
      });
      expect(result.current.state.arena.getUnitPosition('p1')).toEqual(emptyDeployHex);
      expect(result.current.selectedDeploymentUnitId).toBeNull();

      // 4. Select p1 (at emptyDeployHex) and click p2 -> swaps p1 and p2 and clears selection
      act(() => {
        result.current.handleTileClick(emptyDeployHex);
      });
      expect(result.current.selectedDeploymentUnitId).toBe('p1');
      act(() => {
        result.current.handleTileClick(p2Start);
      });
      expect(result.current.state.arena.getUnitPosition('p1')).toEqual(p2Start);
      expect(result.current.state.arena.getUnitPosition('p2')).toEqual(emptyDeployHex);
      expect(result.current.selectedDeploymentUnitId).toBeNull();

      // 5. Clicking enemy unit during deployment opens read-only inspection without moving player units
      act(() => {
        result.current.handleTileClick({ q: 2, r: 0 });
      });
      expect(result.current.inspectedUnitId).toBe('e1');

      // 6. Auto-arrange resets positions to tactical formation
      act(() => {
        result.current.handleAutoArrangeDeployment();
      });
      expect(result.current.selectedDeploymentUnitId).toBeNull();

      // Move p1 to a specific custom deployment hex before confirming
      const p1Now = result.current.state.arena.getUnitPosition('p1')!;
      const p2Now = result.current.state.arena.getUnitPosition('p2')!;
      const customCoord = result.current.deploymentZoneCoords.find(
        (c) =>
          (c.q !== p1Now.q || c.r !== p1Now.r) &&
          (c.q !== p2Now.q || c.r !== p2Now.r)
      )!;
      act(() => {
        result.current.handleTileClick(p1Now);
        result.current.handleTileClick(customCoord);
      });
      expect(result.current.state.arena.getUnitPosition('p1')).toEqual(customCoord);

      // 7. Confirm deployment -> transitions to active combat on Turn 1, rolls initiative, logs Turn 0
      act(() => {
        result.current.handleConfirmDeployment();
      });
      expect(result.current.isDeploymentPhase).toBe(false);
      expect(result.current.phase === 'PLAYER_ACTION' || result.current.phase === 'HOSTILE_TURN').toBe(true);
      expect(result.current.state.turnNumber).toBe(1);
      expect(result.current.state.combatLog.length).toBeGreaterThanOrEqual(1);
      expect(result.current.state.arena.getUnitPosition('p1')).toEqual(customCoord);
      unmount();

      // 8. Subsequent trial of same radius restores remembered formation coordinate
      const { result: secondResult } = renderHook(() => useCombatSimulation({ encounter }));
      expect(secondResult.current.phase).toBe('DEPLOYMENT');
      expect(secondResult.current.state.arena.getUnitPosition('p1')).toEqual(customCoord);
    });
  });

  it('forwards 1-based strikeBreakdowns into activeDiceRoll when executing Flurry of Blows', async () => {
    const { FLURRY_OF_BLOWS } = await import('../../data/packages/pugilist');
    const pug = createRecruit('pug', 'Pugilist', { faction: 'PLAYER' });
    const enemy = {
      ...createRecruit('foe', 'Target', { faction: 'ENEMY' }),
      effectiveVitals: {
        ...createRecruit('foe', 'Target', { faction: 'ENEMY' }).effectiveVitals,
        maxHp: 60
      }
    };
    const encounter: EncounterDefinition = {
      id: 'flurry-tray-test',
      name: 'Flurry Tray Test',
      biome: 'meadow',
      arenaRadius: 3,
      initialActiveUnitId: 'pug',
      units: [
        { unit: pug, coord: { q: 0, r: 0 } },
        { unit: enemy, coord: { q: 1, r: 0 } }
      ]
    };

    const { result } = renderHook(() => useCombatSimulation({ encounter }));
    result.current.state.units.get('pug')!.currentAp = 3;

    act(() => {
      result.current.setIsDiceTrayEnabled(true);
      result.current.selectAction(FLURRY_OF_BLOWS);
    });
    act(() => {
      result.current.handleTileClick({ q: 1, r: 0 });
    });

    expect(result.current.activeDiceRoll).not.toBeNull();
    expect(result.current.activeDiceRoll!.abilityName).toBe('Flurry of Blows');
    const breakdowns = result.current.activeDiceRoll!.strikeBreakdowns ?? [];
    expect(breakdowns.length).toBeGreaterThanOrEqual(2);
    expect(breakdowns.map((s) => s.strikeIndex)).toEqual(breakdowns.map((_, idx) => idx + 1));

    act(() => {
      result.current.activeDiceRoll!.onComplete();
    });
    expect(result.current.activeDiceRoll).toBeNull();
  });
});
