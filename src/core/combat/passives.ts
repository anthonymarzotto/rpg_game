import {
  PassiveTrait,
  ConsecutiveHitComboEffect,
  AbilityCycleEligibleFilter,
  CycleClimaxReward
} from '../types/passive';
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

export interface AbilityCycleEvaluation {
  readonly passive?: PassiveTrait;
  readonly isEligible: boolean;
  readonly isRepeatBreak: boolean;
  readonly stepNumber: number;
  readonly cycleLength: number;
  readonly attackRollBonus: number;
  readonly flatDamageBonus: number;
  readonly willTriggerClimax: boolean;
}

export interface AbilityCycleUpdateResult {
  readonly passive?: PassiveTrait;
  readonly updated: boolean;
  readonly brokeCycle: boolean;
  readonly triggeredClimax: boolean;
  readonly climax?: CycleClimaxReward;
  readonly nextCycleIds: readonly string[];
}

/**
 * Returns the first equipped passive trait declaring an `abilityCycle` configuration.
 */
export function getAbilityCyclePassive(cu: CombatUnit | undefined): PassiveTrait | undefined {
  return cu?.passives?.find((p) => Boolean(p.abilityCycle));
}

/**
 * Checks whether an ability participates in an `abilityCycle` passive filter.
 */
export function isAbilityCycleEligible(
  ability: Ability,
  filter: AbilityCycleEligibleFilter
): boolean {
  if (filter === 'ATTACK') {
    return ability.damageType !== 'NONE' && ability.defenseTarget !== 'NONE';
  }
  if (filter === 'SPELL') {
    return ability.damageType === 'MAGICAL' || ability.archetypeTag === 'MAGE';
  }
  return ability.id !== 'move';
}

/**
 * Evaluates active `abilityCycle` step bonuses or repeat-break status before resolving an ability.
 */
export function evaluateAbilityCycleBonus(
  actorCu: CombatUnit,
  ability: Ability
): AbilityCycleEvaluation {
  const passive = getAbilityCyclePassive(actorCu);
  const cycle = passive?.abilityCycle;
  if (!passive || !cycle || !isAbilityCycleEligible(ability, cycle.eligibleFilter)) {
    return {
      isEligible: false,
      isRepeatBreak: false,
      stepNumber: 0,
      cycleLength: cycle?.cycleLength ?? 0,
      attackRollBonus: 0,
      flatDamageBonus: 0,
      willTriggerClimax: false
    };
  }

  const used = actorCu.abilityCycleIds ?? [];
  if (cycle.breakOnRepeat && used.includes(ability.id)) {
    return {
      passive,
      isEligible: true,
      isRepeatBreak: true,
      stepNumber: 0,
      cycleLength: cycle.cycleLength,
      attackRollBonus: 0,
      flatDamageBonus: 0,
      willTriggerClimax: false
    };
  }

  const stepIndex = Math.min(used.length, Math.max(0, cycle.cycleLength - 1));
  const stepNumber = stepIndex + 1;
  return {
    passive,
    isEligible: true,
    isRepeatBreak: false,
    stepNumber,
    cycleLength: cycle.cycleLength,
    attackRollBonus: cycle.attackRollByStep[stepIndex] ?? 0,
    flatDamageBonus: cycle.flatDamageByStep[stepIndex] ?? 0,
    willTriggerClimax: stepNumber >= cycle.cycleLength
  };
}

/**
 * Updates `actorCu.abilityCycleIds` after an ability resolves once per execution.
 * Returns whether the cycle broke, advanced, or triggered its climax reward before resetting.
 */
export function applyAbilityCyclePostAction(
  actorCu: CombatUnit,
  ability: Ability,
  hitOutcome: HitOutcome,
  anyTargetConnected = false
): AbilityCycleUpdateResult {
  const passive = getAbilityCyclePassive(actorCu);
  const cycle = passive?.abilityCycle;
  const used = actorCu.abilityCycleIds ?? [];

  if (!passive || !cycle || !isAbilityCycleEligible(ability, cycle.eligibleFilter)) {
    return {
      passive,
      updated: false,
      brokeCycle: false,
      triggeredClimax: false,
      nextCycleIds: used
    };
  }

  const didConnect =
    cycle.advanceOn === 'ANY'
      ? true
      : cycle.advanceOn === 'SOLID_OR_CRIT'
        ? hitOutcome === 'SOLID_HIT' || hitOutcome === 'CRITICAL_HIT'
        : hitOutcome === 'GRAZE' ||
          hitOutcome === 'SOLID_HIT' ||
          hitOutcome === 'CRITICAL_HIT' ||
          anyTargetConnected;

  if (cycle.breakOnRepeat && used.includes(ability.id)) {
    const resetIds = didConnect ? [ability.id] : [];
    actorCu.abilityCycleIds = resetIds;
    return {
      passive,
      updated: true,
      brokeCycle: true,
      triggeredClimax: false,
      nextCycleIds: resetIds
    };
  }

  if (!didConnect) {
    return {
      passive,
      updated: false,
      brokeCycle: false,
      triggeredClimax: false,
      nextCycleIds: used
    };
  }

  const nextIds = [...used, ability.id];
  if (nextIds.length >= cycle.cycleLength) {
    actorCu.abilityCycleIds = [];
    return {
      passive,
      updated: true,
      brokeCycle: false,
      triggeredClimax: true,
      climax: cycle.climax,
      nextCycleIds: []
    };
  }

  actorCu.abilityCycleIds = nextIds;
  return {
    passive,
    updated: true,
    brokeCycle: false,
    triggeredClimax: false,
    nextCycleIds: nextIds
  };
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
