import { CLASSES_BY_ID } from '../../data/classes';
import { createRng, shuffle } from '../prng';
import {
  MAX_RIVALS_PER_TRIANGLE,
  PyramidBoardState,
  RivalRoundIntent,
  getReachableTriangles,
  getTileOwner,
  getTileStarRank
} from './pyramidBoard';
import {
  DISCIPLINE_TO_XP_KEY,
  RivalCompany,
  RivalRosterStyle
} from './rivalCompany';

export interface RivalIntentOptions {
  /**
   * Optional tuning offset applied to triangles already targeted by 1 other rival.
   * Defaults to 0 (neutral emergent scoring): positive values encourage clashes,
   * negative values encourage spreading out.
   */
  readonly clashBias?: number;
  /** Softmax sampling temperature controlling selection variance (default 1.2). */
  readonly temperature?: number;
}

export const DEFAULT_CLASH_BIAS = 0;
export const DEFAULT_INTENT_TEMPERATURE = 1.2;

const TIER_DEPTH_WEIGHT: Readonly<Record<RivalRosterStyle, number>> = Object.freeze({
  TALL: 0.65,
  BALANCED: 0.45,
  WIDE: 0.25
});

const DORMANT_BONUS: Readonly<Record<RivalRosterStyle, number>> = Object.freeze({
  TALL: 0.5,
  BALANCED: 0.9,
  WIDE: 1.4
});

/**
 * Deterministically derives a positive 32-bit PRNG seed for per-round Rival Intent planning.
 */
export function deriveRivalIntentSeed(campaignSeed: number, stage: number): number {
  let hash = 0x811c9dc5;
  const inputs = [
    0x52495641, // 'RIVA' domain separation salt
    Math.trunc(campaignSeed) >>> 0,
    Math.trunc(stage) >>> 0
  ];

  for (const val of inputs) {
    hash ^= val;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;

  const positive = hash >>> 0;
  return positive === 0 ? 1 : positive;
}

/**
 * Computes the strategic utility score of an eligible open Living Pyramid triangle
 * for a given Rival Company based on discipline lean, tier depth, current Star Rank /
 * flip / 3★-lock opportunity, roster style, and optional clash bias.
 */
export function scoreRivalTriangleCandidate(
  board: PyramidBoardState,
  rival: RivalCompany,
  triangleId: string,
  existingIntentCount: number,
  clashBias = DEFAULT_CLASH_BIAS
): number {
  const cls = CLASSES_BY_ID[triangleId];
  if (!cls) {
    return -Infinity;
  }

  const { rosterStyle, disciplineLean } = rival.personality;
  const leanKey = DISCIPLINE_TO_XP_KEY[disciplineLean];
  const leanRatio = cls.totalPoints > 0 ? cls.requirements[leanKey] / cls.totalPoints : 0;
  const disciplineScore = 3.0 * leanRatio;

  const depthScore = cls.totalPoints * TIER_DEPTH_WEIGHT[rosterStyle];

  const tile = board.tiles[triangleId] ?? { claims: [] };
  const starRank = getTileStarRank(tile);
  const ownerId = getTileOwner(tile);

  // Measure active squad maturity so Novice-heavy early squads avoid suiciding
  // into +15% (2★) and +30% (3★) Guardians before promoting real classes.
  const activeSet = new Set(rival.activeSquadIds);
  const activeUnits = rival.roster.filter((u) => activeSet.has(u.id));
  const avgActiveLevel =
    activeUnits.length > 0
      ? activeUnits.reduce((sum, u) => sum + u.progression.currentLevel, 0) / activeUnits.length
      : 0;

  // Each net loss below .500 pushes a struggling rival toward safer 1★ recovery bouts
  // and away from +15% (2★) / +30% (3★) Guardians until it climbs back toward .500.
  const lossDeficit = Math.min(5, Math.max(0, rival.record.defeats - rival.record.victories));

  let starScore = 0;
  if (starRank === 0) {
    starScore = DORMANT_BONUS[rosterStyle] + 0.6 * lossDeficit;
  } else if (starRank === 1) {
    const base = ownerId === rival.id ? 0.8 : 1.2;
    const adjusted = avgActiveLevel < 1 ? base * 0.5 - 0.5 : base;
    starScore = adjusted - 0.25 * lossDeficit;
  } else if (starRank === 2) {
    const base =
      ownerId === rival.id ? (rosterStyle === 'TALL' ? 2.2 : 1.8) : 2.0;
    const readiness = Math.min(1, avgActiveLevel / 2);
    starScore = base * readiness - (1 - readiness) * 1.5 - 0.5 * lossDeficit;
  }

  const clashScore = existingIntentCount === 1 ? clashBias : 0;

  return disciplineScore + depthScore + starScore + clashScore;
}

/**
 * Deterministically plans one open, reachable Living Pyramid target (or `null` if none
 * remain eligible) for each Rival Company at round start.
 *
 * Enforces a strict 1v1 lockout cap (`MAX_RIVALS_PER_TRIANGLE = 2`) so no 3rd rival
 * piles onto an already-contested triangle.
 */
export function planRivalRoundIntents(
  board: PyramidBoardState,
  rivalCompanies: readonly RivalCompany[],
  stage: number,
  seed: number,
  options?: RivalIntentOptions
): readonly RivalRoundIntent[] {
  if (rivalCompanies.length === 0) {
    return [];
  }

  const clashBias = options?.clashBias ?? DEFAULT_CLASH_BIAS;
  const temperature = Math.max(0.05, options?.temperature ?? DEFAULT_INTENT_TEMPERATURE);
  const rng = createRng(deriveRivalIntentSeed(seed, stage));

  const planningOrder = shuffle(rivalCompanies, rng);
  const targetCounts = new Map<string, number>();
  const chosenByRivalId = new Map<string, string | null>();

  for (const rival of planningOrder) {
    const reachable = getReachableTriangles(board, rival.roster, rival.id);
    const eligible = reachable.filter(
      (id) => (targetCounts.get(id) ?? 0) < MAX_RIVALS_PER_TRIANGLE
    );

    if (eligible.length === 0) {
      chosenByRivalId.set(rival.id, null);
      continue;
    }

    const scored = eligible.map((triangleId) => ({
      triangleId,
      score: scoreRivalTriangleCandidate(
        board,
        rival,
        triangleId,
        targetCounts.get(triangleId) ?? 0,
        clashBias
      )
    }));

    let maxScore = -Infinity;
    for (const entry of scored) {
      if (entry.score > maxScore) {
        maxScore = entry.score;
      }
    }

    let totalWeight = 0;
    const weights = scored.map((entry) => {
      const w = Math.exp((entry.score - maxScore) / temperature);
      totalWeight += w;
      return w;
    });

    let roll = rng() * totalWeight;
    let selectedId = scored[scored.length - 1].triangleId;
    for (let i = 0; i < scored.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        selectedId = scored[i].triangleId;
        break;
      }
    }

    chosenByRivalId.set(rival.id, selectedId);
    targetCounts.set(selectedId, (targetCounts.get(selectedId) ?? 0) + 1);
  }

  return rivalCompanies.map((rival) => ({
    rivalId: rival.id,
    triangleId: chosenByRivalId.get(rival.id) ?? null
  }));
}
