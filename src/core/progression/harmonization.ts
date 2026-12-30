import { Archetype, ArchetypePoints, WayfarerAttunementId } from '../types/class';
import { DerivedCombatVitals } from '../types/stats';
import {
  AstralAugmentShard,
  AstralShardCategory,
  ShardCompatibilityPreset,
  ShardCompatibilityResult,
  WayfarerAttunement
} from '../types/harmonization';
import { Unit } from '../types/unit';
import { Ability, resolveAbilityIntent } from '../types/ability';
import { getEffectMetadata } from '../combat/effects/metadata';
import { ClassPackage } from '../types/classPackage';
import { ClassRegistry } from './registry';
import { CLASS_REGISTRY, CLASS_CATALOG } from '../../data/classes';
import { getClassPackage } from '../../data/packages';
import { WAYFARER_ATTUNEMENTS } from '../../data/attunements';
import {
  ALL_ASTRAL_SHARDS,
  ASTRAL_AUGMENT_SHARDS,
  AstralShardId,
  getShardById
} from '../../data/shards';

export type {
  WayfarerAttunementId,
  WayfarerAttunement,
  AstralShardId,
  AstralShardCategory,
  ShardCompatibilityPreset,
  ShardCompatibilityResult,
  AstralAugmentShard
};
export { WAYFARER_ATTUNEMENTS, ASTRAL_AUGMENT_SHARDS, ALL_ASTRAL_SHARDS, getShardById };

/**
 * Checks whether a given archetype point coordinate is an off-node
 * (has allocated points but no corresponding catalog class).
 */
export function isOffNodeCoordinate(
  points: ArchetypePoints,
  registry: ClassRegistry = CLASS_REGISTRY
): boolean {
  const totalPoints = points.fighter + points.rogue + points.mage;
  if (totalPoints === 0) {
    return false;
  }
  return registry.getClassAtCoord(points) === null;
}

/**
 * Checks whether an off-node coordinate is a tri-centroid position
 * (points invested across all three archetypes: Fighter, Rogue, and Mage).
 */
export function isTriCentroidCoordinate(points: ArchetypePoints): boolean {
  return points.fighter > 0 && points.rogue > 0 && points.mage > 0;
}

/**
 * Returns available Wayfarer Attunements for a given coordinate.
 * Tri-centroids include Wayfarer's Zenith alongside the three standard triad attunements.
 */
export function getAvailableAttunements(points: ArchetypePoints): readonly WayfarerAttunement[] {
  const standard: readonly WayfarerAttunement[] = [
    WAYFARER_ATTUNEMENTS.wayfarer_bastion,
    WAYFARER_ATTUNEMENTS.wayfarer_stride,
    WAYFARER_ATTUNEMENTS.wayfarer_ward
  ];
  if (isTriCentroidCoordinate(points)) {
    return [...standard, WAYFARER_ATTUNEMENTS.wayfarer_zenith];
  }
  return standard;
}

/**
 * Applies a chosen Wayfarer Attunement's stat deltas to derived combat vitals.
 */
export function applyWayfarerAttunement(
  vitals: DerivedCombatVitals,
  attunementId: WayfarerAttunementId
): DerivedCombatVitals {
  const attunement = WAYFARER_ATTUNEMENTS[attunementId];
  if (!attunement) {
    return vitals;
  }
  const deltas = attunement.statDeltas;
  return {
    ...vitals,
    maxHp: vitals.maxHp + (deltas.maxHp ?? 0),
    maxAp: vitals.maxAp + (deltas.maxAp ?? 0),
    speed: vitals.speed + (deltas.speed ?? 0),
    move: vitals.move + (deltas.move ?? 0),
    evasion: vitals.evasion + (deltas.evasion ?? 0),
    resolve: vitals.resolve + (deltas.resolve ?? 0),
    armor: vitals.armor + (deltas.armor ?? 0),
    ward: vitals.ward + (deltas.ward ?? 0)
  };
}

export const ASTRAL_SHARD_CATEGORIES: readonly AstralShardCategory[] = [
  'POWER',
  'GEOMETRY',
  'AFFLICTION',
  'SUPPORT'
];

export const ASTRAL_SHARD_CATEGORY_LABELS: Record<AstralShardCategory, string> = {
  POWER: 'Power',
  GEOMETRY: 'Geometry',
  AFFLICTION: 'Affliction',
  SUPPORT: 'Support'
};

export const SHARD_COMPATIBILITY_LABELS: Record<ShardCompatibilityPreset, string> = {
  ANY: 'Any Ability',
  DAMAGING_ATTACK: 'Damaging Attack',
  CONTESTED_ATTACK: 'Contested Attack',
  RANGED_CONTESTED_ATTACK: 'Ranged Attack (2+)',
  PHYSICAL_ATTACK: 'Physical Attack',
  RANGED_OR_MELEE_NON_CONE: 'Range 1+ (Non-Cone)',
  HOSTILE_AOE: 'Hostile AoE',
  HOSTILE_TARGETING: 'Hostile Target',
  HOSTILE_RANGED: 'Hostile Ranged (2+)',
  MELEE_SINGLE_TARGET: 'Melee Single-Target',
  SINGLE_TARGET_ATTACK: 'Single-Target Attack',
  SINGLE_UNIT: 'Single Unit',
  FRIENDLY_OR_SELF: 'Ally or Self'
};

/**
 * Evaluates whether an Astral Augment Shard can legally be socketed onto a base Ability,
 * returning a deterministic boolean and concise human-readable reason when incompatible.
 */
export function evaluateShardCompatibility(
  shard: AstralAugmentShard,
  ability: Ability
): ShardCompatibilityResult {
  const isDamaging = ability.damageType !== 'NONE';
  const isContested = ability.defenseTarget !== 'NONE';
  const isCone = Boolean(ability.coneTemplate);
  const hasAoe = (ability.aoeRadius ?? 0) >= 1;
  const isHostile = resolveAbilityIntent(ability) === 'HOSTILE';
  const deliversTargetEffects = !(ability.effects ?? []).some(
    (e) => getEffectMetadata(e.type).deliversTargetEffects === false
  );

  if (shard.modifier.overrides?.coneTemplate && (ability.strikeCount ?? 1) > 1) {
    return { compatible: false, reason: 'Cannot reshape multi-strike abilities into a cone' };
  }

  switch (shard.compatibility) {
    case 'ANY':
      return { compatible: true };

    case 'DAMAGING_ATTACK':
      return isDamaging
        ? { compatible: true }
        : { compatible: false, reason: 'Requires damaging attack' };

    case 'CONTESTED_ATTACK':
      return isContested
        ? { compatible: true }
        : { compatible: false, reason: 'Requires contested attack' };

    case 'RANGED_CONTESTED_ATTACK':
      if (isCone) {
        return { compatible: false, reason: 'Cannot augment cone abilities' };
      }
      return isContested && ability.range >= 2
        ? { compatible: true }
        : { compatible: false, reason: 'Requires ranged contested attack (range 2+)' };

    case 'PHYSICAL_ATTACK':
      return ability.damageType === 'PHYSICAL'
        ? { compatible: true }
        : { compatible: false, reason: 'Requires physical attack' };

    case 'RANGED_OR_MELEE_NON_CONE':
      if (isCone) {
        return { compatible: false, reason: 'Cannot augment cone abilities' };
      }
      return ability.range >= 1
        ? { compatible: true }
        : { compatible: false, reason: 'Requires range 1+' };

    case 'HOSTILE_AOE':
      if (isCone) {
        return { compatible: false, reason: 'Cannot augment cone abilities' };
      }
      return hasAoe && isHostile
        ? { compatible: true }
        : { compatible: false, reason: 'Requires hostile AoE ability' };

    case 'HOSTILE_TARGETING':
      return isHostile && deliversTargetEffects
        ? { compatible: true }
        : { compatible: false, reason: 'Requires hostile target ability' };

    case 'HOSTILE_RANGED':
      return isHostile && deliversTargetEffects && ability.range >= 2
        ? { compatible: true }
        : { compatible: false, reason: 'Requires ranged hostile target (range 2+)' };

    case 'MELEE_SINGLE_TARGET':
      return isDamaging && ability.targetType === 'SINGLE_TARGET' && ability.range === 1 && !hasAoe && !isCone
        ? { compatible: true }
        : { compatible: false, reason: 'Requires melee single-target attack' };

    case 'SINGLE_TARGET_ATTACK':
      return isDamaging && ability.targetType === 'SINGLE_TARGET' && !hasAoe && !isCone
        ? { compatible: true }
        : { compatible: false, reason: 'Requires single-target attack' };

    case 'SINGLE_UNIT':
      return (ability.targetType === 'SINGLE_TARGET' || ability.targetType === 'ALLY') && !hasAoe && !isCone
        ? { compatible: true }
        : { compatible: false, reason: 'Requires single-unit ability' };

    case 'FRIENDLY_OR_SELF':
      return ability.targetType === 'ALLY' || ability.targetType === 'SELF'
        ? { compatible: true }
        : { compatible: false, reason: 'Requires ally or self ability' };
  }
}

/**
 * Queries available uncollected domain abilities from the advancing archetype's pool,
 * strictly filtered by Tier <= hero.progression.currentLevel (or targetLevel override).
 * Excludes starter abilities, previously unlocked abilities, and domain abilities from
 * classes the hero already possesses in their constellation.
 */
export function getEligibleDomainUnlocks(
  hero: Unit,
  archetype: Archetype,
  targetLevel?: number,
  packageProvider: (classId: string) => ClassPackage | undefined = getClassPackage
): readonly Ability[] {
  const maxTier = targetLevel ?? hero.progression.currentLevel;
  const archKey = archetype.toLowerCase() as 'fighter' | 'rogue' | 'mage';

  // Gather all ability IDs already unlocked or known by the hero
  const knownAbilityIds = new Set<string>(hero.starterAbilityIds ?? []);
  if (hero.progression.unlockedAbilityIds) {
    for (const id of hero.progression.unlockedAbilityIds) {
      knownAbilityIds.add(id);
    }
  }
  for (const classId of hero.progression.constellation) {
    const pkg = packageProvider(classId);
    if (pkg) {
      knownAbilityIds.add(pkg.signatureAbility.id);
      for (const dom of pkg.domainAbilities) {
        knownAbilityIds.add(dom.id);
      }
    }
  }

  const eligibleAbilities: Ability[] = [];
  const addedIds = new Set<string>();

  for (const cls of CLASS_CATALOG) {
    // Must be tier <= maxTier
    if (cls.totalPoints > maxTier) {
      continue;
    }
    const pointsInArch = cls.requirements[archKey];
    if (pointsInArch <= 0) {
      continue;
    }
    // Check if archetype is dominant in this class
    const maxReq = Math.max(cls.requirements.fighter, cls.requirements.rogue, cls.requirements.mage);
    if (pointsInArch < maxReq) {
      continue;
    }

    const pkg = packageProvider(cls.id);
    if (!pkg) {
      continue;
    }

    // Only domain abilities can be unlocked via off-nodes (signature abilities are exclusive to class nodes)
    for (const ability of pkg.domainAbilities) {
      if (!knownAbilityIds.has(ability.id) && !addedIds.has(ability.id)) {
        addedIds.add(ability.id);
        eligibleAbilities.push(ability);
      }
    }
  }

  return eligibleAbilities;
}

