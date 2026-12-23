import { Unit } from '../types/unit';
import { LEVEL_XP_THRESHOLDS } from '../config/balance';
import { MAX_LEVEL } from '../progression/pyramid';

/**
 * Base threat point value assigned to a Level-0 Novice recruit.
 */
export const BASE_RECRUIT_THREAT = 10;

/**
 * Additional threat points scaled per character level.
 */
export const THREAT_PER_LEVEL = 15;

/**
 * Stage multiplier increment (10% increase per stage beyond Stage 1).
 */
export const STAGE_THREAT_SCALING_RATE = 0.1;

/**
 * Canonical Vanguard deployment point budgets by campaign stage.
 * Novice = 10 pts, Tier 1 = 25 pts, Tier 2 = 40 pts, Tier 3 = 55 pts, Tier 4 = 70 pts.
 */
export const STAGE_DEPLOYMENT_BUDGETS: Readonly<Record<number, number>> = {
  1: 40,
  2: 80,
  3: 120,
  4: 160,
  5: 200
};

/**
 * Returns the maximum deployment threat points allowed for the player's active vanguard for a given stage.
 */
export function getStageDeploymentBudget(stage: number): number {
  const safeStage = Math.max(1, stage);
  if (safeStage in STAGE_DEPLOYMENT_BUDGETS) {
    return STAGE_DEPLOYMENT_BUDGETS[safeStage];
  }
  return 200 + (safeStage - 5) * 20;
}

/**
 * Smooth proportional hostile bonus threat added to the stage deployment budget:
 * - Stage 1: +5 pts (Opening captain trial, 45 pts = 1 T1 + 2 Novices)
 * - Stage 2–10: 15% of stage deployment budget (rounded to 5-pt steps), softening early Novice cliffs
 * - Stage 11–25+: linear ramp from 15% up to 25% of stage deployment budget (rounded to 5-pt steps),
 *   counterbalancing late-game Wayfarer Attunements and Astral Augment Shards.
 */
export function getStageHostileBonusThreat(stage: number): number {
  const safeStage = Math.max(1, Math.floor(stage));
  if (safeStage === 1) return 5;
  const budget = getStageDeploymentBudget(safeStage);
  const lateRamp = Math.min(1, Math.max(0, (safeStage - 10) / 15));
  const bonusRate = 0.15 + 0.10 * lateRamp;
  return Math.round((budget * bonusRate) / 5) * 5;
}


/**
 * Evaluates whether a unit qualifies for a single-step level ascension based on accumulated XP.
 */
export function computeProjectedLevel(unit: Unit): number {
  const currentLevel = unit.progression.currentLevel;
  if (currentLevel >= MAX_LEVEL) {
    return currentLevel;
  }
  const threshold = LEVEL_XP_THRESHOLDS[currentLevel] ?? 5;
  const xp = unit.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
  const canAscend =
    xp.fighter >= threshold || xp.rogue >= threshold || xp.mage >= threshold;
  return canAscend ? currentLevel + 1 : currentLevel;
}

/**
 * Computes unit threat cost for a given progression level (Novice 0 = 10, Tier k = 10 + 15*k).
 */
export function getThreatCostForLevel(level: number): number {
  if (level <= 0) {
    return BASE_RECRUIT_THREAT;
  }
  return BASE_RECRUIT_THREAT + level * THREAT_PER_LEVEL;
}

/**
 * Computes an individual unit's threat value including pre-ascension projection (+1 level if threshold met).
 */
export function computeProjectedUnitThreat(unit: Unit): number {
  return getThreatCostForLevel(computeProjectedLevel(unit));
}

/**
 * Computes the aggregate threat rating for a squad using pre-ascension projected levels.
 */
export function computeProjectedSquadThreat(squad: readonly Unit[]): number {
  return squad.reduce((total, unit) => total + computeProjectedUnitThreat(unit), 0);
}

/**
 * Computes an individual unit's threat value based on their level and progression.
 */
export function computeUnitThreat(unit: Unit): number {
  const level = unit.progression.currentLevel;
  if (level <= 0) {
    return BASE_RECRUIT_THREAT;
  }
  return BASE_RECRUIT_THREAT + level * THREAT_PER_LEVEL;
}

/**
 * Computes the aggregate threat rating for an active player combat squad.
 */
export function computeSquadThreat(squad: readonly Unit[]): number {
  return squad.reduce((total, unit) => total + computeUnitThreat(unit), 0);
}

/**
 * Computes the target encounter threat budget calibrated to squad strength and stage index.
 */
export function computeStageThreatBudget(squadThreat: number, stage: number): number {
  const safeStage = Math.max(1, stage);
  const multiplier = 1.0 + (safeStage - 1) * STAGE_THREAT_SCALING_RATE;
  return Math.round(squadThreat * multiplier);
}

