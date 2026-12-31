import { Ability } from '../types/ability';
import { CombatUnit } from './types';
import { hasTelemetryMark } from './conditions';

export interface EffectiveRangeInput {
  readonly ability: Ability;
  readonly actorCu?: CombatUnit;
  readonly actorElevation: number;
  readonly targetElevation: number;
  readonly targetCu?: CombatUnit;
}

export interface EffectiveRangeResult {
  readonly effectiveRange: number;
  readonly elevationDelta: number;
  readonly elevationVantageRange?: number;
  readonly telemetryRangeBonus: number;
  readonly isBlinded: boolean;
}

/**
 * Pure single-source calculator for an ability's effective hex range,
 * factoring ranged high-ground vantage (+1 per elevation delta),
 * TELEMETRY target marks (+2), and BLINDED range capping (max 1).
 */
export function computeEffectiveRange(input: EffectiveRangeInput): EffectiveRangeResult {
  const { ability, actorCu, actorElevation, targetElevation, targetCu } = input;
  const elevationDelta = actorElevation - targetElevation;
  const isWalkableStep = Boolean(ability.effects?.some((e) => e.type === 'WALKABLE_STEP'));
  const isRanged = ability.range >= 2 && !isWalkableStep;
  const isBlinded = Boolean(actorCu?.activeConditions?.some((c) => c.type === 'BLINDED'));
  const elevationVantageRange = isRanged && elevationDelta > 0 ? elevationDelta : undefined;
  const telemetryRangeBonus = isRanged && hasTelemetryMark(targetCu, actorCu) ? 2 : 0;
  const rawEffectiveRange = isRanged
    ? ability.range + Math.max(0, elevationDelta) + telemetryRangeBonus
    : ability.range;
  const effectiveRange = isBlinded ? Math.min(rawEffectiveRange, 1) : rawEffectiveRange;

  return {
    effectiveRange,
    elevationDelta,
    elevationVantageRange,
    telemetryRangeBonus,
    isBlinded
  };
}
