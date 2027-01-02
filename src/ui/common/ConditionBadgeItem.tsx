import {
  FormattedConditionBadge,
  FormattedModifierBadge
} from './conditionBadges';
import {
  ConditionTooltipContent,
  PortalConditionTooltip
} from './PortalConditionTooltip';

export { ConditionTooltipContent };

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
