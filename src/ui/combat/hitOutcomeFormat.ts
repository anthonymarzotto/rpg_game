export interface FormattedHitOutcome {
  readonly label: 'Critical Hit' | 'Solid Hit' | 'Graze' | 'Miss';
  readonly icon: string;
  readonly chipClass:
    | 'roll-outcome-crit'
    | 'roll-outcome-hit'
    | 'roll-outcome-graze'
    | 'roll-outcome-miss';
  readonly badgeClass: 'outcome-crit' | 'outcome-hit' | 'outcome-graze' | 'outcome-miss';
}

/**
 * Normalizes engine HitOutcome enum values (e.g. SOLID_HIT, CRITICAL_HIT, GRAZE, MISS)
 * into human-readable display labels, compact roll-chip icons, and semantic CSS classes.
 */
export function formatHitOutcome(hitOutcome?: string): FormattedHitOutcome {
  const normalized = (hitOutcome ?? '').toUpperCase();
  if (normalized.includes('CRIT')) {
    return {
      label: 'Critical Hit',
      icon: '★',
      chipClass: 'roll-outcome-crit',
      badgeClass: 'outcome-crit'
    };
  }
  if (normalized.includes('GRAZE')) {
    return {
      label: 'Graze',
      icon: '≈',
      chipClass: 'roll-outcome-graze',
      badgeClass: 'outcome-graze'
    };
  }
  if (normalized.includes('MISS')) {
    return {
      label: 'Miss',
      icon: '✕',
      chipClass: 'roll-outcome-miss',
      badgeClass: 'outcome-miss'
    };
  }
  return {
    label: 'Solid Hit',
    icon: '✓',
    chipClass: 'roll-outcome-hit',
    badgeClass: 'outcome-hit'
  };
}
