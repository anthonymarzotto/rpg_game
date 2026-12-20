import { useCallback, useEffect, useState } from 'react';
import {
  ONBOARDING_HINTS_UPDATED_EVENT,
  OnboardingHintId,
  dismissHint,
  isHintDismissed
} from '../../core/storage/onboardingHints';
import { CosmicSprite } from './CosmicSprite';
import './SpriteHintBanner.css';

export interface SpriteHintBannerProps {
  readonly hintId: OnboardingHintId;
  readonly message: string;
  readonly guideEntryId: string;
  readonly guideLabel?: string;
  readonly onOpenGuide: (entryId: string) => void;
  readonly className?: string;
}

export function SpriteHintBanner({
  hintId,
  message,
  guideEntryId,
  guideLabel = 'Read Guide',
  onOpenGuide,
  className = ''
}: SpriteHintBannerProps) {
  const [dismissed, setDismissed] = useState<boolean>(() => isHintDismissed(hintId));

  useEffect(() => {
    setDismissed(isHintDismissed(hintId));
  }, [hintId]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return;
    }
    const sync = () => {
      setDismissed(isHintDismissed(hintId));
    };
    window.addEventListener(ONBOARDING_HINTS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(ONBOARDING_HINTS_UPDATED_EVENT, sync);
  }, [hintId]);

  const handleDismiss = useCallback(() => {
    dismissHint(hintId);
    setDismissed(true);
  }, [hintId]);

  if (dismissed) return null;

  return (
    <aside
      className={`sprite-hint-banner ${className}`.trim()}
      role="status"
      aria-live="polite"
      data-testid={`sprite-hint-${hintId}`}
    >
      <div className="sprite-hint-emblem">
        <CosmicSprite size="sm" testId={`sprite-hint-icon-${hintId}`} />
      </div>
      <p className="sprite-hint-message font-ui">{message}</p>
      <div className="sprite-hint-actions">
        <button
          type="button"
          className="sprite-hint-guide-btn font-ui"
          onClick={() => onOpenGuide(guideEntryId)}
          data-testid={`sprite-hint-guide-${hintId}`}
        >
          🧭 {guideLabel}
        </button>
        <button
          type="button"
          className="sprite-hint-dismiss-btn font-ui"
          onClick={handleDismiss}
          aria-label="Dismiss tip"
          data-testid={`sprite-hint-dismiss-${hintId}`}
        >
          Got it
        </button>
      </div>
    </aside>
  );
}
