import React from 'react';
import { PortalTooltip } from '../common/PortalTooltip';

export interface EffectTooltipRow {
  readonly label: string;
  readonly value: string;
  readonly tone?: 'positive' | 'negative' | 'neutral';
}

export interface EffectBadgeTooltipProps {
  readonly title: string;
  readonly badge?: string;
  readonly badgeClassName?: string;
  readonly rows: readonly EffectTooltipRow[];
  readonly summary?: string;
  readonly placement?: 'left' | 'top';
  readonly className?: string;
}

export const EffectBadgeTooltip: React.FC<EffectBadgeTooltipProps> = ({
  title,
  badge,
  badgeClassName,
  rows,
  summary,
  placement = 'left',
  className = ''
}) => {
  if (rows.length === 0 && !summary) {
    return null;
  }

  return (
    <PortalTooltip
      placement={placement}
      estimatedWidth={296}
      anchorClassName="effect-badge-tooltip-anchor"
      portalClassName={`attack-roll-tooltip effect-badge-tooltip ${className}`.trim()}
      role="tooltip"
      testId="effect-badge-tooltip"
    >
      <span className="rich-tooltip-header">
        <span className="rich-tooltip-title">{title}</span>
        {badge && (
          <span className={badgeClassName ? `rich-tooltip-outcome ${badgeClassName}` : 'rich-tooltip-net'}>
            {badge}
          </span>
        )}
      </span>

      {rows.length > 0 && (
        <span className="attack-roll-components">
          {rows.map((row, idx) => (
            <span key={idx} className="attack-roll-component-row">
              <span className="comp-label">{row.label}</span>
              <span
                className={`comp-val ${
                  row.tone === 'positive' ? 'pos' : row.tone === 'negative' ? 'neg' : ''
                }`}
              >
                {row.value}
              </span>
            </span>
          ))}
        </span>
      )}

      {summary && <span className="attack-roll-formula-summary">{summary}</span>}
    </PortalTooltip>
  );
};
