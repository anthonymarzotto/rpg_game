import {
  Ability,
  AbilityEffect,
  AbilityEffectType,
  DiceProfile
} from '../types/ability';
import {
  EffectiveAbility,
  ModifierProvenanceTier,
  PropertyAttribution
} from '../types/modifier';
import { TriadAttributes } from '../types/stats';
import { maxProvenanceTier, resolvePropertyTier } from './modifiers';
import {
  formatConditionStatModifiers,
  getConditionDefinition
} from './conditions';

export interface FormattedAbilityPill {
  readonly id: 'reach' | 'area' | 'contest' | 'damage' | 'splashDamage' | 'cost';
  readonly label: string;
  readonly tier: ModifierProvenanceTier;
}

export interface FormattedEffectClause {
  readonly triggerLabel?: string;
  readonly text: string;
  readonly tier: ModifierProvenanceTier;
  readonly sourceName?: string;
}

export interface CompactSummarySegment {
  readonly text: string;
  readonly tier: ModifierProvenanceTier;
}

export interface FormattedAbilityDescription {
  readonly flavorText: string;
  readonly statPills: readonly FormattedAbilityPill[];
  readonly effectClauses: readonly FormattedEffectClause[];
  readonly compactSummary: string;
  readonly compactSegments: readonly CompactSummarySegment[];
  readonly highestTier: ModifierProvenanceTier;
}

const ATTR_ABBR: Record<keyof TriadAttributes, string> = {
  force: 'FRC',
  finesse: 'FIN',
  focus: 'FOC'
};

const STAT_LABELS: Record<string, string> = {
  armor: 'Armor',
  ward: 'Ward',
  speed: 'Speed',
  move: 'Move',
  evasion: 'Evasion',
  resolve: 'Resolve',
  attackRoll: 'Attack Roll',
  displacementImmunity: 'Displacement Immunity'
};

const DEFENSE_LABELS: Record<string, string> = {
  EVASION: 'EVA',
  RESOLVE: 'RES',
  LOWER_DEFENSE: 'Lower (EVA/RES)',
  NONE: ''
};

function formatDiceProfile(
  dp: DiceProfile,
  flatDamage?: number
): string {
  const attr = dp.modifierAttribute ? ` + ${ATTR_ABBR[dp.modifierAttribute]}` : '';
  const flat = flatDamage && flatDamage !== 0
    ? (flatDamage > 0 ? ` + ${flatDamage}` : ` - ${Math.abs(flatDamage)}`)
    : '';
  return `${dp.count}d${dp.sides}${attr}${flat}`;
}

function formatEffectDistanceBand(effect: AbilityEffect): string | undefined {
  if (effect.minDistance === undefined && effect.maxDistance === undefined) {
    return undefined;
  }
  if (effect.minDistance !== undefined && effect.maxDistance !== undefined) {
    return effect.minDistance === effect.maxDistance
      ? `At Range ${effect.minDistance}`
      : `At Range ${effect.minDistance}–${effect.maxDistance}`;
  }
  if (effect.maxDistance !== undefined) {
    return effect.maxDistance === 1
      ? 'At Range 1'
      : `At Range 1–${effect.maxDistance}`;
  }
  return `At Range ${effect.minDistance}+`;
}

function getEffectTriggerLabel(
  effect: AbilityEffect,
  ability: Ability
): string | undefined {
  const distanceBand = formatEffectDistanceBand(effect);
  let baseTrigger: string | undefined;

  if (effect.timing === 'POST_ACTION') baseTrigger = 'After Action';
  else if (effect.condition === 'FLANK_OR_REAR') baseTrigger = 'Flank/Rear';
  else if (effect.condition === 'TARGET_CHALLENGED') baseTrigger = 'Vs Challenged';
  else {
    const applyOn = effect.applyOn ?? (
      effect.type === 'DAMAGE' ? 'HIT_OR_CRIT' :
      effect.targetScope === 'SELF' ? 'ALWAYS' :
      ability.targetType === 'SELF' || ability.targetType === 'ALLY' || ability.defenseTarget === 'NONE'
        ? 'ALWAYS'
        : 'HIT_OR_CRIT'
    );

    if (applyOn === 'CRIT_ONLY') baseTrigger = 'On Crit';
    else if (applyOn === 'HIT_ONLY') baseTrigger = 'On Hit';
    else if (applyOn === 'GRAZE_ONLY') baseTrigger = 'On Graze';
    else if (applyOn === 'HIT_OR_CRIT' && ability.defenseTarget !== 'NONE') baseTrigger = 'On Hit';
  }

  if (distanceBand && baseTrigger) return `${distanceBand} • ${baseTrigger}`;
  return distanceBand ?? baseTrigger;
}

function getScopeTargetPhrase(effect: AbilityEffect, ability: Ability): string {
  if (effect.targetScope === 'SELF') return 'self';
  if (effect.targetScope === 'ALLIES') return 'allies';
  if (ability.targetType === 'ALLY') return 'target ally';
  if (ability.targetType === 'SELF') {
    return (ability.aoeRadius ?? 0) > 0 ? 'self and allies' : 'self';
  }
  return 'target';
}

function formatTurns(turns: number | undefined): string {
  const dur = turns ?? 1;
  return `${dur} turn${dur === 1 ? '' : 's'}`;
}

function formatStatModifierList(
  statModifiers: NonNullable<AbilityEffect['statModifiers']>
): string[] {
  const parts: string[] = [];
  for (const [stat, val] of Object.entries(statModifiers)) {
    if (typeof val !== 'number' || val === 0) continue;
    if (stat === 'displacementImmunity') {
      parts.push('Displacement Immunity');
      continue;
    }
    const label = STAT_LABELS[stat] ?? stat;
    const sign = val > 0 ? `+${val}` : `${val}`;
    parts.push(`${sign} ${label}`);
  }
  return parts;
}

/**
 * Formats a single AbilityEffect into a human-readable clause.
 * Returns null if the effect is the primary damage effect already shown in the Stat Strip
 * or a redundant sub-effect (e.g. move lock when paired with BASTION_STANCE).
 */
export function formatAbilityEffectClause(
  effect: AbilityEffect,
  ability: Ability,
  attributions?: readonly PropertyAttribution[]
): FormattedEffectClause | null {
  const hasBastionStance = (ability.effects ?? []).some((e) => e.type === 'BASTION_STANCE');
  const triggerLabel = getEffectTriggerLabel(effect, ability);
  const scopePhrase = getScopeTargetPhrase(effect, ability);
  const tier: ModifierProvenanceTier = effect.sourceTier ?? 'NORMAL';
  const sourceName = effect.sourceName;

  const buildClause = (text: string, customTrigger?: string | undefined, overrideTier?: ModifierProvenanceTier): FormattedEffectClause => ({
    ...(customTrigger !== undefined ? { triggerLabel: customTrigger } : {}),
    text,
    tier: overrideTier ?? tier,
    ...(sourceName ? { sourceName } : {})
  });

  const type: AbilityEffectType = effect.type;
  switch (type) {
    case 'DAMAGE': {
      // Primary damage (without tactical condition) is represented by the Stat Strip pill
      if (!effect.condition) {
        return null;
      }
      const parts: string[] = [];
      if (effect.attackRollBonus) {
        parts.push(`+${effect.attackRollBonus} Attack Roll`);
      }
      if (effect.attackRollPenalty) {
        parts.push(`-${effect.attackRollPenalty} Attack Roll`);
      }
      if (effect.bonusDamage) {
        parts.push(`+${formatDiceProfile(effect.bonusDamage)} bonus damage`);
      } else if (effect.damageProfile) {
        parts.push(`${formatDiceProfile(effect.damageProfile, effect.flatDamage)} damage`);
      }
      if (effect.grantsAdvantage) {
        parts.push('grants Advantage');
      }
      if (effect.grantsDisadvantage) {
        parts.push('imposes Disadvantage');
      }
      if (parts.length === 0) return null;
      const dmgTier = maxProvenanceTier(tier, resolvePropertyTier(attributions, 'damageProfile'));
      return buildClause(parts.join(' and '), triggerLabel, dmgTier);
    }

    case 'KNOCKBACK': {
      const mag = effect.magnitude ?? 1;
      return buildClause(`Pushes target ${mag} hex${mag === 1 ? '' : 'es'}`, triggerLabel);
    }

    case 'PULL': {
      const mag = effect.magnitude ?? 1;
      return buildClause(`Pulls target ${mag} hex${mag === 1 ? '' : 'es'} toward caster`, triggerLabel);
    }

    case 'RETREAT_STEP': {
      const mag = effect.magnitude ?? 1;
      return buildClause(`Steps back ${mag} hex${mag === 1 ? '' : 'es'} freely`, triggerLabel);
    }

    case 'PENETRATE_STEP':
      return buildClause('Advances through target to the rear hex if open', triggerLabel);

    case 'RUSH_CHARGE': {
      const maxDist = Math.max(ability.range, effect.magnitude ?? ability.range);
      return buildClause(`Rushes in a straight line (2–${maxDist} hexes) into melee contact`, undefined);
    }

    case 'AERIAL_VAULT':
      return buildClause(
        `Leaps over obstacles and units (2–${ability.range} hexes) to land in target's rear arc`,
        undefined
      );

    case 'TELEPORT':
      return buildClause(
        `Teleports to an unoccupied hex within ${ability.range} hexes${ability.sameElevationOnly ? ' at the same elevation' : ''}`,
        undefined
      );

    case 'WALKABLE_STEP':
      return buildClause(
        `Weaves up to ${ability.range} walkable hexes (respects terrain and ZOC)`,
        undefined
      );

    case 'POSITION_SWAP':
      return buildClause(`Swaps hex positions with ${scopePhrase}`, triggerLabel);

    case 'CLEAVE': {
      const mag = effect.magnitude ?? 1;
      const diceStr = effect.damageProfile
        ? (effect.unscaled
            ? `${effect.damageProfile.count}d${effect.damageProfile.sides} unscaled`
            : formatDiceProfile(effect.damageProfile, effect.flatDamage))
        : (effect.unscaled ? 'unscaled' : '');
      const dmgPhrase = diceStr ? `${diceStr} collateral damage` : 'collateral damage';
      return buildClause(
        `Sweeps ${mag} adjacent frontal ${mag === 1 ? 'foe' : 'foes'} for ${dmgPhrase}`,
        triggerLabel
      );
    }

    case 'LINE_PIERCE': {
      const rawProfile = effect.damageProfile ?? {
        count: 1,
        sides: 4,
        modifierAttribute: 'force' as const
      };
      const diceStr = effect.unscaled
        ? `${rawProfile.count}d${rawProfile.sides} unscaled`
        : formatDiceProfile(rawProfile);
      const dmgTypeWord = ability.damageType === 'MAGICAL' ? 'magical' : 'physical';
      return buildClause(
        `Impales aligned enemy directly behind target for ${diceStr} ${dmgTypeWord} damage`,
        triggerLabel
      );
    }

    case 'CTB_DELAY': {
      const mag = effect.magnitude ?? 15;
      return buildClause(`Delays target Initiative by ${mag}`, triggerLabel);
    }

    case 'INITIATIVE_BOOST': {
      const mag = effect.magnitude ?? 10;
      const targetText = effect.targetScope === 'SELF' ? 'self' : scopePhrase;
      return buildClause(`Boosts ${targetText} Initiative by +${mag}`, triggerLabel);
    }

    case 'FORCE_FACING':
      return buildClause('Forces target to face caster', triggerLabel);

    case 'FORCE_FACING_AWAY':
      return buildClause('Forces target to face 180° away', triggerLabel);

    case 'CONDITION': {
      const cond = effect.conditionType;
      const dur = formatTurns(effect.durationTurns);
      const def = cond ? getConditionDefinition(cond) : undefined;
      if (!def) {
        return buildClause(`Applies ${cond ?? 'Condition'} (${dur})`, triggerLabel);
      }
      const dmg = effect.magnitude ?? def.defaultIntensity ?? 2;
      const statModStr = formatConditionStatModifiers(def.statModifiers, false);
      const effectiveScope =
        effect.targetScope === 'SELF' || ability.targetType === 'SELF' ? 'self' : scopePhrase;
      if (def.abilityClause) {
        const text = def.abilityClause
          .replace('{dur}', dur)
          .replace('{damage}', String(dmg))
          .replace('{scope}', effectiveScope)
          .replace('{statModifiers}', statModStr);
        return buildClause(text, triggerLabel);
      }
      return buildClause(`Inflicts ${def.displayName} (${dur})`, triggerLabel);
    }

    case 'CLEANSE':
      return buildClause(
        `Purges all active negative status conditions from ${scopePhrase}`,
        triggerLabel
      );

    case 'STAT_MODIFIER': {
      const parts = effect.statModifiers ? formatStatModifierList(effect.statModifiers) : [];
      const includesLockInClause = Boolean(effect.locksMovement && !hasBastionStance);
      if (includesLockInClause) {
        parts.push('locks Move to 0');
      }
      if (parts.length === 0) return null;
      const numericVals = effect.statModifiers
        ? Object.values(effect.statModifiers).filter((v): v is number => typeof v === 'number')
        : [];
      const isBuff = !includesLockInClause && numericVals.every((v) => v >= 0);
      const verb = isBuff ? 'Grants' : 'Inflicts';
      const prep = effect.targetScope === 'SELF' || ability.targetType === 'SELF' ? 'to self' : `on ${scopePhrase}`;
      return buildClause(`${verb} ${parts.join(', ')} ${prep} (${formatTurns(effect.durationTurns)})`, triggerLabel);
    }

    case 'BASTION_STANCE':
      return buildClause(
        `Plants Phalanx Front: locks Move to 0, halts frontal enemy advance, and grants 50% rear ranged cover (${formatTurns(effect.durationTurns)})`,
        triggerLabel
      );

    case 'CRIT_BOOST': {
      const steps = effect.magnitude ?? 1;
      const threshold = Math.max(2, 20 - steps);
      return buildClause(`Scores critical hits on natural ${threshold}–20`, undefined);
    }

    case 'PRIME_MODIFIER': {
      const mod = effect.primeModifier;
      if (!mod) return null;
      const parts: string[] = [];
      if (mod.overrides?.damageType || mod.overrides?.defenseTarget) {
        const dmgWord =
          mod.overrides.damageType === 'MAGICAL'
            ? 'Magical'
            : mod.overrides.damageType === 'PHYSICAL'
              ? 'Physical'
              : undefined;
        const defWord =
          mod.overrides.defenseTarget === 'RESOLVE'
            ? 'vs Resolve'
            : mod.overrides.defenseTarget === 'EVASION'
              ? 'vs Evasion'
              : mod.overrides.defenseTarget === 'LOWER_DEFENSE'
                ? 'vs Lower Defense'
                : undefined;
        const overridePhrase = [dmgWord, defWord].filter(Boolean).join(' ');
        if (overridePhrase) parts.push(overridePhrase);
      }
      if (mod.effectPatches?.diceStep) {
        parts.push(`+${mod.effectPatches.diceStep} Die Step`);
      }
      if (mod.effectPatches?.diceCount) {
        parts.push(`+${mod.effectPatches.diceCount} Bonus Die`);
      }
      if (mod.effectPatches?.flatDamage) {
        parts.push(`+${mod.effectPatches.flatDamage} Damage`);
      }
      if (mod.deltas?.range) {
        parts.push(`+${mod.deltas.range} Range`);
      }
      if (mod.deltas?.aoeRadius) {
        parts.push(`+${mod.deltas.aoeRadius} Blast radius`);
      }
      if (mod.deltas?.attackRoll) {
        parts.push(`+${mod.deltas.attackRoll} Attack Roll`);
      }
      const targetDesc =
        effect.primeNote ??
        (mod.targetArchetypes?.includes('MAGE')
          ? 'next Focus spell'
          : mod.targetDamageTypes?.includes('PHYSICAL')
            ? 'next physical attack'
            : 'next matching ability');
      const normalizedTarget = targetDesc.charAt(0).toLowerCase() + targetDesc.slice(1);
      const isAllyTargeted = effect.targetScope === 'TARGET' || ability.targetType === 'ALLY';
      const prefix = isAllyTargeted
        ? `Primes ${scopePhrase}'s ${normalizedTarget} (or self)`
        : `Primes ${normalizedTarget} this turn`;
      return buildClause(
        `${prefix}: ${parts.join(' and ')}`,
        undefined
      );
    }

    case 'WILD_SURGE':
      return buildClause(
        'Triggers spontaneous Wild Surge on crit (1d3: +1 AP, +25 Initiative, or 2 magic dmg)',
        undefined
      );

    case 'DELAYED_BOMBARDMENT': {
      const dmgStr = effect.damageProfile ? formatDiceProfile(effect.damageProfile, effect.flatDamage) : '2d8 + FRC';
      return buildClause(
        `Marks blast zone; crashes down at start of next turn for ${dmgStr} physical damage vs Evasion`,
        undefined
      );
    }

    case 'SHRAPNEL_RUBBLE': {
      const extraCost = effect.magnitude ?? 2;
      const dur = formatTurns(effect.durationTurns ?? 2);
      return buildClause(
        `Strips Stealth in blast zone and creates Shrapnel Rubble rough terrain (+${extraCost} MP to enter, ${dur})`,
        undefined
      );
    }

    case 'ALLY_REFRACTION': {
      const dmgStr = effect.damageProfile
        ? formatDiceProfile(effect.damageProfile, effect.flatDamage)
        : '1d4 + FOC';
      return buildClause(
        `Spares allies in blast; each spared ally redirects a ${dmgStr} magical strike onto lowest-HP enemies in blast (spreading round-robin)`,
        undefined
      );
    }

    case 'DISTRIBUTIVE_PROOF': {
      if (effect.isolatedFlatDamage !== undefined || effect.clusteredFlatDamage !== undefined) {
        const isoBonus = effect.isolatedFlatDamage ?? 2;
        const clusterDmg = effect.clusteredFlatDamage ?? 1;
        return buildClause(
          `Isolated (0 adj. allies): +${isoBonus} bonus damage. Clustered (1+ adj. allies): splashes ${clusterDmg} damage to adjacent foes`,
          undefined
        );
      }
      const splashStr = effect.damageProfile ? formatDiceProfile(effect.damageProfile) : '1d4';
      const dur = formatTurns(effect.durationTurns ?? 1);
      const isoClause = effect.bonusDamage
        ? `+${formatDiceProfile(effect.bonusDamage)} bonus damage and inflicts Exposed (${dur}) on hit`
        : `inflicts Exposed (${dur}) on hit`;
      return buildClause(
        `Isolated (0 adj. allies): ${isoClause}. Clustered (1+ adj. allies): splashes ${splashStr} magical damage to adjacent units`,
        undefined
      );
    }
  }
}

function formatCompactDistanceSuffix(effect: AbilityEffect): string {
  if (effect.minDistance === undefined && effect.maxDistance === undefined) return '';
  if (effect.minDistance !== undefined && effect.maxDistance !== undefined) {
    return effect.minDistance === effect.maxDistance
      ? ` (R${effect.minDistance})`
      : ` (R${effect.minDistance}–${effect.maxDistance})`;
  }
  if (effect.maxDistance !== undefined) {
    return effect.maxDistance === 1 ? ' (R1)' : ` (R1–${effect.maxDistance})`;
  }
  return ` (R${effect.minDistance}+)`;
}

function formatCompactEffectTag(effect: AbilityEffect): string | null {
  const distSuffix = formatCompactDistanceSuffix(effect);
  switch (effect.type) {
    case 'DAMAGE':
      if (effect.condition === 'FLANK_OR_REAR' && effect.bonusDamage) {
        return `+${formatDiceProfile(effect.bonusDamage)} Flank/Rear`;
      }
      if (effect.condition === 'TARGET_CHALLENGED' && effect.bonusDamage) {
        return `+${formatDiceProfile(effect.bonusDamage)} vs Challenged`;
      }
      return null;
    case 'KNOCKBACK':
      return `Push ${effect.magnitude ?? 1}${distSuffix}`;
    case 'PULL':
      return `Pull ${effect.magnitude ?? 1}${distSuffix}`;
    case 'RETREAT_STEP':
      return `Retreat ${effect.magnitude ?? 1}${distSuffix}`;
    case 'PENETRATE_STEP':
      return `Penetrate${distSuffix}`;
    case 'RUSH_CHARGE':
      return 'Charge';
    case 'AERIAL_VAULT':
      return 'Vault';
    case 'TELEPORT':
      return 'Teleport';
    case 'WALKABLE_STEP':
      return 'Step';
    case 'POSITION_SWAP':
      return 'Swap';
    case 'CLEAVE': {
      const diceTag = effect.damageProfile
        ? `${effect.damageProfile.count}d${effect.damageProfile.sides}`
        : `${effect.magnitude ?? 1}`;
      return `Cleave ${diceTag}${distSuffix}`;
    }
    case 'LINE_PIERCE': {
      const rawProfile = effect.damageProfile ?? { count: 1, sides: 4, modifierAttribute: 'force' as const };
      return effect.unscaled
        ? `Pierce ${rawProfile.count}d${rawProfile.sides}${distSuffix}`
        : `Pierce ${formatDiceProfile(rawProfile)}${distSuffix}`;
    }
    case 'CTB_DELAY':
      return `-${effect.magnitude ?? 15} Init${distSuffix}`;
    case 'INITIATIVE_BOOST':
      return `+${effect.magnitude ?? 10} Init${distSuffix}`;
    case 'FORCE_FACING':
      return `Force Face${distSuffix}`;
    case 'FORCE_FACING_AWAY':
      return `Turn 180°${distSuffix}`;
    case 'CONDITION': {
      if (!effect.conditionType) return null;
      const condDef = getConditionDefinition(effect.conditionType);
      const condName =
        condDef?.displayName ??
        `${effect.conditionType.charAt(0)}${effect.conditionType.slice(1).toLowerCase()}`;
      return `${condName} ${effect.durationTurns ?? 1}t${distSuffix}`;
    }
    case 'CLEANSE':
      return 'Cleanse';
    case 'STAT_MODIFIER': {
      const entries: string[] = [];
      if (effect.statModifiers) {
        for (const [k, v] of Object.entries(effect.statModifiers)) {
          if (typeof v !== 'number' || v === 0) continue;
          if (k === 'displacementImmunity') {
            entries.push('No Push');
            continue;
          }
          const short = k === 'armor' ? 'ARM'
            : k === 'ward' ? 'WRD'
            : k === 'evasion' ? 'EVA'
            : k === 'resolve' ? 'RES'
            : k === 'speed' ? 'SPD'
            : k === 'move' ? 'MOV'
            : k === 'attackRoll' ? 'Hit'
            : k;
          entries.push(`${v > 0 ? `+${v}` : v} ${short}`);
        }
      }
      if (effect.locksMovement) {
        entries.push('Root Self');
      }
      return entries.length > 0 ? `${entries.join(', ')}${distSuffix}` : null;
    }
    case 'BASTION_STANCE':
      return 'Phalanx ZOC';
    case 'CRIT_BOOST': {
      const steps = effect.magnitude ?? 1;
      const threshold = Math.max(2, 20 - steps);
      return `Crit ${threshold}–20`;
    }
    case 'PRIME_MODIFIER': {
      const mod = effect.primeModifier;
      if (!mod) return 'Prime Next';
      const parts: string[] = [];
      if (mod.overrides?.damageType === 'MAGICAL' && mod.overrides?.defenseTarget === 'RESOLVE') {
        parts.push('Magical/RES');
      } else {
        if (mod.overrides?.damageType) parts.push(mod.overrides.damageType === 'MAGICAL' ? 'Magical' : 'Physical');
        if (mod.overrides?.defenseTarget && mod.overrides.defenseTarget !== 'NONE') {
          parts.push(`vs ${DEFENSE_LABELS[mod.overrides.defenseTarget] ?? mod.overrides.defenseTarget}`);
        }
      }
      if (mod.deltas?.range) parts.push(`${mod.deltas.range > 0 ? '+' : ''}${mod.deltas.range} Range`);
      if (mod.deltas?.aoeRadius) parts.push(`${mod.deltas.aoeRadius > 0 ? '+' : ''}${mod.deltas.aoeRadius} Blast`);
      if (mod.effectPatches?.diceStep) parts.push(`+${mod.effectPatches.diceStep} Step`);
      if (mod.effectPatches?.diceCount) parts.push(`+${mod.effectPatches.diceCount} ${mod.effectPatches.diceCount === 1 ? 'Die' : 'Dice'}`);
      if (mod.effectPatches?.flatDamage) parts.push(`+${mod.effectPatches.flatDamage} Dmg`);
      if (mod.deltas?.attackRoll) parts.push(`${mod.deltas.attackRoll > 0 ? '+' : ''}${mod.deltas.attackRoll} Hit`);
      if (mod.deltas?.apCost) parts.push(`${mod.deltas.apCost > 0 ? '+' : ''}${mod.deltas.apCost} AP`);
      return parts.length > 0 ? parts.join('/') : mod.name;
    }
    case 'WILD_SURGE':
      return 'Wild Surge';
    case 'DELAYED_BOMBARDMENT':
      return 'Delayed Barrage';
    case 'SHRAPNEL_RUBBLE':
      return 'Reveal + Rubble';
    case 'ALLY_REFRACTION':
      return 'Ally Refract';
    case 'DISTRIBUTIVE_PROOF':
      return 'Isolated/Clustered';
  }
}

/**
 * Generates the unified Hybrid Ability Description (flavor, Stat Strip pills,
 * human-readable Effect Clauses, and Compact Mechanical 1-Liner) for any Ability or EffectiveAbility.
 */
export function formatAbilityDescription(
  ability: Ability | EffectiveAbility
): FormattedAbilityDescription {
  const attributions: readonly PropertyAttribution[] =
    'attributions' in ability && Array.isArray(ability.attributions)
      ? ability.attributions
      : [];
  const attackRollBonus: number =
    'attackRollBonus' in ability && typeof ability.attackRollBonus === 'number'
      ? ability.attackRollBonus
      : 0;

  const statPills: FormattedAbilityPill[] = [];
  const compactSegments: CompactSummarySegment[] = [];

  // 1. Reach & Area Pills
  const rangeTier = resolvePropertyTier(attributions, 'range');
  const aoeTier = resolvePropertyTier(attributions, 'aoeRadius');
  const targetTier = resolvePropertyTier(attributions, 'targetType');
  const coneTier = resolvePropertyTier(attributions, 'coneTemplate');

  const rangeText =
    ability.minRange !== undefined && ability.minRange > 0
      ? `${ability.minRange}–${ability.range}`
      : `${ability.range}`;

  let reachLabel: string;
  if (ability.targetType === 'SELF') {
    reachLabel = 'Self';
  } else if (ability.coneTemplate) {
    reachLabel = `Cone ${ability.range}`;
  } else if (ability.targetType === 'ALLY') {
    reachLabel = `Ally • Range ${rangeText}`;
  } else if (ability.range === 1 && rangeTier === 'NORMAL' && !ability.minRange) {
    reachLabel = 'Melee 1';
  } else {
    reachLabel = `Range ${rangeText}`;
  }

  const reachPillTier = maxProvenanceTier(maxProvenanceTier(rangeTier, targetTier), coneTier);
  statPills.push({ id: 'reach', label: reachLabel, tier: reachPillTier });
  compactSegments.push({ text: reachLabel, tier: reachPillTier });

  if ((ability.aoeRadius ?? 0) > 0) {
    const areaLabel = ability.targetType === 'SELF'
      ? `Aura ${ability.aoeRadius}`
      : `Blast ${ability.aoeRadius}`;
    statPills.push({ id: 'area', label: areaLabel, tier: aoeTier });
    compactSegments.push({ text: areaLabel, tier: aoeTier });
  }

  // 2. Primary Damage Pill
  const effectsList = ability.effects ?? [];
  const primaryDamageEffect = effectsList.find(
    (e) => (e.type === 'DAMAGE' || e.type === 'DELAYED_BOMBARDMENT') && !e.condition
  );
  const damageTier = maxProvenanceTier(
    resolvePropertyTier(attributions, 'damageProfile', 'damageType'),
    primaryDamageEffect?.sourceTier ?? 'NORMAL'
  );

  if (primaryDamageEffect && (primaryDamageEffect.damageProfile || primaryDamageEffect.flatDamage)) {
    const dmgStr = primaryDamageEffect.damageProfile
      ? formatDiceProfile(primaryDamageEffect.damageProfile, primaryDamageEffect.flatDamage)
      : `${primaryDamageEffect.flatDamage ?? 0}`;
    const strikePrefix = (ability.strikeCount ?? 1) > 1 ? `${ability.strikeCount}x ` : '';
    const dmgTypeLabel = ability.damageType === 'PHYSICAL'
      ? 'Physical'
      : ability.damageType === 'MAGICAL'
      ? 'Magical'
      : '';
    const label = dmgTypeLabel ? `${strikePrefix}${dmgStr} ${dmgTypeLabel}` : `${strikePrefix}${dmgStr}`;
    statPills.push({ id: 'damage', label, tier: damageTier });
    compactSegments.push({ text: label, tier: damageTier });
  }

  // 3. Splash Damage Pill (for AoE abilities)
  if ((ability.aoeRadius ?? 0) > 0 && ability.damageType !== 'NONE') {
    const splashProfile = ability.splashDamageProfile ?? primaryDamageEffect?.damageProfile;
    if (splashProfile) {
      const splashDice = ability.splashDamageProfile
        ? formatDiceProfile(ability.splashDamageProfile)
        : `${splashProfile.count}d${splashProfile.sides}`;
      const splashName = ability.splashLabel
        ? `${ability.splashLabel.charAt(0)}${ability.splashLabel.slice(1).toLowerCase()}`
        : 'Splash';
      const splashLabel = `${splashDice} ${splashName}`;
      statPills.push({ id: 'splashDamage', label: splashLabel, tier: aoeTier });
    }
  }

  // 4. Contest Pill (Attack Attribute vs Defense Target)
  const defenseTarget = ability.defenseTarget ?? 'NONE';
  if (defenseTarget !== 'NONE') {
    const defLabel = DEFENSE_LABELS[defenseTarget] ?? defenseTarget;
    const attrLabel = ability.attackModifierAttribute
      ? `+${ATTR_ABBR[ability.attackModifierAttribute]}`
      : '';
    const bonusStr = attackRollBonus !== 0
      ? (attackRollBonus > 0 ? ` + ${attackRollBonus}` : ` - ${Math.abs(attackRollBonus)}`)
      : '';
    const contestLabel = attrLabel
      ? `${attrLabel}${bonusStr} vs ${defLabel}`
      : `vs ${defLabel}`;
    const contestTier = resolvePropertyTier(
      attributions,
      'attackModifierAttribute',
      'defenseTarget',
      'attackRoll'
    );
    statPills.push({ id: 'contest', label: contestLabel, tier: contestTier });
    compactSegments.push({ text: contestLabel, tier: contestTier });
  }

  // 5. HP Cost Pill (when present or added via shard)
  if (ability.hpCost && ability.hpCost > 0) {
    const hpTier = resolvePropertyTier(attributions, 'hpCost');
    statPills.push({
      id: 'cost',
      label: `${ability.hpCost} HP Cost`,
      tier: hpTier
    });
  }

  // 6. Effect Clauses & Compact Effect Tags
  const effectClauses: FormattedEffectClause[] = [];
  const critEffects = effectsList.filter((e) => e.type === 'CRIT_BOOST');
  let critEmitted = false;
  for (const eff of effectsList) {
    if (eff.type === 'CRIT_BOOST') {
      if (critEmitted) continue;
      critEmitted = true;
      const totalCritSteps = critEffects.reduce((sum, e) => sum + (e.magnitude ?? 1), 0);
      const threshold = Math.max(2, 20 - totalCritSteps);
      let critTier: ModifierProvenanceTier = 'NORMAL';
      let critSourceName: string | undefined;
      for (const ce of critEffects) {
        if (ce.sourceTier) {
          critTier = maxProvenanceTier(critTier, ce.sourceTier);
        }
        if (ce.sourceName) {
          critSourceName = ce.sourceName;
        }
      }
      effectClauses.push({
        text: `Scores critical hits on natural ${threshold}–20`,
        tier: critTier,
        ...(critSourceName ? { sourceName: critSourceName } : {})
      });
      compactSegments.push({ text: `Crit ${threshold}–20`, tier: critTier });
      continue;
    }

    const clause = formatAbilityEffectClause(eff, ability, attributions);
    if (clause) {
      effectClauses.push(clause);
    }
    const compactTag = formatCompactEffectTag(eff);
    if (compactTag) {
      const effTier: ModifierProvenanceTier = eff.sourceTier ?? 'NORMAL';
      compactSegments.push({ text: compactTag, tier: effTier });
    }
  }

  if ((ability.lowGroundMitigation ?? 0) >= 1 && !ability.ignoresElevationPenalty) {
    const elevTier = resolvePropertyTier(attributions, 'lowGroundMitigation');
    const elevSource = attributions.find((a) => a.property === 'lowGroundMitigation')?.sourceName;
    effectClauses.push({
      text: 'Softens low-ground attack penalties by 1 tier (-2 -> 0, Disadvantage -> -2)',
      tier: elevTier,
      ...(elevSource ? { sourceName: elevSource } : {})
    });
    compactSegments.push({ text: 'Soften Low Ground', tier: elevTier });
  }

  // 7. Compute Highest Tier across all attributions
  let highestTier: ModifierProvenanceTier = 'NORMAL';
  for (const pill of statPills) {
    highestTier = maxProvenanceTier(highestTier, pill.tier);
  }
  for (const clause of effectClauses) {
    highestTier = maxProvenanceTier(highestTier, clause.tier);
  }
  const apTier = resolvePropertyTier(attributions, 'apCost');
  highestTier = maxProvenanceTier(highestTier, apTier);

  return {
    flavorText: ability.description,
    statPills,
    effectClauses,
    compactSummary: compactSegments.map((s) => s.text).join(' • '),
    compactSegments,
    highestTier
  };
}
