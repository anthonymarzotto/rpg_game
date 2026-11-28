import { describe, it, expect } from 'vitest';
import { createRadialArena } from '../grid/templates';
import { createRecruit } from '../units/unitFactory';
import { createCombatState, executeMove } from './resolver';

describe('Combat Movement & AP Deduction', () => {
  it('handles movement and AP deduction on CombatUnit', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Alden');
    arena.setUnitPosition('hero', { q: 0, r: 0 });

    const state = createCombatState(arena, [hero], 'hero');
    const heroCu = state.units.get('hero')!;
    expect(state.activeUnitId).toBe('hero');
    expect(heroCu.currentAp).toBe(3);

    // Move to adjacent tile (costs 1 AP)
    executeMove(state, 'hero', { q: 1, r: 0 });
    expect(heroCu.currentAp).toBe(2);
    expect(arena.getUnitPosition('hero')).toEqual({ q: 1, r: 0 });

    // Move again
    executeMove(state, 'hero', { q: 2, r: 0 });
    expect(heroCu.currentAp).toBe(1);
    expect(arena.getUnitPosition('hero')).toEqual({ q: 2, r: 0 });
  });

  it('allows safe ledge drop-down (dh = -1) without fall damage', () => {
    const arena = createRadialArena(3);
    arena.setTile({ coord: { q: 0, r: 0 }, elevation: 1, isWalkable: true });
    arena.setTile({ coord: { q: 1, r: 0 }, elevation: 0, isWalkable: true });

    const hero = createRecruit('hero', 'Alden');
    arena.setUnitPosition('hero', { q: 0, r: 0 });

    const state = createCombatState(arena, [hero], 'hero');
    const heroCu = state.units.get('hero')!;
    const initialHp = heroCu.currentHp;

    executeMove(state, 'hero', { q: 1, r: 0 });
    expect(heroCu.currentHp).toBe(initialHp);
    expect(arena.getUnitPosition('hero')).toEqual({ q: 1, r: 0 });
    expect(heroCu.currentAp).toBe(2);
  });

  it('applies direct unmitigated fall damage when plunging down a cliff (dh = -2)', () => {
    const arena = createRadialArena(3);
    // Hero starts on high cliff at elevation 2
    arena.setTile({ coord: { q: 0, r: 0 }, elevation: 2, isWalkable: true });
    arena.setTile({ coord: { q: 1, r: 0 }, elevation: 0, isWalkable: true });

    const hero = createRecruit('hero', 'Alden');
    // Give hero high armor to verify fall damage is unmitigated by armor
    (hero as any).effectiveVitals = { ...hero.effectiveVitals, armor: 10 };
    arena.setUnitPosition('hero', { q: 0, r: 0 });

    const state = createCombatState(arena, [hero], 'hero');
    const heroCu = state.units.get('hero')!;
    const initialHp = heroCu.currentHp;

    // Plunge down cliff (dh = -2 -> 2 * 4 = 8 damage)
    executeMove(state, 'hero', { q: 1, r: 0 });

    expect(heroCu.currentHp).toBe(initialHp - 8);
    expect(arena.getUnitPosition('hero')).toEqual({ q: 1, r: 0 });

    // Verify combat log recorded fall damage
    const fallLog = state.combatLog.find((log) => log.message.includes('Fall Impact Damage'));
    expect(fallLog).toBeDefined();
    expect(fallLog!.message).toContain('8 direct Fall Impact Damage');
  });

  it('applies 12 direct fall damage when plunging down dh = -3', () => {
    const arena = createRadialArena(3);
    arena.setTile({ coord: { q: 0, r: 0 }, elevation: 3, isWalkable: true });
    arena.setTile({ coord: { q: 1, r: 0 }, elevation: 0, isWalkable: true });

    const hero = createRecruit('hero', 'Alden');
    arena.setUnitPosition('hero', { q: 0, r: 0 });

    const state = createCombatState(arena, [hero], 'hero');
    const heroCu = state.units.get('hero')!;
    const initialHp = heroCu.currentHp;

    // Plunge down 3 elevation levels -> 3 * 4 = 12 damage
    executeMove(state, 'hero', { q: 1, r: 0 });

    expect(heroCu.currentHp).toBe(initialHp - 12);
  });

  it('reproduces Turn 6 scenario: Hollow Novice facing Silas at turn start, then moving towards Rowan', () => {
    const arena = createRadialArena(4);
    // Obstacle at (0, -2)
    arena.setTile({ coord: { q: 0, r: -2 }, elevation: 0, isWalkable: false });

    const silas = createRecruit('silas', 'Silas', { faction: 'PLAYER' });
    const rowan = createRecruit('rowan', 'Rowan', { faction: 'PLAYER' });
    const hollow = createRecruit('hollow', 'Hollow Novice', { faction: 'ENEMY' });

    arena.setUnitPosition('silas', { q: 1, r: -2 });
    arena.setUnitPosition('rowan', { q: -1, r: -2 });
    arena.setUnitPosition('hollow', { q: 2, r: -2 });

    const state = createCombatState(arena, [silas, rowan, hollow], 'hollow');
    const silasCu = state.units.get('silas')!;
    const rowanCu = state.units.get('rowan')!;
    const hollowCu = state.units.get('hollow')!;

    silasCu.activeConditions.push({ type: 'STEALTH', durationTurns: 1, sourceUnitId: 'silas' });
    rowanCu.activeConditions.push({ type: 'STEALTH', durationTurns: 1, sourceUnitId: 'rowan' });
    hollowCu.facing = 3; // Facing West

    // Move hollow to (0, -3)
    executeMove(state, 'hollow', { q: 0, r: -3 });

    // Moving to (0, -3) did NOT unmask Silas (Silas was in flank/rear during the move path)
    expect(silasCu.activeConditions.some((c) => c.type === 'STEALTH')).toBe(true);
    // Stepping to (0, -3) facing West halted at (0, -3) because Rowan at (-1, -2) was spotted in front arc
    expect(rowanCu.activeConditions.some((c) => c.type === 'STEALTH')).toBe(false);
    expect(arena.getUnitPosition('hollow')).toEqual({ q: 0, r: -3 });
    expect(state.combatLog.some((l) => l.actionId === 'move_interrupted')).toBe(true);
  });

  it('keeps hexes occupied by opposing STEALTH units selectable and halts with bump-reveal without overlap while spending 1 AP (B.4)', async () => {
    const { canMove } = await import('./validator');
    const arena = createRadialArena(4);
    const hero = createRecruit('hero', 'Alden', { faction: 'PLAYER' });
    const rogue = createRecruit('rogue', 'Ash Rogue', { faction: 'ENEMY' });

    // Place hero adjacent to stealthed rogue, facing AWAY (West) so turn-start front-arc didn't spot them
    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('rogue', { q: 1, r: 0 });

    const state = createCombatState(arena, [hero, rogue], 'hero');
    const heroCu = state.units.get('hero')!;
    const rogueCu = state.units.get('rogue')!;
    heroCu.facing = 3; // West
    heroCu.currentAp = 3;
    rogueCu.activeConditions.push({ type: 'STEALTH', durationTurns: 2, sourceUnitId: 'rogue' });

    // 1. Hidden enemy hex is still legal/selectable for movement (no unwalkable hole)
    const check = canMove(state, 'hero', { q: 1, r: 0 });
    expect(check.valid).toBe(true);

    // 2. Moving directly onto the hidden enemy's hex pivots to face them, breaks STEALTH, halts at (0, 0) without overlap, and spends 1 AP
    executeMove(state, 'hero', { q: 1, r: 0 });
    expect(arena.getUnitPosition('hero')).toEqual({ q: 0, r: 0 });
    expect(arena.getUnitPosition('rogue')).toEqual({ q: 1, r: 0 });
    expect(heroCu.facing).toBe(0); // Pivoted East toward (1, 0)
    expect(heroCu.currentAp).toBe(2); // Spent 1 AP
    expect(rogueCu.activeConditions.some((c) => c.type === 'STEALTH')).toBe(false);
    expect(state.combatLog.some((l) => l.metadata.type === 'DETECTION' && l.metadata.targetUnitId === 'rogue')).toBe(true);
  });

  it('reveals a concealed stealthed enemy on bump even when the mover is BLINDED (B.4)', () => {
    const arena = createRadialArena(4);
    const hero = createRecruit('hero', 'Alden', { faction: 'PLAYER' });
    const rogue = createRecruit('rogue', 'Ash Rogue', { faction: 'ENEMY' });

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('rogue', { q: 2, r: 0 });

    const state = createCombatState(arena, [hero, rogue], 'hero');
    const heroCu = state.units.get('hero')!;
    const rogueCu = state.units.get('rogue')!;
    heroCu.currentAp = 3;
    heroCu.activeConditions.push({ type: 'BLINDED', durationTurns: 2, sourceUnitId: 'rogue' });
    rogueCu.activeConditions.push({ type: 'STEALTH', durationTurns: 2, sourceUnitId: 'rogue' });

    executeMove(state, 'hero', { q: 2, r: 0 });

    // Hero walked to (1, 0), couldn't spot via front-arc because BLINDED, then bumped at (2, 0) and halted at (1, 0)
    expect(arena.getUnitPosition('hero')).toEqual({ q: 1, r: 0 });
    expect(arena.getUnitPosition('rogue')).toEqual({ q: 2, r: 0 });
    expect(heroCu.currentAp).toBe(2);
    expect(rogueCu.activeConditions.some((c) => c.type === 'STEALTH')).toBe(false);
  });

  it('marks concealed hostile STEALTH moves in CombatLog without leaking coordinates (B.4)', () => {
    const arena = createRadialArena(4);
    const hero = createRecruit('hero', 'Alden', { faction: 'PLAYER' });
    const rogue = createRecruit('rogue', 'Ash Rogue', { faction: 'ENEMY' });

    arena.setUnitPosition('hero', { q: -2, r: 0 });
    arena.setUnitPosition('rogue', { q: 2, r: 0 });

    const state = createCombatState(arena, [hero, rogue], 'rogue');
    const rogueCu = state.units.get('rogue')!;
    rogueCu.currentAp = 2;
    rogueCu.activeConditions.push({ type: 'STEALTH', durationTurns: 2, sourceUnitId: 'rogue' });

    executeMove(state, 'rogue', { q: 1, r: 1 });

    const moveLog = state.combatLog.find((l) => l.metadata.type === 'MOVE');
    expect(moveLog).toBeDefined();
    expect(moveLog!.message).toContain('shifted unseen');
    expect(moveLog!.message).not.toContain('(1, 1)');
    if (moveLog!.metadata.type === 'MOVE') {
      expect(moveLog!.metadata.concealed).toBe(true);
    }
  });
});
