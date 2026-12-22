import { describe, it, expect } from 'vitest';
import { createRecruit } from '../units/unitFactory';
import {
  getEffectiveArmor,
  getEffectiveEvasion,
  getEffectiveMove,
  getEffectiveResolve,
  getEffectiveSpeed,
  getEffectiveWard
} from './effectiveVitals';
import { UNYIELDING } from '../../data/packages/warrior';
import { QUICKSTEP } from '../../data/packages/thief';
import { ARCANE_AEGIS } from '../../data/packages/wizard';
import { PassiveTrait } from '../types/passive';

describe('effectiveVitals out-of-combat reuse', () => {
  it('computes passive-inclusive stats for out-of-combat { unit, passives } snapshots', () => {
    const unit = createRecruit('hero-1', 'Garrick');
    const baseArmor = unit.effectiveVitals.armor;
    const baseWard = unit.effectiveVitals.ward;
    const baseMove = unit.effectiveVitals.move;
    const baseSpeed = unit.effectiveVitals.speed;
    const baseEvasion = unit.effectiveVitals.evasion;
    const baseResolve = unit.effectiveVitals.resolve;

    expect(getEffectiveArmor({ unit, passives: [UNYIELDING] })).toBe(
      baseArmor + (UNYIELDING.statModifiers?.armor ?? 0)
    );
    expect(getEffectiveMove({ unit, passives: [QUICKSTEP] })).toBe(
      baseMove + (QUICKSTEP.statModifiers?.move ?? 0)
    );
    expect(getEffectiveSpeed({ unit, passives: [QUICKSTEP] })).toBe(
      baseSpeed + (QUICKSTEP.statModifiers?.speed ?? 0)
    );
    expect(getEffectiveWard({ unit, passives: [ARCANE_AEGIS] })).toBe(
      baseWard + (ARCANE_AEGIS.statModifiers?.ward ?? 0)
    );
    expect(getEffectiveEvasion({ unit, passives: [UNYIELDING] })).toBe(baseEvasion);
    expect(getEffectiveResolve({ unit, passives: [ARCANE_AEGIS] })).toBe(
      baseResolve + (ARCANE_AEGIS.statModifiers?.resolve ?? 0)
    );
  });

  it('respects minimum stat floors (move >= 1, speed >= 1, defenses >= 0) without combat state', () => {
    const unit = createRecruit('hero-2', 'Lyra');
    const heavyPenalty: PassiveTrait = {
      id: 'test_curse',
      name: 'Test Curse',
      description: 'Reduces stats for floor check',
      hook: 'ALWAYS',
      statModifiers: {
        move: -10,
        speed: -20,
        armor: -5,
        ward: -5,
        evasion: -20,
        resolve: -20
      }
    };

    const snapshot = { unit, passives: [heavyPenalty] };
    expect(getEffectiveMove(snapshot)).toBe(1);
    expect(getEffectiveSpeed(snapshot)).toBe(1);
    expect(getEffectiveArmor(snapshot)).toBe(0);
    expect(getEffectiveWard(snapshot)).toBe(0);
    expect(getEffectiveEvasion(snapshot)).toBe(0);
    expect(getEffectiveResolve(snapshot)).toBe(0);
  });
});
