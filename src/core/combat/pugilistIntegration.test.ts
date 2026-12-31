import { describe, it, expect } from 'vitest';
import { createRadialArena } from '../grid/templates';
import { createRecruit } from '../units/unitFactory';
import { createCombatState, executeAbility } from './resolver';
import { DiceRoller, RollAdvantage } from './dice';
import {
  FLURRY_OF_BLOWS,
  BODY_BLOW,
  INFIGHTERS_CADENCE,
  ABSOLUTION,
  STRIKE
} from '../../data/packages';
import { ASTRAL_AUGMENT_SHARDS } from '../../data/shards';
import { advanceTurnClock, endActiveTurnWithSummary } from './turnClock';
import { getEffectiveArmor } from './effectiveVitals';
import { serializeCombatState, deserializeCombatState } from './stateSerializer';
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

function makeFighter(id: string, faction: 'PLAYER' | 'ENEMY', overrides?: { hp?: number; armor?: number; evasion?: number }) {
  const base = createRecruit(id, id, { faction });
  return {
    ...base,
    baseAttributes: { force: 3, finesse: 2, focus: 0 },
    effectiveVitals: {
      ...base.effectiveVitals,
      maxHp: overrides?.hp ?? 37,
      maxAp: 3,
      speed: 12,
      move: 3,
      evasion: overrides?.evasion ?? 12,
      resolve: 10,
      armor: overrides?.armor ?? 3,
      ward: 0
    }
  };
}

function setLoadout(cu: CombatUnit, abilities: readonly Ability[], passives: readonly PassiveTrait[]) {
  (cu as { abilities: readonly Ability[]; passives: readonly PassiveTrait[] }).abilities = abilities;
  (cu as { abilities: readonly Ability[]; passives: readonly PassiveTrait[] }).passives = passives;
}

describe('Pugilist Kit & Multi-Strike Integration', () => {
  it('resolves 3 independent Flurry of Blows strikes with escalating Infighter\'s Cadence (+0/+2/+4) and triggers STAGGERED on 2nd Solid/Crit hit', () => {
    const arena = createRadialArena(3);
    const pug = makeFighter('pug', 'PLAYER');
    const foe = makeFighter('foe', 'ENEMY', { hp: 40, armor: 2, evasion: 12 });
    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('foe', { q: 1, r: 0 });

    const state = createCombatState(arena, [pug, foe], 'pug');
    const pugCu = state.units.get('pug')!;
    const foeCu = state.units.get('foe')!;
    setLoadout(pugCu, [FLURRY_OF_BLOWS, BODY_BLOW], [INFIGHTERS_CADENCE]);

    // Finesse = 2, target Evasion = 12:
    // Strike 1: d20 = 10 + 2 = 12 (SOLID_HIT) -> Cadence 0 -> 1
    // Strike 2: d20 = 8 + 4 (FIN 2 + Cadence +2) = 12 (SOLID_HIT) -> Cadence 1 -> 2, inflicts STAGGERED!
    // Strike 3: d20 = 6 + 6 (FIN 2 + Cadence +4) = 12 (SOLID_HIT) -> Cadence stays 2
    // Damage per strike: 1d4(3) + Force(3) - Armor(2) = 4 each -> total 12
    const dice = createScriptedDice([10, 8, 6], [3, 3, 3]);
    const res = executeAbility(state, 'pug', FLURRY_OF_BLOWS, { targetUnitId: 'foe' }, dice);

    expect(res.type).toBe('ATTACK');
    if (res.type === 'ATTACK') {
      const strikes = res.details.strikeBreakdowns ?? [];
      expect(strikes).toHaveLength(3);
      expect(strikes.map((s) => s.strikeIndex)).toEqual([1, 2, 3]);
      expect(strikes.map((s) => s.diceBreakdown.netModifier)).toEqual([2, 4, 6]);
      expect(strikes.map((s) => s.diceBreakdown.hitOutcome)).toEqual([
        'SOLID_HIT',
        'SOLID_HIT',
        'SOLID_HIT'
      ]);
      expect(strikes[0].cadenceStacksAfter).toBe(1);
      expect(strikes[1].cadenceStacksAfter).toBe(2);
      expect(strikes[1].triggeredStagger).toBe(true);
      expect(strikes[2].triggeredStagger).toBeFalsy();
      expect(res.details.damageDealt).toBe(12);
    }
    expect(foeCu.currentHp).toBe(28);
    expect(foeCu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(true);

    // Unified single ATTACK log card carrying all 3 strikeBreakdowns
    const attackLogs = state.combatLog.filter((l) => l.metadata?.type === 'ATTACK');
    expect(attackLogs).toHaveLength(1);
    const meta = attackLogs[0].metadata;
    if (meta && meta.type === 'ATTACK') {
      expect(meta.strikeBreakdowns).toHaveLength(3);
    }
  });

  it('short-circuits remaining Flurry strikes immediately when the target reaches 0 HP', () => {
    const arena = createRadialArena(3);
    const pug = makeFighter('pug', 'PLAYER');
    const foe = makeFighter('foe', 'ENEMY', { hp: 5, armor: 1, evasion: 12 });
    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('foe', { q: 1, r: 0 });

    const state = createCombatState(arena, [pug, foe], 'pug');
    const pugCu = state.units.get('pug')!;
    const foeCu = state.units.get('foe')!;
    setLoadout(pugCu, [FLURRY_OF_BLOWS], [INFIGHTERS_CADENCE]);

    // Strike 1 deals 4 + 3 - 1 = 6 >= 5 HP -> KO on Strike 1!
    const dice = createScriptedDice([15, 15, 15], [4, 4, 4]);
    const res = executeAbility(state, 'pug', FLURRY_OF_BLOWS, { targetUnitId: 'foe' }, dice);

    expect(res.type).toBe('ATTACK');
    if (res.type === 'ATTACK') {
      expect(res.details.strikeBreakdowns).toHaveLength(1);
      expect(res.details.strikeBreakdowns![0].targetHpAfter).toBe(0);
    }
    expect(foeCu.isDefeated).toBe(true);
    expect(foeCu.currentHp).toBe(0);
  });

  it('does NOT increment Infighter\'s Cadence on GRAZE or MISS, isolates counts per target, and resets on turn end', () => {
    const arena = createRadialArena(3);
    const pug = makeFighter('pug', 'PLAYER');
    const foeA = makeFighter('foeA', 'ENEMY', { hp: 40, armor: 2, evasion: 12 });
    const foeB = makeFighter('foeB', 'ENEMY', { hp: 40, armor: 2, evasion: 12 });
    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('foeA', { q: 1, r: 0 });
    arena.setUnitPosition('foeB', { q: 0, r: 1 });

    const state = createCombatState(arena, [pug, foeA, foeB], 'pug');
    const pugCu = state.units.get('pug')!;
    const foeACu = state.units.get('foeA')!;
    const foeBCu = state.units.get('foeB')!;
    setLoadout(pugCu, [FLURRY_OF_BLOWS, BODY_BLOW], [INFIGHTERS_CADENCE]);
    pugCu.currentAp = 4;

    // Against foeA: Strike 1 = GRAZE (9+2=11 vs 12), Strike 2 = MISS (3+2=5), Strike 3 = SOLID_HIT (12+2=14)
    const diceA = createScriptedDice([9, 3, 12], [2, 2, 2]);
    const resA = executeAbility(state, 'pug', FLURRY_OF_BLOWS, { targetUnitId: 'foeA' }, diceA);
    expect(resA.type).toBe('ATTACK');
    if (resA.type === 'ATTACK') {
      const strikes = resA.details.strikeBreakdowns ?? [];
      expect(strikes.map((s) => s.diceBreakdown.hitOutcome)).toEqual(['GRAZE', 'MISS', 'SOLID_HIT']);
      // All 3 rolls had +2 modifier because GRAZE and MISS did not grant stacks
      expect(strikes.map((s) => s.diceBreakdown.netModifier)).toEqual([2, 2, 2]);
    }
    expect(pugCu.consecutiveHitsByTargetThisTurn?.['foeA']).toBe(1);
    expect(foeACu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(false);

    // State serializer preserves consecutiveHitsByTargetThisTurn cleanly
    const roundTripped = deserializeCombatState(serializeCombatState(state));
    expect(roundTripped.units.get('pug')!.consecutiveHitsByTargetThisTurn?.['foeA']).toBe(1);

    // Switching to foeB starts at 0 stacks (no cross-target carryover)
    const diceB = createScriptedDice([12], [2]);
    const resB = executeAbility(state, 'pug', BODY_BLOW, { targetUnitId: 'foeB' }, diceB);
    expect(resB.type).toBe('ATTACK');
    if (resB.type === 'ATTACK') {
      expect(resB.details.modifier).toBe(2);
    }
    expect(foeBCu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(false);
    expect(pugCu.consecutiveHitsByTargetThisTurn?.['foeB']).toBe(1);

    // Turn end clears consecutiveHitsByTargetThisTurn
    endActiveTurnWithSummary(state);
    expect(pugCu.consecutiveHitsByTargetThisTurn).toBeUndefined();
  });

  it('Body Blow primes -2 Armor and +1 Cadence stack so follow-up Flurry hits harder and triggers STAGGERED on Strike 1', () => {
    const arena = createRadialArena(3);
    const pug = makeFighter('pug', 'PLAYER');
    const foe = makeFighter('foe', 'ENEMY', { hp: 40, armor: 3, evasion: 12 });
    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('foe', { q: 1, r: 0 });

    const state = createCombatState(arena, [pug, foe], 'pug');
    const pugCu = state.units.get('pug')!;
    const foeCu = state.units.get('foe')!;
    setLoadout(pugCu, [FLURRY_OF_BLOWS, BODY_BLOW], [INFIGHTERS_CADENCE]);

    // 1 AP: Body Blow hits (d20 11 + 2 = 13 >= 12), shreds Armor 3 -> 1, builds Cadence to 1
    const res1 = executeAbility(state, 'pug', BODY_BLOW, { targetUnitId: 'foe' }, createScriptedDice([11], [3]));
    expect(res1.type).toBe('ATTACK');
    expect(getEffectiveArmor(foeCu)).toBe(1);
    expect(pugCu.consecutiveHitsByTargetThisTurn?.['foe']).toBe(1);

    // 2 AP: Flurry of Blows starts with +2 Cadence (net mod +4) and triggers STAGGERED on Strike 1!
    const res2 = executeAbility(state, 'pug', FLURRY_OF_BLOWS, { targetUnitId: 'foe' }, createScriptedDice([8, 6, 6], [2, 2, 2]));
    expect(res2.type).toBe('ATTACK');
    if (res2.type === 'ATTACK') {
      const strikes = res2.details.strikeBreakdowns ?? [];
      expect(strikes.map((s) => s.diceBreakdown.netModifier)).toEqual([4, 6, 6]);
      expect(strikes[0].triggeredStagger).toBe(true);
    }
    expect(foeCu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(true);

    // Verify STAGGERED reduces foe's next turn AP from 3 to 2 and clears at turn start
    foeCu.initiativeGauge = 100;
    pugCu.initiativeGauge = 0;
    endActiveTurnWithSummary(state);
    expect(state.activeUnitId).toBe('foe');
    expect(foeCu.currentAp).toBe(2);
    expect(foeCu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(false);

    // Following turn recovers full 3 AP
    foeCu.initiativeGauge = 100;
    pugCu.initiativeGauge = 0;
    advanceTurnClock(state);
    expect(foeCu.currentAp).toBe(3);
  });

  it('allows Absolution to cleanse STAGGERED before turn start so the ally keeps full 3 AP', () => {
    const arena = createRadialArena(3);
    const pug = makeFighter('pug', 'ENEMY');
    const ally = makeFighter('ally', 'PLAYER', { hp: 40, armor: 2, evasion: 12 });
    const theurge = makeFighter('theurge', 'PLAYER', { hp: 40, armor: 2, evasion: 12 });
    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('ally', { q: 1, r: 0 });
    arena.setUnitPosition('theurge', { q: 2, r: 0 });

    const state = createCombatState(arena, [pug, ally, theurge], 'pug');
    const pugCu = state.units.get('pug')!;
    const allyCu = state.units.get('ally')!;
    const theurgeCu = state.units.get('theurge')!;
    setLoadout(pugCu, [FLURRY_OF_BLOWS], [INFIGHTERS_CADENCE]);

    executeAbility(state, 'pug', FLURRY_OF_BLOWS, { targetUnitId: 'ally' }, createScriptedDice([15, 15, 2], [2, 2, 2]));
    expect(allyCu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(true);

    // Theurge acts before ally and casts Absolution
    state.activeUnitId = 'theurge';
    theurgeCu.currentAp = 3;
    const cleanseRes = executeAbility(state, 'theurge', ABSOLUTION, { targetUnitId: 'ally' });
    expect(cleanseRes.type).not.toBe('INVALID');
    expect(allyCu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(false);

    // Ally starts turn with full 3 AP
    allyCu.initiativeGauge = 100;
    pugCu.initiativeGauge = 0;
    theurgeCu.initiativeGauge = 0;
    advanceTurnClock(state);
    expect(state.activeUnitId).toBe('ally');
    expect(allyCu.currentAp).toBe(3);
  });

  it('enforces multi-strike shard policy: Force/Fury once on first connecting strike, Starlight every strike, Impact once post-flurry, Knockout on CRIT_ONLY', () => {
    const arena = createRadialArena(3);
    const pug = makeFighter('pug', 'PLAYER');
    const foe = makeFighter('foe', 'ENEMY', { hp: 50, armor: 0, evasion: 12 });
    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('foe', { q: 1, r: 0 });

    const state = createCombatState(arena, [pug, foe], 'pug');
    const pugCu = state.units.get('pug')!;
    const foeCu = state.units.get('foe')!;

    // 1. Force Shard (+2 flatDamage) applies ONCE on the first connecting strike (Strike 1 misses, Strike 2 hits with +2, Strike 3 hits without +2)
    pugCu.abilityModifiers = [{ ...ASTRAL_AUGMENT_SHARDS.force_shard.modifier, targetAbilityIds: [FLURRY_OF_BLOWS.id] }];
    const forceRes = executeAbility(
      state,
      'pug',
      FLURRY_OF_BLOWS,
      { targetUnitId: 'foe' },
      createScriptedDice([2, 15, 15], [2, 2])
    );
    expect(forceRes.type).toBe('ATTACK');
    if (forceRes.type === 'ATTACK') {
      const strikes = forceRes.details.strikeBreakdowns ?? [];
      expect(strikes).toHaveLength(3);
      expect(strikes[0].diceBreakdown.totalDamage).toBe(0); // Miss
      expect(strikes[1].diceBreakdown.totalDamage).toBe(7); // 2 + Force(3) + ForceShard(2) = 7
      expect(strikes[2].diceBreakdown.totalDamage).toBe(5); // 2 + Force(3) = 5 (no repeat shard flatDamage)
    }

    // 2. Starlight Lens (diceStep +1 -> 1d6) applies to EVERY strike
    pugCu.currentAp = 3;
    pugCu.abilityModifiers = [{ ...ASTRAL_AUGMENT_SHARDS.starlight_lens.modifier, targetAbilityIds: [FLURRY_OF_BLOWS.id] }];
    const lensRes = executeAbility(
      state,
      'pug',
      FLURRY_OF_BLOWS,
      { targetUnitId: 'foe' },
      createScriptedDice([15, 15, 15], [6, 6, 6])
    );
    expect(lensRes.type).toBe('ATTACK');
    if (lensRes.type === 'ATTACK') {
      const strikes = lensRes.details.strikeBreakdowns ?? [];
      expect(strikes.map((s) => s.diceBreakdown.damageDice[0]?.sides)).toEqual([6, 6, 6]);
      expect(strikes.map((s) => s.diceBreakdown.totalDamage)).toEqual([9, 9, 9]);
    }

    // 3. Impact Shard (KNOCKBACK) runs ONCE post-flurry (all 3 strikes connect before target is pushed 1 hex)
    foeCu.currentHp = 50;
    pugCu.currentAp = 3;
    pugCu.abilityModifiers = [{ ...ASTRAL_AUGMENT_SHARDS.impact_shard.modifier, targetAbilityIds: [FLURRY_OF_BLOWS.id] }];
    const impactRes = executeAbility(
      state,
      'pug',
      FLURRY_OF_BLOWS,
      { targetUnitId: 'foe' },
      createScriptedDice([15, 15, 15], [1, 1, 1])
    );
    expect(impactRes.type).toBe('ATTACK');
    if (impactRes.type === 'ATTACK') {
      expect(impactRes.details.strikeBreakdowns).toHaveLength(3);
    }
    expect(state.arena.getUnitPosition('foe')).toEqual({ q: 2, r: 0 }); // Pushed 1 hex, not 3!

    // 4. Knockout Shard triggers STAGGERED strictly on CRIT_ONLY (not Solid Hit)
    arena.setUnitPosition('foe', { q: 1, r: 0 });
    foeCu.activeConditions = [];
    pugCu.currentAp = 3;
    pugCu.abilityModifiers = [{ ...ASTRAL_AUGMENT_SHARDS.knockout_shard.modifier, targetAbilityIds: [STRIKE.id] }];
    executeAbility(state, 'pug', STRIKE, { targetUnitId: 'foe' }, createScriptedDice([15], [2]));
    expect(foeCu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(false);

    executeAbility(state, 'pug', STRIKE, { targetUnitId: 'foe' }, createScriptedDice([20], [2]));
    expect(foeCu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(true);

    // 5. Fury Shard (+1 die count) applies ONCE on first connecting strike, and -2 Evasion self debuff applies once post-flurry
    foeCu.currentHp = 50;
    foeCu.activeConditions = [];
    pugCu.activeModifiers = [];
    pugCu.currentAp = 3;
    pugCu.abilityModifiers = [{ ...ASTRAL_AUGMENT_SHARDS.fury_shard.modifier, targetAbilityIds: [FLURRY_OF_BLOWS.id] }];
    const furyRes = executeAbility(
      state,
      'pug',
      FLURRY_OF_BLOWS,
      { targetUnitId: 'foe' },
      createScriptedDice([2, 15, 15], [3, 3, 2])
    );
    expect(furyRes.type).toBe('ATTACK');
    if (furyRes.type === 'ATTACK') {
      const strikes = furyRes.details.strikeBreakdowns ?? [];
      expect(strikes).toHaveLength(3);
      expect(strikes[0].diceBreakdown.totalDamage).toBe(0); // Miss
      expect(strikes[1].diceBreakdown.totalDamage).toBe(9); // 2d4(3+3) + Force(3) once!
      expect(strikes[2].diceBreakdown.totalDamage).toBe(5); // 1d4(2) + Force(3) base dice only
    }
    const evasionDebuffs = pugCu.activeModifiers.filter((m) => m.stat === 'evasion' && m.value < 0);
    expect(evasionDebuffs).toHaveLength(1);
    expect(evasionDebuffs[0].value).toBe(-2);

    // 6. Knockout Shard on Flurry of Blows resolves once post-flurry if any strike was a Critical Hit
    foeCu.currentHp = 50;
    foeCu.activeConditions = [];
    pugCu.currentAp = 3;
    pugCu.abilityModifiers = [{ ...ASTRAL_AUGMENT_SHARDS.knockout_shard.modifier, targetAbilityIds: [FLURRY_OF_BLOWS.id] }];
    // No crits -> no STAGGERED (Pugilist has no Infighter's Cadence equipped in this test)
    executeAbility(state, 'pug', FLURRY_OF_BLOWS, { targetUnitId: 'foe' }, createScriptedDice([15, 15, 2], [2, 2]));
    expect(foeCu.activeConditions.some((c) => c.type === 'STAGGERED')).toBe(false);

    // Strike 2 crits while Strike 3 misses -> post-flurry Knockout triggers STAGGERED once
    pugCu.currentAp = 3;
    executeAbility(state, 'pug', FLURRY_OF_BLOWS, { targetUnitId: 'foe' }, createScriptedDice([15, 20, 2], [2, 2]));
    expect(foeCu.activeConditions.filter((c) => c.type === 'STAGGERED')).toHaveLength(1);
  });

  it('negates Body Blow -2 Armor shred and Infighter\'s Cadence stacks on GRAZE or MISS', () => {
    const arena = createRadialArena(3);
    const pug = makeFighter('pug', 'PLAYER');
    const foe = makeFighter('foe', 'ENEMY', { hp: 40, armor: 3, evasion: 12 });
    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('foe', { q: 1, r: 0 });

    const state = createCombatState(arena, [pug, foe], 'pug');
    const pugCu = state.units.get('pug')!;
    const foeCu = state.units.get('foe')!;
    setLoadout(pugCu, [BODY_BLOW], [INFIGHTERS_CADENCE]);

    // GRAZE: d20 = 9 + FIN 2 = 11 vs Evasion 12
    executeAbility(state, 'pug', BODY_BLOW, { targetUnitId: 'foe' }, createScriptedDice([9], [3]));
    expect(getEffectiveArmor(foeCu)).toBe(3);
    expect(pugCu.consecutiveHitsByTargetThisTurn?.['foe'] ?? 0).toBe(0);

    // MISS: d20 = 3 + FIN 2 = 5 vs Evasion 12
    executeAbility(state, 'pug', BODY_BLOW, { targetUnitId: 'foe' }, createScriptedDice([3], [3]));
    expect(getEffectiveArmor(foeCu)).toBe(3);
    expect(pugCu.consecutiveHitsByTargetThisTurn?.['foe'] ?? 0).toBe(0);
  });
});
