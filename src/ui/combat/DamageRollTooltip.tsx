import React from 'react';
import { DamageBreakdownComponent } from '../../core/combat/types';
import { PortalTooltip } from '../common/PortalTooltip';

export interface DamageRollTooltipProps {
  readonly breakdown?: readonly DamageBreakdownComponent[];
  readonly totalDamage?: number | string;
  readonly formulaSummary?: string;
  readonly placement?: 'left' | 'top';
  readonly className?: string;
}

export function formatDamageBreakdown(breakdown?: string): string {
  if (!breakdown) return '';
  return breakdown
    .replace(/\s*[+-]\s*0\s+(?:Armor|Ward)\b/gi, '')
    .replace(/(\]|\))\s*[+-]\s*0\b/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const DamageRollTooltip: React.FC<DamageRollTooltipProps> = ({
  breakdown,
  totalDamage,
  formulaSummary,
  placement = 'top',
  className = ''
}) => {
  const visibleBreakdown =
    breakdown?.filter((comp) => comp.value !== 0 || Boolean(comp.displayValue)) ?? [];

  if (visibleBreakdown.length === 0) {
    return null;
  }

  const cleanedFormula = formatDamageBreakdown(formulaSummary);

  return (
    <PortalTooltip
      placement={placement}
      clampContainerSelector=".combat-log-container"
      estimatedWidth={250}
      anchorClassName="damage-roll-tooltip-anchor"
      portalClassName={`attack-roll-tooltip damage-roll-tooltip ${className}`.trim()}
      role="tooltip"
      testId="damage-roll-tooltip"
    >
      <span className="rich-tooltip-header">
        <span className="rich-tooltip-title">💥 Damage Breakdown</span>
        {totalDamage !== undefined && (
          <span className="rich-tooltip-net damage-net">{totalDamage} DMG</span>
        )}
      </span>

      <span className="attack-roll-components damage-roll-components">
        {visibleBreakdown.map((comp, idx) => {
          const isDice = comp.source === 'DICE' || comp.source === 'BONUS_DICE' || comp.source === 'CRIT_MAX';
          const formattedVal = comp.displayValue
            ? `${comp.displayValue} (${comp.value >= 0 ? `+${comp.value}` : `${comp.value}`})`
            : isDice
            ? `${comp.value}`
            : comp.value >= 0
            ? `+${comp.value}`
            : `${comp.value}`;

          return (
            <span
              key={idx}
              className={`attack-roll-component-row comp-${comp.source.toLowerCase()}`}
              data-testid={`damage-mod-component-${comp.source.toLowerCase()}`}
            >
              <span className="comp-label">{comp.label}</span>
              <span
                className={`comp-val ${
                  comp.source === 'MITIGATION' || comp.value < 0
                    ? 'neg'
                    : comp.source === 'CRIT_MAX'
                    ? 'crit'
                    : 'pos'
                }`}
              >
                {formattedVal}
              </span>
            </span>
          );
        })}
      </span>

      {cleanedFormula && (
        <span className="attack-roll-formula-summary damage-formula-summary">
          {cleanedFormula}
        </span>
      )}
    </PortalTooltip>
  );
};

