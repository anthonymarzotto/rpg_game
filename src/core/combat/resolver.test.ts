import { describe, it, expect } from 'vitest';
import { createCombatState, executeAbility, applyCombatEvents } from './resolver';
import { createRadialArena } from '../grid/templates';
import { createRecruit } from '../units/unitFactory';
import { SeededDiceRoller, MockDiceRoller } from './dice';
import { CombatEvent } from './types';

describe('createCombatState Initiative Seeding', () => {
  it('seeds initiativeGauge and initialInitiativeRoll with a 1d20 roll', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('campaign-hero-1', 'Hero');
    const goblin = createRecruit('enemy-goblin-1', 'Goblin', { faction: 'ENEMY' });

    // Mock roller that returns 14 for hero and 7 for goblin
    const mockRoller = new MockDiceRoller({ d20Rolls: [14, 7] });

    const state = createCombatState(arena, [hero, goblin], undefined, undefined, undefined, mockRoller);

    const heroCu = state.units.get('campaign-hero-1')!;
    const goblinCu = state.units.get('enemy-goblin-1')!;

    expect(heroCu.initialInitiativeRoll).toBe(14);
    expect(goblinCu.initialInitiativeRoll).toBe(7);
  });

  it('records an opening combat log event for initiative rolls', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('campaign-hero-1', 'Hero');
    const goblin = createRecruit('enemy-goblin-1', 'Goblin', { faction: 'ENEMY' });

    const mockRoller = new MockDiceRoller({ d20Rolls: [18, 5] });

    const state = createCombatState(arena, [hero, goblin], undefined, undefined, undefined, mockRoller);

    const initLog = state.combatLog.find((entry) => entry.actionId === 'initiative');
    expect(initLog).toBeDefined();
    expect(initLog?.turnNumber).toBe(0);
    expect(initLog?.message).toContain('Combat begins! Initiative rolled: Hero (18), Goblin (5)');
  });

  it('rolls deterministically when provided with a SeededDiceRoller', () => {
    const arena1 = createRadialArena(3);
    const arena2 = createRadialArena(3);
    const hero1 = createRecruit('c1', 'Hero 1');
    const goblin1 = createRecruit('e1', 'Goblin 1');
    const hero2 = createRecruit('c1', 'Hero 1');
    const goblin2 = createRecruit('e1', 'Goblin 1');

    const roller1 = new SeededDiceRoller(12345);
    const roller2 = new SeededDiceRoller(12345);

    const state1 = createCombatState(arena1, [hero1, goblin1], undefined, undefined, undefined, roller1);
    const state2 = createCombatState(arena2, [hero2, goblin2], undefined, undefined, undefined, roller2);

    const h1 = state1.units.get('c1')!;
    const h2 = state2.units.get('c1')!;
    const g1 = state1.units.get('e1')!;
    const g2 = state2.units.get('e1')!;

    expect(h1.initialInitiativeRoll).toBe(h2.initialInitiativeRoll);
    expect(g1.initialInitiativeRoll).toBe(g2.initialInitiativeRoll);
    expect(state1.activeUnitId).toBe(state2.activeUnitId);
  });

  it('resolves exact speed and gauge ties by favoring player units', () => {
    const arena = createRadialArena(3);
    const playerUnit = createRecruit('campaign-unit', 'Player Hero', { faction: 'PLAYER' });
    const enemyUnit = createRecruit('enemy-unit', 'Enemy Fiend', { faction: 'ENEMY' });

    // Both units roll identical initiative (15)
    const mockRoller = new MockDiceRoller({ d20Rolls: [15, 15] });

    const state = createCombatState(arena, [playerUnit, enemyUnit], undefined, undefined, undefined, mockRoller);

    // Both reached 100 on the same tick with identical gauge (105) and speed (10)
    // The player unit MUST win the tie
    expect(state.activeUnitId).toBe('campaign-unit');
  });

  it('allows an enemy with higher roll or higher speed to act first', () => {
    const arena = createRadialArena(3);
    const playerUnit = createRecruit('campaign-unit', 'Slow Player', { faction: 'PLAYER' });
    const enemyUnit = createRecruit('enemy-unit', 'Fast Enemy', { faction: 'ENEMY' });

    // Player rolls 2, Enemy rolls 19
    const mockRoller = new MockDiceRoller({ d20Rolls: [2, 19] });

    const state = createCombatState(arena, [playerUnit, enemyUnit], undefined, undefined, undefined, mockRoller);

    // Enemy rolled 19 vs Player 2 -> Enemy crosses 100 first!
    expect(state.activeUnitId).toBe('enemy-unit');
  });

  it('prevents all 3 enemies from taking the first 3 turns in a 3v3 battle', async () => {
    const { predictTurnOrder } = await import('./turnClock');
    const arena = createRadialArena(3);

    const p1 = createRecruit('campaign-p1', 'Player 1', { faction: 'PLAYER' });
    const p2 = createRecruit('campaign-p2', 'Player 2', { faction: 'PLAYER' });
    const p3 = createRecruit('campaign-p3', 'Player 3', { faction: 'PLAYER' });

    const e1 = createRecruit('enemy-e1', 'Enemy 1', { faction: 'ENEMY' });
    const e2 = createRecruit('enemy-e2', 'Enemy 2', { faction: 'ENEMY' });
    const e3 = createRecruit('enemy-e3', 'Enemy 3', { faction: 'ENEMY' });

    // p1..p3 roll [5, 4, 3], e1..e3 roll [20, 18, 16]
    const mockRoller = new MockDiceRoller({ d20Rolls: [5, 4, 3, 20, 18, 16] });

    const state = createCombatState(arena, [p1, p2, p3, e1, e2, e3], undefined, undefined, undefined, mockRoller);

    const openingTurns = predictTurnOrder(state, 3);
    const openingFactions = openingTurns.map((t) => t.faction);

    // Turn 1 and 2 are Enemy, but Turn 3 MUST be Player!
    expect(openingFactions).toEqual(['ENEMY', 'ENEMY', 'PLAYER']);
  });

  it('prevents all 3 players from taking the first 3 turns in a 3v3 battle', async () => {
    const { predictTurnOrder } = await import('./turnClock');
    const arena = createRadialArena(3);

    const p1 = createRecruit('campaign-p1', 'Player 1', { faction: 'PLAYER' });
    const p2 = createRecruit('campaign-p2', 'Player 2', { faction: 'PLAYER' });
    const p3 = createRecruit('campaign-p3', 'Player 3', { faction: 'PLAYER' });

    const e1 = createRecruit('enemy-e1', 'Enemy 1', { faction: 'ENEMY' });
    const e2 = createRecruit('enemy-e2', 'Enemy 2', { faction: 'ENEMY' });
    const e3 = createRecruit('enemy-e3', 'Enemy 3', { faction: 'ENEMY' });

    // p1..p3 roll [20, 18, 16], e1..e3 roll [5, 4, 3]
    const mockRoller = new MockDiceRoller({ d20Rolls: [20, 18, 16, 5, 4, 3] });

    const state = createCombatState(arena, [p1, p2, p3, e1, e2, e3], undefined, undefined, undefined, mockRoller);

    const openingTurns = predictTurnOrder(state, 3);
    const openingFactions = openingTurns.map((t) => t.faction);

    // Turn 1 and 2 are Player, but Turn 3 MUST be Enemy!
    expect(openingFactions).toEqual(['PLAYER', 'PLAYER', 'ENEMY']);
  });

  it('selects the opposing unit needing the smallest boost based on Speed instead of boosting a slower unit above 20', async () => {
    const { predictTurnOrder } = await import('./turnClock');
    const arena = createRadialArena(3);

    const davor = createRecruit('campaign-p1', 'Davor Gale', { faction: 'PLAYER' });
    const ronan = createRecruit('campaign-p2', 'Ronan Spellweaver', { faction: 'PLAYER' });
    (ronan as any).effectiveVitals = { ...ronan.effectiveVitals, speed: 13 };
    const maren = createRecruit('campaign-p3', 'Maren Finch', { faction: 'PLAYER' });

    const rowan = createRecruit('enemy-1', 'Rowan Infiltrator', { faction: 'ENEMY' });
    (rowan as any).effectiveVitals = { ...rowan.effectiveVitals, speed: 14 };
    const vesper = createRecruit('enemy-2', 'Vesper Thief', { faction: 'ENEMY' });
    (vesper as any).effectiveVitals = { ...vesper.effectiveVitals, speed: 13 };
    const watch = createRecruit('enemy-3', 'Watch Infiltrator', { faction: 'ENEMY' });
    (watch as any).effectiveVitals = { ...watch.effectiveVitals, speed: 14 };

    // Exact B.24 rolls: Davor=3, Ronan=4, Maren=14, Rowan=6, Vesper=15, Watch=16
    const mockRoller = new MockDiceRoller({ d20Rolls: [3, 4, 14, 6, 15, 16] });

    const state = createCombatState(
      arena,
      [davor, ronan, maren, rowan, vesper, watch],
      undefined,
      undefined,
      undefined,
      mockRoller
    );

    const openingTurns = predictTurnOrder(state, 3);
    expect(openingTurns.map((t) => t.faction)).toEqual(['ENEMY', 'ENEMY', 'PLAYER']);
    expect(openingTurns[2].unitId).toBe('campaign-p2');

    // Ronan (Speed 13) receives +10 (4 -> 14) instead of Maren (Speed 10) jumping to 35
    expect(state.units.get('campaign-p2')!.initialInitiativeRoll).toBe(14);
    expect(state.units.get('campaign-p3')!.initialInitiativeRoll).toBe(14);
    for (const cu of state.units.values()) {
      expect(cu.initialInitiativeRoll).toBeGreaterThanOrEqual(1);
      expect(cu.initialInitiativeRoll).toBeLessThanOrEqual(20);
    }
  });

  it('caps the boosted roll at 20 and accepts the opening streak when a speed gap is unbreakable', async () => {
    const { predictTurnOrder } = await import('./turnClock');
    const arena = createRadialArena(3);

    const p1 = createRecruit('campaign-p1', 'Slow 1', { faction: 'PLAYER' });
    const p2 = createRecruit('campaign-p2', 'Slow 2', { faction: 'PLAYER' });
    const p3 = createRecruit('campaign-p3', 'Slow 3', { faction: 'PLAYER' });

    const e1 = createRecruit('enemy-1', 'Fast 1', { faction: 'ENEMY' });
    const e2 = createRecruit('enemy-2', 'Fast 2', { faction: 'ENEMY' });
    const e3 = createRecruit('enemy-3', 'Fast 3', { faction: 'ENEMY' });
    (e1 as any).effectiveVitals = { ...e1.effectiveVitals, speed: 14 };
    (e2 as any).effectiveVitals = { ...e2.effectiveVitals, speed: 14 };
    (e3 as any).effectiveVitals = { ...e3.effectiveVitals, speed: 14 };

    // Players (Speed 10) roll [14, 10, 5]; Enemies (Speed 14) roll [16, 15, 14]
    const mockRoller = new MockDiceRoller({ d20Rolls: [14, 10, 5, 16, 15, 14] });

    const state = createCombatState(
      arena,
      [p1, p2, p3, e1, e2, e3],
      undefined,
      undefined,
      undefined,
      mockRoller
    );

    // Best opposing unit is capped at 20, and no reported roll ever exceeds 20
    expect(state.units.get('campaign-p1')!.initialInitiativeRoll).toBe(20);
    for (const cu of state.units.values()) {
      expect(cu.initialInitiativeRoll).toBeGreaterThanOrEqual(1);
      expect(cu.initialInitiativeRoll).toBeLessThanOrEqual(20);
    }

    const initLog = state.combatLog.find((entry) => entry.actionId === 'initiative');
    expect(initLog?.metadata.type).toBe('INITIATIVE');
    if (initLog?.metadata.type === 'INITIATIVE') {
      for (const r of initLog.metadata.rolls) {
        expect(r.roll).toBeGreaterThanOrEqual(1);
        expect(r.roll).toBeLessThanOrEqual(20);
      }
    }

    // Even with Slow 1 capped at 20, the Speed 14 enemies still take the first 3 turns
    const openingTurns = predictTurnOrder(state, 3);
    expect(openingTurns.map((t) => t.faction)).toEqual(['ENEMY', 'ENEMY', 'ENEMY']);
  });

  it('preserves BATTLE_START passive gauge bonuses without inflating initialInitiativeRoll above 20', async () => {
    const { predictTurnOrder } = await import('./turnClock');
    const arena = createRadialArena(3);

    const knight = createRecruit('campaign-p1', 'Knight', { faction: 'PLAYER' });
    (knight as any).loadout = {
      activeClassId: 'knight',
      wildcardAbilityIds: [],
      wildcardPassiveIds: [],
      earnedShards: [],
      slotAugments: {}
    };
    const p2 = createRecruit('campaign-p2', 'Ally 2', { faction: 'PLAYER' });
    const p3 = createRecruit('campaign-p3', 'Ally 3', { faction: 'PLAYER' });

    const e1 = createRecruit('enemy-1', 'Fast 1', { faction: 'ENEMY' });
    const e2 = createRecruit('enemy-2', 'Fast 2', { faction: 'ENEMY' });
    const e3 = createRecruit('enemy-3', 'Fast 3', { faction: 'ENEMY' });
    (e1 as any).effectiveVitals = { ...e1.effectiveVitals, speed: 16 };
    (e2 as any).effectiveVitals = { ...e2.effectiveVitals, speed: 16 };
    (e3 as any).effectiveVitals = { ...e3.effectiveVitals, speed: 16 };

    // Knight rolls 10 (+25 Tactical Vanguard -> 35 gauge); enemies (Speed 16) roll [12, 10, 5] -> [108, 106, 101] at tick 6
    // Knight needs gauge 42 (+7 delta), raising initialInitiativeRoll from 10 to 17 while keeping the +25 passive intact
    const mockRoller = new MockDiceRoller({ d20Rolls: [10, 4, 3, 12, 10, 5] });

    const state = createCombatState(
      arena,
      [knight, p2, p3, e1, e2, e3],
      undefined,
      undefined,
      undefined,
      mockRoller
    );

    const knightCu = state.units.get('campaign-p1')!;
    expect(knightCu.initialInitiativeRoll).toBe(17);
    expect(knightCu.initiativeGauge).toBe(102); // 10 (roll) + 25 (Tactical Vanguard) + 7 (guardrail delta) + 6*10 (ticks)

    const openingTurns = predictTurnOrder(state, 3);
    expect(openingTurns.map((t) => t.faction)).toEqual(['ENEMY', 'ENEMY', 'PLAYER']);
    expect(openingTurns[2].unitId).toBe('campaign-p1');
  });
});

describe('Attack Roll Modifier Breakdown (B.13)', () => {
  it('records attackRollBreakdown in combatLog metadata and diceBreakdown when attacking uphill', async () => {
    const { STRIKE } = await import('../../data/abilities');
    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Alden', { faction: 'PLAYER' });
    (hero as any).baseAttributes = { force: 0, finesse: 2, focus: 0 };
    const goblin = createRecruit('goblin', 'Goblin', { faction: 'ENEMY' });

    arena.setTile({ coord: { q: 0, r: 0 }, elevation: 0, isWalkable: true });
    arena.setTile({ coord: { q: 1, r: 0 }, elevation: 1, isWalkable: true });

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('goblin', { q: 1, r: 0 });

    const state = createCombatState(arena, [hero, goblin], 'hero');
    const dice = new MockDiceRoller({ d20Rolls: [15], damageRolls: [4] });

    const result = executeAbility(state, 'hero', STRIKE, { targetUnitId: 'goblin' }, dice);

    expect(result.type).toBe('ATTACK');
    if (result.type === 'ATTACK') {
      expect(result.details.diceBreakdown?.modifierBreakdown).toBeDefined();
      expect(result.details.diceBreakdown?.modifierBreakdown).toContainEqual({
        label: 'Low Ground',
        value: -2,
        source: 'ELEVATION'
      });
      expect(result.details.diceBreakdown?.modifierBreakdown).toContainEqual({
        label: 'Finesse',
        value: 2,
        source: 'ATTRIBUTE'
      });

      const log = state.combatLog.find((l) => l.actionId === 'strike')!;
      expect(log).toBeDefined();
      expect(log.metadata.type).toBe('ATTACK');
      if (log.metadata.type === 'ATTACK') {
        expect(log.metadata.attackRollBreakdown).toBeDefined();
        expect(log.metadata.attackRollBreakdown).toContainEqual({
          label: 'Low Ground',
          value: -2,
          source: 'ELEVATION'
        });
      }
    }
  });
});

describe('applyCombatEvents Fallback Logging', () => {
  it('automatically emits an ENVIRONMENT card for unclaimed standalone fall damage', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('campaign-hero-1', 'Garrick', { faction: 'PLAYER' });
    const state = createCombatState(arena, [hero], 'campaign-hero-1');

    const fallEvent: CombatEvent = {
      type: 'DAMAGE',
      targetUnitId: 'campaign-hero-1',
      amount: 8,
      damageType: 'PHYSICAL',
      reason: 'FALL'
    };

    applyCombatEvents(state, [fallEvent]);

    const envLog = state.combatLog.find((l) => l.metadata.type === 'ENVIRONMENT');
    expect(envLog).toBeDefined();
    expect(envLog?.faction).toBe('PLAYER');
    expect(envLog?.actorUnitId).toBe('campaign-hero-1');
    if (envLog?.metadata.type === 'ENVIRONMENT') {
      expect(envLog.metadata.hazardName).toBe('Ledge Plunge');
      expect(envLog.metadata.damage).toBe(8);
    }
  });

  it('automatically emits an ENVIRONMENT card for unclaimed collision damage', () => {
    const arena = createRadialArena(3);
    const enemy = createRecruit('stage-enemy-1', 'Ash Thief', { faction: 'ENEMY' });
    const state = createCombatState(arena, [enemy], 'stage-enemy-1');

    const collisionEvent: CombatEvent = {
      type: 'DAMAGE',
      targetUnitId: 'stage-enemy-1',
      amount: 4,
      damageType: 'PHYSICAL',
      reason: 'COLLISION',
      label: 'Wall Slam'
    };

    applyCombatEvents(state, [collisionEvent]);

    const envLog = state.combatLog.find((l) => l.metadata.type === 'ENVIRONMENT');
    expect(envLog).toBeDefined();
    expect(envLog?.faction).toBe('ENEMY');
    expect(envLog?.actorUnitId).toBe('stage-enemy-1');
    if (envLog?.metadata.type === 'ENVIRONMENT') {
      expect(envLog.metadata.hazardName).toBe('Collision');
      expect(envLog.metadata.damage).toBe(4);
      expect(envLog.metadata.detail).toBe('Wall Slam');
    }
  });

  it('does NOT emit fallback logs when events are marked claimed', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('campaign-hero-1', 'Garrick', { faction: 'PLAYER' });
    const state = createCombatState(arena, [hero], 'campaign-hero-1');

    const fallEvent: CombatEvent = {
      type: 'DAMAGE',
      targetUnitId: 'campaign-hero-1',
      amount: 8,
      damageType: 'PHYSICAL',
      reason: 'FALL'
    };

    applyCombatEvents(state, [fallEvent], { claimed: true });

    const envLog = state.combatLog.find((l) => l.metadata.type === 'ENVIRONMENT');
    expect(envLog).toBeUndefined();
  });

  it('populates attackRollBreakdown on ground-targeted HEX spells like Arcane Blast', async () => {
    const { ARCANE_BLAST } = await import('../../data/packages/wizard');
    const arena = createRadialArena(3);
    const wizard = createRecruit('wizard', 'Vael', { faction: 'PLAYER' });
    (wizard as any).baseAttributes = { force: 0, finesse: 0, focus: 3 };
    const goblin = createRecruit('goblin', 'Goblin', { faction: 'ENEMY' });

    arena.setTile({ coord: { q: 0, r: 0 }, elevation: 1, isWalkable: true });
    arena.setTile({ coord: { q: 2, r: 0 }, elevation: 0, isWalkable: true });

    arena.setUnitPosition('wizard', { q: 0, r: 0 });
    arena.setUnitPosition('goblin', { q: 2, r: 1 }); // Adjacent to empty target (2, 0)

    const state = createCombatState(arena, [wizard, goblin], 'wizard');
    const dice = new MockDiceRoller({ d20Rolls: [12], damageRolls: [3] });
    const result = executeAbility(state, 'wizard', ARCANE_BLAST, { coord: { q: 2, r: 0 } }, dice);

    expect(result.type).toBe('ATTACK');
    const log = state.combatLog.find((l) => l.actionId === 'arcane_blast')!;
    expect(log).toBeDefined();
    expect(log.metadata.type).toBe('ATTACK');
    if (log.metadata.type === 'ATTACK') {
      expect(log.metadata.isAreaTarget).toBe(true);
      expect(log.metadata.attackRollBreakdown).toEqual([
        { label: 'Focus', value: 3, source: 'ATTRIBUTE' },
        { label: 'High Ground', value: 2, source: 'ELEVATION' }
      ]);
      expect(log.metadata.totalScore).toBe(17);
    }
  });
});



