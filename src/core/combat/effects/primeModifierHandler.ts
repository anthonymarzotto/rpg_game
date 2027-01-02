import { EffectHandler, EffectContext, EffectExecutionResult } from './types';
import { AbilityEffect } from '../../types/ability';
import { CombatEvent } from '../types';

/**
 * Generic declarative primer handler (replaces Spell Sculpt and Blood Frenzy handlers).
 * Emits a pure `ABILITY_MODIFIER_APPLIED` combat event applied uniformly via `applyCombatEvents`.
 */
export const primeModifierHandler: EffectHandler = {
  apply(effect: AbilityEffect, ctx: EffectContext): EffectExecutionResult {
    const { actorCu, targetCu, ability } = ctx;
    const mod = effect.primeModifier;
    if (!mod) {
      return { events: [] };
    }

    const recipientCu =
      effect.targetScope === 'TARGET' && targetCu ? targetCu : actorCu;

    const entries: { stat: string; value: number | string }[] = [];
    if (mod.overrides?.damageType) {
      entries.push({
        stat: 'Damage Type',
        value: mod.overrides.damageType === 'MAGICAL' ? 'Magical' : 'Physical'
      });
    }
    if (mod.overrides?.defenseTarget && mod.overrides.defenseTarget !== 'NONE') {
      const defLabel =
        mod.overrides.defenseTarget === 'RESOLVE'
          ? 'Resolve'
          : mod.overrides.defenseTarget === 'EVASION'
            ? 'Evasion'
            : 'Lower Defense';
      entries.push({ stat: 'Target Defense', value: defLabel });
    }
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
      targetUnitId: recipientCu.unit.id,
      modifier: { ...mod }
    };

    const baseNote =
      effect.primeNote ??
      (mod.targetArchetypes?.includes('MAGE')
        ? 'Next Focus spell'
        : mod.targetDamageTypes?.includes('PHYSICAL')
          ? 'Next physical attack'
          : 'Next matching ability');
    const note =
      recipientCu.unit.id !== actorCu.unit.id
        ? `${recipientCu.unit.name}: ${baseNote}`
        : baseNote;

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
