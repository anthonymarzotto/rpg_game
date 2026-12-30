import { PassiveTrait, ConsecutiveHitComboEffect } from '../types/passive';
import { Ability, ConditionType } from '../types/ability';
import { ModifiableCombatStat, CombatUnit, HitOutcome } from './types';

/**
 * Result of evaluating passive roll modifiers before an attack roll.
 */
export interface PassiveRollEvaluation {
  readonly grantsAdvantage: boolean;
}

export interface ConsecutiveHitComboBonusSource {
  readonly passiveId: string;
  readonly passiveName: string;
  readonly stacks: number;
  readonly attackRollBonus: number;
  readonly flatDamageBonus: number;
}

export interface ConsecutiveHitComboEvaluation {
  readonly stacks: number;
  readonly attackRollBonus: number;
  readonly flatDamageBonus: number;
  readonly sources: readonly ConsecutiveHitComboBonusSource[];
}

export interface ConsecutiveHitRecordResult {
  readonly incremented: boolean;
  readonly newHits: number;
  readonly stacks: number;
  readonly triggeredConditions: readonly {
    readonly passiveName: string;
    readonly conditionType: ConditionType;
    readonly durationTurns: number;
  }[];
}

/**
 * Checks whether an ability qualifies for a declarative `consecutiveHitCombo` passive.
 */
export function doesAbilityMatchConsecutiveHitCombo(
  ability: Ability,
  combo: ConsecutiveHitComboEffect
): boolean {
  if (ability.damageType === 'NONE') return false;
  if (combo.meleeOnly && ability.range > 1) return false;
  if (combo.damageTypeFilter && ability.damageType !== combo.damageTypeFilter) return false;
  return true;
}

/**
 * Evaluates active `consecutiveHitCombo` bonuses for an attack by `actorCu` against `targetCu`.
 */
export function evaluateConsecutiveHitComboBonus(
  actorCu: CombatUnit,
  targetCu: CombatUnit,
  ability: Ability
): ConsecutiveHitComboEvaluation {
  const hitsOnTarget = actorCu.consecutiveHitsByTargetThisTurn?.[targetCu.unit.id] ?? 0;
  if (hitsOnTarget <= 0 || !actorCu.passives?.length) {
    return { stacks: 0, attackRollBonus: 0, flatDamageBonus: 0, sources: [] };
  }

  let maxActiveStacks = 0;
  let attackRollBonus = 0;
  let flatDamageBonus = 0;
  const sources: ConsecutiveHitComboBonusSource[] = [];

  for (const passive of actorCu.passives) {
    const combo = passive.consecutiveHitCombo;
    if (!combo || !doesAbilityMatchConsecutiveHitCombo(ability, combo)) continue;

    const stacks = Math.min(combo.maxStacks, hitsOnTarget);
    if (stacks <= 0) continue;

    const atkBonus = stacks * combo.attackRollPerStack;
    const dmgBonus = stacks * (combo.flatDamagePerStack ?? 0);
    maxActiveStacks = Math.max(maxActiveStacks, stacks);
    attackRollBonus += atkBonus;
    flatDamageBonus += dmgBonus;
    sources.push({
      passiveId: passive.id,
      passiveName: passive.name,
      stacks,
      attackRollBonus: atkBonus,
      flatDamageBonus: dmgBonus
    });
  }

  return { stacks: maxActiveStacks, attackRollBonus, flatDamageBonus, sources };
}

/**
 * Records a resolved strike against `targetCu` for any matching `consecutiveHitCombo` passives
 * and returns any threshold conditions triggered by reaching `thresholdCondition.atHits`.
 */
export function recordConsecutiveHitAndEvaluateThreshold(
  actorCu: CombatUnit,
  targetCu: CombatUnit,
  ability: Ability,
  hitOutcome: HitOutcome
): ConsecutiveHitRecordResult {
  const matchingPassives = (actorCu.passives ?? []).filter((p) => {
    const combo = p.consecutiveHitCombo;
    if (!combo || !doesAbilityMatchConsecutiveHitCombo(ability, combo)) return false;
    if (combo.requireSolidHitOrCrit) {
      return hitOutcome === 'SOLID_HIT' || hitOutcome === 'CRITICAL_HIT';
    }
    return hitOutcome !== 'MISS';
  });

  const existingHits = actorCu.consecutiveHitsByTargetThisTurn?.[targetCu.unit.id] ?? 0;
  if (matchingPassives.length === 0) {
    return {
      incremented: false,
      newHits: existingHits,
      stacks: existingHits,
      triggeredConditions: []
    };
  }

  const nextHits = existingHits + 1;
  actorCu.consecutiveHitsByTargetThisTurn = {
    ...(actorCu.consecutiveHitsByTargetThisTurn ?? {}),
    [targetCu.unit.id]: nextHits
  };

  let maxStacks = 0;
  const triggeredConditions: {
    readonly passiveName: string;
    readonly conditionType: ConditionType;
    readonly durationTurns: number;
  }[] = [];

  for (const passive of matchingPassives) {
    const combo = passive.consecutiveHitCombo!;
    maxStacks = Math.max(maxStacks, Math.min(combo.maxStacks, nextHits));
    if (
      combo.thresholdCondition &&
      nextHits === combo.thresholdCondition.atHits &&
      !targetCu.isDefeated &&
      targetCu.currentHp > 0
    ) {
      triggeredConditions.push({
        passiveName: passive.name,
        conditionType: combo.thresholdCondition.conditionType,
        durationTurns: combo.thresholdCondition.durationTurns
      });
    }
  }

  return {
    incremented: true,
    newHits: nextHits,
    stacks: maxStacks,
    triggeredConditions
  };
}

/**
 * Computes the aggregate flat modifier for a given combat stat across all equipped passives.
 */
export function getPassiveStatModifier(
  passives: readonly PassiveTrait[] | undefined,
  stat: ModifiableCombatStat
): number {
  if (stat === 'attackRoll' || stat === 'bastionStance' || stat === 'displacementImmunity') {
    return 0;
  }
  return (passives ?? []).reduce((sum, p) => sum + (p.statModifiers?.[stat] ?? 0), 0);
}

/**
 * Evaluates active passive roll modifiers prior to an attack roll.
 * Applies conditions (e.g. Momentum distance check) and consumes trigger charges where configured.
 */
export function evaluateRollPassives(
  actorCu: CombatUnit,
  options?: { readonly consume?: boolean }
): PassiveRollEvaluation {
  const consume = options?.consume ?? true;
  let grantsAdvantage = false;

  for (const passive of actorCu.passives ?? []) {
    const rm = passive.rollModifier;
    if (!rm) continue;

    let conditionMet = false;
    if (rm.condition.type === 'MOVED_MIN_DISTANCE') {
      conditionMet = (actorCu.hexesMovedThisTurn ?? 0) >= rm.condition.minHexes;
    }

    if (conditionMet) {
      if (rm.effect.grantsAdvantage) {
        grantsAdvantage = true;
      }
      if (consume && rm.effect.consumeOnTrigger) {
        if (rm.condition.type === 'MOVED_MIN_DISTANCE') {
          actorCu.hexesMovedThisTurn = 0;
        }
      }
    }
  }

  return { grantsAdvantage };
}

/**
 * Turn lifecycle hook invoked when a unit becomes active.
 * Resets turn-scoped passive states and counters.
 */
export function onTurnStartPassives(cu: CombatUnit): void {
  cu.hexesMovedThisTurn = 0;
  cu.abilitiesUsedThisTurn = undefined;
  cu.consecutiveHitsByTargetThisTurn = undefined;
}
