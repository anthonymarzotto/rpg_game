import { EffectHandler, EffectContext, EffectExecutionResult } from './types';
import { AbilityEffect, ConditionType } from '../../types/ability';
import { Faction } from '../../types/unit';
import { ActiveCondition, CombatEvent, CombatUnit, EffectOutcome } from '../types';
import { getConditionDefinition } from '../conditions';
import { getDirectionBetween, hexEquals } from '../../grid/hex';

export function applyConditionToUnit(
  targetUnit: CombatUnit,
  conditionType: ConditionType,
  durationTurns: number,
  sourceUnitId: string,
  damagePerTurn?: number,
  sourceFaction?: Faction
): { condition: ActiveCondition; event: CombatEvent } {
  const def = getConditionDefinition(conditionType);
  const policy = def?.stackingPolicy ?? 'REFRESH_DURATION';
  const existing = targetUnit.activeConditions.find((c) => c.type === conditionType);

  let conditionToEmit: ActiveCondition;

  if (!existing) {
    conditionToEmit = {
      type: conditionType,
      durationTurns,
      sourceUnitId,
      ...(damagePerTurn !== undefined ? { damagePerTurn } : {})
    };
    targetUnit.activeConditions.push(conditionToEmit);
  } else {
    switch (policy) {
      case 'OVERRIDE_SOURCE': {
        existing.sourceUnitId = sourceUnitId;
        existing.durationTurns = durationTurns;
        conditionToEmit = existing;
        break;
      }
      case 'STACK_INTENSITY': {
        const incomingDmg = damagePerTurn ?? def?.defaultIntensity ?? 2;
        const currentDmg = existing.damagePerTurn ?? def?.defaultIntensity ?? 2;
        const maxDmg = def?.maxIntensity ?? 8;
        existing.damagePerTurn = Math.min(maxDmg, currentDmg + incomingDmg);
        existing.durationTurns = Math.max(existing.durationTurns, durationTurns);
        existing.sourceUnitId = sourceUnitId;
        conditionToEmit = existing;
        break;
      }
      case 'REFRESH_DURATION': {
        existing.durationTurns = Math.max(existing.durationTurns, durationTurns);
        existing.sourceUnitId = sourceUnitId;
        conditionToEmit = existing;
        break;
      }
      case 'IGNORE': {
        conditionToEmit = existing;
        break;
      }
    }
  }

  if (conditionType === 'CHARMED') {
    if (targetUnit.originalFaction === undefined) {
      targetUnit.originalFaction = targetUnit.unit.faction ?? targetUnit.faction;
    }
    const newFaction: Faction =
      sourceFaction ?? (targetUnit.faction === 'PLAYER' ? 'ENEMY' : 'PLAYER');
    targetUnit.faction = newFaction;
  }

  const event: CombatEvent = {
    type: 'STATUS_APPLIED',
    targetUnitId: targetUnit.unit.id,
    condition: conditionToEmit
  };

  return { condition: conditionToEmit, event };
}

export const conditionHandler: EffectHandler = {
  apply(effect: AbilityEffect, ctx: EffectContext): EffectExecutionResult {
    const { actorCu, targetCu, ability, state } = ctx;

    // Resolve target unit: self-targeted abilities or SELF-scoped effects default to actor; otherwise targetCu
    let targetUnit = targetCu;
    if (ability.targetType === 'SELF' || effect.targetScope === 'SELF') {
      targetUnit = actorCu;
    }

    if (!targetUnit) {
      return { events: [] };
    }

    // Determine condition type
    const conditionType: ConditionType | undefined = effect.conditionType;

    const events: CombatEvent[] = [];
    const effects: EffectOutcome[] = [];

    // Emit pure STATUS_APPLIED event so applyCombatEvents owns all condition & faction mutations
    if (conditionType) {
      const durationTurns = effect.durationTurns ?? 1;
      const def = getConditionDefinition(conditionType);
      const damagePerTurn =
        conditionType === 'POISON' || conditionType === 'BURN'
          ? (effect.magnitude !== undefined && effect.magnitude > 0 ? effect.magnitude : 2)
          : undefined;
      const sourceFaction: Faction = actorCu.faction ?? actorCu.unit.faction ?? 'PLAYER';

      const existing = targetUnit.activeConditions.find((c) => c.type === conditionType);
      const policy = def?.stackingPolicy ?? 'REFRESH_DURATION';
      let projectedDuration = durationTurns;
      let projectedDpt = damagePerTurn;
      if (existing) {
        if (policy === 'STACK_INTENSITY') {
          const incomingDmg = damagePerTurn ?? def?.defaultIntensity ?? 2;
          const currentDmg = existing.damagePerTurn ?? def?.defaultIntensity ?? 2;
          projectedDpt = Math.min(def?.maxIntensity ?? 8, currentDmg + incomingDmg);
          projectedDuration = Math.max(existing.durationTurns, durationTurns);
        } else if (policy === 'REFRESH_DURATION') {
          projectedDuration = Math.max(existing.durationTurns, durationTurns);
        } else if (policy === 'IGNORE') {
          projectedDuration = existing.durationTurns;
          projectedDpt = existing.damagePerTurn;
        }
      }

      const incomingCondition: ActiveCondition = {
        type: conditionType,
        durationTurns,
        sourceUnitId: actorCu.unit.id,
        ...(damagePerTurn !== undefined ? { damagePerTurn } : {})
      };

      events.push({
        type: 'STATUS_APPLIED',
        targetUnitId: targetUnit.unit.id,
        condition: incomingCondition,
        ...(conditionType === 'CHARMED' ? { sourceFaction } : {})
      });

      effects.push({
        kind: 'CONDITION',
        condition: conditionType,
        durationTurns: projectedDuration,
        ...(projectedDpt !== undefined ? { damagePerTurn: projectedDpt } : {}),
        ...(conditionType === 'CHALLENGED' || conditionType === 'CHARMED'
          ? { sourceName: actorCu.unit.name }
          : {}),
        ...(targetUnit.unit.id !== actorCu.unit.id ? { targetName: targetUnit.unit.name } : {})
      });
    }

    // Emit pure FACING_CHANGED event for forced facing effects
    if (effect.type === 'FORCE_FACING') {
      const actorPos = state.arena.getUnitPosition(actorCu.unit.id);
      const targetPos = state.arena.getUnitPosition(targetUnit.unit.id);
      if (actorPos && targetPos && targetUnit.unit.id !== actorCu.unit.id) {
        events.push({
          type: 'FACING_CHANGED',
          targetUnitId: targetUnit.unit.id,
          facing: getDirectionBetween(targetPos, actorPos)
        });
        effects.push({
          kind: 'FORCED_FACING',
          direction: 'TOWARDS',
          originName: actorCu.unit.name
        });
      }
    } else if (effect.type === 'FORCE_FACING_AWAY') {
      const actorPos = state.arena.getUnitPosition(actorCu.unit.id);
      const targetPos = state.arena.getUnitPosition(targetUnit.unit.id);
      if (targetPos) {
        const originPos =
          ctx.targetCoord && !hexEquals(targetPos, ctx.targetCoord)
            ? ctx.targetCoord
            : actorPos;
        if (originPos && !hexEquals(targetPos, originPos)) {
          const dirToOrigin = getDirectionBetween(targetPos, originPos);
          events.push({
            type: 'FACING_CHANGED',
            targetUnitId: targetUnit.unit.id,
            facing: ((dirToOrigin + 3) % 6) as any
          });
          effects.push({
            kind: 'FORCED_FACING',
            direction: 'AWAY',
            originName: originPos === ctx.targetCoord ? 'blast center' : actorCu.unit.name
          });
        }
      }
    }

    return {
      events,
      ...(effects.length > 0 ? { effects } : {})
    };
  }
};
