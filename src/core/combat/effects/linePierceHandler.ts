import { EffectHandler, EffectContext, EffectExecutionResult } from './types';
import { AbilityEffect } from '../../types/ability';
import { getDirectionBetween, getHexNeighbor } from '../../grid/hex';
import { resolveDamage } from '../damageEngine';
import { CombatEvent } from '../types';
import { hasFriendlyAoEExclusion, isFriendlyUnit } from '../effectiveVitals';

export const linePierceHandler: EffectHandler = {
  apply(effect: AbilityEffect, ctx: EffectContext): EffectExecutionResult {
    const { state, actorCu, targetCu, ability, diceRoller, hitOutcome } = ctx;
    if (hitOutcome === 'MISS') {
      return { events: [] };
    }
    const actorPos = state.arena.getUnitPosition(actorCu.unit.id);
    const targetPos = (targetCu ? state.arena.getUnitPosition(targetCu.unit.id) : undefined) ?? ctx.targetCoord;

    if (!actorPos || !targetPos || !targetCu) {
      return { events: [] };
    }

    const dir = getDirectionBetween(actorPos, targetPos);
    const rearHex = getHexNeighbor(targetPos, dir);

    const secondaryUnitId = state.arena.getUnitAt(rearHex);
    if (!secondaryUnitId || secondaryUnitId === actorCu.unit.id || secondaryUnitId === targetCu.unit.id) {
      return { events: [] };
    }

    const secondaryTarget = state.units.get(secondaryUnitId);
    if (!secondaryTarget || secondaryTarget.isDefeated || secondaryTarget.currentHp <= 0) {
      return { events: [] };
    }

    // Respect explicit friendly AoE exclusion (e.g. Exclusion Matrix); otherwise follow standard friendly-fire rules
    if (hasFriendlyAoEExclusion(actorCu) && isFriendlyUnit(actorCu, secondaryTarget)) {
      return { events: [] };
    }

    const rawProfile = effect.damageProfile ?? {
      count: 1,
      sides: 4,
      modifierAttribute: 'force' as const
    };
    const pierceProfile = effect.unscaled
      ? { count: rawProfile.count, sides: rawProfile.sides }
      : rawProfile;

    const pierceDamageEffect: AbilityEffect = {
      type: 'DAMAGE',
      damageProfile: pierceProfile
    };

    const damageResult = resolveDamage(
      'SOLID_HIT',
      ability,
      actorCu,
      secondaryTarget,
      diceRoller,
      undefined,
      pierceDamageEffect
    );

    const damageType: 'PHYSICAL' | 'MAGICAL' =
      ability.damageType === 'MAGICAL' ? 'MAGICAL' : 'PHYSICAL';
    const sourceLabel = effect.sourceName ?? 'Piercing Thrust';

    const events: CombatEvent[] = [];
    if (damageResult.damageDealt > 0) {
      events.push({
        type: 'DAMAGE',
        targetUnitId: secondaryTarget.unit.id,
        amount: damageResult.damageDealt,
        damageType,
        reason: 'COLLATERAL',
        label: effect.sourceName ? 'SKEWER' : 'PIERCING_THRUST',
        sourceUnitId: actorCu.unit.id,
        isCrit: false
      });
    }

    return {
      events,
      effects: [
        {
          kind: 'COLLATERAL_HIT',
          sourceLabel,
          targetName: secondaryTarget.unit.name,
          damage: damageResult.damageDealt,
          damageType,
          targetHp: Math.max(0, secondaryTarget.currentHp - damageResult.damageDealt),
          targetMaxHp: secondaryTarget.unit.effectiveVitals.maxHp
        }
      ]
    };
  }
};
