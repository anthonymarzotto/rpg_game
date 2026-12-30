import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type PortalTooltipPlacement = 'left' | 'top' | 'auto-top';

export interface PortalTooltipPosition {
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly left?: number;
  readonly centerHorizontally?: boolean;
}

export interface PortalTooltipProps {
  /** Tooltip body rendered inside the floating portal (or inline in non-browser SSR). */
  readonly children: React.ReactNode;
  /** Optional external trigger element ref (e.g. SVG standee). Defaults to parentElement. */
  readonly targetRef?: React.RefObject<Element | null>;
  /** Positioning mode: 'left' (log chips), 'top' (centered above), or 'auto-top' (above or flip below). */
  readonly placement?: PortalTooltipPlacement;
  /** Horizontal alignment for 'auto-top' placement. */
  readonly align?: 'left' | 'center';
  /** Optional container selector for horizontal clamping in 'top' mode (e.g. '.combat-log-container'). */
  readonly clampContainerSelector?: string;
  /** Estimated width/height for viewport edge clamping. */
  readonly estimatedWidth?: number;
  readonly estimatedHeight?: number;
  /** Class applied to the inline anchor wrapper span. */
  readonly anchorClassName?: string;
  /** Class applied to the floating portal wrapper span (if not using custom renderContent). */
  readonly portalClassName?: string;
  /** Role attribute on the floating/inline container. */
  readonly role?: string;
  /** data-testid applied to the tooltip container. */
  readonly testId?: string;
  /** When true, wraps children directly without an outer portal span in SSR (for PortalConditionTooltip). */
  readonly bareSsrChildren?: boolean;
}

function computeTooltipPosition(
  triggerEl: Element,
  placement: PortalTooltipPlacement,
  align: 'left' | 'center',
  estimatedWidth: number,
  estimatedHeight: number,
  clampContainerSelector?: string
): PortalTooltipPosition {
  const rect = triggerEl.getBoundingClientRect();

  if (placement === 'left') {
    if (rect.left > estimatedWidth) {
      const right = window.innerWidth - rect.left + 12;
      const top = Math.max(
        12,
        Math.min(window.innerHeight - 240, rect.top + rect.height / 2 - 54)
      );
      return { top, right, centerHorizontally: false };
    }
    const left = Math.max(12, Math.min(window.innerWidth - estimatedWidth, rect.left));
    const top = Math.max(12, Math.min(window.innerHeight - 220, rect.bottom + 8));
    return { top, left, centerHorizontally: false };
  }

  if (placement === 'top') {
    const container = clampContainerSelector
      ? triggerEl.closest(clampContainerSelector)
      : null;
    const containerRect = container?.getBoundingClientRect();
    const halfWidth = Math.round(estimatedWidth / 2);
    const minLeft = containerRect ? containerRect.left + halfWidth : halfWidth;
    const maxLeft = containerRect
      ? Math.max(minLeft, containerRect.right - halfWidth)
      : window.innerWidth - halfWidth;
    const left = Math.max(minLeft, Math.min(maxLeft, rect.left + rect.width / 2));

    if (clampContainerSelector && rect.top < 160) {
      return { top: rect.bottom + 8, left, centerHorizontally: true };
    }
    const bottom = Math.max(12, window.innerHeight - rect.top + 10);
    return { bottom, left, centerHorizontally: true };
  }

  // 'auto-top' placement (used by condition/modifier badges & SVG standees)
  const centered = align === 'center';
  const rawLeft = centered ? rect.left + rect.width / 2 : rect.left;
  const minLeft = centered ? estimatedWidth / 2 + 12 : 12;
  const maxLeft = centered
    ? Math.max(minLeft, window.innerWidth - estimatedWidth / 2 - 12)
    : Math.max(12, window.innerWidth - estimatedWidth - 12);
  const left = Math.max(minLeft, Math.min(maxLeft, rawLeft));

  if (rect.top > estimatedHeight + 16) {
    const bottom = window.innerHeight - rect.top + 8;
    return { bottom, left, centerHorizontally: centered };
  }
  const top = Math.min(window.innerHeight - 100, rect.bottom + 8);
  return { top, left, centerHorizontally: centered };
}

/**
 * Shared viewport-clamped document.body portal tooltip primitive.
 * Escapes overflow-hidden panels and SVG stacking contexts at `var(--z-tooltip)`,
 * while rendering deterministically inline during non-browser SSR test snapshots.
 */
export const PortalTooltip: React.FC<PortalTooltipProps> = ({
  children,
  targetRef,
  placement = 'left',
  align = 'left',
  clampContainerSelector,
  estimatedWidth = 260,
  estimatedHeight = 160,
  anchorClassName = 'portal-tooltip-anchor',
  portalClassName = '',
  role,
  testId,
  bareSsrChildren = false
}) => {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [pos, setPos] = useState<PortalTooltipPosition | null>(null);

  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

  useEffect(() => {
    if (!isBrowser) return;

    const triggerEl = targetRef?.current ?? anchorRef.current?.parentElement;
    if (!triggerEl) return;

    const handleMouseEnter = () => {
      setPos(
        computeTooltipPosition(
          triggerEl,
          placement,
          align,
          estimatedWidth,
          estimatedHeight,
          clampContainerSelector
        )
      );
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
  }, [
    isBrowser,
    targetRef,
    placement,
    align,
    estimatedWidth,
    estimatedHeight,
    clampContainerSelector
  ]);

  if (!isBrowser) {
    if (targetRef) {
      return null;
    }
    if (bareSsrChildren) {
      return <>{children}</>;
    }
    return (
      <span ref={anchorRef} className={anchorClassName}>
        <span className={portalClassName} role={role} data-testid={testId}>
          {children}
        </span>
      </span>
    );
  }

  const portalNode =
    isHovered && pos && typeof document !== 'undefined' && document.body
      ? createPortal(
          <span
            className={`${portalClassName} portal-floating`.trim()}
            role={role}
            data-testid={testId}
            style={{
              position: 'fixed',
              top: pos.top !== undefined ? `${pos.top}px` : undefined,
              right: pos.right !== undefined ? `${pos.right}px` : undefined,
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
              left: pos.left !== undefined ? `${pos.left}px` : undefined,
              transform: pos.centerHorizontally ? 'translateX(-50%)' : undefined,
              zIndex: 'var(--z-tooltip)',
              pointerEvents: 'none'
            }}
          >
            {children}
          </span>,
          document.body
        )
      : null;

  if (targetRef) {
    return portalNode;
  }

  return (
    <span ref={anchorRef} className={anchorClassName} style={{ display: 'contents' }}>
      {portalNode}
    </span>
  );
};
