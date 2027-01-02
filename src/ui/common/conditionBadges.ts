import { ActiveCondition, ActiveModifier, CombatUnit } from '../../core/combat/types';
import {
  formatConditionStatModifiers,
  getConditionDefinition
} from '../../core/combat/conditions';
import { MAX_ZEROED_IN_STACKS } from '../../core/combat/zeroedIn';
import { getAbilityCyclePassive } from '../../core/combat/passives';
import { PassiveTrait } from '../../core/types/passive';
import { getAbilityById } from '../../data/packages';

export interface ConditionTooltipInfo {
  readonly icon: string;
  readonly name: string;
  readonly durationText: string;
  readonly sourceName?: string;
  readonly detailLabel?: string;
  readonly detailText?: string;
  readonly ruleText: string;
}

export interface FormattedConditionBadge {
  readonly text: string;
  readonly isDebuff: boolean;
  readonly className: string;
  readonly title: string;
  readonly tooltip: ConditionTooltipInfo;
}

export interface FormattedModifierBadge {
  readonly text: string;
  readonly isDebuff: boolean;
  readonly title: string;
  readonly tooltip: ConditionTooltipInfo;
}

/**
 * Formats a unit's display name cleanly for badge inclusion (e.g. "Garrick Vance" -> "Garrick").
 */
export function getShortUnitName(fullName: string): string {
  if (!fullName) return '';
  return fullName.split(' ')[0];
}

/**
 * Produces structured data and formatting for an active status condition badge,
 * deriving display name, icon, polarity, CSS class, mnemonic, and rule text from CONDITION_REGISTRY.
 */
export function formatConditionBadge(
  cond: ActiveCondition,
  getUnitName?: (id: string) => string
): FormattedConditionBadge {
  const rawSource = cond.sourceUnitId ? (getUnitName ? getUnitName(cond.sourceUnitId) : cond.sourceUnitId) : undefined;
  const shortSource = rawSource ? getShortUnitName(rawSource) : undefined;
  const def = getConditionDefinition(cond.type);

  const dmg = cond.damagePerTurn ?? def?.defaultIntensity ?? 2;
  const icon = def?.icon ? `${def.icon} ` : '';
  const baseLabel = def ? def.displayName.toUpperCase() : cond.type.replace(/_/g, ' ');
  const label = def?.polarity === 'DOT' ? `${baseLabel} (${dmg} dmg)` : baseLabel;
  const isDebuff = def ? def.polarity !== 'BUFF' : false;
  const className = def?.badgeClass ?? 'condition-stealth';
  const mnemonic = def?.shortMnemonic ?? '';
  const sourceFallback = def?.logSourceFallback ? `the ${def.logSourceFallback}` : 'the source';
  const statModProse = formatConditionStatModifiers(def?.statModifiers, true);
  const ruleText = (def?.ruleSummary ?? '')
    .replace('{damage}', String(dmg))
    .replace('{source}', shortSource ?? sourceFallback)
    .replace('{statModifiers}', statModProse);

  const durationStr = `${cond.durationTurns}t`;
  const sourceTag = shortSource ? ` • ${shortSource}` : '';
  const text = `${icon}${label} (${durationStr}${sourceTag})${mnemonic}`;

  const tooltip: ConditionTooltipInfo = {
    icon: icon.trim(),
    name: label,
    durationText: `${cond.durationTurns} turn${cond.durationTurns === 1 ? '' : 's'} remaining`,
    sourceName: rawSource ? `Source: ${rawSource}` : undefined,
    ruleText
  };

  const title = `${tooltip.name} (${tooltip.durationText})${tooltip.sourceName ? ` • ${tooltip.sourceName}` : ''}: ${ruleText}`;

  return { text, isDebuff, className, title, tooltip };
}

/**
 * Produces structured data and formatting for an active stat modifier badge.
 */
export function formatModifierBadge(mod: ActiveModifier): FormattedModifierBadge {
  const isDebuff = mod.value < 0;
  let icon = '';
  let ruleText = '';

  if (mod.stat === 'move') {
    icon = isDebuff ? '❄️ ' : '💨 ';
    ruleText = `Modifies movement reach by ${mod.value > 0 ? `+${mod.value}` : mod.value} hexes per Move AP.`;
  } else if (mod.stat === 'armor') {
    icon = '🛡️ ';
    ruleText = `Modifies flat physical damage soak by ${mod.value > 0 ? `+${mod.value}` : mod.value}.`;
  } else if (mod.stat === 'ward') {
    icon = '🔮 ';
    ruleText = `Modifies flat magical damage soak by ${mod.value > 0 ? `+${mod.value}` : mod.value}.`;
  } else if (mod.stat === 'speed') {
    icon = '⚡ ';
    ruleText = `Modifies Initiative clock accumulation by ${mod.value > 0 ? `+${mod.value}` : mod.value}.`;
  } else if (mod.stat === 'evasion') {
    icon = '💨 ';
    ruleText = `Modifies physical To-Hit DC (EVA) by ${mod.value > 0 ? `+${mod.value}` : mod.value}.`;
  } else if (mod.stat === 'resolve') {
    icon = '🔮 ';
    ruleText = `Modifies magical To-Hit DC (RES) by ${mod.value > 0 ? `+${mod.value}` : mod.value}.`;
  } else if (mod.stat === 'bastionStance') {
    icon = '🛡️ ';
    ruleText = 'Bastion Plant: Halts enemy forward advance (ZOC) and grants 50% ranged damage reduction to allies directly behind.';
  }

  const isBastion = mod.stat === 'bastionStance';
  const sign = isBastion ? '' : (mod.value > 0 ? `+${mod.value}` : `${mod.value}`);
  const statLabel = isBastion ? 'BASTION STANCE' : mod.stat.toUpperCase();
  const text = isBastion ? `${icon}BASTION STANCE (${mod.durationTurns}t)` : `${icon}${sign} ${statLabel} (${mod.durationTurns}t)`;

  const tooltip: ConditionTooltipInfo = {
    icon: icon.trim(),
    name: isBastion ? 'Bastion Stance' : `${sign} ${statLabel}`,
    durationText: `${mod.durationTurns} turn${mod.durationTurns === 1 ? '' : 's'} remaining`,
    ruleText
  };

  const title = `${tooltip.name} (${tooltip.durationText}): ${ruleText}`;

  return { text, isDebuff, title, tooltip };
}

/**
 * Produces structured data and formatting for an armed Coiled Apex virtual height buff badge.
 */
export function formatVirtualElevationBadge(virtualElevation: number): FormattedModifierBadge {
  const level = Math.max(1, virtualElevation);
  const icon = '🐉 ';
  const hitBonus = level >= 2 ? 'Advantage on Attack Roll' : '+2 Attack Roll';
  const defPenalty = level >= 2 ? 'Enemy Disadvantage' : '-2 Incoming Enemy Hit';
  const ruleText = `Coiled Apex: Grants +${level} Virtual Height (${hitBonus}, +2 Apex Strike Damage, ${defPenalty}) until your next attack roll resolves.`;
  const text = `${icon}COILED APEX (+${level} Height)`;

  const tooltip: ConditionTooltipInfo = {
    icon: icon.trim(),
    name: 'Coiled Apex',
    durationText: 'Until next attack',
    ruleText
  };

  const title = `${tooltip.name} (${tooltip.durationText}): ${ruleText}`;

  return { text, isDebuff: false, title, tooltip };
}

/**
 * Produces structured data and formatting for active Zeroed In stationary calibration stacks (1..3).
 */
export function formatZeroedInBadge(stacks: number): FormattedModifierBadge {
  const count = Math.max(1, Math.min(MAX_ZEROED_IN_STACKS, stacks));
  const icon = '🔭 ';
  const aoeClause =
    count >= MAX_ZEROED_IN_STACKS
      ? ', plus +1 AoE Radius (Max Stacks).'
      : '. Reach 3 stacks for +1 AoE Radius.';
  const ruleText = `Stationary Calibration: Grants +${count} Range on ranged abilities, +${count} Attack Roll, and -${count} Evasion${aoeClause} Moving, teleporting, or displacement clears all stacks.`;
  const text = `${icon}ZEROED IN (${count}/${MAX_ZEROED_IN_STACKS})`;

  const tooltip: ConditionTooltipInfo = {
    icon: icon.trim(),
    name: 'Zeroed In',
    durationText: `${count}/${MAX_ZEROED_IN_STACKS} stacks (clears on move)`,
    ruleText
  };

  const title = `${tooltip.name} (${tooltip.durationText}): ${ruleText}`;

  return { text, isDebuff: false, title, tooltip };
}

/**
 * Produces structured data and formatting for an active declarative `abilityCycle` passive
 * (e.g. Fluid Arsenal: `Arsenal 1/3`, `Arsenal 2/3`), naming tracked abilities and next-step payoffs.
 */
export function formatAbilityCycleBadge(
  abilityIds: readonly string[],
  passive: PassiveTrait
): FormattedModifierBadge {
  const cycle = passive.abilityCycle;
  const cycleLength = cycle?.cycleLength ?? 3;
  const count = Math.max(1, Math.min(cycleLength - 1, abilityIds.length));
  const label = cycle?.badgeLabel ?? passive.name;
  const icon = '⚔️ ';

  const trackedNames = abilityIds.map((id) => getAbilityById(id)?.name ?? id);
  const nextStepIdx = Math.min(count, cycleLength - 1);
  const nextAtk = cycle?.attackRollByStep?.[nextStepIdx] ?? 0;
  const nextDmg = cycle?.flatDamageByStep?.[nextStepIdx] ?? 0;
  const willPop = count + 1 >= cycleLength;
  const climax = cycle?.climax;

  const bonusParts: string[] = [];
  if (nextAtk > 0) bonusParts.push(`+${nextAtk} Attack Roll`);
  if (nextDmg > 0) bonusParts.push(`+${nextDmg} damage`);
  const bonusClause = bonusParts.length > 0 ? bonusParts.join(' & ') : 'cycle bonus';

  let climaxClause = '';
  if (willPop && climax) {
    const rewardParts: string[] = [];
    if (climax.initiativeBoost) rewardParts.push(`+${climax.initiativeBoost} Initiative`);
    if (climax.statModifiers) {
      for (const [stat, val] of Object.entries(climax.statModifiers)) {
        if (typeof val === 'number' && val !== 0) {
          const statName = stat.charAt(0).toUpperCase() + stat.slice(1);
          rewardParts.push(`${val > 0 ? '+' : ''}${val} ${statName}`);
        }
      }
    }
    const rewardText = rewardParts.length > 0 ? ` (${rewardParts.join(', ')})` : '';
    climaxClause = ` and triggers ${climax.name}${rewardText}`;
  }

  const text = `${icon}${label} ${count}/${cycleLength}`;
  const durationText = 'Persistent';
  const detailLabel = 'Used';
  const detailText = trackedNames.join(', ');
  const ruleText = `Next distinct attack gains ${bonusClause}${climaxClause}. Repeating a used attack breaks the cycle.`;

  const tooltip: ConditionTooltipInfo = {
    icon: icon.trim(),
    name: `${passive.name} (${count}/${cycleLength})`,
    durationText,
    detailLabel,
    detailText,
    ruleText
  };

  const title = `${tooltip.name} (${tooltip.durationText}) • ${detailLabel}: ${detailText} — ${ruleText}`;

  return { text, isDebuff: false, title, tooltip };
}

export interface UnitStatusBadgeEntry {
  readonly key: string;
  readonly icon: string;
  readonly badge: FormattedConditionBadge | FormattedModifierBadge;
}

/**
 * Single UI aggregator collecting all visible combat status entries for a unit
 * (passive states like Coiled Apex / Zeroed In / Fluid Arsenal, active conditions, and stat modifiers)
 * so Character Cards and battlefield standee bubbles/tooltips stay synchronized.
 */
export function getUnitStatusBadges(
  cu: CombatUnit,
  getUnitName?: (id: string) => string
): UnitStatusBadgeEntry[] {
  const entries: UnitStatusBadgeEntry[] = [];

  if ((cu.virtualElevation ?? 0) > 0) {
    const badge = formatVirtualElevationBadge(cu.virtualElevation!);
    entries.push({ key: 'virtual-elevation', icon: badge.tooltip.icon || '🐉', badge });
  }

  if ((cu.zeroedInStacks ?? 0) > 0) {
    const badge = formatZeroedInBadge(cu.zeroedInStacks!);
    entries.push({ key: 'zeroed-in', icon: badge.tooltip.icon || '🔭', badge });
  }

  const cyclePassive = getAbilityCyclePassive(cu);
  if (cyclePassive && (cu.abilityCycleIds?.length ?? 0) > 0) {
    const badge = formatAbilityCycleBadge(cu.abilityCycleIds!, cyclePassive);
    entries.push({ key: 'ability-cycle', icon: badge.tooltip.icon || '⚔️', badge });
  }

  (cu.activeConditions ?? []).forEach((cond, idx) => {
    const badge = formatConditionBadge(cond, getUnitName);
    entries.push({ key: `cond-${idx}`, icon: badge.tooltip.icon || '✨', badge });
  });

  (cu.activeModifiers ?? []).forEach((mod, idx) => {
    const badge = formatModifierBadge(mod);
    entries.push({ key: `mod-${idx}`, icon: badge.tooltip.icon || '✨', badge });
  });

  return entries;
}
