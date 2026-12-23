import { Unit } from '../types/unit';
import { Archetype, ArchetypePoints, UnitProgression } from '../types/class';
import { Ability } from '../types/ability';
import { ClassPackage } from '../types/classPackage';
import { UnitLoadout } from '../types/loadout';
import { InBattleXp } from '../combat/types';
import { LEVEL_XP_THRESHOLDS } from '../config/balance';
import { advanceArchetypeLevel, MAX_LEVEL } from '../progression/pyramid';
import { ClassRegistry } from '../progression/registry';
import {
  applyWayfarerAttunement,
  WayfarerAttunementId
} from '../progression/harmonization';
import { computeDerivedVitals } from '../units/vitals';
import { pruneIncompatibleSlotAugments, validateUnitLoadout } from '../units/loadout';
import { CLASS_REGISTRY } from '../../data/classes';
import { getAbilityById, getClassPackage } from '../../data/packages';

export interface AllocateCampArchetypeOptions {
  readonly attunementId?: WayfarerAttunementId;
  readonly unlockedAbilityId?: string;
  readonly earnedShardId?: string;
}

/**
 * Calculates the retained party XP pool based on battle outcome:
 * - Victory: 100% of earned pool
 * - Defeat: 50% of earned pool (Math.floor(x * 0.5))
 */
export function calculateRetainedPartyXp(
  pool: InBattleXp,
  outcome: 'VICTORY' | 'DEFEAT'
): InBattleXp {
  if (outcome === 'VICTORY') {
    return { ...pool };
  }
  return {
    fighter: Math.floor((pool.fighter ?? 0) * 0.5),
    rogue: Math.floor((pool.rogue ?? 0) * 0.5),
    mage: Math.floor((pool.mage ?? 0) * 0.5)
  };
}

/**
 * Pure unit-level archetype ascension helper shared by Player Camp and Rival AI Camp:
 * - Deducts threshold cost strictly from the chosen archetype's accumulated XP
 * - Retains all excess XP and non-chosen archetype XP
 * - Increments level, unlocks new class node (or off-node milestone), and recalculates derived vitals
 * - Applies any chosen Wayfarer Attunement bonuses and adds earned shards to loadout
 */
export function advanceUnitArchetypeLevel(
  unit: Unit,
  archetype: Archetype,
  options?: AllocateCampArchetypeOptions,
  registry: ClassRegistry = CLASS_REGISTRY
): Unit {
  const currentLevel = unit.progression.currentLevel;

  if (currentLevel >= MAX_LEVEL) {
    throw new Error(`Unit ${unit.id} has already reached the maximum level cap of ${MAX_LEVEL}.`);
  }

  const threshold = LEVEL_XP_THRESHOLDS[currentLevel] ?? 5;
  const currentXp = unit.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
  const archKey = archetype.toLowerCase() as keyof ArchetypePoints;

  if (currentXp[archKey] < threshold) {
    throw new Error(
      `Unit ${unit.id} does not have enough ${archetype} XP to level up (${currentXp[archKey]} < ${threshold}).`
    );
  }

  const advancedProg = advanceArchetypeLevel(unit.progression, archetype, registry, {
    attunementId: options?.attunementId,
    unlockedAbilityId: options?.unlockedAbilityId,
    earnedShardId: options?.earnedShardId
  });

  const updatedAccumulatedXp: ArchetypePoints = {
    ...currentXp,
    [archKey]: currentXp[archKey] - threshold
  };

  const finalProgression: UnitProgression = {
    ...advancedProg,
    accumulatedXp: updatedAccumulatedXp
  };

  const attrKey = archKey === 'fighter' ? 'force' : archKey === 'rogue' ? 'finesse' : 'focus';
  const updatedAttributes = {
    ...unit.baseAttributes,
    [attrKey]: unit.baseAttributes[attrKey] + 1
  };

  let updatedVitals = computeDerivedVitals(updatedAttributes, finalProgression.currentLevel);
  if (finalProgression.earnedAttunements) {
    for (const attunementId of finalProgression.earnedAttunements) {
      updatedVitals = applyWayfarerAttunement(updatedVitals, attunementId as WayfarerAttunementId);
    }
  }

  let updatedLoadout = unit.loadout;
  if (options?.earnedShardId) {
    const existingShards = unit.loadout?.earnedShards ?? [];
    updatedLoadout = {
      ...unit.loadout,
      earnedShards: [...existingShards, options.earnedShardId]
    };
  }

  return {
    ...unit,
    progression: finalProgression,
    baseAttributes: updatedAttributes,
    effectiveVitals: updatedVitals,
    loadout: updatedLoadout
  };
}

/**
 * Pure unit-level validated loadout application helper shared by Player Camp and Rival AI Camp.
 */
export function applyValidatedUnitLoadout(
  unit: Unit,
  loadout: UnitLoadout,
  packageProvider: (classId: string) => ClassPackage | undefined = getClassPackage,
  abilityProvider: (abilityId: string) => Ability | undefined = getAbilityById
): Unit {
  const providers = { getPackage: packageProvider, getAbility: abilityProvider };
  const normalizedLoadout: UnitLoadout = loadout.slotAugments
    ? {
        ...loadout,
        slotAugments: pruneIncompatibleSlotAugments(unit, loadout, providers).slotAugments
      }
    : loadout;

  const validation = validateUnitLoadout(unit, normalizedLoadout, providers);
  if (!validation.valid) {
    throw new Error(`Invalid loadout for unit ${unit.id}: ${validation.reason}`);
  }

  return {
    ...unit,
    loadout: { ...normalizedLoadout }
  };
}
