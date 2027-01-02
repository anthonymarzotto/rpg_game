import { ReactNode } from 'react';
import { Unit, Faction } from '../../core/types/unit';
import { CombatUnit } from '../../core/combat/types';
import { PassiveTrait } from '../../core/types/passive';
import {
  EffectiveStatUnit,
  getEffectiveArmor,
  getEffectiveEvasion,
  getEffectiveMove,
  getEffectiveResolve,
  getEffectiveSpeed,
  getEffectiveWard
} from '../../core/combat/effectiveVitals';
import { getClassBadgePalette, resolveTokenAssetPath } from './tokenAssets';
import { getHeroDisplayTitle } from './heroUtils';
import './UnitCard.css';

export function getPassiveIcon(passiveId: string): string {
  switch (passiveId) {
    case 'momentum':
      return '⚡';
    case 'unyielding':
      return '🛡️';
    case 'quickstep':
      return '👟';
    case 'arcane_aegis':
      return '🔮';
    case 'tactical_vanguard':
      return '⚔️';
    case 'elusive_stride':
      return '💨';
    case 'feline_grace':
      return '🐾';
    case 'deathbound_fury':
      return '🩸';
    case 'impact_velocity':
      return '🐎';
    case 'highway_toll':
      return '💰';
    case 'wild_surge':
      return '✨';
    case 'misfortune_ward':
      return '🧿';
    case 'soul_carapace':
      return '💀';
    case 'coiled_apex':
      return '🐉';
    case 'zeroed_in':
      return '🔭';
    case 'fluid_arsenal':
      return '⚔️';
    default:
      return '✦';
  }
}

export function getPassiveChipState(
  cu: CombatUnit,
  passive: PassiveTrait
): { isReady: boolean; counterText?: string; compactCounter?: string; readyTag?: string } {
  if (passive.id === 'momentum') {
    const moved = cu.hexesMovedThisTurn ?? 0;
    const clamped = Math.min(moved, 2);
    return {
      isReady: moved >= 2,
      counterText: `(${clamped}/2)`,
      compactCounter: `${clamped}/2`,
      readyTag: 'ADVANTAGE READY'
    };
  }
  if (passive.id === 'coiled_apex') {
    const virt = cu.virtualElevation ?? 0;
    return {
      isReady: virt > 0,
      counterText: virt > 0 ? `(+${virt} Height)` : undefined,
      compactCounter: virt > 0 ? `+${virt} Hgt` : undefined,
      readyTag: virt > 0 ? `COILED (+${virt} HEIGHT)` : undefined
    };
  }
  if (passive.id === 'zeroed_in') {
    const stacks = cu.zeroedInStacks ?? 0;
    return {
      isReady: stacks > 0,
      counterText: `(${stacks}/3)`,
      compactCounter: `${stacks}/3`,
      readyTag:
        stacks >= 3
          ? 'MAX CALIBRATION (3/3)'
          : stacks > 0
            ? `CALIBRATED (${stacks}/3)`
            : undefined
    };
  }
  if (passive.abilityCycle) {
    const cycle = passive.abilityCycle;
    const count = cu.abilityCycleIds?.length ?? 0;
    const len = cycle.cycleLength;
    const label = (cycle.badgeLabel ?? passive.name).toUpperCase();
    const climaxName = (cycle.climax.name ?? 'Climax').toUpperCase();
    return {
      isReady: count > 0,
      counterText: `(${count}/${len})`,
      compactCounter: `${count}/${len}`,
      readyTag:
        count >= len - 1
          ? `${climaxName} READY`
          : count > 0
            ? `${label} (${count}/${len})`
            : undefined
    };
  }
  return { isReady: false };
}

export function PassiveTooltipContent({
  passive,
  isReady,
  readyTag,
  testId
}: {
  readonly passive: PassiveTrait;
  readonly isReady?: boolean;
  readonly readyTag?: string;
  readonly testId?: string;
}) {
  const icon = getPassiveIcon(passive.id);
  const tagText =
    readyTag ??
    (passive.id === 'momentum'
      ? 'ADVANTAGE READY'
      : passive.id === 'coiled_apex'
        ? 'COILED (+1 HEIGHT)'
        : 'READY');
  return (
    <div className="passive-hover-tooltip" role="tooltip" data-testid={testId}>
      <div className="tooltip-title-row">
        <span className="tooltip-name">
          {icon} {passive.name}
        </span>
        {isReady && <span className="tooltip-tag ready-tag">{tagText}</span>}
      </div>
      <div className="tooltip-desc">{passive.description}</div>
    </div>
  );
}

export function PassiveBadgeItem({
  passive,
  isReady,
  counterText,
  readyTag,
  testId
}: {
  readonly passive: PassiveTrait;
  readonly isReady?: boolean;
  readonly counterText?: string;
  readonly readyTag?: string;
  readonly testId?: string;
}) {
  return (
    <span
      className={`passive-chip-badge ${isReady ? 'ready-glow' : ''}`}
      data-testid={testId}
    >
      <span className="passive-badge-label">{passive.name}</span>
      {counterText && (
        <span className="passive-chip-count">{counterText}</span>
      )}
      <PassiveTooltipContent passive={passive} isReady={isReady} readyTag={readyTag} />
    </span>
  );
}

export interface UnitCardStatEntry {
  readonly key: 'evasion' | 'resolve' | 'armor' | 'ward' | 'move' | 'speed';
  readonly label: 'EVA' | 'RES' | 'ARM' | 'WRD' | 'MOV' | 'SPD';
  readonly value: number;
  readonly baseValue?: number;
  readonly title: string;
}

/**
 * Builds the canonical 6-column derived combat stat strip using the shared
 * `effectiveVitals.ts` helpers so Camp and Combat always report identical math.
 */
export function buildUnitStatEntries(
  target: EffectiveStatUnit,
  baseline?: EffectiveStatUnit
): readonly UnitCardStatEntry[] {
  return [
    {
      key: 'evasion',
      label: 'EVA',
      value: getEffectiveEvasion(target),
      baseValue: baseline ? getEffectiveEvasion(baseline) : undefined,
      title: 'Physical To-Hit DC'
    },
    {
      key: 'resolve',
      label: 'RES',
      value: getEffectiveResolve(target),
      baseValue: baseline ? getEffectiveResolve(baseline) : undefined,
      title: 'Magical To-Hit DC'
    },
    {
      key: 'armor',
      label: 'ARM',
      value: getEffectiveArmor(target),
      baseValue: baseline ? getEffectiveArmor(baseline) : undefined,
      title: 'Flat Physical Damage Mitigation'
    },
    {
      key: 'ward',
      label: 'WRD',
      value: getEffectiveWard(target),
      baseValue: baseline ? getEffectiveWard(baseline) : undefined,
      title: 'Flat Magical Damage Mitigation'
    },
    {
      key: 'move',
      label: 'MOV',
      value: getEffectiveMove(target),
      baseValue: baseline ? getEffectiveMove(baseline) : undefined,
      title: 'Hexes per Move AP'
    },
    {
      key: 'speed',
      label: 'SPD',
      value: getEffectiveSpeed(target),
      baseValue: baseline ? getEffectiveSpeed(baseline) : undefined,
      title: 'Initiative Turn Speed'
    }
  ];
}

export interface UnitCardPassiveEntry {
  readonly passive: PassiveTrait;
  readonly isReady?: boolean;
  readonly counterText?: string;
  readonly readyTag?: string;
  readonly testId?: string;
}

export interface UnitCardProps {
  readonly mode: 'camp' | 'combat';
  readonly unit: Unit;
  readonly faction?: Faction;
  readonly roleBadgeText?: string;
  readonly className?: string;
  readonly testId?: string;
  readonly topBannerLabel?: string;
  readonly headerRight?: ReactNode;
  readonly subtitleRight?: ReactNode;
  readonly currentHp?: number;
  readonly maxHp?: number;
  readonly stats: readonly UnitCardStatEntry[];
  readonly passives?: readonly UnitCardPassiveEntry[];
  readonly statusBadges?: ReactNode;
  readonly banner?: ReactNode;
  readonly footer?: ReactNode;
  readonly onMouseEnter?: () => void;
  readonly onMouseLeave?: () => void;
}

export function UnitCard({
  mode,
  unit,
  faction,
  roleBadgeText,
  className = '',
  testId,
  topBannerLabel,
  headerRight,
  subtitleRight,
  currentHp,
  maxHp,
  stats,
  passives = [],
  statusBadges,
  banner,
  footer,
  onMouseEnter,
  onMouseLeave
}: UnitCardProps) {
  const tokenSrc = resolveTokenAssetPath(unit);
  const resolvedFaction = faction ?? unit.faction ?? 'PLAYER';
  const badgePalette = getClassBadgePalette(unit.loadout?.activeClassId);
  const level = unit.progression?.currentLevel ?? 0;
  const displayRole = roleBadgeText ?? `Lv ${level} ${getHeroDisplayTitle(unit)}`;
  const effectiveMaxHp = maxHp ?? unit.effectiveVitals?.maxHp ?? 0;
  const effectiveCurrentHp = currentHp ?? effectiveMaxHp;
  const hpPercent =
    effectiveMaxHp > 0 ? Math.max(0, Math.min(100, (effectiveCurrentHp / effectiveMaxHp) * 100)) : 0;
  const isCriticalHp = mode === 'combat' && effectiveMaxHp > 0 && hpPercent <= 30;

  return (
    <div
      className={`unit-card unit-card--${mode} unit-card--faction-${resolvedFaction.toLowerCase()} ${className}`.trim()}
      data-testid={testId}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {topBannerLabel && (
        <div className="unit-card-kicker-row">
          <span className="unit-card-kicker font-mono">{topBannerLabel}</span>
          {headerRight}
        </div>
      )}

      {/* Identity Header */}
      <div className="unit-card-header">
        <div className="unit-card-avatar-wrap">
          {tokenSrc ? (
            <img src={tokenSrc} alt={unit.name} className="unit-card-token pixel-art" />
          ) : (
            <span className="unit-card-avatar-fallback">{unit.name.charAt(0)}</span>
          )}
        </div>
        <div className="unit-card-identity">
          <div className="unit-card-title-row">
            <h3 className="unit-card-name font-display">{unit.name}</h3>
            {!topBannerLabel && headerRight}
          </div>
          <div className="unit-card-subtitle-row">
            <span
              className="unit-card-role-badge font-ui"
              style={{
                color: badgePalette.border,
                backgroundColor: `${badgePalette.primary}26`,
                borderColor: `${badgePalette.border}66`
              }}
            >
              {displayRole}
            </span>
            {subtitleRight}
          </div>
        </div>
      </div>

      {/* Combat Dynamic HP Bar */}
      {mode === 'combat' && (
        <div className="unit-card-hp-bar-block" data-testid="unit-card-hp-bar">
          <div className="unit-card-hp-track">
            <div
              className={`unit-card-hp-fill ${isCriticalHp ? 'critical' : ''}`.trim()}
              style={{ width: `${hpPercent}%` }}
            />
          </div>
          <span className="unit-card-hp-label font-mono">
            HP: {effectiveCurrentHp} / {effectiveMaxHp}
          </span>
        </div>
      )}

      {/* Unified 6-Column Derived Combat Stat Strip */}
      <div className="unit-card-stats-strip font-mono" data-testid="unit-card-stats-strip">
        {stats.map((stat) => {
          const delta =
            stat.baseValue !== undefined ? stat.value - stat.baseValue : 0;
          const toneClass =
            delta > 0 ? 'stat-buffed' : delta < 0 ? 'stat-debuffed' : '';
          return (
            <div
              key={stat.key}
              className="unit-card-stat-cell"
              title={
                delta !== 0
                  ? `${stat.title} (Base ${stat.baseValue}, ${delta > 0 ? `+${delta}` : delta})`
                  : stat.title
              }
              data-testid={`unit-stat-${stat.key}`}
            >
              <span className="unit-card-stat-label">{stat.label}</span>
              <span className={`unit-card-stat-val ${toneClass}`.trim()}>
                {stat.value}
              </span>
            </div>
          );
        })}
      </div>

      {/* Passives Row */}
      {passives.length > 0 && (
        <div className="unit-card-passives-row hud-passives-row">
          <span className="passives-row-label">PASSIVES:</span>
          {passives.map((entry) => (
            <PassiveBadgeItem
              key={entry.passive.id}
              passive={entry.passive}
              isReady={entry.isReady}
              counterText={entry.counterText}
              readyTag={entry.readyTag}
              testId={entry.testId}
            />
          ))}
        </div>
      )}

      {/* Combat Active Conditions & Modifiers */}
      {statusBadges}

      {/* Optional Callout Banner (e.g., Ascension Ready) */}
      {banner}

      {/* Optional Footer Actions (e.g., Camp Dais Actions) */}
      {footer}
    </div>
  );
}
