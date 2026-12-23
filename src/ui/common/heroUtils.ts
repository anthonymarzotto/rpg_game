import { NOVICE_CLASS_ID } from '../../core/units/loadout';
import { Unit } from '../../core/types/unit';
import { PassiveTrait } from '../../core/types/passive';
import {
  checkHeroLevelReady,
  LevelReadyStatus
} from '../../core/progression/xpAllocation';
import { getClassPackage, getPassiveById, MOMENTUM } from '../../data/packages';
import { getClassDisplayName } from './classDisplay';

export type { LevelReadyStatus };
export { checkHeroLevelReady };

/**
 * Returns user-friendly archetype progress percentage.
 */
export function getArchetypeProgress(xp: number, threshold: number): number {
  if (threshold <= 0) return 0;
  return Math.min(100, Math.round((xp / threshold) * 100));
}

const ROMAN_NUMERALS: readonly string[] = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

/**
 * Computes a dynamic hero display title appending their Wayfarer rank
 * (e.g. 'Warrior • Wayfarer I' through 'Wayfarer VI') when off-node milestones are reached.
 */
export function getHeroDisplayTitle(unit: Unit): string {
  const className = getClassDisplayName(unit.loadout.activeClassId);
  const milestoneCount = unit.progression.offNodeMilestones?.length ?? 0;

  if (milestoneCount > 0) {
    const roman = ROMAN_NUMERALS[milestoneCount] ?? `${milestoneCount}`;
    return `${className} • Wayfarer ${roman}`;
  }

  return className;
}

/**
 * Resolves a unit's equipped innate + wildcard passives safely for Camp UI display
 * (Staging Dais HeroCard and Hero Progression Drawer), without throwing on partial test fixtures.
 */
export function resolveUnitEquippedPassives(unit: Unit): readonly PassiveTrait[] {
  const activeClassId = unit.loadout?.activeClassId ?? NOVICE_CLASS_ID;
  const passives: PassiveTrait[] = [];
  const seen = new Set<string>();

  const innate =
    activeClassId === NOVICE_CLASS_ID
      ? MOMENTUM
      : (getClassPackage(activeClassId)?.passive ?? MOMENTUM);

  if (innate && !seen.has(innate.id)) {
    seen.add(innate.id);
    passives.push(innate);
  }

  for (const pid of unit.loadout?.wildcardPassiveIds ?? []) {
    const p = getPassiveById(pid);
    if (p && !seen.has(p.id)) {
      seen.add(p.id);
      passives.push(p);
    }
  }

  return passives;
}

