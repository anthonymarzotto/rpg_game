import { EffectHandler, EffectContext, EffectExecutionResult } from './types';
import { AbilityEffect } from '../../types/ability';
import { ActiveModifier, CombatEvent, EffectOutcome, ModifiableCombatStat } from '../types';

export const modifierHandler: EffectHandler = {
  apply(effect: AbilityEffect, ctx: EffectContext): EffectExecutionResult {
    const { actorCu, targetCu } = ctx;

    if (effect.type === 'STAT_MODIFIER' && (effect.statModifiers || effect.locksMovement)) {
      const targetUnitId =
        effect.targetScope === 'SELF'
          ? actorCu.unit.id
          : (targetCu?.unit.id ?? actorCu.unit.id);
      const durationTurns = effect.durationTurns ?? 1;
      const events: CombatEvent[] = [];
      const entries: { stat: string; value: number }[] = [];

      if (effect.statModifiers) {
        for (const [stat, val] of Object.entries(effect.statModifiers)) {
          if (typeof val === 'number') {
            const mod: ActiveModifier = {
              stat: stat as ModifiableCombatStat,
              value: val,
              durationTurns
            };
            events.push({
              type: 'STATUS_APPLIED',
              targetUnitId,
              modifier: mod
            });
            entries.push({ stat: stat.toUpperCase(), value: val });
          }
        }
      }

      if (effect.locksMovement) {
        const lockMod: ActiveModifier = {
          stat: 'move',
          value: 0,
          durationTurns,
          locksMovement: true
        };
        events.push({
          type: 'STATUS_APPLIED',
          targetUnitId,
          modifier: lockMod
        });
      }

      const effects: EffectOutcome[] = [];
      if (entries.length > 0 || effect.locksMovement) {
        effects.push({
          kind: 'MODIFIER',
          label: 'Stat Modifier',
          entries,
          durationTurns,
          ...(effect.locksMovement ? { note: 'Locks movement' } : {})
        });
      }

      return {
        events,
        ...(effects.length > 0 ? { effects } : {})
      };
    }

    if (effect.type === 'BASTION_STANCE') {
      const targetUnitId = actorCu.unit.id;
      const durationTurns = effect.durationTurns ?? 1;
      const modifier: ActiveModifier = {
        stat: 'bastionStance',
        value: 1,
        durationTurns
      };
      return {
        events: [
          {
            type: 'STATUS_APPLIED',
            targetUnitId,
            modifier
          }
        ],
        effects: [
          {
            kind: 'MODIFIER',
            label: 'Bastion Stance',
            entries: [],
            durationTurns,
            note: 'Zone of Control & Rear Cover active'
          }
        ]
      };
    }

    return { events: [] };
  }
};
