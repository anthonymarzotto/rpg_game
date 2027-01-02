import React from 'react';
import { ConditionTooltipInfo } from './conditionBadges';
import { PortalTooltip } from './PortalTooltip';

export interface PortalConditionTooltipProps {
  readonly tooltips: readonly ConditionTooltipInfo[];
  /** Optional external anchor ref (e.g. SVG <g> standee bubble). When omitted, binds to parentElement. */
  readonly targetRef?: React.RefObject<Element | null>;
  /** Preferred horizontal alignment relative to anchor. */
  readonly align?: 'left' | 'center';
}

export function ConditionTooltipContent({
  tooltip
}: {
  readonly tooltip: ConditionTooltipInfo;
}) {
  return (
    <span className="condition-rich-tooltip" role="tooltip">
      <span className="rich-tooltip-header">
        <span className="rich-tooltip-title">
          {tooltip.icon} {tooltip.name}
        </span>
        <span className="rich-tooltip-duration">{tooltip.durationText}</span>
      </span>
      {tooltip.sourceName && (
        <span className="rich-tooltip-source">{tooltip.sourceName}</span>
      )}
      {tooltip.detailText && (
        <span className="rich-tooltip-detail">
          {tooltip.detailLabel && (
            <strong className="rich-tooltip-detail-label">{tooltip.detailLabel}:</strong>
          )}{' '}
          <span className="rich-tooltip-detail-value">{tooltip.detailText}</span>
        </span>
      )}
      <span className="rich-tooltip-rule">{tooltip.ruleText}</span>
    </span>
  );
}

/**
 * Renders one or more ConditionTooltipInfo cards via the shared PortalTooltip
 * so Trial status pill tooltips escape HUD and SVG stacking contexts above the Initiative Ribbon.
 */
export const PortalConditionTooltip: React.FC<PortalConditionTooltipProps> = ({
  tooltips,
  targetRef,
  align = 'left'
}) => {
  if (tooltips.length === 0) {
    return null;
  }

  return (
    <PortalTooltip
      targetRef={targetRef}
      placement="auto-top"
      align={align}
      estimatedWidth={270}
      estimatedHeight={Math.min(320, tooltips.length * 105 + 16)}
      anchorClassName="condition-tooltip-anchor"
      portalClassName="condition-tooltip-portal"
      testId="condition-tooltip-portal"
      bareSsrChildren
    >
      {tooltips.map((tooltip, idx) => (
        <ConditionTooltipContent key={idx} tooltip={tooltip} />
      ))}
    </PortalTooltip>
  );
};
