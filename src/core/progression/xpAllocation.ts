import { Unit } from '../types/unit';
import { Archetype } from '../types/class';
import { InBattleXp } from '../combat/types';
import { LEVEL_XP_THRESHOLDS } from '../config/balance';
import { MAX_LEVEL } from './pyramid';

export interface LevelReadyStatus {
  readonly isReady: boolean;
  readonly qualifyingArchetypes: readonly Archetype[];
  readonly threshold: number;
  readonly isMaxLevel: boolean;
}

/**
 * Evaluates whether a hero currently has enough accumulated XP in any archetype to level up.
 */
export function checkHeroLevelReady(unit: Unit): LevelReadyStatus {
  const currentLevel = unit.progression.currentLevel;
  if (currentLevel >= MAX_LEVEL) {
    return {
      isReady: false,
      qualifyingArchetypes: [],
      threshold: 0,
      isMaxLevel: true
    };
  }

  const threshold = LEVEL_XP_THRESHOLDS[currentLevel] ?? 5;
  const xp = unit.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };

  const qualifying: Archetype[] = [];
  if (xp.fighter >= threshold) qualifying.push('FIGHTER');
  if (xp.rogue >= threshold) qualifying.push('ROGUE');
  if (xp.mage >= threshold) qualifying.push('MAGE');

  return {
    isReady: qualifying.length > 0,
    qualifyingArchetypes: qualifying,
    threshold,
    isMaxLevel: false
  };
}

/**
 * Deterministically distributes a retained post-battle XP pool across squad members,
 * prioritizing heroes closest to their next archetype level-up threshold.
 */
export function focusLevelUpPool(
  retainedPool: InBattleXp,
  squadUnits: readonly Unit[]
): Record<string, InBattleXp> {
  const allocations: Record<string, InBattleXp> = {};
  for (const unit of squadUnits) {
    allocations[unit.id] = { fighter: 0, rogue: 0, mage: 0 };
  }
  if (squadUnits.length === 0) return allocations;

  const archetypes: (keyof InBattleXp)[] = ['fighter', 'rogue', 'mage'];
  for (const arch of archetypes) {
    let remaining = retainedPool[arch] ?? 0;
    if (remaining <= 0) continue;

    const unitEntries = squadUnits.map((unit, index) => {
      const currentLevel = unit.progression?.currentLevel ?? 0;
      const isMaxLevel = currentLevel >= MAX_LEVEL;
      const threshold = LEVEL_XP_THRESHOLDS[currentLevel] ?? 5;
      const base = unit.progression?.accumulatedXp?.[arch] ?? 0;
      const needed = Math.max(0, threshold - base);
      return { id: unit.id, index, isMaxLevel, base, needed };
    });

    const thresholdCandidates = unitEntries
      .filter((entry) => !entry.isMaxLevel && entry.needed > 0)
      .sort((a, b) => {
        if (a.needed !== b.needed) return a.needed - b.needed;
        if (a.base !== b.base) return b.base - a.base;
        return a.index - b.index;
      });

    for (const candidate of thresholdCandidates) {
      if (remaining <= 0) break;
      const grant = Math.min(remaining, candidate.needed);
      allocations[candidate.id][arch] += grant;
      remaining -= grant;
    }

    if (remaining > 0) {
      const nonMaxFallback = unitEntries
        .filter((entry) => !entry.isMaxLevel)
        .sort((a, b) => {
          if (a.base !== b.base) return b.base - a.base;
          return a.index - b.index;
        })[0];
      const targetId = nonMaxFallback?.id ?? squadUnits[0].id;
      allocations[targetId][arch] += remaining;
    }
  }

  return allocations;
}
