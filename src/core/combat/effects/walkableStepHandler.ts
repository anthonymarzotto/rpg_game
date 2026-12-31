import { EffectHandler, EffectContext, EffectExecutionResult } from './types';
import { AbilityEffect, resolveEffectShout } from '../../types/ability';
import { CombatEvent, EffectOutcome } from '../types';
import { getDirectionBetween, hexEquals } from '../../grid/hex';
import { calculateRawFallDamage } from '../../grid/arena';
import { getBastionZocHexKeys, evaluateZoneOfControl } from '../bastionStance';
import { getRoughTerrainHexKeys } from '../battlefieldZones';
import {
  getConcealedOpposingUnitIds,
  evaluateFrontArcDetection,
  revealStealthedUnitByBump
} from '../conditions';
import { computeEffectiveRange } from '../range';
import { combatLogger } from '../combatLogger';

/**
 * Resolves a walkable tactical movement ability (e.g. Bob & Weave), stepping along
 * the shortest legal walkable path up to `effectiveRange` while honoring Rough Terrain,
 * Bastion ZOC halts, ledge fall damage, and concealed opposing Stealth reveal/bumps.
 */
export const walkableStepHandler: EffectHandler = {
  apply(effect: AbilityEffect, ctx: EffectContext): EffectExecutionResult {
    const { state, actorCu, targetCoord, ability } = ctx;
    const actorUnitId = actorCu.unit.id;
    const actorCoord = state.arena.getUnitPosition(actorUnitId);

    if (!actorCoord || !targetCoord) {
      return { events: [] };
    }

    const { effectiveRange } = computeEffectiveRange({
      ability,
      actorCu,
      actorElevation: state.arena.getElevation(actorCoord),
      targetElevation: state.arena.getElevation(targetCoord)
    });

    const zocKeys = getBastionZocHexKeys(state, actorUnitId);
    const roughKeys = getRoughTerrainHexKeys(state);
    const concealedIds = getConcealedOpposingUnitIds(state, actorUnitId);

    const pathInfo = state.arena.findPath(actorCoord, targetCoord, effectiveRange, {
      terminalHexKeys: zocKeys,
      roughTerrainHexKeys: roughKeys,
      passableOccupiedUnitIds: concealedIds
    });

    const fullPath =
      pathInfo && pathInfo.path.length > 0 ? pathInfo.path : [actorCoord, targetCoord];

    let currentCoord = actorCoord;
    let stepsTaken = 0;
    let accumulatedFallDamage = 0;

    for (let i = 1; i < fullPath.length; i++) {
      const prevStep = fullPath[i - 1];
      const nextStep = fullPath[i];

      const nextOccupantId = state.arena.getUnitAt(nextStep);
      if (nextOccupantId && nextOccupantId !== actorUnitId) {
        actorCu.facing = getDirectionBetween(prevStep, nextStep);
        revealStealthedUnitByBump(state, actorUnitId, nextOccupantId);
        break;
      }

      actorCu.facing = getDirectionBetween(prevStep, nextStep);
      const dh = state.arena.getElevation(nextStep) - state.arena.getElevation(prevStep);
      accumulatedFallDamage += calculateRawFallDamage(dh);
      currentCoord = nextStep;
      stepsTaken++;

      const zocInterrupt = evaluateZoneOfControl(state, actorUnitId, currentCoord);
      if (zocInterrupt) {
        combatLogger.logZoneOfControl(state, {
          haltedCu: actorCu,
          guardianCu: zocInterrupt
        });
        break;
      }

      const detected = evaluateFrontArcDetection(
        state,
        actorUnitId,
        currentCoord,
        actorCu.facing,
        'MOVE'
      );
      if (detected.length > 0) {
        break;
      }
    }

    actorCu.hexesMovedThisTurn = (actorCu.hexesMovedThisTurn ?? 0) + stepsTaken;

    const events: CombatEvent[] = [];
    const effects: EffectOutcome[] = [];

    if (!hexEquals(actorCoord, currentCoord)) {
      const label = resolveEffectShout(effect.shout, 'actor');
      events.push({
        type: 'DISPLACEMENT',
        unitId: actorUnitId,
        fromCoord: actorCoord,
        toCoord: currentCoord,
        kind: 'STEP',
        ...(label !== undefined ? { label } : {})
      });
      const displayLabel =
        typeof label === 'string' ? label.replace(/!+$/, '') : ability.name;
      effects.push({
        kind: 'DISPLACEMENT',
        displacement: 'STEP',
        toCoord: currentCoord,
        label: displayLabel
      });
    }

    if (accumulatedFallDamage > 0) {
      const immune = actorCu.passives?.some((p) => p.immuneToFallDamage);
      if (immune) {
        effects.push({ kind: 'FALL', damage: 0, negated: true });
      } else {
        events.push({
          type: 'DAMAGE',
          targetUnitId: actorUnitId,
          amount: accumulatedFallDamage,
          damageType: 'PHYSICAL',
          reason: 'FALL'
        });
        effects.push({ kind: 'FALL', damage: accumulatedFallDamage });
      }
    }

    return { events, effects };
  }
};
