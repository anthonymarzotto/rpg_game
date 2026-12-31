import { ConditionType } from '../types/ability';
import { ModifiableCombatStat } from './types';

export type ConditionPolarity = 'BUFF' | 'DEBUFF' | 'DOT';

export interface ConditionPresentationMetadata {
  readonly displayName: string;
  readonly icon: string;
  readonly polarity: ConditionPolarity;
  readonly badgeClass: string;
  readonly shortMnemonic: string;
  /** Rule summary for tooltips/badges; may include `{source}`, `{damage}`, or `{statModifiers}` tokens. */
  readonly ruleSummary: string;
  /** Compact ability description clause template; may include `{dur}`, `{damage}`, `{scope}`, `{statModifiers}`. */
  readonly abilityClause?: string;
  /** Label used in plain-text combat log EffectOutcome brackets (defaults to `displayName`). */
  readonly logAppliedLabel?: string;
  /** Fallback source noun when source attribution is missing (e.g. 'challenger', 'charmer'). */
  readonly logSourceFallback?: string;
}

const STAT_DISPLAY_LABELS: Readonly<Record<ModifiableCombatStat, string>> = {
  attackRoll: 'Attack Roll',
  armor: 'Armor',
  ward: 'Ward',
  move: 'Move',
  speed: 'Speed',
  evasion: 'Evasion',
  resolve: 'Resolve',
  bastionStance: 'Bastion Stance',
  displacementImmunity: 'Displacement Immunity'
};

/**
 * Formats declarative condition `statModifiers` into human-readable prose
 * (e.g. `+2 Attack Roll, +2 Armor, +2 Ward, +1 Move, and +1 Speed`).
 */
export function formatConditionStatModifiers(
  statModifiers?: Partial<Record<ModifiableCombatStat, number>>,
  useConjunction = false
): string {
  if (!statModifiers) return '';
  const orderedStats: ModifiableCombatStat[] = [
    'attackRoll',
    'armor',
    'ward',
    'move',
    'speed',
    'evasion',
    'resolve'
  ];
  const parts: string[] = [];
  for (const stat of orderedStats) {
    const val = statModifiers[stat];
    if (val === undefined || val === 0) continue;
    const sign = val > 0 ? '+' : '';
    parts.push(`${sign}${val} ${STAT_DISPLAY_LABELS[stat]}`);
  }
  if (parts.length === 0) return '';
  if (!useConjunction || parts.length === 1) return parts.join(', ');
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

/**
 * Exhaustive compile-time-checked presentation metadata for every ConditionType.
 * Spread into `CONDITION_REGISTRY` in `conditions.ts` and shared by formatters, loggers, and UI.
 */
export const CONDITION_PRESENTATION_METADATA: Readonly<
  Record<ConditionType, ConditionPresentationMetadata>
> = {
  CHALLENGED: {
    displayName: 'Challenged',
    icon: '⚔️',
    polarity: 'DEBUFF',
    badgeClass: 'condition-challenged',
    shortMnemonic: ': Disadv',
    ruleSummary:
      'Must attack {source}. Attacks directed at any other target suffer Disadvantage and inflict EXPOSED for 1 turn after the action.',
    logSourceFallback: 'challenger'
  },
  STEALTH: {
    displayName: 'Stealth',
    icon: '👤',
    polarity: 'BUFF',
    badgeClass: 'condition-stealth',
    shortMnemonic: ': +Adv',
    ruleSummary:
      'Untargetable by direct attacks. Next attack gains Advantage and breaks stealth. Direct attack damage, AoE splash, or Burn damage breaks stealth. Proximity in enemy front arc reveals stealth.',
    abilityClause: 'Grants Stealth to {scope} ({dur})',
    logAppliedLabel: 'Stealthed'
  },
  POISON: {
    displayName: 'Poison',
    icon: '🧪',
    polarity: 'DOT',
    badgeClass: 'condition-poison',
    shortMnemonic: '',
    ruleSummary:
      'Suffers {damage} physical poison damage at the start of each turn. Stacks intensity.',
    abilityClause: 'Inflicts Poison ({damage} dmg/turn, {dur})',
    logAppliedLabel: 'Poisoned'
  },
  BURN: {
    displayName: 'Burn',
    icon: '🔥',
    polarity: 'DOT',
    badgeClass: 'condition-burn',
    shortMnemonic: '',
    ruleSummary:
      'Suffers {damage} fire damage at the start of each turn. Breaks stealth. Stacks intensity.',
    abilityClause: 'Inflicts Burn ({damage} dmg/turn, {dur})',
    logAppliedLabel: 'Burned'
  },
  EXPOSED: {
    displayName: 'Exposed',
    icon: '🎯',
    polarity: 'DEBUFF',
    badgeClass: 'condition-exposed',
    shortMnemonic: ': +Adv',
    ruleSummary:
      'Incoming attacks against this unit gain Advantage. Consumed immediately upon being attacked.'
  },
  TELEMETRY: {
    displayName: 'Telemetry',
    icon: '📡',
    polarity: 'DEBUFF',
    badgeClass: 'condition-exposed',
    shortMnemonic: ': +2 Rng',
    ruleSummary:
      'Allied ranged and spell attacks (range 2+) gain +2 Range and ignore low-ground elevation and ranged cover penalties against this target.',
    abilityClause:
      'Marks with Quadrant Telemetry (+2 allied ranged/spell Range, ignores elevation & cover, {dur})',
    logAppliedLabel: 'Telemetry Lock'
  },
  CHARMED: {
    displayName: 'Charmed',
    icon: '💘',
    polarity: 'DEBUFF',
    badgeClass: 'condition-challenged',
    shortMnemonic: ': Turncoat',
    ruleSummary:
      "Temporarily fights for {source}'s faction until the end of their turn when duration expires. Persists through damage.",
    abilityClause: 'Inflicts Charmed (switches target to your faction, {dur})',
    logSourceFallback: 'charmer'
  },
  BLINDED: {
    displayName: 'Blinded',
    icon: '🕶️',
    polarity: 'DEBUFF',
    badgeClass: 'condition-exposed',
    shortMnemonic: ': Disadv/Rng 1',
    ruleSummary:
      'Outgoing attacks suffer Disadvantage, maximum targeting range is clamped to 1 hex, and front-arc Stealth detection is disabled.',
    abilityClause: 'Inflicts Blinded (outgoing Disadvantage and max Range 1, {dur})'
  },
  HENOSIS: {
    displayName: 'Henosis',
    icon: '✨',
    polarity: 'BUFF',
    badgeClass: 'condition-stealth',
    shortMnemonic: ': +2 Hit/Def',
    ruleSummary:
      'Divine Vessel: Grants {statModifiers}. When Henosis expires, the vessel enters Mortal Ebb for 1 turn.',
    abilityClause:
      'Bestows Henosis ({statModifiers}, {dur}; max 1 active vessel, followed by 1 turn of Mortal Ebb)'
  },
  MORTAL_EBB: {
    displayName: 'Mortal Ebb',
    icon: '🕯️',
    polarity: 'DEBUFF',
    badgeClass: 'condition-exposed',
    shortMnemonic: ': -1 All',
    ruleSummary:
      'Vessel Fatigue: Inflicts {statModifiers}, and blocks receiving Henosis until recovered. Cannot be cleansed.',
    abilityClause: 'Inflicts Mortal Ebb ({statModifiers}, {dur})'
  },
  STAGGERED: {
    displayName: 'Staggered',
    icon: '💫',
    polarity: 'DEBUFF',
    badgeClass: 'condition-exposed',
    shortMnemonic: ': -1 AP',
    ruleSummary: 'Reeling from consecutive blows: starts their next turn with -1 AP.',
    abilityClause: 'Inflicts Staggered (-1 AP next turn, {dur})',
    logAppliedLabel: 'Staggered'
  }
};
