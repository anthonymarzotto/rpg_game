import { Ability, AbilityEffect, DefenseTarget } from '../types/ability';
import { EffectiveAbility } from '../types/modifier';
import { CombatState, CombatUnit, HitOutcome, AttackModifierComponent } from './types';
export type { AttackModifierComponent } from './types';
import { getEffectiveEvasion, getEffectiveResolve } from './effectiveVitals';
import { DiceRoller, RollAdvantage } from './dice';
import { COMBAT_RESOLUTION_CONFIG } from '../config/balance';
import { classifyHitOutcome } from './hitOutcome';
import { HexCoord } from '../grid/hex';
import { evaluateTargetAuras } from './auras';
import { getConditionDefinition, hasTelemetryMark } from './conditions';
import { evaluateConsecutiveHitComboBonus, evaluateAbilityCycleBonus } from './passives';

export interface AttackRollEvaluationOptions {
  readonly state?: CombatState;
  readonly originCoord?: HexCoord;
  readonly targetCoord?: HexCoord;
  readonly elevationDelta?: number;
  readonly advantage?: RollAdvantage;
  readonly rollBonus?: number;
  readonly rollPenalty?: number;
  readonly effect?: AbilityEffect;
}

export interface AttackRollOptions extends AttackRollEvaluationOptions {}

export interface ElevationAttackModifierResult {
  readonly rollBonus: number;
  readonly rollPenalty: number;
  readonly grantsAdvantage: boolean;
  readonly grantsDisadvantage: boolean;
  readonly description?: string;
}

export interface AttackRollContext {
  readonly actor: CombatUnit;
  readonly target: CombatUnit;
  readonly netModifier: number;
  readonly targetDefense: number;
  readonly defenseType: 'Evasion' | 'Resolve';
  readonly advantageSources: readonly string[];
  readonly disadvantageSources: readonly string[];
  readonly hasAdvantage: boolean;
  readonly hasDisadvantage: boolean;
  readonly finalAdvantage: RollAdvantage;
  readonly neededRoll: number;
  readonly hitProbability: number;
  readonly modifierBreakdown?: readonly AttackModifierComponent[];
}

/**
 * Calculates vertical attack roll bonuses, penalties, Advantage, or Disadvantage
 * based on the elevation difference (actorElevation - targetElevation).
 * Supports traits and ability properties that suppress upward penalties.
 */
export function calculateElevationAttackModifier(
  actorCu: CombatUnit,
  elevationDelta: number,
  ability: Ability
): ElevationAttackModifierResult {
  const base: ElevationAttackModifierResult = {
    rollBonus: 0,
    rollPenalty: 0,
    grantsAdvantage: false,
    grantsDisadvantage: false
  };

  const ignoresPenalty =
    ability.ignoresElevationPenalty ||
    actorCu.passives?.some((p) => p.ignoresElevationPenalty);
  const lowGroundMitigation = ability.lowGroundMitigation ?? 0;

  if (elevationDelta === 1) {
    const bonus = COMBAT_RESOLUTION_CONFIG.highGroundAttackBonus;
    return { ...base, rollBonus: bonus, description: `High Ground (+${bonus})` };
  }
  if (elevationDelta >= 2) {
    return { ...base, grantsAdvantage: true, description: 'High Ground (Advantage)' };
  }
  if (elevationDelta === -1) {
    if (ignoresPenalty) {
      return { ...base, description: 'Low Ground Penalty Negated' };
    }
    if (lowGroundMitigation >= 1) {
      return { ...base, description: 'Low Ground Mitigated' };
    }
    const penalty = COMBAT_RESOLUTION_CONFIG.lowGroundAttackPenalty;
    return { ...base, rollPenalty: penalty, description: `Low Ground (-${penalty})` };
  }
  if (elevationDelta <= -2) {
    if (ignoresPenalty) {
      return { ...base, description: 'Low Ground Disadvantage Negated' };
    }
    if (lowGroundMitigation >= 1) {
      return { ...base, rollPenalty: 2, description: 'Low Ground Mitigated (-2)' };
    }
    return { ...base, grantsDisadvantage: true, description: 'Low Ground (Disadvantage)' };
  }

  return base;
}

export interface AttackRollResult {
  readonly hitOutcome: HitOutcome;
  readonly d20: number;
  readonly modifier: number;
  readonly totalScore: number;
  readonly targetDefense: number;
  readonly rawD20Rolls?: readonly number[];
  readonly advantage?: RollAdvantage;
  readonly defenseType?: 'Evasion' | 'Resolve';
  readonly modifierBreakdown?: readonly AttackModifierComponent[];
}

/**
 * Returns the actor attribute modifier applicable to the ability damage profile.
 */
export function getAbilityModifier(actorCu: CombatUnit, ability: Ability): number {
  const damageEffect = ability.effects?.find((e) => e.type === 'DAMAGE');
  const attr = damageEffect?.damageProfile?.modifierAttribute;
  return attr ? actorCu.unit.baseAttributes[attr] : 0;
}

/**
 * Returns the actor attribute modifier applicable to the d20 attack roll (To-Hit).
 */
export function getAttackRollModifier(actorCu: CombatUnit, ability: Ability): number {
  const attr = ability.attackModifierAttribute;
  const baseAttr = attr ? actorCu.unit.baseAttributes[attr] : 0;
  const attackRollBonus = (ability as EffectiveAbility).attackRollBonus ?? 0;
  const activeAttackMod = (actorCu.activeModifiers ?? []).reduce(
    (sum, m) => sum + (m.stat === 'attackRoll' ? m.value : 0),
    0
  );
  return baseAttr + attackRollBonus + activeAttackMod;
}

interface ActorRollModifierSummary {
  readonly baseModifier: number;
  readonly totalBonus: number;
  readonly totalPenalty: number;
  readonly advantageSources: string[];
  readonly disadvantageSources: string[];
  readonly modifierBreakdown: AttackModifierComponent[];
}

/**
 * Evaluates actor-side attack roll modifiers (base attribute, ability bonuses/penalties,
 * active stat modifiers, explicit roll bonuses/penalties, and elevation modifiers).
 */
function evaluateActorRollModifiers(
  actorCu: CombatUnit,
  ability: Ability,
  elevationDelta: number | undefined,
  options?: AttackRollEvaluationOptions
): ActorRollModifierSummary {
  const baseModifier = getAttackRollModifier(actorCu, ability);
  let totalBonus = options?.rollBonus ?? 0;
  let totalPenalty = options?.rollPenalty ?? 0;
  const advantageSources: string[] = [];
  const disadvantageSources: string[] = [];
  const modifierBreakdown: AttackModifierComponent[] = [];

  const attr = ability.attackModifierAttribute;
  const baseAttr = attr ? actorCu.unit.baseAttributes[attr] : 0;
  if (attr) {
    const attrLabel = attr.charAt(0).toUpperCase() + attr.slice(1);
    modifierBreakdown.push({
      label: attrLabel,
      value: baseAttr,
      source: 'ATTRIBUTE'
    });
  }

  const abilityAttackBonus = (ability as EffectiveAbility).attackRollBonus ?? 0;
  if (abilityAttackBonus !== 0) {
    modifierBreakdown.push({
      label: `${ability.name} Bonus`,
      value: abilityAttackBonus,
      source: 'MODIFIER'
    });
  }

  if (actorCu.activeModifiers) {
    for (const m of actorCu.activeModifiers) {
      if (m.stat === 'attackRoll' && m.value !== 0) {
        modifierBreakdown.push({
          label: 'Attack Modifier',
          value: m.value,
          source: 'MODIFIER'
        });
      }
    }
  }

  if (actorCu.activeConditions) {
    for (const cond of actorCu.activeConditions) {
      const def = getConditionDefinition(cond.type);
      const statAttackDelta = def?.statModifiers?.attackRoll ?? 0;
      if (statAttackDelta > 0) {
        totalBonus += statAttackDelta;
        modifierBreakdown.push({
          label: `${def?.displayName ?? cond.type} (+${statAttackDelta})`,
          value: statAttackDelta,
          source: 'CONDITION'
        });
      } else if (statAttackDelta < 0) {
        totalPenalty += Math.abs(statAttackDelta);
        modifierBreakdown.push({
          label: `${def?.displayName ?? cond.type} (${statAttackDelta})`,
          value: statAttackDelta,
          source: 'CONDITION'
        });
      }
    }
  }

  if (options?.rollBonus) {
    modifierBreakdown.push({
      label: 'Roll Bonus',
      value: options.rollBonus,
      source: 'MODIFIER'
    });
  }

  if (options?.rollPenalty) {
    modifierBreakdown.push({
      label: 'Roll Penalty',
      value: -options.rollPenalty,
      source: 'MODIFIER'
    });
  }

  const zeroedInStacks = actorCu.zeroedInStacks ?? 0;
  if (zeroedInStacks > 0) {
    totalBonus += zeroedInStacks;
    modifierBreakdown.push({
      label: `Zeroed In (${zeroedInStacks}x)`,
      value: zeroedInStacks,
      source: 'MODIFIER'
    });
  }

  if (options?.advantage === 'ADVANTAGE') {
    advantageSources.push('Context (Advantage)');
  } else if (options?.advantage === 'DISADVANTAGE') {
    disadvantageSources.push('Context (Disadvantage)');
  }

  const effect = options?.effect ?? ability.effects?.find((e) => e.type === 'DAMAGE');
  if (effect) {
    if (effect.grantsAdvantage) {
      advantageSources.push('Ability Effect (Advantage)');
    }
    if (effect.grantsDisadvantage) {
      disadvantageSources.push('Ability Effect (Disadvantage)');
    }
    if (effect.attackRollBonus) {
      totalBonus += effect.attackRollBonus;
      modifierBreakdown.push({
        label: `${ability.name} Bonus`,
        value: effect.attackRollBonus,
        source: 'MODIFIER'
      });
    }
    if (effect.attackRollPenalty) {
      totalPenalty += effect.attackRollPenalty;
      modifierBreakdown.push({
        label: `${ability.name} Penalty`,
        value: -effect.attackRollPenalty,
        source: 'MODIFIER'
      });
    }
  }

  if (elevationDelta !== undefined && elevationDelta !== 0) {
    const elevMod = calculateElevationAttackModifier(actorCu, elevationDelta, ability);
    totalBonus += elevMod.rollBonus;
    totalPenalty += elevMod.rollPenalty;
    if (elevMod.rollBonus > 0) {
      modifierBreakdown.push({
        label: 'High Ground',
        value: elevMod.rollBonus,
        source: 'ELEVATION'
      });
    }
    if (elevMod.rollPenalty > 0) {
      modifierBreakdown.push({
        label: 'Low Ground',
        value: -elevMod.rollPenalty,
        source: 'ELEVATION'
      });
    }
    if (elevMod.grantsAdvantage) {
      advantageSources.push(elevMod.description ?? 'Elevation Advantage');
    }
    if (elevMod.grantsDisadvantage) {
      disadvantageSources.push(elevMod.description ?? 'Elevation Disadvantage');
    }
  }

  return {
    baseModifier,
    totalBonus,
    totalPenalty,
    advantageSources,
    disadvantageSources,
    modifierBreakdown
  };
}

/**
 * Centrally evaluates the attack roll context, aggregating base modifiers, ability effects,
 * conditions via the declarative registry, elevation difference (including spatial lookahead),
 * protective auras, advantage/disadvantage determination, and exact d20 hit probability.
 */
/**
 * Resolves the target's effective defense score and display label for a given DefenseTarget.
 * For `LOWER_DEFENSE`, compares effective Evasion and effective Resolve and returns the lower value,
 * preferring `Resolve` on an exact tie.
 */
export function resolveTargetDefense(
  targetCu: CombatUnit,
  defenseTarget: DefenseTarget
): { readonly value: number; readonly label: 'Evasion' | 'Resolve' } {
  if (defenseTarget === 'EVASION') {
    return { value: getEffectiveEvasion(targetCu), label: 'Evasion' };
  }
  if (defenseTarget === 'LOWER_DEFENSE') {
    const evasion = getEffectiveEvasion(targetCu);
    const resolve = getEffectiveResolve(targetCu);
    if (evasion < resolve) {
      return { value: evasion, label: 'Evasion' };
    }
    return { value: resolve, label: 'Resolve' };
  }
  return { value: getEffectiveResolve(targetCu), label: 'Resolve' };
}

export function evaluateAttackRollContext(
  actorCu: CombatUnit,
  targetCu: CombatUnit,
  ability: Ability,
  options?: AttackRollEvaluationOptions
): AttackRollContext {
  const actorVirtual = actorCu.virtualElevation ?? 0;
  const targetVirtual = targetCu.virtualElevation ?? 0;
  let elevationDelta = options?.elevationDelta;
  if (elevationDelta === undefined && options?.state) {
    const effectiveOrigin = options.originCoord ?? options.state.arena.getUnitPosition(actorCu.unit.id);
    const effectiveTarget = options.targetCoord ?? options.state.arena.getUnitPosition(targetCu.unit.id);
    if (effectiveOrigin && effectiveTarget) {
      const actorElevation = options.state.arena.getElevation(effectiveOrigin) + actorVirtual;
      const targetElevation = options.state.arena.getElevation(effectiveTarget) + targetVirtual;
      elevationDelta = actorElevation - targetElevation;
    }
  } else if (elevationDelta !== undefined) {
    elevationDelta += (actorVirtual - targetVirtual);
  } else if (actorVirtual !== 0 || targetVirtual !== 0) {
    elevationDelta = actorVirtual - targetVirtual;
  }

  const telemetryBypass = ability.range >= 2 && hasTelemetryMark(targetCu, actorCu);
  const evalAbility = telemetryBypass && !ability.ignoresElevationPenalty
    ? { ...ability, ignoresElevationPenalty: true }
    : ability;

  const summary = evaluateActorRollModifiers(actorCu, evalAbility, elevationDelta, options);
  const { baseModifier, advantageSources, disadvantageSources, modifierBreakdown } = summary;
  let { totalBonus, totalPenalty } = summary;

  // 4. Target protective auras (if state is present and rollPenalty wasn't already passed)
  if (options?.rollPenalty === undefined && options?.state) {
    const auraEval = evaluateTargetAuras(targetCu, actorCu, options.state);
    totalPenalty += auraEval.attackRollPenalty;
    if (auraEval.attackRollPenalty > 0) {
      const auraName =
        auraEval.sourceAuraNames.length > 0
          ? `Aura (${auraEval.sourceAuraNames.join(', ')})`
          : 'Aura Penalty';
      modifierBreakdown.push({
        label: auraName,
        value: -auraEval.attackRollPenalty,
        source: 'AURA'
      });
    }
  }

  // 5. Conditions on actor (outgoing conditional roll hooks; flat statModifiers.attackRoll handled in evaluateActorRollModifiers)
  if (actorCu.activeConditions) {
    for (const cond of actorCu.activeConditions) {
      const def = getConditionDefinition(cond.type);
      const mod = def?.onOutgoingAttackRoll?.(cond, actorCu, targetCu, options?.state);
      if (mod?.advantage) {
        advantageSources.push(mod.description ?? `${cond.type} (Advantage)`);
      }
      if (mod?.disadvantage) {
        disadvantageSources.push(mod.description ?? `${cond.type} (Disadvantage)`);
      }
      if (mod?.attackRollBonus) {
        totalBonus += mod.attackRollBonus;
        modifierBreakdown.push({
          label: mod.description ?? `${cond.type} Bonus`,
          value: mod.attackRollBonus,
          source: 'CONDITION'
        });
      }
      if (mod?.attackRollPenalty) {
        totalPenalty += mod.attackRollPenalty;
        modifierBreakdown.push({
          label: mod.description ?? `${cond.type} Penalty`,
          value: -mod.attackRollPenalty,
          source: 'CONDITION'
        });
      }
    }
  }

  // 6. Conditions on target (incoming)
  if (targetCu.activeConditions) {
    for (const cond of targetCu.activeConditions) {
      const def = getConditionDefinition(cond.type);
      const mod = def?.onIncomingAttackRoll?.(cond, actorCu, targetCu, options?.state);
      if (mod?.advantage) {
        advantageSources.push(mod.description ?? `${cond.type} (Advantage)`);
      }
      if (mod?.disadvantage) {
        disadvantageSources.push(mod.description ?? `${cond.type} (Disadvantage)`);
      }
      if (mod?.attackRollBonus) {
        totalBonus += mod.attackRollBonus;
        modifierBreakdown.push({
          label: mod.description ?? `${cond.type} Bonus`,
          value: mod.attackRollBonus,
          source: 'CONDITION'
        });
      }
      if (mod?.attackRollPenalty) {
        totalPenalty += mod.attackRollPenalty;
        modifierBreakdown.push({
          label: mod.description ?? `${cond.type} Penalty`,
          value: -mod.attackRollPenalty,
          source: 'CONDITION'
        });
      }
    }
  }

  // 6b. Consecutive-hit combo passives (e.g. Infighter's Cadence)
  const comboEval = evaluateConsecutiveHitComboBonus(actorCu, targetCu, ability);
  if (comboEval.attackRollBonus > 0) {
    totalBonus += comboEval.attackRollBonus;
    for (const src of comboEval.sources) {
      if (src.attackRollBonus > 0) {
        modifierBreakdown.push({
          label: `${src.passiveName} (${src.stacks}x)`,
          value: src.attackRollBonus,
          source: 'MODIFIER'
        });
      }
    }
  }

  // 6c. Distinct-ability cycle passives (e.g. Fluid Arsenal)
  const cycleEval = evaluateAbilityCycleBonus(actorCu, ability);
  if (cycleEval.attackRollBonus > 0 && cycleEval.passive) {
    totalBonus += cycleEval.attackRollBonus;
    modifierBreakdown.push({
      label: `${cycleEval.passive.name} (${cycleEval.stepNumber}/${cycleEval.cycleLength})`,
      value: cycleEval.attackRollBonus,
      source: 'MODIFIER'
    });
  }

  // 7. Advantage / Disadvantage cancellation
  const hasAdvantage = advantageSources.length > 0;
  const hasDisadvantage = disadvantageSources.length > 0;
  const finalAdvantage: RollAdvantage =
    hasAdvantage === hasDisadvantage ? 'NORMAL' : hasAdvantage ? 'ADVANTAGE' : 'DISADVANTAGE';

  // 8. Defense target & net modifier
  const netModifier = baseModifier + totalBonus - totalPenalty;
  const resolvedDefense = resolveTargetDefense(targetCu, ability.defenseTarget);
  const targetDefense = resolvedDefense.value;
  const defenseType = resolvedDefense.label;

  // 9. Exact d20 probability math clamped between 5% and 95%
  const neededRoll = Math.max(1, Math.min(20, targetDefense - netModifier));
  const rawP = Math.max(0.05, Math.min(0.95, (21 - neededRoll) / 20));
  let hitProbability: number;
  if (finalAdvantage === 'ADVANTAGE') {
    hitProbability = 1 - Math.pow(1 - rawP, 2);
  } else if (finalAdvantage === 'DISADVANTAGE') {
    hitProbability = Math.pow(rawP, 2);
  } else {
    hitProbability = rawP;
  }
  hitProbability = Math.max(0.05, Math.min(0.95, hitProbability));

  return {
    actor: actorCu,
    target: targetCu,
    netModifier,
    targetDefense,
    defenseType,
    advantageSources,
    disadvantageSources,
    hasAdvantage,
    hasDisadvantage,
    finalAdvantage,
    neededRoll,
    hitProbability,
    modifierBreakdown
  };
}

function rollD20ForAbility(
  actorCu: CombatUnit,
  ability: Ability,
  diceRoller: DiceRoller,
  finalAdvantage: RollAdvantage
): { d20: number; rawD20Rolls: number[]; naturalCritThreshold: number } {
  let d20: number;
  let rawD20Rolls: number[];

  if (diceRoller.rollD20Detailed) {
    const detailed = diceRoller.rollD20Detailed(finalAdvantage);
    d20 = detailed.kept;
    rawD20Rolls = [...detailed.rolls];
  } else {
    d20 = diceRoller.rollD20(finalAdvantage);
    rawD20Rolls = [d20];
  }

  const critBoostSteps = (ability.effects ?? [])
    .filter((e) => e.type === 'CRIT_BOOST')
    .reduce((sum, e) => sum + (e.magnitude ?? 1), 0);
  let naturalCritThreshold = Math.max(2, 20 - critBoostSteps);

  const maxHp = actorCu.unit.effectiveVitals.maxHp;
  if (actorCu.passives && maxHp > 0) {
    for (const passive of actorCu.passives) {
      if (passive.healthThreshold?.critThreshold) {
        const thresholdHp = Math.floor(maxHp * passive.healthThreshold.maxPercent);
        if (actorCu.currentHp <= thresholdHp) {
          if (
            !passive.healthThreshold.damageTypeFilter ||
            passive.healthThreshold.damageTypeFilter === ability.damageType
          ) {
            naturalCritThreshold = Math.min(naturalCritThreshold, passive.healthThreshold.critThreshold);
          }
        }
      }
    }
  }

  return { d20, rawD20Rolls, naturalCritThreshold };
}

/**
 * Resolves an attack roll comparing d20 + modifier against the target defense score,
 * supporting first-class Advantage/Disadvantage, elevation modifiers, conditions, and custom critical thresholds.
 */
export function resolveAttackRoll(
  actorCu: CombatUnit,
  targetCu: CombatUnit,
  ability: Ability,
  diceRoller: DiceRoller,
  options?: AttackRollOptions
): AttackRollResult {
  const context = evaluateAttackRollContext(actorCu, targetCu, ability, options);
  const { d20, rawD20Rolls, naturalCritThreshold } = rollD20ForAbility(
    actorCu,
    ability,
    diceRoller,
    context.finalAdvantage
  );

  const totalScore = d20 + context.netModifier;
  const hitOutcome = classifyHitOutcome(
    d20,
    totalScore,
    context.targetDefense,
    naturalCritThreshold
  );

  return {
    hitOutcome,
    d20,
    modifier: context.netModifier,
    totalScore,
    targetDefense: context.targetDefense,
    rawD20Rolls,
    advantage: context.finalAdvantage,
    defenseType: context.defenseType,
    modifierBreakdown: context.modifierBreakdown
  };
}

/**
 * Resolves a unified ground-targeted HEX / AoE attack roll with full structured modifier breakdown
 * when no single defending unit occupies the targeted hex.
 */
export function resolveGroundAttackRoll(
  actorCu: CombatUnit,
  ability: Ability,
  diceRoller: DiceRoller,
  options?: AttackRollOptions
): AttackRollResult {
  const summary = evaluateActorRollModifiers(actorCu, ability, options?.elevationDelta, options);
  const hasAdvantage = summary.advantageSources.length > 0;
  const hasDisadvantage = summary.disadvantageSources.length > 0;
  const finalAdvantage: RollAdvantage =
    hasAdvantage === hasDisadvantage ? 'NORMAL' : hasAdvantage ? 'ADVANTAGE' : 'DISADVANTAGE';
  const netModifier = summary.baseModifier + summary.totalBonus - summary.totalPenalty;

  const { d20, rawD20Rolls, naturalCritThreshold } = rollD20ForAbility(
    actorCu,
    ability,
    diceRoller,
    finalAdvantage
  );
  const totalScore = d20 + netModifier;
  const hitOutcome: HitOutcome = d20 >= naturalCritThreshold ? 'CRITICAL_HIT' : 'SOLID_HIT';

  return {
    hitOutcome,
    d20,
    modifier: netModifier,
    totalScore,
    targetDefense: 0,
    rawD20Rolls,
    advantage: finalAdvantage,
    defenseType: ability.defenseTarget === 'EVASION' ? 'Evasion' : 'Resolve',
    modifierBreakdown: summary.modifierBreakdown
  };
}
