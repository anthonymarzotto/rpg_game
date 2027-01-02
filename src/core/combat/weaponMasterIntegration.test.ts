import { describe, it, expect } from 'vitest';
import { createRadialArena } from '../grid/templates';
import { createRecruit } from '../units/unitFactory';
import { createCombatState, executeAbility } from './resolver';
import { DiceRoller, RollAdvantage } from './dice';
import {
  BILL_HOOK_AND_CLEAVE,
  FEINTING_DIRK,
  AETHER_TEMPER,
  FLUID_ARSENAL,
  SHIELD_BASH,
  POWER_STRIKE,
  STRIKE
} from '../../data/packages';
import { endActiveTurn, advanceTurnClock } from './turnClock';
import { getEffectiveArmor, getEffectiveWard } from './effectiveVitals';
import { computeTargetPreview } from './targetPreview';
import { Ability } from '../types/ability';
import { PassiveTrait } from '../types/passive';
import { CombatUnit } from './types';

function createScriptedDice(d20Rolls: number[], damageRolls: number[]): DiceRoller {
  let d20Idx = 0;
  let dmgIdx = 0;
  const nextD20 = () => d20Rolls[Math.min(d20Idx++, d20Rolls.length - 1)];
  const nextDmg = () => damageRolls[Math.min(dmgIdx++, damageRolls.length - 1)];
  return {
    rollD20: (_adv?: RollAdvantage) => nextD20(),
    rollD20Detailed: (_adv?: RollAdvantage) => {
      const val = nextD20();
      return { kept: val, rolls: [val] };
    },
    rollDice: (count: number) => {
      let sum = 0;
      for (let i = 0; i < count; i++) {
        sum += nextDmg();
      }
      return sum;
    }
  };
}

function makeWeaponMaster(id: string, faction: 'PLAYER' | 'ENEMY' = 'PLAYER') {
  const base = createRecruit(id, 'Weapon Master', { faction });
  return {
    ...base,
    baseAttributes: { force: 3, finesse: 1, focus: 1 },
    effectiveVitals: {
      ...base.effectiveVitals,
      maxHp: 37,
      maxAp: 3,
      speed: 11,
      move: 3,
      evasion: 11,
      resolve: 11,
      armor: 3,
      ward: 1
    }
  };
}

function makeDummy(
  id: string,
  faction: 'PLAYER' | 'ENEMY',
  overrides?: { hp?: number; armor?: number; ward?: number; evasion?: number; resolve?: number; force?: number; finesse?: number; focus?: number }
) {
  const base = createRecruit(id, id, { faction });
  return {
    ...base,
    baseAttributes: {
      force: overrides?.force ?? 2,
      finesse: overrides?.finesse ?? 1,
      focus: overrides?.focus ?? 0
    },
    effectiveVitals: {
      ...base.effectiveVitals,
      maxHp: overrides?.hp ?? 40,
      maxAp: 3,
      speed: 10,
      move: 3,
      evasion: overrides?.evasion ?? 11,
      resolve: overrides?.resolve ?? 10,
      armor: overrides?.armor ?? 2,
      ward: overrides?.ward ?? 0
    }
  };
}

function setLoadout(cu: CombatUnit, abilities: readonly Ability[], passives: readonly PassiveTrait[]) {
  (cu as { abilities: readonly Ability[]; passives: readonly PassiveTrait[] }).abilities = abilities;
  (cu as { abilities: readonly Ability[]; passives: readonly PassiveTrait[] }).passives = passives;
}

describe('Weapon Master Kit & Mechanics Integration', () => {
  it('Bill-Hook & Cleave triggers unscaled 1d4 CLEAVE at distance 1 and skips PULL', () => {
    const arena = createRadialArena(3);
    const wm = makeWeaponMaster('wm', 'PLAYER');
    const primary = makeDummy('foe1', 'ENEMY', { hp: 30, armor: 1 });
    const adjacent = makeDummy('foe2', 'ENEMY', { hp: 30, armor: 1 });
    arena.setUnitPosition('wm', { q: 0, r: 0 });
    arena.setUnitPosition('foe1', { q: 1, r: 0 });
    arena.setUnitPosition('foe2', { q: 0, r: 1 }); // Shared adjacent frontal hex to both (0,0) and (1,0)

    const state = createCombatState(arena, [wm, primary, adjacent], 'wm');
    const wmCu = state.units.get('wm')!;
    setLoadout(wmCu, [BILL_HOOK_AND_CLEAVE], [FLUID_ARSENAL]);

    // d20=12 + Force 3 = 15 vs Evasion 11 (SOLID_HIT)
    // Primary dmg: 1d6(4) + 3 - 1 = 6; Cleave dmg: unscaled 1d4(3) - 1 = 2 (no +3 Force!)
    const dice = createScriptedDice([12], [4, 3]);
    const res = executeAbility(state, 'wm', BILL_HOOK_AND_CLEAVE, { targetUnitId: 'foe1' }, dice);
    expect(res.type).toBe('ATTACK');
    expect(state.units.get('foe1')!.currentHp).toBe(24);
    expect(state.units.get('foe2')!.currentHp).toBe(28); // Unscaled 1d4(3) - 1 Armor = 2
    expect(arena.getUnitPosition('foe1')).toEqual({ q: 1, r: 0 }); // No pull at distance 1
  });

  it('Bill-Hook & Cleave triggers PULL 1 at distance 2 and skips CLEAVE even with an enemy on the shared intermediate hex', () => {
    const arena = createRadialArena(3);
    const wm = makeWeaponMaster('wm', 'PLAYER');
    const distant = makeDummy('foe1', 'ENEMY', { hp: 30, armor: 1 });
    const flanker = makeDummy('foe2', 'ENEMY', { hp: 30, armor: 1 });
    arena.setUnitPosition('wm', { q: 0, r: 0 });
    arena.setUnitPosition('foe1', { q: 2, r: 0 }); // Distance 2 along axis; (1,0) is open so pull succeeds
    arena.setUnitPosition('foe2', { q: 1, r: -1 }); // Adjacent to both (0,0) and (2,0)? No, (1,0) is shared; place foe2 on (1,0) in separate check

    const state = createCombatState(arena, [wm, distant, flanker], 'wm');
    setLoadout(state.units.get('wm')!, [BILL_HOOK_AND_CLEAVE], [FLUID_ARSENAL]);

    const dice = createScriptedDice([12], [4]);
    const res = executeAbility(state, 'wm', BILL_HOOK_AND_CLEAVE, { targetUnitId: 'foe1' }, dice);
    expect(res.type).toBe('ATTACK');
    expect(arena.getUnitPosition('foe1')).toEqual({ q: 1, r: 0 }); // Pulled 1 hex closer
    expect(state.units.get('foe2')!.currentHp).toBe(30); // No cleave at range 2

    // Also confirm CLEAVE is skipped at distance 2 even when a hostile occupies the shared intermediate hex (1,0)
    const arena2 = createRadialArena(3);
    const wm2 = makeWeaponMaster('wm2', 'PLAYER');
    const rearFoe = makeDummy('rear', 'ENEMY', { hp: 30, armor: 1 });
    const midFoe = makeDummy('mid', 'ENEMY', { hp: 30, armor: 1 });
    // Note: midFoe screens LoS on flat ground unless wm2 is on elevation 1
    arena2.setTile({ coord: { q: 0, r: 0 }, elevation: 1, isWalkable: true });
    arena2.setUnitPosition('wm2', { q: 0, r: 0 });
    arena2.setUnitPosition('mid', { q: 1, r: 0 });
    arena2.setUnitPosition('rear', { q: 2, r: 0 });
    const state2 = createCombatState(arena2, [wm2, rearFoe, midFoe], 'wm2');
    setLoadout(state2.units.get('wm2')!, [BILL_HOOK_AND_CLEAVE], [FLUID_ARSENAL]);

    const res2 = executeAbility(state2, 'wm2', BILL_HOOK_AND_CLEAVE, { targetUnitId: 'rear' }, createScriptedDice([12], [4]));
    expect(res2.type).toBe('ATTACK');
    expect(state2.units.get('mid')!.currentHp).toBe(30); // CLEAVE skipped by maxDistance: 1
  });

  it('Feinting Dirk inflicts EXPOSED on Solid/Crit and skips EXPOSED on Graze or Miss', () => {
    const arena = createRadialArena(3);
    const wm = makeWeaponMaster('wm', 'PLAYER');
    const foe = makeDummy('foe', 'ENEMY', { hp: 30, armor: 1, evasion: 11 });
    arena.setUnitPosition('wm', { q: 0, r: 0 });
    arena.setUnitPosition('foe', { q: 2, r: 0 });

    const state = createCombatState(arena, [wm, foe], 'wm');
    const wmCu = state.units.get('wm')!;
    const foeCu = state.units.get('foe')!;
    wmCu.currentAp = 5;
    setLoadout(wmCu, [FEINTING_DIRK], [FLUID_ARSENAL]);

    // Graze: d20=7 + Finesse 1 = 8 vs Evasion 11 (within grazeMargin 5 -> GRAZE)
    executeAbility(state, 'wm', FEINTING_DIRK, { targetUnitId: 'foe' }, createScriptedDice([7], [4]));
    expect(foeCu.activeConditions.some((c) => c.type === 'EXPOSED')).toBe(false);

    // Solid Hit: d20=12 + Finesse 1 = 13 vs Evasion 11 -> applies EXPOSED (1 turn)
    executeAbility(state, 'wm', FEINTING_DIRK, { targetUnitId: 'foe' }, createScriptedDice([12], [4]));
    expect(foeCu.activeConditions.some((c) => c.type === 'EXPOSED')).toBe(true);
  });

  it('Aether Temper primes self or an ally across caster turn end, converts to MAGICAL vs RESOLVE +1 die step, preserves martial attributes, and is oncePerTurn', () => {
    const arena = createRadialArena(3);
    const wm = makeWeaponMaster('wm', 'PLAYER');
    const allyWarrior = makeDummy('ally', 'PLAYER', {
      hp: 30,
      force: 3,
      finesse: 2,
      focus: 0
    });
    const tank = makeDummy('tank', 'ENEMY', { hp: 40, armor: 5, ward: 0, evasion: 14, resolve: 10 });
    arena.setUnitPosition('wm', { q: 0, r: 0 });
    arena.setUnitPosition('ally', { q: 1, r: 0 });
    arena.setUnitPosition('tank', { q: 2, r: 0 });

    const state = createCombatState(arena, [wm, allyWarrior, tank], 'wm');
    const wmCu = state.units.get('wm')!;
    const allyCu = state.units.get('ally')!;
    const tankCu = state.units.get('tank')!;
    setLoadout(wmCu, [BILL_HOOK_AND_CLEAVE, FEINTING_DIRK, AETHER_TEMPER], [FLUID_ARSENAL]);
    setLoadout(allyCu, [POWER_STRIKE], []);

    // Cast Aether Temper on ally (Range 1 <= 2)
    const castRes = executeAbility(state, 'wm', AETHER_TEMPER, { targetUnitId: 'ally' });
    expect(castRes.type).toBe('BUFF');
    expect(allyCu.abilityModifiers?.some((m) => m.id === 'aether_temper')).toBe(true);
    expect(wmCu.abilityModifiers?.some((m) => m.id === 'aether_temper')).toBe(false);

    // oncePerTurn blocks a second cast by wm this turn
    expect(() =>
      executeAbility(state, 'wm', AETHER_TEMPER, { targetUnitId: 'wm' })
    ).toThrow(/once per turn/i);

    // End wm's turn -> ally STILL keeps Aether Temper!
    endActiveTurn(state);
    expect(allyCu.abilityModifiers?.some((m) => m.id === 'aether_temper')).toBe(true);

    // Advance to ally's turn and execute Power Strike (normally 2d6+Force Physical vs Evasion 14)
    // Tempered: 2d8+Force Magical vs Resolve 10, still using Finesse (+2) to hit!
    allyCu.initiativeGauge = 100;
    state.activeUnitId = 'ally';
    allyCu.currentAp = 3;
    // d20=9 + Finesse 2 = 11 >= Resolve 10 (SOLID_HIT! Would miss/graze Evasion 14)
    // Damage: 2d8 rolled [7, 7] = 14 + Force 3 - Ward 0 = 17!
    const strikeRes = executeAbility(
      state,
      'ally',
      POWER_STRIKE,
      { targetUnitId: 'tank' },
      createScriptedDice([9], [7, 7])
    );
    expect(strikeRes.type).toBe('ATTACK');
    if (strikeRes.type === 'ATTACK') {
      expect(strikeRes.details.hitOutcome).toBe('SOLID_HIT');
      expect(strikeRes.details.damageDealt).toBe(17);
      expect(strikeRes.details.damageBreakdown).toContain('2d8');
      expect(strikeRes.details.damageBreakdown).toContain('Ward');
    }
    expect(tankCu.currentHp).toBe(23);
    // Consumed on use
    expect(allyCu.abilityModifiers?.some((m) => m.id === 'aether_temper')).toBe(false);
  });

  it('Fluid Arsenal persists across turns, escalates +1/+2 Atk & Dmg, triggers Tempo Surge on 3rd distinct Graze+, hard-breaks on repeat, and preserves state on distinct miss or non-attack', () => {
    const arena = createRadialArena(3);
    const wm = makeWeaponMaster('wm', 'PLAYER');
    const foe = makeDummy('foe', 'ENEMY', { hp: 60, armor: 2, ward: 0, evasion: 11, resolve: 10 });
    arena.setUnitPosition('wm', { q: 0, r: 0 });
    arena.setUnitPosition('foe', { q: 1, r: 0 });

    const state = createCombatState(arena, [wm, foe], 'wm');
    const wmCu = state.units.get('wm')!;
    const foeCu = state.units.get('foe')!;
    setLoadout(wmCu, [BILL_HOOK_AND_CLEAVE, FEINTING_DIRK, AETHER_TEMPER, SHIELD_BASH, STRIKE], [FLUID_ARSENAL]);

    // 1. Step 1: Bill-Hook & Cleave connects (Graze+) -> 1/3
    executeAbility(state, 'wm', BILL_HOOK_AND_CLEAVE, { targetUnitId: 'foe' }, createScriptedDice([12], [4]));
    expect(wmCu.abilityCycleIds).toEqual(['bill_hook_and_cleave']);

    // 2. Non-attack Aether Temper on self -> preserves 1/3!
    executeAbility(state, 'wm', AETHER_TEMPER, { targetUnitId: 'wm' });
    expect(wmCu.abilityCycleIds).toEqual(['bill_hook_and_cleave']);

    // 3. Step 2: Feinting Dirk connects (+1 Atk, +1 Dmg from Fluid Arsenal, + Aether Temper Magical 1d6+3+1 vs Ward 0 = 8)
    const step2Res = executeAbility(state, 'wm', FEINTING_DIRK, { targetUnitId: 'foe' }, createScriptedDice([12], [4]));
    expect(step2Res.type).toBe('ATTACK');
    if (step2Res.type === 'ATTACK') {
      const logMeta = state.combatLog[state.combatLog.length - 1]?.metadata;
      expect(
        logMeta?.type === 'ATTACK' &&
          logMeta.attackRollBreakdown?.some((c) => c.label === 'Fluid Arsenal (2/3)' && c.value === 1)
      ).toBe(true);
      expect(step2Res.details.damageDealt).toBe(8); // 1d6(4) + Force 3 + Cycle 1 - Ward 0
    }
    expect(wmCu.abilityCycleIds).toEqual(['bill_hook_and_cleave', 'feinting_dirk']);

    // Target preview at 2/3 flags repeat break on Bill-Hook & Cleave and climax on Shield Bash
    const repeatPreview = computeTargetPreview(state, 'wm', BILL_HOOK_AND_CLEAVE, { q: 1, r: 0 });
    expect(repeatPreview?.abilityCyclePreview?.isRepeatBreak).toBe(true);
    expect(repeatPreview?.abilityCyclePreview?.breakWarning).toContain('Fluid Arsenal');
    const climaxPreview = computeTargetPreview(state, 'wm', SHIELD_BASH, { q: 1, r: 0 });
    expect(climaxPreview?.abilityCyclePreview?.willTriggerClimax).toBe(true);
    expect(climaxPreview?.abilityCyclePreview?.nextStep).toBe(3);

    // End Turn 1 -> cycle persists at 2/3 across turns!
    endActiveTurn(state);
    expect(wmCu.abilityCycleIds).toEqual(['bill_hook_and_cleave', 'feinting_dirk']);

    // Start Turn 2 for wm
    wmCu.initiativeGauge = 100;
    const nextId = advanceTurnClock(state);
    expect(nextId).toBe('wm');
    expect(wmCu.abilityCycleIds).toEqual(['bill_hook_and_cleave', 'feinting_dirk']);

    // 4. Distinct attack #3 (Shield Bash) MISSES (nat 1) -> stays at 2/3!
    const missRes = executeAbility(state, 'wm', SHIELD_BASH, { targetUnitId: 'foe' }, createScriptedDice([1], [4]));
    expect(missRes.type).toBe('ATTACK');
    if (missRes.type === 'ATTACK') {
      expect(missRes.details.hitOutcome).toBe('MISS');
      const missLogMeta = state.combatLog[state.combatLog.length - 1]?.metadata;
      // Still got +2 Attack Roll on the roll itself
      expect(
        missLogMeta?.type === 'ATTACK' &&
          missLogMeta.attackRollBreakdown?.some((c) => c.label === 'Fluid Arsenal (3/3)' && c.value === 2)
      ).toBe(true);
    }
    expect(wmCu.abilityCycleIds).toEqual(['bill_hook_and_cleave', 'feinting_dirk']);

    // 5. Distinct attack #3 (Strike) connects on a GRAZE -> pops Tempo Surge (+25 Init, +1 Armor, +1 Ward) and resets to 0/3!
    const initBefore = wmCu.initiativeGauge;
    const armorBefore = getEffectiveArmor(wmCu);
    const wardBefore = getEffectiveWard(wmCu);
    // d20=6 + Finesse 1 + Cycle 2 = 9 vs Evasion 11 (GRAZE! Still triggers Tempo Surge!)
    // Avoid EXPOSED interfering by clearing conditions on foe first
    foeCu.activeConditions = [];
    const popRes = executeAbility(state, 'wm', STRIKE, { targetUnitId: 'foe' }, createScriptedDice([6], [4]));
    expect(popRes.type).toBe('ATTACK');
    if (popRes.type === 'ATTACK') {
      expect(popRes.details.hitOutcome).toBe('GRAZE');
      expect(popRes.details.events.some((e) => e.type === 'INITIATIVE_DELTA' && e.delta === 25 && e.label === 'TEMPO SURGE!')).toBe(true);
    }
    expect(wmCu.abilityCycleIds).toEqual([]);
    expect(wmCu.initiativeGauge).toBe(initBefore + 25);
    expect(getEffectiveArmor(wmCu)).toBe(armorBefore + 1);
    expect(getEffectiveWard(wmCu)).toBe(wardBefore + 1);

    // 6. Hard Break on repeat: build 1/3 then repeat Bill-Hook -> no bonus, stays 1/3 on hit, resets 0/3 on miss
    wmCu.currentAp = 5;
    executeAbility(state, 'wm', BILL_HOOK_AND_CLEAVE, { targetUnitId: 'foe' }, createScriptedDice([12], [4]));
    expect(wmCu.abilityCycleIds).toEqual(['bill_hook_and_cleave']);

    const repeatHit = executeAbility(state, 'wm', BILL_HOOK_AND_CLEAVE, { targetUnitId: 'foe' }, createScriptedDice([12], [4]));
    if (repeatHit.type === 'ATTACK') {
      const repeatLogMeta = state.combatLog[state.combatLog.length - 1]?.metadata;
      expect(
        repeatLogMeta?.type === 'ATTACK' &&
          repeatLogMeta.attackRollBreakdown?.some((c) => c.label.includes('Fluid Arsenal'))
      ).toBe(false);
    }
    expect(wmCu.abilityCycleIds).toEqual(['bill_hook_and_cleave']);

    executeAbility(state, 'wm', BILL_HOOK_AND_CLEAVE, { targetUnitId: 'foe' }, createScriptedDice([1], [4]));
    expect(wmCu.abilityCycleIds).toEqual([]);
  });
});
