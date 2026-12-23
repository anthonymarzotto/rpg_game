import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ConditionTooltipInfo } from './conditionBadges';

export interface PortalConditionTooltipProps {
  readonly tooltips: readonly ConditionTooltipInfo[];
  /** Optional external anchor ref (e.g. SVG <g> standee bubble). When omitted, binds to parentElement. */
  readonly targetRef?: React.RefObject<Element | null>;
  /** Preferred horizontal alignment relative to anchor. */
  readonly align?: 'left' | 'center';
}

/**
 * Renders one or more ConditionTooltipInfo cards via a document.body portal at z-index 9999
 * so Trial status pill tooltips escape HUD and SVG stacking contexts above the Initiative Ribbon.
 * In non-browser (SSR/Vitest static markup) environments, renders inline for deterministic assertions.
 */
export const PortalConditionTooltip: React.FC<PortalConditionTooltipProps> = ({
  tooltips,
  targetRef,
  align = 'left'
}) => {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [pos, setPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    centered: boolean;
  } | null>(null);

  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

  useEffect(() => {
    if (!isBrowser) return;

    const triggerEl = targetRef?.current ?? anchorRef.current?.parentElement;
    if (!triggerEl) return;

    const updatePosition = () => {
      const rect = triggerEl.getBoundingClientRect();
      const estimatedWidth = 270;
      const estimatedHeight = Math.min(320, tooltips.length * 105 + 16);

      const centered = align === 'center';
      const rawLeft = centered ? rect.left + rect.width / 2 : rect.left;
      const minLeft = centered ? estimatedWidth / 2 + 12 : 12;
      const maxLeft = centered
        ? Math.max(minLeft, window.innerWidth - estimatedWidth / 2 - 12)
        : Math.max(12, window.innerWidth - estimatedWidth - 12);
      const left = Math.max(minLeft, Math.min(maxLeft, rawLeft));

      // Prefer opening above the pill/standee; flip below if near the top viewport edge
      if (rect.top > estimatedHeight + 16) {
        const bottom = window.innerHeight - rect.top + 8;
        setPos({ bottom, left, centered });
      } else {
        const top = Math.min(window.innerHeight - 100, rect.bottom + 8);
        setPos({ top, left, centered });
      }
    };

    const handleMouseEnter = () => {
      updatePosition();
      setIsHovered(true);
    };

    const handleDismiss = () => {
      setIsHovered(false);
      setPos(null);
    };

    triggerEl.addEventListener('mouseenter', handleMouseEnter);
    triggerEl.addEventListener('mouseleave', handleDismiss);
    window.addEventListener('scroll', handleDismiss, true);
    window.addEventListener('resize', handleDismiss);

    return () => {
      triggerEl.removeEventListener('mouseenter', handleMouseEnter);
      triggerEl.removeEventListener('mouseleave', handleDismiss);
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('resize', handleDismiss);
    };
  }, [isBrowser, targetRef, align, tooltips.length]);

  if (tooltips.length === 0) {
    return null;
  }

  const cards = tooltips.map((tooltip, idx) => (
    <span key={idx} className="condition-rich-tooltip" role="tooltip">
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
  ));

  if (!isBrowser) {
    if (targetRef) {
      return null;
    }
    return <>{cards}</>;
  }

  const portalNode =
    isHovered && pos && typeof document !== 'undefined' && document.body
      ? createPortal(
          <span
            className="condition-tooltip-portal portal-floating"
            data-testid="condition-tooltip-portal"
            style={{
              position: 'fixed',
              top: pos.top !== undefined ? `${pos.top}px` : undefined,
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
              left: `${pos.left}px`,
              transform: pos.centered ? 'translateX(-50%)' : undefined,
              zIndex: 'var(--z-tooltip)',
              pointerEvents: 'none'
            }}
          >
            {cards}
          </span>,
          document.body
        )
      : null;

  if (targetRef) {
    return portalNode;
  }

  return (
    <span ref={anchorRef} className="condition-tooltip-anchor" style={{ display: 'contents' }}>
      {portalNode}
    </span>
  );
};
