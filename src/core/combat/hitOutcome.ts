import { HitOutcome } from './types';
import { COMBAT_RESOLUTION_CONFIG } from '../config/balance';

/**
 * Pure single-source hit-outcome classifier shared across attack roll resolution
 * and secondary AoE / refraction / distributive roll checks.
 */
export function classifyHitOutcome(
  d20: number,
  totalScore: number,
  targetDefense: number,
  naturalCritThreshold = 20
): HitOutcome {
  if (d20 >= naturalCritThreshold) {
    return 'CRITICAL_HIT';
  }
  if (d20 === 1 || totalScore < targetDefense - COMBAT_RESOLUTION_CONFIG.grazeMargin) {
    return 'MISS';
  }
  if (totalScore >= targetDefense) {
    return 'SOLID_HIT';
  }
  return 'GRAZE';
}

/**
 * Classifies a secondary contested target (AoE splash, cone breath, refraction, or distributive burst)
 * against the unified spellcast/attack total score using the shared graze margin.
 */
export function classifySecondaryHitOutcome(
  totalScore: number,
  targetDefense: number
): HitOutcome {
  if (totalScore >= targetDefense) {
    return 'SOLID_HIT';
  }
  if (totalScore >= targetDefense - COMBAT_RESOLUTION_CONFIG.grazeMargin) {
    return 'GRAZE';
  }
  return 'MISS';
}
