import { CombatUnit, CombatState } from '../combat/types';
import { CombatArc, HexCoord, hexDistance, toHexKey, getHexNeighbors, hexEquals } from '../grid/hex';
import { AbilityMetrics } from '../combat/targetPreview';
import { Ability } from '../types/ability';
import { AIProfile, AIArchetypeWeights } from './types';
import { getClassPackage } from '../../data/packages';
import {
  getEffectiveArmor,
  getEffectiveWard,
  getEffectiveEvasion,
  getEffectiveResolve,
  getEffectiveMove
} from '../combat/effectiveVitals';
import { getConditionDefinition } from '../combat/conditions';
import { getEffectiveAbility } from '../combat/modifiers';
import { isBastionStanceActive } from '../combat/bastionStance';
import { getRoughTerrainHexKeys, getPendingBombardmentHexKeys } from '../combat/battlefieldZones';
import { computePullDestination } from '../combat/effects/pullHandler';
import { isEffectInDistanceBand } from '../combat/effects/registry';
import { doesAbilityMatchConsecutiveHitCombo, evaluateAbilityCycleBonus } from '../combat/passives';

export const DEFAULT_ARCHETYPE_WEIGHTS: Record<AIProfile, AIArchetypeWeights> = {
  BRAWLER: {
    killBonus: 100,
    expectedDamageWeight: 3.0,
    vulnerabilityWeight: 1.5,
    flankWeight: 2.0,
    standoffWeight: 0,
    preferredStandoffRange: 1,
    focusFireWeight: 1.0,
    apConservationThreshold: 5.0,
    threatWeight: 1.0
  },
  SKIRMISHER: {
    killBonus: 120,
    expectedDamageWeight: 2.5,
    vulnerabilityWeight: 2.0,
    flankWeight: 7.0, // Highly prioritizes flank and rear angles for sneak attack
    standoffWeight: 0,
    preferredStandoffRange: 1,
    focusFireWeight: 1.5,
    apConservationThreshold: 6.0,
    threatWeight: 1.0
  },
  SNIPER: {
    killBonus: 100,
    expectedDamageWeight: 3.0,
    vulnerabilityWeight: 2.5,
    flankWeight: 1.0,
    standoffWeight: 6.0, // High priority on maintaining preferred distance
    preferredStandoffRange: 2,
    focusFireWeight: 1.0,
    apConservationThreshold: 5.0,
    threatWeight: 1.0
  },
  SUPPORT: {
    killBonus: 80,
    expectedDamageWeight: 1.5,
    vulnerabilityWeight: 1.0,
    flankWeight: 1.0,
    standoffWeight: 2.0,
    preferredStandoffRange: 2,
    focusFireWeight: 1.0,
    apConservationThreshold: 4.0,
    threatWeight: 1.0
  }
};

/**
 * Resolves an authoritative AI profile for a unit by inspecting its active class package,
 * abilities, and optional override.
 */
export function resolveAIProfile(
  actorCu: CombatUnit,
  override?: AIProfile
): AIProfile {
  if (override) return override;

  const classId = actorCu.unit.loadout?.activeClassId;
  if (classId) {
    const pkg = getClassPackage(classId);
    if (pkg?.aiProfile) {
      return pkg.aiProfile;
    }
  }

  const hasFlankAbility = actorCu.abilities.some(
    (a) => a.effects?.some((e) => e.condition === 'FLANK_OR_REAR')
  );
  if (hasFlankAbility) {
    return 'SKIRMISHER';
  }

  const hasRangedAttack = actorCu.abilities.some(
    (a) => a.range >= 2 && a.damageType !== 'NONE'
  );
  if (hasRangedAttack) {
    return 'SNIPER';
  }

  const hasBuffAbility = actorCu.abilities.some(
    (a) => a.targetType === 'ALLY' || a.damageType === 'NONE'
  );
  if (hasBuffAbility) {
    return 'SUPPORT';
  }

  return 'BRAWLER';
}

/**
 * Merges baseline archetype weights with any optional custom overrides.
 */
export function getArchetypeWeights(
  profile: AIProfile,
  overrides?: Partial<AIArchetypeWeights>
): AIArchetypeWeights {
  return {
    ...DEFAULT_ARCHETYPE_WEIGHTS[profile],
    ...(overrides ?? {})
  };
}

/**
 * Evaluates whether an attack eliminates the target, awarding a high priority kill bonus.
 */
export function scoreFinishingBlow(
  targetCu: CombatUnit,
  expectedDmg: number,
  killBonus: number
): { score: number; reason?: string } {
  if (expectedDmg >= targetCu.currentHp) {
    return {
      score: killBonus,
      reason: `Finishing blow on ${targetCu.unit.name} (Exp Dmg: ${expectedDmg} >= HP: ${targetCu.currentHp})`
    };
  }
  return { score: 0 };
}

/**
 * Evaluates targeting efficiency against low defenses (low Evasion or low Resolve).
 */
export function scoreVulnerability(
  metrics: AbilityMetrics,
  vulnerabilityWeight: number
): number {
  if (!metrics.isDamaging || metrics.expectedDamage <= 0) return 0;
  let score = 0;
  // High hit probability bonus
  if (metrics.toHitChance >= 70) {
    score += ((metrics.toHitChance - 50) / 10) * vulnerabilityWeight;
  }
  // Low mitigation bonus
  if (metrics.mitigation <= 1) {
    score += (2 - metrics.mitigation) * vulnerabilityWeight;
  }
  return Math.round(score * 10) / 10;
}

/**
 * Evaluates tactical positioning bonus for attacking from or moving to flank/rear arcs.
 */
export function scoreFlankOpportunity(
  combatArc: CombatArc,
  isFlankAdvantage: boolean,
  flankWeight: number
): { score: number; reason?: string } {
  if (combatArc === 'REAR') {
    return {
      score: flankWeight * 2,
      reason: 'Rear combat arc advantage'
    };
  }
  if (combatArc === 'FLANK' || isFlankAdvantage) {
    return {
      score: flankWeight,
      reason: 'Flank combat arc advantage'
    };
  }
  return { score: 0 };
}

/**
 * Scores distance relative to preferred standoff engagement distance.
 * Grants a bonus at ideal standoff distance, with balanced deviation penalty.
 */
export function scoreStandoffDistance(
  distance: number,
  preferredRange: number,
  standoffWeight: number
): number {
  if (standoffWeight <= 0) return 0;
  if (distance === preferredRange) {
    return standoffWeight;
  }
  const deviation = Math.abs(distance - preferredRange);
  return -deviation * (standoffWeight * 0.25);
}

/**
 * Bonus for focus-firing already injured targets.
 */
export function scoreFocusFire(
  targetCu: CombatUnit,
  focusFireWeight: number
): number {
  const maxHp = targetCu.unit.effectiveVitals.maxHp;
  if (maxHp <= 0) return 0;
  const injuredRatio = (maxHp - targetCu.currentHp) / maxHp;
  return Math.round(injuredRatio * 10 * focusFireWeight * 10) / 10;
}

/**
 * Evaluates target threat priority based on target archetype.
 * Prioritizes high-burst backline casters and disrupters to offset
 * low-ground vertical penalties (Disadvantage) and prevent tunneling on frontline tanks.
 */
export function scoreTargetThreat(
  targetCu: CombatUnit,
  threatWeight = 1.0
): { score: number; reason?: string } {
  if (threatWeight <= 0) return { score: 0 };

  const targetProfile = resolveAIProfile(targetCu);
  let baseThreat = 0;
  let reasonText = '';

  switch (targetProfile) {
    case 'SNIPER':
      baseThreat = 10.0;
      reasonText = `High threat sniper/caster (${targetCu.unit.name})`;
      break;
    case 'SUPPORT':
      baseThreat = 8.0;
      reasonText = `High threat support/curse disrupter (${targetCu.unit.name})`;
      break;
    case 'SKIRMISHER':
      baseThreat = 4.0;
      reasonText = `Moderate threat skirmisher (${targetCu.unit.name})`;
      break;
    case 'BRAWLER':
    default:
      baseThreat = 0;
      break;
  }

  const score = Math.round(baseThreat * threatWeight * 10) / 10;
  return {
    score,
    reason: score > 0 ? reasonText : undefined
  };
}

/**
 * Evaluates tactical utility and combo sequencing for primer abilities declared
 * with declarative AbilityAIHint.primer metadata (e.g. Flash Powder, Blood Frenzy,
 * Spell Sculpt, Stand and Deliver!).
 */
export function scorePrimerAbility(
  actorCu: CombatUnit,
  ability: Ability,
  actorCoord: HexCoord,
  hostileUnits: readonly CombatUnit[],
  state: CombatState,
  profile: AIProfile
): { score: number; reason?: string } {
  const primer = ability.aiHint?.primer;
  if (!primer) return { score: 0 };

  // Guard: if ability has HP sacrifice cost, do not self-sacrifice when dangerously low on HP
  if (ability.hpCost && actorCu.currentHp <= ability.hpCost + 2) {
    return { score: 0 };
  }

  // Guard: if actor already has this pending ability modifier active, do not re-prime
  if (actorCu.abilityModifiers?.some((m) => m.id === ability.id)) {
    return { score: 0 };
  }

  // Guard: if ability inflicts negative stat debuffs on target and all provided hostile units already have those debuffs active,
  // or if another living hostile in primer reach already has the debuff active, do not re-prime
  const statMod = ability.effects?.find((e) => e.type === 'STAT_MODIFIER' && (!e.targetScope || e.targetScope === 'TARGET'));
  if (statMod?.statModifiers) {
    const unprimedHostiles = hostileUnits.filter((h) => {
      return Object.entries(statMod.statModifiers!).some(([statKey, rawVal]) => {
        if (typeof rawVal === 'number' && rawVal < 0) {
          return !h.activeModifiers.some((m) => m.stat === statKey && m.value < 0);
        }
        return false;
      });
    });
    const maxReach = ability.range + (ability.aoeRadius ?? 0);
    const anyInReachAlreadyPrimed = Array.from(state.units.values()).some((u) => {
      if (u.isDefeated || !u.faction || u.faction === actorCu.faction) return false;
      const pos = state.arena.getUnitPosition(u.unit.id);
      if (!pos || hexDistance(actorCoord, pos) > maxReach) return false;
      return Object.entries(statMod.statModifiers!).some(
        ([statKey, rawVal]) =>
          typeof rawVal === 'number' &&
          rawVal < 0 &&
          u.activeModifiers.some((m) => m.stat === statKey && m.value < 0)
      );
    });
    if (unprimedHostiles.length === 0 || anyInReachAlreadyPrimed) {
      return { score: 0 };
    }
  }

  // Profile preference filter (if defined, actor profile must match)
  if (primer.preferredProfiles && !primer.preferredProfiles.includes(profile)) {
    return { score: 0 };
  }

  // Identify follow-up abilities matching the required category
  const followUpAbilities = actorCu.abilities.filter((a) => {
    if (a.id === ability.id) return false;
    switch (primer.requiresFollowUp) {
      case 'PHYSICAL_ATTACK':
        return a.damageType === 'PHYSICAL';
      case 'SPELL':
        return (a.damageType === 'MAGICAL' || a.archetypeTag === 'MAGE') && !a.aiHint?.primer;
      case 'FLANK_ATTACK':
        return a.effects?.some((e) => e.condition === 'FLANK_OR_REAR');
      case 'ANY_ATTACK':
        return a.damageType !== 'NONE';
      default:
        return false;
    }
  });

  if (followUpAbilities.length === 0) return { score: 0 };

  // AP threshold check: actor must be able to afford the primer + at least one viable follow-up
  const minApNeeded = Math.max(
    primer.minTotalAp,
    ability.apCost + Math.min(...followUpAbilities.map((a) => a.apCost))
  );
  if (actorCu.currentAp < minApNeeded) return { score: 0 };

  // Verify there is an in-range hostile target for an affordable follow-up attack
  let maxFollowUpDamage = 0;
  let hasValidTarget = false;

  for (const h of hostileUnits) {
    const pos = state.arena.getUnitPosition(h.unit.id);
    if (!pos) continue;
    const dist = hexDistance(actorCoord, pos);

    for (const atk of followUpAbilities) {
      if (dist <= atk.range && actorCu.currentAp >= ability.apCost + atk.apCost) {
        hasValidTarget = true;
        const dmgEffect = atk.effects?.find((e) => e.type === 'DAMAGE');
        if (dmgEffect) {
          const diceCount = dmgEffect.damageProfile?.count ?? 1;
          const diceSides = dmgEffect.damageProfile?.sides ?? 6;
          const attr = atk.attackModifierAttribute ?? dmgEffect.damageProfile?.modifierAttribute;
          const attrVal = attr ? actorCu.unit.baseAttributes[attr] : 0;
          const strikeCount = Math.max(1, atk.strikeCount ?? 1);
          const expDmg = (diceCount * ((diceSides + 1) / 2) + attrVal) * strikeCount;
          if (expDmg > maxFollowUpDamage) {
            maxFollowUpDamage = expDmg;
          }
        }
      }
    }
  }

  // For hex/AoE primers like Flash Powder or Stand and Deliver, targets within ability range count as valid
  if (!hasValidTarget) {
    const maxReach = ability.range + (ability.aoeRadius ?? 0);
    const hasTargetInPrimerRange = hostileUnits.some((h) => {
      const pos = state.arena.getUnitPosition(h.unit.id);
      return pos && hexDistance(actorCoord, pos) <= maxReach;
    });
    if (hasTargetInPrimerRange && followUpAbilities.some((a) => actorCu.currentAp >= ability.apCost + a.apCost)) {
      hasValidTarget = true;
    }
  }

  if (!hasValidTarget) return { score: 0 };

  let score = primer.bonusScore;
  // If damage-scaling primer: scale by follow-up damage
  if (primer.scaleWithFollowUpDamage && maxFollowUpDamage > 0) {
    const weights = getArchetypeWeights(profile);
    score = maxFollowUpDamage * weights.expectedDamageWeight + primer.bonusScore;
  }

  return {
    score: Math.round(score * 10) / 10,
    reason: primer.reason ?? `Prime ${ability.name} before follow-up`
  };
}

/**
 * Evaluates tactical utility for casting a support or defensive buff on self or an ally.
 * Strictly returns 0 if the target already has the active buff modifier.
 */
export function scoreBuffAbility(
  actorCu: CombatUnit,
  targetCu: CombatUnit,
  ability: Ability,
  actorCoord: HexCoord,
  targetCoord: HexCoord,
  hostileUnits: readonly CombatUnit[],
  state: CombatState,
  profile: AIProfile
): { score: number; reason?: string } {
  const isSelf = actorCu.unit.id === targetCu.unit.id;

  // Declarative primer evaluation for self/ally buffs (e.g. Blood Frenzy, Spell Sculpt)
  if (ability.aiHint?.primer && isSelf) {
    const primerResult = scorePrimerAbility(actorCu, ability, actorCoord, hostileUnits, state, profile);
    if (primerResult.score > 0) {
      return primerResult;
    }
    return { score: 0 };
  }

  // Bastion stance evaluation (prioritize when hostiles are within frontline engagement distance <= 2)
  const isBastion = Boolean(ability.effects?.some((e) => e.type === 'BASTION_STANCE'));
  if (isBastion) {
    if (!isSelf) return { score: 0 };
    if (isBastionStanceActive(actorCu)) return { score: 0 };

    // Find distance to closest living hostile unit
    let minHostileDist = Infinity;
    for (const h of hostileUnits) {
      const hPos = state.arena.getUnitPosition(h.unit.id);
      if (hPos) {
        const d = hexDistance(targetCoord, hPos);
        if (d < minHostileDist) minHostileDist = d;
      }
    }

    if (minHostileDist > 2) {
      return { score: 0 };
    }

    let plantScore = 20.0;
    const reasons: string[] = ['Activate Bastion Plant Phalanx Stance'];
    if (minHostileDist === 1) {
      plantScore += 12.0;
      reasons.push('Engaged in frontline melee (+3 Armor, ZOC wall)');
    } else if (minHostileDist === 2) {
      plantScore += 6.0;
      reasons.push('Hostiles approaching frontline');
    }
    if (profile === 'BRAWLER') {
      plantScore += 6.0;
      reasons.push('Brawler frontline defensive anchor');
    }
    return {
      score: Math.round(plantScore * 10) / 10,
      reason: reasons.join('; ')
    };
  }

  // 1. Guard against re-applying positive stat modifiers from STAT_MODIFIER effects
  const statModEffects = (ability.effects ?? []).filter((e) => e.type === 'STAT_MODIFIER' && e.statModifiers);
  for (const statModEffect of statModEffects) {
    for (const [statKey, val] of Object.entries(statModEffect.statModifiers!)) {
      if ((val ?? 0) > 0 && targetCu.activeModifiers.some((m) => m.stat === statKey && m.value > 0)) {
        return { score: 0 };
      }
    }
  }

  // Guard against re-applying active conditions (e.g. STEALTH)
  const conditionEffect = ability.effects?.find((e) => e.type === 'CONDITION');
  if (
    conditionEffect?.conditionType &&
    targetCu.activeConditions.some((c) => c.type === conditionEffect.conditionType)
  ) {
    return { score: 0 };
  }

  // Find distance to closest living hostile unit from targetCoord
  let minHostileDist = Infinity;
  for (const h of hostileUnits) {
    const hPos = state.arena.getUnitPosition(h.unit.id);
    if (hPos) {
      const d = hexDistance(targetCoord, hPos);
      if (d < minHostileDist) minHostileDist = d;
    }
  }

  // Gate POSITION_SWAP rescue abilities (e.g. Intercept Step) so actors only swap with
  // threatened allies (dist <= 2) who are closer to hostiles than the actor
  const isPositionSwap = Boolean(ability.effects?.some((e) => e.type === 'POSITION_SWAP'));
  if (isPositionSwap) {
    if (isSelf) return { score: 0 };
    let actorMinHostileDist = Infinity;
    for (const h of hostileUnits) {
      const hPos = state.arena.getUnitPosition(h.unit.id);
      if (hPos) {
        const d = hexDistance(actorCoord, hPos);
        if (d < actorMinHostileDist) actorMinHostileDist = d;
      }
    }
    if (minHostileDist > 2 || actorMinHostileDist <= minHostileDist) {
      return { score: 0 };
    }
  }

  // 1b. HENOSIS vessel ascension evaluation
  if (conditionEffect?.conditionType === 'HENOSIS') {
    const condDef = getConditionDefinition('HENOSIS');
    if (
      condDef?.blockedByTargetConditions?.some((b) =>
        targetCu.activeConditions.some((c) => c.type === b)
      )
    ) {
      return { score: 0 };
    }
    let henosisScore = isSelf ? 18.0 : 32.0;
    const reasons: string[] = [
      isSelf ? 'Channel Henosis onto self' : `Elevate ally ${targetCu.unit.name} as Henosis vessel`
    ];
    if (minHostileDist <= 1) {
      henosisScore += 12.0;
      reasons.push('Vessel engaged in melee (radiant pulse & frontline defenses)');
    } else if (minHostileDist <= 2) {
      henosisScore += 8.0;
      reasons.push('Vessel in frontline combat proximity');
    }
    const targetRole = resolveAIProfile(targetCu);
    if (!isSelf && (targetRole === 'BRAWLER' || targetRole === 'SKIRMISHER')) {
      henosisScore += 6.0;
      reasons.push('Empower frontline martial champion');
    }
    if (profile === 'SUPPORT' && !isSelf) {
      henosisScore += 12.0;
    }
    return {
      score: Math.round(henosisScore * 10) / 10,
      reason: reasons.join('; ')
    };
  }

  // 1c. CLEANSE status purification evaluation (e.g. Absolution)
  const hasCleanse = Boolean(ability.effects?.some((e) => e.type === 'CLEANSE'));
  const initiativeEffect = ability.effects?.find((e) => e.type === 'INITIATIVE_BOOST');
  if (hasCleanse) {
    const purgeableConditions = targetCu.activeConditions.filter(
      (c) => getConditionDefinition(c.type)?.purgeableByCleanse
    );

    if (purgeableConditions.length > 0) {
      let cleanseScore = 18.0 + purgeableConditions.length * 16.0;
      const reasons: string[] = [
        `Purge ${purgeableConditions.map((c) => c.type).join(', ')} from ${isSelf ? 'self' : targetCu.unit.name}`
      ];

      if (!isSelf && initiativeEffect && targetCu.initiativeGauge < 80) {
        if (minHostileDist <= 1) {
          cleanseScore += 4.0;
          reasons.push('Frontline ally engaged in melee');
        }
        if (targetCu.initiativeGauge < 50) {
          cleanseScore += 4.0;
          reasons.push('Boost lagging CTB gauge');
        }
      }

      if (profile === 'SUPPORT' && !isSelf) {
        cleanseScore += 6.0;
      }

      return {
        score: Math.round(cleanseScore * 10) / 10,
        reason: reasons.join('; ')
      };
    }

    // No purgeable debuffs: only evaluate as modest CTB filler on an ally so it doesn't crowd out offensive spells
    if (isSelf || !initiativeEffect || targetCu.initiativeGauge >= 80) {
      return { score: 0 };
    }

    let fillerScore = 4.5;
    const reasons: string[] = ['Initiative acceleration (no debuffs to cleanse)'];
    if (minHostileDist <= 1) {
      fillerScore += 1.5;
      reasons.push('Frontline ally engaged in melee');
    } else if (minHostileDist <= 2) {
      fillerScore += 0.5;
      reasons.push('Ally in combat proximity');
    }
    if (targetCu.initiativeGauge < 50) {
      fillerScore += 1.0;
      reasons.push('Boost lagging CTB gauge');
    }
    if (targetCu.activeConditions.some((c) => c.type === 'HENOSIS')) {
      fillerScore += 1.5;
      reasons.push('Accelerate active Henosis vessel');
    }

    return {
      score: Math.round(fillerScore * 10) / 10,
      reason: reasons.join('; ')
    };
  }

  // 1b. Target-scoped PRIME_MODIFIER weapon tempering (e.g. Aether Temper: PHYSICAL -> MAGICAL vs RESOLVE +1 die step)
  const primeEffect = ability.effects?.find((e) => e.type === 'PRIME_MODIFIER' && e.primeModifier);
  if (primeEffect?.primeModifier) {
    const mod = primeEffect.primeModifier;
    const isWeaponTemper =
      Boolean(mod.targetDamageTypes?.includes('PHYSICAL')) &&
      mod.overrides?.damageType === 'MAGICAL';
    if (isWeaponTemper) {
      // Do not stack duplicate temper on a unit that already has it
      if (targetCu.abilityModifiers?.some((m) => m.id === mod.id)) {
        return { score: 0 };
      }
      // Self-casting requires at least 1 AP left to actually swing this turn
      if (isSelf && actorCu.currentAp - ability.apCost < 1) {
        return { score: 0 };
      }

      const recipientApBudget = isSelf
        ? actorCu.currentAp - ability.apCost
        : targetCu.unit.effectiveVitals.maxAp;
      const physAttacks = (targetCu.abilities ?? []).filter(
        (a) => a.damageType === 'PHYSICAL' && a.apCost <= recipientApBudget
      );
      if (physAttacks.length === 0) {
        return { score: 0 };
      }

      const maxPhysRange = Math.max(...physAttacks.map((a) => a.range));
      const recipientReach = maxPhysRange + (isSelf ? 0 : getEffectiveMove(targetCu));
      let bestGain = -Infinity;
      let bestFoeName = '';

      for (const foe of hostileUnits) {
        const foePos = state.arena.getUnitPosition(foe.unit.id);
        if (!foePos) continue;
        const distToFoe = hexDistance(targetCoord, foePos);
        if (distToFoe > recipientReach) continue;

        const armorMinusWard = getEffectiveArmor(foe) - getEffectiveWard(foe);
        const evaMinusRes = getEffectiveEvasion(foe) - getEffectiveResolve(foe);
        const gain = armorMinusWard * 2.5 + evaMinusRes * 0.75;
        if (gain > bestGain) {
          bestGain = gain;
          bestFoeName = foe.unit.name;
        }
      }

      // Skip if no hostile is reachable or target has strongly superior Ward vs Armor
      if (!bestFoeName || bestGain <= -2.0) {
        return { score: 0 };
      }

      const hasMultiStrike = physAttacks.some((a) => (a.strikeCount ?? 1) > 1);
      const hasHeavyPhys = physAttacks.some((a) => a.apCost >= 2);
      let temperScore = 11.0 + Math.max(0, bestGain) * 2.5;
      if (hasMultiStrike) temperScore += 6.0;
      else if (hasHeavyPhys) temperScore += 3.0;
      if (!isSelf) temperScore += 2.0;

      return {
        score: Math.round(Math.min(34.0, temperScore) * 10) / 10,
        reason: isSelf
          ? `Temper own weapon to bypass ${bestFoeName}'s armor`
          : `Temper ${targetCu.unit.name}'s weapon against ${bestFoeName}`
      };
    }
  }

  // 2. INITIATIVE_BOOST or single-ally positive Speed buff (e.g. Witch's Talisman) evaluation
  const hasAllySpeedBuff = Boolean(
    ability.targetType === 'ALLY' &&
      ability.effects?.some(
        (e) => e.type === 'STAT_MODIFIER' && (e.statModifiers?.speed ?? 0) > 0
      )
  );
  const isTalisman = Boolean(initiativeEffect) || hasAllySpeedBuff;
  if (isTalisman) {
    if (isSelf) return { score: 0 };
    if (targetCu.initiativeGauge >= 80) return { score: 0 };

    // Check if target already has an active speed modifier buff (for Witch's Talisman)
    const hasSpeedBuff = targetCu.activeModifiers.some((m) => m.stat === 'speed' && m.value > 0);
    if (hasSpeedBuff) return { score: 0 };

    let initScore = 20.0;
    const reasons: string[] = ['Initiative acceleration'];

    if (minHostileDist <= 1) {
      initScore += 12.0;
      reasons.push('Frontline ally engaged in melee');
    } else if (minHostileDist <= 2) {
      initScore += 6.0;
      reasons.push('Ally in combat proximity');
    }

    if (targetCu.initiativeGauge < 50) {
      initScore += 8.0;
      reasons.push('Boost lagging CTB gauge');
    }

    if (profile === 'SUPPORT') {
      initScore += 12.0;
    }

    return {
      score: Math.round(initScore * 10) / 10,
      reason: reasons.join('; ')
    };
  }

  // 3. STEALTH self-buff evaluation (e.g. Smoke Veil)
  if (isSelf && conditionEffect?.conditionType === 'STEALTH') {
    let stealthScore = 6.0;
    const reasons: string[] = ['Vanish into stealth'];

    const remainingAp = actorCu.currentAp - ability.apCost;
    if (remainingAp >= 1) {
      // Offensive primer / infiltration approach:
      // Unit enters stealth and still has AP to act (Move + Strike, Move + Debuff, or direct Strike)
      if (minHostileDist <= 2) {
        stealthScore += 24.0;
        reasons.push('Stealth offensive setup (Advantage strike)');
      } else if (minHostileDist <= 4) {
        stealthScore += 18.0;
        reasons.push('Infiltration approach (stealth before closing in)');
      } else if (minHostileDist <= 6) {
        stealthScore += 8.0;
        reasons.push('Stalk approaching enemies under concealment');
      }
    } else {
      // Turn-ending defensive vanish:
      // Unit has exhausted other actions and uses their final AP to end the turn in stealth.
      // Provides strong survivability without overriding high-value finishing blows.
      if (minHostileDist <= 1) {
        stealthScore += 14.0;
        reasons.push('Turn-end vanish (break melee threat / untargetable)');
      } else if (minHostileDist <= 3) {
        stealthScore += 12.0;
        reasons.push('Turn-end vanish (shield against impending attacks)');
      } else if (minHostileDist <= 5) {
        stealthScore += 6.0;
        reasons.push('Turn-end concealment');
      }
    }

    return {
      score: Math.round(stealthScore * 10) / 10,
      reason: reasons.join('; ')
    };
  }

  const maxHp = targetCu.unit.effectiveVitals.maxHp;
  const missingHp = Math.max(0, maxHp - targetCu.currentHp);
  const healthDeficitRatio = maxHp > 0 ? missingHp / maxHp : 0;

  // Baseline utility for support/defense
  let score = 2.5;
  const reasons: string[] = [];

  // Threat urgency: is the target in danger?
  if (minHostileDist <= 1) {
    score += 4.5;
    reasons.push(isSelf ? 'Threatened by adjacent enemy' : 'Frontline ally engaged in melee');
  } else if (minHostileDist <= 2) {
    score += 2.0;
    reasons.push('Hostile units in immediate vicinity');
  }

  // Injury severity
  if (healthDeficitRatio > 0.5) {
    score += 4.0;
    reasons.push('Target heavily injured');
  } else if (healthDeficitRatio > 0) {
    score += healthDeficitRatio * 3.0;
  }

  // Position-swap rescue bonus for Intercept Step
  if (isPositionSwap) {
    score += 12.0;
    reasons.push('Rescue threatened ally via position swap');
  }

  // AoE positive stat buff rally scaling (e.g. Lead the Charge)
  if ((ability.aoeRadius ?? 0) > 0 && statModEffects.length > 0) {
    const positiveStats = statModEffects.flatMap((e) =>
      Object.entries(e.statModifiers ?? {})
        .filter(([, val]) => typeof val === 'number' && val > 0)
        .map(([statKey]) => statKey)
    );

    if (positiveStats.length > 0) {
      let unbuffedAlliesInRadius = 0;
      for (const u of state.units.values()) {
        if (!u.isDefeated && u.faction === actorCu.faction && u.unit.id !== actorCu.unit.id) {
          const uPos = state.arena.getUnitPosition(u.unit.id);
          if (uPos && hexDistance(actorCoord, uPos) <= ability.aoeRadius!) {
            const alreadyBuffed = positiveStats.some((statKey) =>
              u.activeModifiers.some((m) => m.stat === statKey && m.value > 0)
            );
            if (!alreadyBuffed) {
              unbuffedAlliesInRadius++;
            }
          }
        }
      }
      if (unbuffedAlliesInRadius >= 1) {
        const totalAffected = unbuffedAlliesInRadius + 1;
        score += totalAffected * 5.0;
        reasons.push(`Rally ${totalAffected} squad members in AoE`);
      }
    }
  }

  // Archetype preference: dedicated SUPPORT units prioritize allied buffs
  if (profile === 'SUPPORT' && !isSelf) {
    score += 2.5;
    reasons.push('Support focus on teammate');
  }

  return {
    score: Math.round(score * 10) / 10,
    reason: reasons.length > 0 ? reasons.join('; ') : `Defensive ${ability.name}`
  };
}

/**
 * Checks whether the actor (using remaining AP) or at least one living allied teammate
 * can reach and attack `targetCoord` before a 1-turn non-damaging setup debuff expires.
 */
export function canTeamCapitalizeOnSetup(
  actorCu: CombatUnit,
  ability: Ability,
  actorCoord: HexCoord,
  targetCoord: HexCoord,
  state: CombatState
): boolean {
  const effectiveAbility = getEffectiveAbility(ability, actorCu.abilityModifiers);
  const remainingAp = actorCu.currentAp - effectiveAbility.apCost;
  const distToTarget = hexDistance(actorCoord, targetCoord);

  // 1. Self follow-up check with remaining AP this turn
  if (remainingAp >= 1) {
    const actorDamagingAbilities = actorCu.abilities.filter(
      (a) =>
        a.id !== ability.id &&
        (a.damageType !== 'NONE' || Boolean(a.effects?.some((e) => e.type === 'DAMAGE')))
    );
    for (const atk of actorDamagingAbilities) {
      const atkCost = getEffectiveAbility(atk, actorCu.abilityModifiers).apCost;
      if (atkCost <= remainingAp && distToTarget <= atk.range) {
        return true;
      }
      if (
        atkCost + 1 <= remainingAp &&
        distToTarget <= getEffectiveMove(actorCu) + atk.range
      ) {
        return true;
      }
    }
  }

  // 2. Allied follow-up reach check (move + max attack range)
  for (const allyCu of state.units.values()) {
    if (allyCu.isDefeated || allyCu.faction !== actorCu.faction || allyCu.unit.id === actorCu.unit.id) {
      continue;
    }
    const allyPos = state.arena.getUnitPosition(allyCu.unit.id);
    if (!allyPos) continue;

    const allyDamagingRanges = allyCu.abilities
      .filter((a) => a.damageType !== 'NONE' || Boolean(a.effects?.some((e) => e.type === 'DAMAGE')))
      .map((a) => a.range);
    const maxAllyAttackRange = allyDamagingRanges.length > 0 ? Math.max(...allyDamagingRanges) : 1;
    const allyReach = getEffectiveMove(allyCu) + maxAllyAttackRange;

    if (hexDistance(allyPos, targetCoord) <= allyReach) {
      return true;
    }
  }

  return false;
}

/**
 * Evaluates tactical utility and primer value for debuffs, displacement, and special mechanics
 * on single-target hostile abilities (e.g. Stand and Deliver, Flamboyant Flourish, Poppet Needle,
 * Eldritch Blast knockback, Pact Blade armor bypass, Lance Charge).
 */
export function scoreDebuffAndUtility(
  actorCu: CombatUnit,
  targetCu: CombatUnit,
  ability: Ability,
  actorCoord: HexCoord,
  targetCoord: HexCoord,
  state: CombatState,
  profile: AIProfile
): { score: number; reason?: string } {
  let score = 0;
  const reasons: string[] = [];
  const dist = hexDistance(actorCoord, targetCoord);

  // 1. CTB_DELAY (e.g. Stand and Deliver!, Baleful Hex)
  const ctbDelay = ability.effects?.find((e) => e.type === 'CTB_DELAY');
  if (ctbDelay && typeof ctbDelay.magnitude === 'number') {
    const delayScore = (ctbDelay.magnitude / 10) * 2.5;
    score += delayScore;
    if (targetCu.initiativeGauge >= 50) {
      score += 4.0;
      reasons.push(`Delay impending turn (-${ctbDelay.magnitude} CTB)`);
    } else {
      reasons.push(`CTB delay (-${ctbDelay.magnitude} ticks)`);
    }
  }

  // 2. Stat debuffs (Armor, Resolve, Attack Roll, Speed, etc.)
  const isNonDamagingAbility =
    ability.damageType === 'NONE' && !ability.effects?.some((e) => e.type === 'DAMAGE');
  const teamCanFollowUp = canTeamCapitalizeOnSetup(actorCu, ability, actorCoord, targetCoord, state);

  const statMod = ability.effects?.find((e) => e.type === 'STAT_MODIFIER' && (!e.targetScope || e.targetScope === 'TARGET'));
  let hasNonRedundantDebuff = false;
  let hasNegativeStatMod = false;
  let isShortSetupDebuff = false;
  if (statMod?.statModifiers) {
    isShortSetupDebuff = isNonDamagingAbility && (statMod.durationTurns ?? 2) <= 1;

    for (const [statKey, rawVal] of Object.entries(statMod.statModifiers)) {
      if (typeof rawVal === 'number' && rawVal < 0) {
        hasNegativeStatMod = true;
        const mag = Math.abs(rawVal);
        const hasExistingDebuff = targetCu.activeModifiers.some(
          (m) => m.stat === statKey && m.value < 0
        );

        if (!hasExistingDebuff) {
          hasNonRedundantDebuff = true;
          if (!isShortSetupDebuff || teamCanFollowUp) {
            if (statKey === 'armor') {
              if (getEffectiveArmor(targetCu) > 0) {
                score += 8.0;
                reasons.push(`Shred target Armor (-${mag})`);
              }
            } else if (statKey === 'resolve') {
              score += 4.0;
              reasons.push(`Shred target Resolve (-${mag})`);
            } else if (statKey === 'attackRoll') {
              score += 10.0;
              reasons.push(`Debuff target Attack Roll (-${mag})`);
            } else if (statKey === 'move') {
              // Movement denial is scored exclusively in Section 2b (with targetMove >= 2 gating,
              // kiting, Brawler pinning, and Bastion ZOC bonuses) to avoid double-counting.
            } else {
              score += 6.0;
              reasons.push(`Debuff target ${statKey} (-${mag})`);
            }
          }
        }
      }
    }

    // Universal non-redundancy guard:
    // If an ability applies negative stat debuffs, but all of them are already active on the target,
    // and the ability deals no damage, do not repeat/spam the debuff.
    // Secondary CTB_DELAY on non-damaging debuffs does NOT bypass this non-redundancy guard.
    if (hasNegativeStatMod && !hasNonRedundantDebuff && ability.damageType === 'NONE' && !ability.effects?.some((e) => e.type === 'DAMAGE')) {
      const hasDisplacementUtility = ability.effects?.some(
        (e) => e.type === 'KNOCKBACK' || e.type === 'RUSH_CHARGE'
      );
      if (!hasDisplacementUtility) {
        return { score: 0 };
      }
    }
  }

  // 2b. Movement denial / negative Move debuff (e.g. Frostbite, Concussive Slam)
  const slowEffect = ability.effects?.find(
    (e) =>
      e.type === 'STAT_MODIFIER' &&
      (!e.targetScope || e.targetScope === 'TARGET') &&
      typeof e.statModifiers?.move === 'number' &&
      e.statModifiers.move < 0
  );
  if (slowEffect) {
    const hasExistingSlow = targetCu.activeModifiers.some(
      (m) => m.stat === 'move' && m.value < 0
    );

    if (!hasExistingSlow) {
      const targetMove = getEffectiveMove(targetCu);
      if (targetMove >= 2) {
        const mag = Math.abs(slowEffect.statModifiers?.move ?? -1);
        score += 6.0;
        reasons.push(`Impair target Move (-${mag} Move)`);

        // Kiting bonus: if target is a melee threat and distance >= 2, movement reduction denies an attack
        const targetProfile = resolveAIProfile(targetCu);
        const isMeleeThreat =
          targetProfile === 'BRAWLER' ||
          !targetCu.abilities.some((a) => a.range >= 2 && a.damageType !== 'NONE');

        if (isMeleeThreat && dist >= 2) {
          score += 4.0;
          reasons.push('Kite advancing melee threat');
        }

        if (profile === 'BRAWLER') {
          score += 4.0;
          reasons.push('Brawler target pinning');
        }
        if (isBastionStanceActive(actorCu)) {
          score += 3.0;
          reasons.push('Pin target in Phalanx Front ZOC');
        }
      }
    } else {
      // Universal non-redundancy guard for non-damaging abilities with SLOW
      if (ability.damageType === 'NONE' && !ability.effects?.some((e) => e.type === 'DAMAGE')) {
        const hasDisplacementUtility = ability.effects?.some(
          (e) => e.type === 'KNOCKBACK' || e.type === 'RUSH_CHARGE'
        );
        if (!hasDisplacementUtility) {
          return { score: 0 };
        }
      }
    }
  }

  // 3. Declarative primer evaluation (e.g. Flash Powder, Stand and Deliver!)
  if (
    ability.aiHint?.primer &&
    (!statMod || !hasNegativeStatMod || hasNonRedundantDebuff)
  ) {
    const primerResult = scorePrimerAbility(actorCu, ability, actorCoord, [targetCu], state, profile);
    if (primerResult.score > 0) {
      score += primerResult.score;
      if (primerResult.reason) reasons.push(primerResult.reason);
    }
  }

  // 3b. Self defensive / stat buffs on attacks (e.g. Gallant Flourish +2 Evasion, Flamboyant Flourish +2 Evasion)
  const selfBuff = ability.effects?.find((e) => e.type === 'STAT_MODIFIER' && e.targetScope === 'SELF');
  if (selfBuff?.statModifiers) {
    for (const [statKey, rawVal] of Object.entries(selfBuff.statModifiers)) {
      if (typeof rawVal === 'number' && rawVal > 0) {
        const hasExistingBuff = actorCu.activeModifiers.some(
          (m) => m.stat === statKey && m.value > 0
        );
        if (!hasExistingBuff) {
          if (statKey === 'evasion') {
            score += dist === 1 ? 10.0 : 6.0;
            reasons.push(`Self defensive evasion boost (+${rawVal})`);
          } else {
            score += 6.0;
            reasons.push(`Self ${statKey} buff (+${rawVal})`);
          }
        }
      }
    }
  }

  // 3c. RETREAT_STEP disengage utility (e.g. Gallant Flourish, Skirmish)
  const currentActorPos = state.arena.getUnitPosition(actorCu.unit.id);
  const isCurrentlyInMelee = currentActorPos ? hexDistance(currentActorPos, targetCoord) === 1 : dist === 1;

  const hasRetreatStep = ability.effects?.some((e) => e.type === 'RETREAT_STEP');
  if (hasRetreatStep && dist === 1 && isCurrentlyInMelee) {
    if (profile === 'SKIRMISHER' || profile === 'SNIPER') {
      score += 12.0;
      reasons.push('Tactical disengage retreat step to standoff range');
    }
  }

  // 3d. Self INITIATIVE_BOOST siphon on attacks (e.g. Pilfer)
  const selfInitBoost = ability.effects?.find(
    (e) => e.type === 'INITIATIVE_BOOST' && e.targetScope === 'SELF'
  );
  if (selfInitBoost && typeof selfInitBoost.magnitude === 'number') {
    score += (selfInitBoost.magnitude / 10) * 2.5;
    reasons.push(`Siphon +${selfInitBoost.magnitude} CTB initiative`);
  }

  // 4. FORCE_FACING_AWAY (e.g. Poppet Needle, Flash Powder)
  const forcesFacingAway = ability.effects?.some((e) => e.type === 'FORCE_FACING_AWAY');
  if (forcesFacingAway) {
    // Check if target is adjacent to a friendly unit (threatening frontline)
    let threatensAlly = false;
    for (const u of state.units.values()) {
      if (!u.isDefeated && u.faction === actorCu.faction && u.unit.id !== actorCu.unit.id) {
        const uPos = state.arena.getUnitPosition(u.unit.id);
        if (uPos && hexDistance(targetCoord, uPos) <= 1) {
          threatensAlly = true;
          break;
        }
      }
    }
    if (!isNonDamagingAbility || teamCanFollowUp) {
      score += profile === 'SKIRMISHER' ? 10.0 : 7.0;
      reasons.push('Force target facing 180° away');
    }
    if (threatensAlly) {
      score += profile === 'SUPPORT' ? 24.0 : 16.0;
      reasons.push('Neutralize frontline threat (turn away from engaged ally)');
    }
  }

  // 4b. TARGET_CHALLENGED combo synergy (e.g. Pommel Strike vs Challenged enemy)
  const hasChallengedBonus = ability.effects?.some((e) => e.condition === 'TARGET_CHALLENGED');
  if (hasChallengedBonus && targetCu.activeConditions?.some((c) => c.type === 'CHALLENGED')) {
    score += 8.0;
    reasons.push('Exploit Challenged target vulnerability');
  }

  // 5. CONDITION: CHALLENGED (e.g. Flamboyant Flourish)
  const inflictsChallenged = ability.effects?.some(
    (e) => e.type === 'CONDITION' && e.conditionType === 'CHALLENGED'
  );
  if (inflictsChallenged) {
    const isAlreadyChallengedByActor = targetCu.activeConditions.some(
      (c) => c.type === 'CHALLENGED' && c.sourceUnitId === actorCu.unit.id
    );
    if (!isAlreadyChallengedByActor) {
      score += 18.0;
      reasons.push('Taunt target with Challenged');

      if (profile === 'BRAWLER') {
        score += 16.0;
        reasons.push('Brawler frontline engagement control');
      }
    }
  }

  // 6. KNOCKBACK spacing, collision hazards, and high-ground ledge disruption
  const knockbackEffect = ability.effects?.find((e) => e.type === 'KNOCKBACK');
  if (knockbackEffect) {
    if ((profile === 'SNIPER' || profile === 'SKIRMISHER') && dist === 1) {
      score += 8.0;
      reasons.push('Kinetic knockback spacing');
    }

    const canVault = targetCu.passives?.some((p) => p.canVaultOnKnockback);
    const knockbackResult = state.arena.calculateKnockback(
      actorCoord,
      targetCoord,
      knockbackEffect.magnitude ?? 1,
      undefined,
      { canVaultOnKnockback: canVault }
    );

    // 6a. Wall-slam collision hazard
    if (knockbackResult.isCollided) {
      if (
        knockbackResult.collisionType === 'WALL' ||
        knockbackResult.collisionType === 'VOID' ||
        knockbackResult.collisionType === 'CLIFF' ||
        knockbackResult.collisionType === 'UNIT'
      ) {
        score += 5.0;
        reasons.push('Wall-slam collision hazard');
      }
    }

    // 6b. Cliff plunge fall damage hazard (dh <= -2)
    if (knockbackResult.fallDamage && knockbackResult.fallDamage > 0) {
      const plungeBonus = Math.min(14.0, 8.0 + knockbackResult.fallDamage * 2.0);
      score += plungeBonus;
      reasons.push(`Cliff plunge fall damage hazard (+${knockbackResult.fallDamage} fall dmg)`);
    } else if ((knockbackResult.plungedElevationDelta ?? 0) >= 2) {
      score += 10.0;
      reasons.push('Cliff plunge fall damage hazard');
    }

    // 6c. High-ground vantage disruption
    const currentTargetElev = state.arena.getElevation(targetCoord);
    const finalElev = state.arena.getElevation(knockbackResult.finalCoord);
    const actorElev = state.arena.getElevation(actorCoord);
    if (currentTargetElev > finalElev && (currentTargetElev > actorElev || currentTargetElev >= 1)) {
      score += 6.0;
      reasons.push('Disrupt high-ground vantage');
    }
  }

  // 7. Declarative Melee contingency evaluation (e.g. Pact Blade)
  if (ability.aiHint?.meleeContingency && dist === 1 && isCurrentlyInMelee) {
    const contingency = ability.aiHint.meleeContingency;
    const targetArmor = getEffectiveArmor(targetCu);
    const matchesProfile = !contingency.preferredProfiles || contingency.preferredProfiles.includes(profile);
    const matchesArmor = contingency.minTargetArmor === undefined || targetArmor >= contingency.minTargetArmor;

    if (matchesProfile && matchesArmor) {
      score += contingency.bonusScore;
      reasons.push(contingency.reason ?? `Melee contingency bypasses ${targetArmor} Armor`);
    }
  }

  // 8. Straight-line charge initiation (e.g. Lance Charge)
  const isRushCharge = ability.effects?.some((e) => e.type === 'RUSH_CHARGE');
  if (isRushCharge && dist >= 2) {
    score += 6.0;
    reasons.push('Shock charge line breaker');
  }

  // 9. Status condition DoT (e.g. POISON from Baleful Hex, BURN from Hellfire Brand / Ignite Rage)
  const conditionEffect = ability.effects?.find(
    (e) => e.type === 'CONDITION' && (e.conditionType === 'POISON' || e.conditionType === 'BURN')
  );
  if (conditionEffect?.conditionType) {
    const cond = conditionEffect.conditionType;
    const hasCondition = targetCu.activeConditions.some((c) => c.type === cond);
    if (!hasCondition) {
      score += 4.5;
      reasons.push(`Apply ${cond} DoT`);
    }
  }

  // 10. Quadrant Telemetry spotter lock (e.g. Sighting Bolt)
  const hasTelemetryEffect = ability.effects?.some(
    (e) => e.type === 'CONDITION' && e.conditionType === 'TELEMETRY'
  );
  if (hasTelemetryEffect && !targetCu.activeConditions.some((c) => c.type === 'TELEMETRY')) {
    score += 8.0;
    reasons.push('Paint target with Quadrant Telemetry');
  }

  // 11. Shrapnel Rubble rough terrain & Stealth reveal (e.g. Shrapnel Canister)
  const hasShrapnelRubble = ability.effects?.some((e) => e.type === 'SHRAPNEL_RUBBLE');
  if (hasShrapnelRubble) {
    const isStealthed = targetCu.activeConditions.some((c) => c.type === 'STEALTH');
    const targetKey = toHexKey(targetCoord);
    const alreadyRubble = getRoughTerrainHexKeys(state).has(targetKey);
    const inBombardment = getPendingBombardmentHexKeys(state).has(targetKey);

    if (isStealthed) {
      score += 20.0;
      reasons.push(`Reveal stealthed ${targetCu.unit.name}`);
    }
    if (!alreadyRubble) {
      score += 10.0;
      reasons.push(`Trap ${targetCu.unit.name} in Shrapnel Rubble`);
      const canFollowUpBarrage =
        actorCu.currentAp >= ability.apCost + 2 &&
        actorCu.abilities.some((a) => a.effects?.some((e) => e.type === 'DELAYED_BOMBARDMENT'));
      if (inBombardment || canFollowUpBarrage) {
        score += 10.0;
        reasons.push('Trap target for Siege Barrage');
      }
    }
  }

  // 12. CHARMED temporary faction flip (e.g. Billet-Doux)
  const hasCharmedEffect = ability.effects?.some(
    (e) => e.type === 'CONDITION' && e.conditionType === 'CHARMED'
  );
  if (hasCharmedEffect) {
    if (targetCu.activeConditions.some((c) => c.type === 'CHARMED')) {
      return { score: 0 };
    }
    const livingHostiles = Array.from(state.units.values()).filter(
      (u) => !u.isDefeated && u.currentHp > 0 && u.faction !== actorCu.faction
    );
    if (livingHostiles.length >= 2) {
      let charmScore = 24.0;
      const targetTriadSum =
        targetCu.unit.baseAttributes.force +
        targetCu.unit.baseAttributes.finesse +
        targetCu.unit.baseAttributes.focus;
      charmScore += Math.min(6.0, targetTriadSum * 0.8);

      // High synergy: cashing in EXPOSED (Advantage on +FIN vs RES roll for high hit & 2-turn crit chance)
      if (targetCu.activeConditions.some((c) => c.type === 'EXPOSED')) {
        charmScore += 18.0;
        reasons.push(`Exploit Exposed ${targetCu.unit.name} with Advantage Charm`);
      }

      // Priority bonus when no unit is currently charmed on the battlefield
      const anyActiveCharm = Array.from(state.units.values()).some(
        (u) => !u.isDefeated && u.activeConditions.some((c) => c.type === 'CHARMED')
      );
      if (!anyActiveCharm) {
        charmScore += 4.0;
      }

      score += charmScore;
      reasons.push(`Charm ${targetCu.unit.name} to flip faction allegiance`);
    } else {
      // In 1v1 (sole remaining enemy), prioritize damaging abilities over non-damaging charm
      score += 10.0;
      reasons.push(`Charm sole remaining enemy ${targetCu.unit.name}`);
    }
  }

  // 13. BLINDED myopic dazzle (e.g. Looking-Glass Glare)
  const hasBlindedEffect = ability.effects?.some(
    (e) => e.type === 'CONDITION' && e.conditionType === 'BLINDED'
  );
  if (hasBlindedEffect && !targetCu.activeConditions.some((c) => c.type === 'BLINDED')) {
    score += 12.0;
    reasons.push(`Blind ${targetCu.unit.name} (Disadvantage & max Range 1)`);
    const isRangedThreat = targetCu.abilities.some((a) => a.range >= 2 && a.damageType !== 'NONE');
    if (isRangedThreat && dist >= 2) {
      score += 8.0;
      reasons.push('Shut down ranged threat at distance');
    }
  }

  // 14. PULL displacement and EXPOSED lure (e.g. Beckoning Glance, Bill-Hook & Cleave)
  const pullEffect = ability.effects?.find(
    (e) => e.type === 'PULL' && isEffectInDistanceBand(e, dist)
  );
  if (pullEffect) {
    const hasExposedEffect = Boolean(
      ability.effects?.some((e) => e.type === 'CONDITION' && e.conditionType === 'EXPOSED')
    );
    const alreadyExposed = targetCu.activeConditions.some((c) => c.type === 'EXPOSED');
    if (ability.damageType === 'NONE' && dist <= 1 && alreadyExposed) {
      return { score: 0 };
    }
    if (dist >= 2) {
      const pullResult = computePullDestination(
        state,
        actorCoord,
        targetCu,
        pullEffect.magnitude ?? 1,
        targetCoord
      );
      if (pullResult && pullResult.stepsMoved > 0) {
        const currentActorPos = state.arena.getUnitPosition(actorCu.unit.id);
        const alreadyAdjacentToTarget =
          currentActorPos !== undefined && hexDistance(currentActorPos, targetCoord) <= 1;
        const isPureUtilityPull = ability.damageType === 'NONE';
        if (isPureUtilityPull || !alreadyAdjacentToTarget || pullResult.totalFallDamage > 0) {
          if (isPureUtilityPull || !alreadyAdjacentToTarget) {
            score += isPureUtilityPull ? 12.0 : 5.0;
            reasons.push(
              `Pull ${targetCu.unit.name} ${pullResult.stepsMoved} hex${pullResult.stepsMoved === 1 ? '' : 'es'} out of position`
            );
          }
          if (pullResult.totalFallDamage > 0) {
            score += Math.min(16.0, 8.0 + pullResult.totalFallDamage * 2.0);
            reasons.push(`Pull target off ledge (+${pullResult.totalFallDamage} fall dmg)`);
          }
        }
      }
    }
    if (hasExposedEffect && !alreadyExposed && teamCanFollowUp) {
      score += 8.0;
      reasons.push(`Expose ${targetCu.unit.name} for Advantage follow-up`);
    }
  }

  // 14b. Distance-gated CLEAVE frontal sweep bonus (e.g. Bill-Hook & Cleave at Range 1)
  const cleaveEffect = ability.effects?.find(
    (e) =>
      e.type === 'CLEAVE' &&
      (e.minDistance !== undefined || e.maxDistance !== undefined) &&
      isEffectInDistanceBand(e, dist)
  );
  if (cleaveEffect) {
    const actorNeighbors = getHexNeighbors(actorCoord);
    const targetNeighbors = getHexNeighbors(targetCoord);
    const sharedHexes = actorNeighbors.filter((a) =>
      targetNeighbors.some((t) => hexEquals(a, t))
    );
    let frontalFoes = 0;
    for (const hex of sharedHexes) {
      const occId = state.arena.getUnitAt(hex);
      if (!occId || occId === actorCu.unit.id || occId === targetCu.unit.id) continue;
      const occCu = state.units.get(occId);
      if (occCu && !occCu.isDefeated && occCu.currentHp > 0 && (!actorCu.faction || !occCu.faction || actorCu.faction !== occCu.faction)) {
        frontalFoes++;
      }
    }
    const maxHits = Math.min(frontalFoes, cleaveEffect.magnitude ?? 1);
    if (maxHits > 0) {
      score += maxHits * 6.0;
      reasons.push(`Cleave ${maxHits} adjacent frontal foe${maxHits === 1 ? '' : 's'}`);
    }
  }

  // 15. STAGGERED AP-reduction disruption (e.g. Knockout Shard)
  const staggeredEffect = ability.effects?.find(
    (e) => e.type === 'CONDITION' && e.conditionType === 'STAGGERED'
  );
  if (staggeredEffect && !targetCu.activeConditions.some((c) => c.type === 'STAGGERED')) {
    score += staggeredEffect.applyOn === 'CRIT_ONLY' ? 2.5 : 10.0;
    reasons.push(`Inflict Staggered on ${targetCu.unit.name} (-1 AP)`);
  }

  // 16. Consecutive-hit combo threshold synergy (e.g. Infighter's Cadence -> Staggered)
  if (actorCu.passives?.length) {
    const existingHits = actorCu.consecutiveHitsByTargetThisTurn?.[targetCu.unit.id] ?? 0;
    const strikes = Math.max(1, ability.strikeCount ?? 1);
    for (const passive of actorCu.passives) {
      const combo = passive.consecutiveHitCombo;
      if (!combo?.thresholdCondition || !doesAbilityMatchConsecutiveHitCombo(ability, combo)) {
        continue;
      }
      const condType = combo.thresholdCondition.conditionType;
      const alreadyHasCond = targetCu.activeConditions.some((c) => c.type === condType);
      if (
        !alreadyHasCond &&
        existingHits < combo.thresholdCondition.atHits &&
        existingHits + strikes >= combo.thresholdCondition.atHits
      ) {
        score += 8.0;
        reasons.push(`Trigger ${passive.name} (${condType})`);
      }
    }
  }

  return {
    score: Math.round(score * 10) / 10,
    reason: reasons.length > 0 ? reasons.join('; ') : undefined
  };
}

/**
 * Evaluates AI sequencing bonus/penalty for declarative `abilityCycle` passives (e.g. Fluid Arsenal).
 * Rewards progressing through distinct abilities and popping the climax reward, while penalizing
 * cycle-breaking repeats unless the strike secures a lethal finishing blow.
 */
export function scoreAbilityCycleAdjustment(
  actorCu: CombatUnit,
  ability: Ability,
  isFinishingBlow = false
): { delta: number; reason?: string } {
  const evalRes = evaluateAbilityCycleBonus(actorCu, ability);
  if (!evalRes.isEligible || !evalRes.passive) {
    return { delta: 0 };
  }

  if (evalRes.isRepeatBreak) {
    if (isFinishingBlow) {
      return { delta: 0 };
    }
    const existingCount = actorCu.abilityCycleIds?.length ?? 0;
    const penalty = existingCount >= 2 ? -24.0 : -14.0;
    return {
      delta: penalty,
      reason: `Repeating ${ability.name} breaks ${evalRes.passive.name} (${existingCount}/${evalRes.cycleLength})`
    };
  }

  if (evalRes.willTriggerClimax) {
    const climaxName = evalRes.passive.abilityCycle?.climax.name ?? 'Cycle Climax';
    return {
      delta: 16.0,
      reason: `Complete ${evalRes.passive.name} (${evalRes.stepNumber}/${evalRes.cycleLength}) -> ${climaxName}`
    };
  }

  if (evalRes.stepNumber >= 2) {
    return {
      delta: 8.0,
      reason: `Advance ${evalRes.passive.name} (${evalRes.stepNumber}/${evalRes.cycleLength})`
    };
  }

  return {
    delta: 4.0,
    reason: `Open ${evalRes.passive.name} (1/${evalRes.cycleLength})`
  };
}

/**
 * Evaluates the defensive risk and tactical penalty of defying a CHALLENGED condition.
 * When an actor has CHALLENGED by a specific challenger, attacking any target
 * other than the challenger inflicts EXPOSED on the actor, granting incoming attacks Advantage.
 * Returns a score penalty unless the attack secures a decisive finishing blow.
 */
export function scoreChallengeDefiancePenalty(
  actorCu: CombatUnit,
  targetCu: CombatUnit,
  isFinishingBlow = false
): { penalty: number; reason?: string } {
  const challenge = actorCu.activeConditions?.find((c) => c.type === 'CHALLENGED');
  if (!challenge || !challenge.sourceUnitId) {
    return { penalty: 0 };
  }

  // If the target is the challenger, no defiance penalty applies
  if (targetCu.unit.id === challenge.sourceUnitId) {
    return { penalty: 0 };
  }

  // Defying the challenge inflicts EXPOSED on the actor.
  // Unless the attack eliminates the non-challenger with a finishing blow,
  // becoming EXPOSED is a severe tactical liability.
  if (isFinishingBlow) {
    return {
      penalty: 4.0,
      reason: 'Defy challenge for finishing blow (risks EXPOSED)'
    };
  }

  return {
    penalty: 16.0,
    reason: 'Defying challenge risks EXPOSED retaliation'
  };
}

