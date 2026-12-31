import { describe, it, expect } from 'vitest';
import { createRadialArena } from '../../grid/templates';
import { createRecruit } from '../../units/unitFactory';
import { createCombatState, executeAbility } from '../resolver';
import { canExecuteAbility, getAbilityRangeCoords } from '../validator';
import { computeEffectiveRange } from '../range';
import { BOB_AND_WEAVE, BASTION_PLANT } from '../../../data/packages';
import { getEffectiveArmor, getEffectiveEvasion } from '../effectiveVitals';
import { hexEquals, HEX_DIRECTIONS } from '../../grid/hex';
import { Ability } from '../../types/ability';
import { ASTRAL_AUGMENT_SHARDS } from '../../../data/shards';

function makePugilistUnit(id: string, faction: 'PLAYER' | 'ENEMY' = 'PLAYER') {
  const unit = createRecruit(id, id, { faction });
  return {
    ...unit,
    baseAttributes: { force: 3, finesse: 2, focus: 0 },
    effectiveVitals: {
      ...unit.effectiveVitals,
      maxHp: 37,
      maxAp: 3,
      speed: 12,
      move: 3,
      evasion: 12,
      resolve: 10,
      armor: 3,
      ward: 0
    }
  };
}

describe('WALKABLE_STEP effect & Bob & Weave movement rules', () => {
  it('moves along a walkable path up to range 2, applies +2 Armor / +1 Evasion self guard, and enforces oncePerTurn', () => {
    const arena = createRadialArena(3);
    const pugilist = makePugilistUnit('pug', 'PLAYER');
    const enemy = makePugilistUnit('foe', 'ENEMY');

    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('foe', { q: 3, r: 0 });

    const state = createCombatState(arena, [pugilist, enemy], 'pug');
    const pugCu = state.units.get('pug')!;
    (pugCu as { abilities: readonly Ability[] }).abilities = [BOB_AND_WEAVE];

    const res = executeAbility(state, 'pug', BOB_AND_WEAVE, { coord: { q: 2, r: 0 } });
    expect(res.type).not.toBe('INVALID');
    expect(state.arena.getUnitPosition('pug')).toEqual({ q: 2, r: 0 });
    expect(getEffectiveArmor(pugCu)).toBe(5);
    expect(getEffectiveEvasion(pugCu)).toBe(13);
    const events = res.type === 'ATTACK' ? res.details.events : (res.type === 'BUFF' ? (res.events ?? []) : []);
    const dispEvent = events.find((e) => e.type === 'DISPLACEMENT');
    expect(dispEvent).toBeDefined();
    if (dispEvent && dispEvent.type === 'DISPLACEMENT') {
      expect(dispEvent.kind).toBe('STEP');
      expect(dispEvent.fromCoord).toEqual({ q: 0, r: 0 });
      expect(dispEvent.toCoord).toEqual({ q: 2, r: 0 });
    }

    // oncePerTurn blocks a second cast in the same turn
    const secondVal = canExecuteAbility(state, 'pug', BOB_AND_WEAVE, { coord: { q: 1, r: 0 } });
    expect(secondVal.valid).toBe(false);
    expect(secondVal.code).toBe('ONCE_PER_TURN');
  });

  it('respects walls/obstacles and vertical climb limits (|dh| >= 2)', () => {
    const arena = createRadialArena(3);
    const pugilist = makePugilistUnit('pug', 'PLAYER');
    arena.setUnitPosition('pug', { q: 0, r: 0 });

    // Surround (2, 0) behind a wall at (1, 0) and block alternate detours at (1, -1) and (0, 1)
    for (const wallCoord of [
      { q: 1, r: 0 },
      { q: 1, r: -1 },
      { q: 0, r: 1 }
    ]) {
      const t = arena.getTile(wallCoord)!;
      arena.setTile({ ...t, isWalkable: false, elevation: 0 });
    }

    // Set a cliff (elevation 2, dh = +2) at (-1, 0)
    const cliff = arena.getTile({ q: -1, r: 0 })!;
    arena.setTile({ ...cliff, isWalkable: true, elevation: 2 });

    // Set a gentle ramp (elevation 1, dh = +1) at (0, -1)
    const ramp = arena.getTile({ q: 0, r: -1 })!;
    arena.setTile({ ...ramp, isWalkable: true, elevation: 1 });

    const state = createCombatState(arena, [pugilist], 'pug');
    const pugCu = state.units.get('pug')!;
    const reachable = getAbilityRangeCoords(arena, { q: 0, r: 0 }, BOB_AND_WEAVE, pugCu, state);

    // Wall-blocked hex at (2, 0) cannot be vaulted over like TELEPORT
    expect(reachable.some((h) => hexEquals(h, { q: 2, r: 0 }))).toBe(false);
    expect(canExecuteAbility(state, 'pug', BOB_AND_WEAVE, { coord: { q: 2, r: 0 } }).valid).toBe(false);

    // Cliff (dh = +2) at (-1, 0) is unreachable
    expect(reachable.some((h) => hexEquals(h, { q: -1, r: 0 }))).toBe(false);
    expect(canExecuteAbility(state, 'pug', BOB_AND_WEAVE, { coord: { q: -1, r: 0 } }).valid).toBe(false);

    // 1-step ramp at (0, -1) is reachable
    expect(reachable.some((h) => hexEquals(h, { q: 0, r: -1 }))).toBe(true);
    expect(canExecuteAbility(state, 'pug', BOB_AND_WEAVE, { coord: { q: 0, r: -1 } }).valid).toBe(true);
  });

  it('respects Rough Terrain (+2 extra MP cost), blocking entry at range 2 and halting further traversal at range 3', () => {
    const arena = createRadialArena(3);
    const pugilist = makePugilistUnit('pug', 'PLAYER');
    arena.setUnitPosition('pug', { q: 0, r: 0 });

    // Block detours around (1, 0) so the only path to (2, 0) goes through rough terrain at (1, 0)
    for (const wallCoord of [
      { q: 1, r: -1 },
      { q: 0, r: 1 }
    ]) {
      const t = arena.getTile(wallCoord)!;
      arena.setTile({ ...t, isWalkable: false });
    }

    const state = createCombatState(arena, [pugilist], 'pug');
    state.hexHazards = [
      {
        id: 'rubble-1',
        type: 'SHRAPNEL_RUBBLE',
        hexCoords: [{ q: 1, r: 0 }],
        sourceUnitId: 'env',
        durationTurns: 2,
        extraMoveCost: 2
      }
    ];

    const pugCu = state.units.get('pug')!;
    const baseReachable = getAbilityRangeCoords(arena, { q: 0, r: 0 }, BOB_AND_WEAVE, pugCu, state);

    // Entering rough terrain at (1, 0) costs 1 + 2 = 3 MP > base range 2 -> blocked
    expect(baseReachable.some((h) => hexEquals(h, { q: 1, r: 0 }))).toBe(false);
    expect(canExecuteAbility(state, 'pug', BOB_AND_WEAVE, { coord: { q: 1, r: 0 } }).valid).toBe(false);

    // With Astral Reach (+1 range -> 3 MP budget), entering (1, 0) succeeds at 3 MP, while (2, 0) at 4 MP stays blocked
    pugCu.abilityModifiers = [{ ...ASTRAL_AUGMENT_SHARDS.astral_reach.modifier, targetAbilityIds: [BOB_AND_WEAVE.id] }];
    const extendedReachable = getAbilityRangeCoords(arena, { q: 0, r: 0 }, BOB_AND_WEAVE, pugCu, state);
    expect(extendedReachable.some((h) => hexEquals(h, { q: 1, r: 0 }))).toBe(true);
    expect(extendedReachable.some((h) => hexEquals(h, { q: 2, r: 0 }))).toBe(false);
  });

  it('respects Bastion Stance Zone of Control (halts upon entering ZOC)', () => {
    const arena = createRadialArena(3);
    const pugilist = makePugilistUnit('pug', 'PLAYER');
    const bastion = makePugilistUnit('bastion', 'ENEMY');

    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('bastion', { q: 1, r: -1 });

    // Block lower detour at (0, 1) so reaching (2, 0) requires passing through (1, 0), which is in Bastion's FRONT ZOC
    const lowerDetour = arena.getTile({ q: 0, r: 1 })!;
    arena.setTile({ ...lowerDetour, isWalkable: false });

    const state = createCombatState(arena, [pugilist, bastion], 'bastion');
    const bastionCu = state.units.get('bastion')!;
    bastionCu.facing = HEX_DIRECTIONS.SOUTHEAST;
    (bastionCu as { abilities: readonly Ability[] }).abilities = [BASTION_PLANT];
    const plantRes = executeAbility(state, 'bastion', BASTION_PLANT, { coord: { q: 1, r: -1 } });
    expect(plantRes.type).not.toBe('INVALID');

    state.activeUnitId = 'pug';
    const pugCu = state.units.get('pug')!;
    const reachable = getAbilityRangeCoords(arena, { q: 0, r: 0 }, BOB_AND_WEAVE, pugCu, state);

    // Entering ZOC at (1, 0) is allowed (terminal hex)
    expect(reachable.some((h) => hexEquals(h, { q: 1, r: 0 }))).toBe(true);
    // Continuing past ZOC to (2, 0) is halted
    expect(reachable.some((h) => hexEquals(h, { q: 2, r: 0 }))).toBe(false);
    expect(canExecuteAbility(state, 'pug', BOB_AND_WEAVE, { coord: { q: 2, r: 0 } }).valid).toBe(false);
  });

  it('reveals concealed stealthed enemies and bumps to the preceding hex without overlapping units', () => {
    const arena = createRadialArena(3);
    const pugilist = makePugilistUnit('pug', 'PLAYER');
    const rogue = makePugilistUnit('rogue', 'ENEMY');

    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('rogue', { q: 2, r: 0 });

    const state = createCombatState(arena, [pugilist, rogue], 'pug');
    const rogueCu = state.units.get('rogue')!;
    rogueCu.activeConditions.push({ type: 'STEALTH', durationTurns: 2, sourceUnitId: 'rogue' });

    const res = executeAbility(state, 'pug', BOB_AND_WEAVE, { coord: { q: 2, r: 0 } });
    expect(res.type).not.toBe('INVALID');
    // Rogue is revealed and stays on (2, 0), while Pugilist bumps to (1, 0) and still gets self guard
    expect(rogueCu.activeConditions.some((c) => c.type === 'STEALTH')).toBe(false);
    expect(state.arena.getUnitPosition('rogue')).toEqual({ q: 2, r: 0 });
    expect(state.arena.getUnitPosition('pug')).toEqual({ q: 1, r: 0 });
    expect(getEffectiveArmor(state.units.get('pug')!)).toBe(5);
  });

  it('clamps range to 1 when BLINDED and ignores ranged high-ground vantage bonuses', () => {
    const arena = createRadialArena(3);
    const pugilist = makePugilistUnit('pug', 'PLAYER');

    // Place Pugilist on high ground (elev 3) vs target hex (elev 0)
    const highTile = arena.getTile({ q: 0, r: 0 })!;
    arena.setTile({ ...highTile, elevation: 3 });
    arena.setUnitPosition('pug', { q: 0, r: 0 });

    const state = createCombatState(arena, [pugilist], 'pug');
    const pugCu = state.units.get('pug')!;

    const highGroundRange = computeEffectiveRange({
      ability: BOB_AND_WEAVE,
      actorCu: pugCu,
      actorElevation: 3,
      targetElevation: 0
    });
    expect(highGroundRange.effectiveRange).toBe(2);
    expect(highGroundRange.elevationVantageRange).toBeUndefined();

    // BLINDED clamps WALKABLE_STEP range to 1
    pugCu.activeConditions.push({ type: 'BLINDED', durationTurns: 1, sourceUnitId: 'env' });
    const blindedRange = computeEffectiveRange({
      ability: BOB_AND_WEAVE,
      actorCu: pugCu,
      actorElevation: 0,
      targetElevation: 0
    });
    expect(blindedRange.effectiveRange).toBe(1);

    // Lower elevation back to 0 for flat reachability check under BLINDED
    arena.setTile({ ...highTile, elevation: 0 });
    const reachable = getAbilityRangeCoords(arena, { q: 0, r: 0 }, BOB_AND_WEAVE, pugCu, state);
    expect(reachable.some((h) => hexEquals(h, { q: 1, r: 0 }))).toBe(true);
    expect(reachable.some((h) => hexEquals(h, { q: 2, r: 0 }))).toBe(false);
  });
});
