import React from 'react';
import { AttackModifierComponent } from '../../core/combat/types';
import { formatHitOutcome } from './hitOutcomeFormat';
import { PortalTooltip } from '../common/PortalTooltip';

export interface AttackRollTooltipProps {
  readonly breakdown?: readonly AttackModifierComponent[];
  readonly d20?: number | string;
  readonly netModifier?: number;
  readonly totalScore?: number;
  readonly targetDefense?: number;
  readonly defenseType?: string;
  readonly hitOutcome?: string;
  readonly placement?: 'left' | 'top';
  readonly className?: string;
}

export const AttackRollTooltip: React.FC<AttackRollTooltipProps> = ({
  breakdown,
  d20,
  netModifier,
  totalScore,
  targetDefense,
  defenseType,
  hitOutcome,
  placement = 'left',
  className = ''
}) => {
  if (!breakdown || breakdown.length === 0) {
    return null;
  }

  const calculatedNet =
    netModifier !== undefined
      ? netModifier
      : breakdown.reduce((sum, item) => sum + item.value, 0);

  const netFormatted = calculatedNet >= 0 ? `+${calculatedNet}` : `${calculatedNet}`;
  const formattedOutcome = hitOutcome ? formatHitOutcome(hitOutcome) : null;

  return (
    <PortalTooltip
      placement={placement}
      estimatedWidth={260}
      anchorClassName="attack-roll-tooltip-anchor"
      portalClassName={`attack-roll-tooltip ${className}`.trim()}
      role="tooltip"
      testId="attack-roll-tooltip"
    >
      <span className="rich-tooltip-header">
        <span className="rich-tooltip-title">🎲 Attack Roll Formula</span>
        {formattedOutcome ? (
          <span className={`rich-tooltip-outcome ${formattedOutcome.badgeClass}`}>
            {formattedOutcome.label}
          </span>
        ) : (
          <span className="rich-tooltip-net">Net: {netFormatted}</span>
        )}
      </span>

      <span className="attack-roll-components">
        {breakdown.map((comp, idx) => (
          <span
            key={idx}
            className={`attack-roll-component-row comp-${comp.source.toLowerCase()}`}
            data-testid={`attack-mod-component-${comp.source.toLowerCase()}`}
          >
            <span className="comp-label">{comp.label}</span>
            <span className={`comp-val ${comp.value >= 0 ? 'pos' : 'neg'}`}>
              {comp.value >= 0 ? `+${comp.value}` : `${comp.value}`}
            </span>
          </span>
        ))}
      </span>

      {d20 !== undefined && (
        <span className="attack-roll-formula-summary">
          d20 ({d20}) {netFormatted} = {totalScore ?? ''}
          {targetDefense !== undefined
            ? ` vs DC ${targetDefense}${defenseType ? ` (${defenseType})` : ''}`
            : ''}
        </span>
      )}
    </PortalTooltip>
  );
};
