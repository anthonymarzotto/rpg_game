import {
  ConditionTooltipInfo,
  FormattedConditionBadge,
  FormattedModifierBadge
} from './conditionBadges';
import { PortalConditionTooltip } from './PortalConditionTooltip';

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
      <span className="rich-tooltip-rule">{tooltip.ruleText}</span>
    </span>
  );
}

export function ConditionBadgeItem({
  badge,
  testId
}: {
  readonly badge: FormattedConditionBadge | FormattedModifierBadge;
  readonly testId?: string;
}) {
  const className = 'className' in badge ? badge.className : '';
  const isDebuff = badge.isDebuff;
  return (
    <span
      className={`mod-badge ${className} ${isDebuff ? 'debuff' : 'buff'}`}
      data-testid={testId}
    >
      <span className="mod-badge-text">{badge.text}</span>
      <PortalConditionTooltip tooltips={[badge.tooltip]} align="left" />
    </span>
  );
}
