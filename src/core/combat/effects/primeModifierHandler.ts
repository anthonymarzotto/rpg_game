import { EffectHandler, EffectContext, EffectExecutionResult } from './types';
import { AbilityEffect } from '../../types/ability';
import { CombatEvent } from '../types';

/**
 * Generic declarative primer handler (replaces Spell Sculpt and Blood Frenzy handlers).
 * Emits a pure `ABILITY_MODIFIER_APPLIED` combat event applied uniformly via `applyCombatEvents`.
 */
export const primeModifierHandler: EffectHandler = {
  apply(effect: AbilityEffect, ctx: EffectContext): EffectExecutionResult {
    const { actorCu, ability } = ctx;
    const mod = effect.primeModifier;
    if (!mod) {
      return { events: [] };
    }

    const entries: { stat: string; value: number }[] = [];
    if (mod.effectPatches?.diceStep) {
      entries.push({ stat: 'Die Step', value: mod.effectPatches.diceStep });
    }
    if (mod.effectPatches?.diceCount) {
      entries.push({ stat: 'Bonus Dice', value: mod.effectPatches.diceCount });
    }
    if (mod.effectPatches?.flatDamage) {
      entries.push({ stat: 'Damage', value: mod.effectPatches.flatDamage });
    }
    if (mod.deltas?.range) {
      entries.push({ stat: 'Range', value: mod.deltas.range });
    }
    if (mod.deltas?.aoeRadius) {
      entries.push({ stat: 'AoE Radius', value: mod.deltas.aoeRadius });
    }
    if (mod.deltas?.attackRoll) {
      entries.push({ stat: 'Attack Roll', value: mod.deltas.attackRoll });
    }
    if (mod.deltas?.apCost) {
      entries.push({ stat: 'AP Cost', value: mod.deltas.apCost });
    }

    const event: CombatEvent = {
      type: 'ABILITY_MODIFIER_APPLIED',
      targetUnitId: actorCu.unit.id,
      modifier: { ...mod }
    };

    const note =
      effect.primeNote ??
      (mod.targetArchetypes?.includes('MAGE')
        ? 'Next Focus spell'
        : mod.targetDamageTypes?.includes('PHYSICAL')
          ? 'Next physical attack'
          : 'Next matching ability');

    return {
      events: [event],
      effects: [
        {
          kind: 'MODIFIER',
          label: mod.name || ability.name,
          entries,
          note
        }
      ]
    };
  }
};
