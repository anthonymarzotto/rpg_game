import { CombatState, CombatUnit, CombatEvent } from '../types';
import { Ability, AbilityEffect } from '../../types/ability';
import { DiceRoller } from '../dice';
import { hexDistance } from '../../grid/hex';
import { EffectHandler, EffectContext, EffectExecutionResult } from './types';
import { WILD_SURGE_CONFIG } from '../../config/balance';

export interface CriticalHitContext {
  state: CombatState;
  actorCu: CombatUnit;
  targetCu?: CombatUnit;
  ability: Ability;
  diceRoller: DiceRoller;
}

/**
 * Handles spontaneous Wild Surge triggers when a Sorcerer lands a critical hit with a magic spell.
 * Rolls 1d3:
 * 1: +1 AP refund (capped at maxAp)
 * 2: +25 CTB initiative gauge boost
 * 3: 2 magic damage to a random enemy within 3 hexes
 */
export function handleWildSurge(ctx: CriticalHitContext): CombatEvent[] {
  const { state, actorCu, diceRoller } = ctx;
  const events: CombatEvent[] = [];

  const roll = diceRoller.rollDice(1, WILD_SURGE_CONFIG.rollSides);

  if (roll === 1) {
    const maxAp = actorCu.unit.effectiveVitals.maxAp;
    const projectedAp = Math.min(maxAp, actorCu.currentAp + WILD_SURGE_CONFIG.apRefund);
    events.push({
      type: 'AP_DELTA',
      targetUnitId: actorCu.unit.id,
      delta: WILD_SURGE_CONFIG.apRefund
    });
    state.combatLog.push({
      turnNumber: state.turnNumber,
      actorUnitId: actorCu.unit.id,
      actionId: 'wild_surge',
      message: ` 🌀 [Wild Surge: Chrono-Resonance restores +${WILD_SURGE_CONFIG.apRefund} AP!] (Current AP: ${projectedAp})`,
      metadata: {
        type: 'BUFF',
        actor: actorCu.unit.name,
        ability: 'Wild Surge: Chrono-Resonance',
        effects: [
          {
            kind: 'MODIFIER',
            label: 'Chrono-Resonance',
            entries: [{ stat: 'AP', value: WILD_SURGE_CONFIG.apRefund }],
            note: `Current AP: ${projectedAp}`
          }
        ]
      }
    });
  } else if (roll === 2) {
    const projectedGauge = actorCu.initiativeGauge + WILD_SURGE_CONFIG.ctbBoost;
    events.push({
      type: 'INITIATIVE_DELTA',
      targetUnitId: actorCu.unit.id,
      delta: WILD_SURGE_CONFIG.ctbBoost
    });
    state.combatLog.push({
      turnNumber: state.turnNumber,
      actorUnitId: actorCu.unit.id,
      actionId: 'wild_surge',
      message: ` 🌀 [Wild Surge: Aetherial Surge grants +${WILD_SURGE_CONFIG.ctbBoost} CTB Gauge!] (Current Gauge: ${projectedGauge})`,
      metadata: {
        type: 'BUFF',
        actor: actorCu.unit.name,
        ability: 'Wild Surge: Aetherial Surge',
        effects: [
          {
            kind: 'INITIATIVE',
            direction: 'BOOST',
            amount: WILD_SURGE_CONFIG.ctbBoost
          }
        ]
      }
    });
  } else {
    const actorPos = state.arena.getUnitPosition(actorCu.unit.id);
    let targetEnemy: CombatUnit | undefined = undefined;
    if (actorPos) {
      const candidates: CombatUnit[] = [];
      for (const otherCu of state.units.values()) {
        if (
          otherCu.unit.id !== actorCu.unit.id &&
          !otherCu.isDefeated &&
          otherCu.currentHp > 0 &&
          actorCu.faction !== otherCu.faction
        ) {
          const pos = state.arena.getUnitPosition(otherCu.unit.id);
          if (pos && hexDistance(actorPos, pos) <= WILD_SURGE_CONFIG.dischargeRange) {
            candidates.push(otherCu);
          }
        }
      }
      if (candidates.length > 0) {
        const rollIdx = diceRoller.rollDice(1, candidates.length) - 1;
        const clampedIdx = Math.max(0, Math.min(candidates.length - 1, rollIdx));
        targetEnemy = candidates[clampedIdx];
      }
    }

    if (targetEnemy) {
      const surgeEvent: CombatEvent = {
        type: 'DAMAGE',
        targetUnitId: targetEnemy.unit.id,
        amount: WILD_SURGE_CONFIG.dischargeDamage,
        damageType: 'MAGICAL',
        reason: 'COLLATERAL',
        label: 'SURGE',
        sourceUnitId: actorCu.unit.id,
        isCrit: false
      };
      events.push(surgeEvent);
      state.combatLog.push({
        turnNumber: state.turnNumber,
        actorUnitId: actorCu.unit.id,
        actionId: 'wild_surge',
        message: ` 🌀 [Wild Surge: Arcane Discharge strikes ${targetEnemy.unit.name} for ${WILD_SURGE_CONFIG.dischargeDamage} magic damage!] (HP: ${Math.max(0, targetEnemy.currentHp - WILD_SURGE_CONFIG.dischargeDamage)}/${targetEnemy.unit.effectiveVitals.maxHp})`,
        metadata: {
          type: 'ATTACK',
          actor: actorCu.unit.name,
          ability: 'Wild Surge: Arcane Discharge',
          target: targetEnemy.unit.name,
          d20: '-',
          defenseTarget: 0,
          hitOutcome: 'SOLID_HIT',
          damageTotal: String(WILD_SURGE_CONFIG.dischargeDamage),
          damageBreakdown: '2 magic damage',
          targetHp: Math.max(0, targetEnemy.currentHp - 2),
          targetMaxHp: targetEnemy.unit.effectiveVitals.maxHp
        }
      });
    }
  }

  return events;
}

export const wildSurgeHandler: EffectHandler = {
  apply(_effect: AbilityEffect, ctx: EffectContext): EffectExecutionResult {
    const events = handleWildSurge(ctx as CriticalHitContext);
    return { events };
  }
};
