import { Archetype, ArchetypePoints, WayfarerAttunementId } from '../types/class';
import { DerivedCombatVitals } from '../types/stats';
import { AbilityModifier } from '../types/modifier';
import { Unit } from '../types/unit';
import { Ability, resolveAbilityIntent } from '../types/ability';
import { getEffectMetadata } from '../combat/effects/metadata';
import { ClassPackage } from '../types/classPackage';
import { ClassRegistry } from './registry';
import { CLASS_REGISTRY, CLASS_CATALOG } from '../../data/classes';
import { getClassPackage } from '../../data/packages';

export type { WayfarerAttunementId };

export interface WayfarerAttunement {
  readonly id: WayfarerAttunementId;
  readonly name: string;
  readonly archetype: Archetype | 'TRI_HYBRID';
  readonly description: string;
  readonly icon: string;
  readonly statDeltas: Partial<DerivedCombatVitals>;
}

export const WAYFARER_ATTUNEMENTS: Record<WayfarerAttunementId, WayfarerAttunement> = {
  wayfarer_bastion: {
    id: 'wayfarer_bastion',
    name: "Wayfarer's Bastion",
    archetype: 'FIGHTER',
    description: '+6 Max HP, +1 Armor',
    icon: '🛡️',
    statDeltas: { maxHp: 6, armor: 1 }
  },
  wayfarer_stride: {
    id: 'wayfarer_stride',
    name: "Wayfarer's Stride",
    archetype: 'ROGUE',
    description: '+2 Evasion, +2 Speed',
    icon: '🗡️',
    statDeltas: { evasion: 2, speed: 2 }
  },
  wayfarer_ward: {
    id: 'wayfarer_ward',
    name: "Wayfarer's Ward",
    archetype: 'MAGE',
    description: '+2 Resolve, +1 Ward',
    icon: '🔮',
    statDeltas: { resolve: 2, ward: 1 }
  },
  wayfarer_zenith: {
    id: 'wayfarer_zenith',
    name: "Wayfarer's Zenith",
    archetype: 'TRI_HYBRID',
    description: '+4 Max HP, +1 Armor, +1 Ward, +1 Speed, +1 Evasion, +1 Resolve',
    icon: '✦',
    statDeltas: { maxHp: 4, armor: 1, ward: 1, speed: 1, evasion: 1, resolve: 1 }
  }
};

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

export type AstralShardId =
  | 'adaptive_shard'
  | 'aegis_shard'
  | 'aether_shard'
  | 'arcing_shard'
  | 'astral_reach'
  | 'beckoning_shard'
  | 'breath_shard'
  | 'cleave_shard'
  | 'concussion_shard'
  | 'confrontation_shard'
  | 'disorient_shard'
  | 'flourish_shard'
  | 'force_shard'
  | 'fractal_shard'
  | 'fury_shard'
  | 'glare_shard'
  | 'hex_shard'
  | 'impact_shard'
  | 'interchange_shard'
  | 'keen_shard'
  | 'marking_shard'
  | 'mire_shard'
  | 'momentum_shard'
  | 'purifying_shard'
  | 'pyre_shard'
  | 'recoil_shard'
  | 'shadow_shard'
  | 'skewer_shard'
  | 'starlight_lens'
  | 'static_shard'
  | 'supernova_flare'
  | 'tempo_shard'
  | 'toll_shard'
  | 'trample_shard'
  | 'vanguard_shard'
  | 'venom_shard'
  | 'warding_shard';

export type AstralShardCategory = 'POWER' | 'GEOMETRY' | 'AFFLICTION' | 'SUPPORT';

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

export type ShardCompatibilityPreset =
  | 'ANY'
  | 'DAMAGING_ATTACK'
  | 'CONTESTED_ATTACK'
  | 'RANGED_CONTESTED_ATTACK'
  | 'PHYSICAL_ATTACK'
  | 'RANGED_OR_MELEE_NON_CONE'
  | 'HOSTILE_AOE'
  | 'HOSTILE_TARGETING'
  | 'HOSTILE_RANGED'
  | 'MELEE_SINGLE_TARGET'
  | 'SINGLE_TARGET_ATTACK'
  | 'SINGLE_UNIT'
  | 'FRIENDLY_OR_SELF';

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

export interface ShardCompatibilityResult {
  readonly compatible: boolean;
  readonly reason?: string;
}

export interface AstralAugmentShard {
  readonly id: AstralShardId;
  readonly name: string;
  readonly category: AstralShardCategory;
  readonly compatibility: ShardCompatibilityPreset;
  readonly description: string;
  readonly icon: string;
  readonly modifier: AbilityModifier;
}

export const ASTRAL_AUGMENT_SHARDS: Record<AstralShardId, AstralAugmentShard> = {
  // === POWER (9) ===
  adaptive_shard: {
    id: 'adaptive_shard',
    name: 'Adaptive Shard',
    category: 'POWER',
    compatibility: 'CONTESTED_ATTACK',
    description: 'Calibrates targeting against weakness (tests the lower of Evasion or Resolve)',
    icon: '⚖️',
    modifier: {
      id: 'shard_adaptive_shard',
      name: 'Adaptive Shard',
      isPermanent: true,
      overrides: {
        defenseTarget: 'LOWER_DEFENSE'
      }
    }
  },
  aether_shard: {
    id: 'aether_shard',
    name: 'Aether Shard',
    category: 'POWER',
    compatibility: 'PHYSICAL_ATTACK',
    description: 'Infuses arcane essence (converts damage type to Magical, targeting Resolve)',
    icon: '🔮',
    modifier: {
      id: 'shard_aether_shard',
      name: 'Aether Shard',
      isPermanent: true,
      overrides: {
        damageType: 'MAGICAL',
        defenseTarget: 'RESOLVE'
      }
    }
  },
  arcing_shard: {
    id: 'arcing_shard',
    name: 'Arcing Shard',
    category: 'POWER',
    compatibility: 'RANGED_CONTESTED_ATTACK',
    description: 'Softens low-ground penalties by 1 tier (-2 becomes 0 at -1 height; Disadvantage becomes -2 at -2+)',
    icon: '🏹',
    modifier: {
      id: 'shard_arcing_shard',
      name: 'Arcing Shard',
      isPermanent: true,
      overrides: {
        lowGroundMitigation: 1
      }
    }
  },
  force_shard: {
    id: 'force_shard',
    name: 'Force Shard',
    category: 'POWER',
    compatibility: 'DAMAGING_ATTACK',
    description: 'Infuses raw kinetic force (+2 flat bonus damage to damage effects)',
    icon: '💪',
    modifier: {
      id: 'shard_force_shard',
      name: 'Force Shard',
      isPermanent: true,
      effectPatches: {
        flatDamage: 2
      }
    }
  },
  fractal_shard: {
    id: 'fractal_shard',
    name: 'Fractal Shard',
    category: 'POWER',
    compatibility: 'SINGLE_TARGET_ATTACK',
    description: 'Branches on formation (Isolated: +2 bonus damage; Clustered: 1 flat splash damage to adjacent foes)',
    icon: '🔷',
    modifier: {
      id: 'shard_fractal_shard',
      name: 'Fractal Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'DISTRIBUTIVE_PROOF',
          isolatedFlatDamage: 2,
          clusteredFlatDamage: 1,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  fury_shard: {
    id: 'fury_shard',
    name: 'Fury Shard',
    category: 'POWER',
    compatibility: 'DAMAGING_ATTACK',
    description: 'Reckless onslaught (+1 damage die count, but reduces self Evasion by -2 for 1 turn on hit/crit)',
    icon: '💀',
    modifier: {
      id: 'shard_fury_shard',
      name: 'Fury Shard',
      isPermanent: true,
      effectPatches: {
        diceCount: 1
      },
      appendEffects: [
        {
          type: 'STAT_MODIFIER',
          magnitude: 2,
          durationTurns: 1,
          targetScope: 'SELF',
          statModifiers: {
            evasion: -2
          },
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  keen_shard: {
    id: 'keen_shard',
    name: 'Keen Shard',
    category: 'POWER',
    compatibility: 'DAMAGING_ATTACK',
    description: 'Sharpens critical edge (expands critical hit range by +1, e.g. 20 -> 19-20 or 19-20 -> 18-20)',
    icon: '✨',
    modifier: {
      id: 'shard_keen_shard',
      name: 'Keen Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'CRIT_BOOST',
          magnitude: 1
        }
      ]
    }
  },
  momentum_shard: {
    id: 'momentum_shard',
    name: 'Momentum Shard',
    category: 'POWER',
    compatibility: 'DAMAGING_ATTACK',
    description: 'Builds aggressive momentum (+2 Attack Roll and +1 flat damage to damage effects)',
    icon: '⚡',
    modifier: {
      id: 'shard_momentum_shard',
      name: 'Momentum Shard',
      isPermanent: true,
      deltas: {
        attackRoll: 2
      },
      effectPatches: {
        flatDamage: 1
      }
    }
  },
  starlight_lens: {
    id: 'starlight_lens',
    name: 'Starlight Lens',
    category: 'POWER',
    compatibility: 'DAMAGING_ATTACK',
    description: 'Upgrades damage die tier by 1 step (e.g. 1d6 -> 1d8, 1d8 -> 1d10)',
    icon: '💥',
    modifier: {
      id: 'shard_starlight_lens',
      name: 'Starlight Lens',
      isPermanent: true,
      effectPatches: {
        diceStep: 1
      }
    }
  },

  // === GEOMETRY (10) ===
  astral_reach: {
    id: 'astral_reach',
    name: 'Astral Reach',
    category: 'GEOMETRY',
    compatibility: 'RANGED_OR_MELEE_NON_CONE',
    description: 'Extends target range by +1 hex',
    icon: '🎯',
    modifier: {
      id: 'shard_astral_reach',
      name: 'Astral Reach',
      isPermanent: true,
      deltas: {
        range: 1
      }
    }
  },
  beckoning_shard: {
    id: 'beckoning_shard',
    name: 'Beckoning Shard',
    category: 'GEOMETRY',
    compatibility: 'HOSTILE_RANGED',
    description: 'Draws distant foes closer (pulls target 1 hex toward caster on hit/crit)',
    icon: '🪝',
    modifier: {
      id: 'shard_beckoning_shard',
      name: 'Beckoning Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'PULL',
          magnitude: 1,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  breath_shard: {
    id: 'breath_shard',
    name: 'Breath Shard',
    category: 'GEOMETRY',
    compatibility: 'SINGLE_TARGET_ATTACK',
    description: 'Reshapes attack into a 4-hex forward cone (+1 AP cost, range 2, unscaled dice damage)',
    icon: '🐉',
    modifier: {
      id: 'shard_breath_shard',
      name: 'Breath Shard',
      isPermanent: true,
      deltas: {
        apCost: 1
      },
      overrides: {
        coneTemplate: true,
        targetType: 'HEX',
        range: 2
      },
      effectPatches: {
        stripDamageModifierAttribute: true
      }
    }
  },
  cleave_shard: {
    id: 'cleave_shard',
    name: 'Cleave Shard',
    category: 'GEOMETRY',
    compatibility: 'MELEE_SINGLE_TARGET',
    description: 'Infuses sweeping arc (hits 1 adjacent frontal foe for unscaled collateral dice damage on hit/crit)',
    icon: '🪓',
    modifier: {
      id: 'shard_cleave_shard',
      name: 'Cleave Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'CLEAVE',
          magnitude: 1,
          unscaled: true,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  impact_shard: {
    id: 'impact_shard',
    name: 'Impact Shard',
    category: 'GEOMETRY',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Infuses kinetic knockback (pushes target 1 hex on hit/crit)',
    icon: '🔨',
    modifier: {
      id: 'shard_impact_shard',
      name: 'Impact Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'KNOCKBACK',
          magnitude: 1,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  interchange_shard: {
    id: 'interchange_shard',
    name: 'Interchange Shard',
    category: 'GEOMETRY',
    compatibility: 'SINGLE_UNIT',
    description: 'Transposes coordinates with target (swaps positions with target on hit/crit or ally ability execution)',
    icon: '🔀',
    modifier: {
      id: 'shard_interchange_shard',
      name: 'Interchange Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'POSITION_SWAP',
          targetScope: 'TARGET',
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  recoil_shard: {
    id: 'recoil_shard',
    name: 'Recoil Shard',
    category: 'GEOMETRY',
    compatibility: 'SINGLE_TARGET_ATTACK',
    description: 'Grants evasive recoil (user steps back 1 hex freely on hit/crit)',
    icon: '👟',
    modifier: {
      id: 'shard_recoil_shard',
      name: 'Recoil Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'RETREAT_STEP',
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  skewer_shard: {
    id: 'skewer_shard',
    name: 'Skewer Shard',
    category: 'GEOMETRY',
    compatibility: 'SINGLE_TARGET_ATTACK',
    description: 'Pierces straight through target (deals 1d4 unscaled collateral damage to the unit directly behind on hit/crit)',
    icon: '🔱',
    modifier: {
      id: 'shard_skewer_shard',
      name: 'Skewer Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'LINE_PIERCE',
          damageProfile: {
            count: 1,
            sides: 4
          },
          unscaled: true,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  supernova_flare: {
    id: 'supernova_flare',
    name: 'Supernova Flare',
    category: 'GEOMETRY',
    compatibility: 'HOSTILE_AOE',
    description: 'Expands area-of-effect radius by +1 hex',
    icon: '🌀',
    modifier: {
      id: 'shard_supernova_flare',
      name: 'Supernova Flare',
      isPermanent: true,
      deltas: {
        aoeRadius: 1
      }
    }
  },
  trample_shard: {
    id: 'trample_shard',
    name: 'Trample Shard',
    category: 'GEOMETRY',
    compatibility: 'MELEE_SINGLE_TARGET',
    description: 'Grants penetrating charge (advances through target to the rear hex on hit/crit)',
    icon: '🏇',
    modifier: {
      id: 'shard_trample_shard',
      name: 'Trample Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'PENETRATE_STEP',
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },

  // === AFFLICTION (12) ===
  concussion_shard: {
    id: 'concussion_shard',
    name: 'Concussion Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Jarring daze (reduces target Speed by -2 for 1 turn on hit/crit)',
    icon: '💫',
    modifier: {
      id: 'shard_concussion_shard',
      name: 'Concussion Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'STAT_MODIFIER',
          magnitude: 2,
          durationTurns: 1,
          statModifiers: {
            speed: -2
          },
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  confrontation_shard: {
    id: 'confrontation_shard',
    name: 'Confrontation Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Forces target to face caster on hit/crit (denying flank/rear advantage)',
    icon: '🔄',
    modifier: {
      id: 'shard_confrontation_shard',
      name: 'Confrontation Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'FORCE_FACING',
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  disorient_shard: {
    id: 'disorient_shard',
    name: 'Disorient Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Spins target 180° away on hit/crit (exposing their rear arc)',
    icon: '🌪️',
    modifier: {
      id: 'shard_disorient_shard',
      name: 'Disorient Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'FORCE_FACING_AWAY',
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  glare_shard: {
    id: 'glare_shard',
    name: 'Glare Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Dazzles target aim (inflicts -2 Attack Roll for 1 turn on hit/crit)',
    icon: '🔆',
    modifier: {
      id: 'shard_glare_shard',
      name: 'Glare Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'STAT_MODIFIER',
          magnitude: 2,
          durationTurns: 1,
          statModifiers: {
            attackRoll: -2
          },
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  hex_shard: {
    id: 'hex_shard',
    name: 'Hex Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Afflicts magical defenses (-2 Ward and -1 Resolve for 1 turn on hit/crit)',
    icon: '👁️',
    modifier: {
      id: 'shard_hex_shard',
      name: 'Hex Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'STAT_MODIFIER',
          magnitude: 2,
          durationTurns: 1,
          statModifiers: {
            ward: -2,
            resolve: -1
          },
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  marking_shard: {
    id: 'marking_shard',
    name: 'Marking Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Paints target openings (inflicts -2 Evasion for 1 turn on hit/crit)',
    icon: '🔎',
    modifier: {
      id: 'shard_marking_shard',
      name: 'Marking Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'STAT_MODIFIER',
          magnitude: 2,
          durationTurns: 1,
          statModifiers: {
            evasion: -2
          },
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  mire_shard: {
    id: 'mire_shard',
    name: 'Mire Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Infuses chilling frost (slows target movement by 1 hex for 1 turn on hit/crit)',
    icon: '❄️',
    modifier: {
      id: 'shard_mire_shard',
      name: 'Mire Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'SLOW',
          magnitude: 1,
          durationTurns: 1,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  pyre_shard: {
    id: 'pyre_shard',
    name: 'Pyre Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Infuses searing flames (inflicts Burn condition for 1 turn on hit/crit)',
    icon: '🔥',
    modifier: {
      id: 'shard_pyre_shard',
      name: 'Pyre Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'CONDITION',
          conditionType: 'BURN',
          magnitude: 2,
          durationTurns: 1,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  static_shard: {
    id: 'static_shard',
    name: 'Static Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Infuses temporal static (delays target Initiative by 15 on hit/crit)',
    icon: '⏳',
    modifier: {
      id: 'shard_static_shard',
      name: 'Static Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'CTB_DELAY',
          magnitude: 15,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  toll_shard: {
    id: 'toll_shard',
    name: 'Toll Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Extorts target protection (-2 Armor for 1 turn on hit/crit)',
    icon: '🪙',
    modifier: {
      id: 'shard_toll_shard',
      name: 'Toll Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'STAT_MODIFIER',
          magnitude: 2,
          durationTurns: 1,
          statModifiers: {
            armor: -2
          },
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  vanguard_shard: {
    id: 'vanguard_shard',
    name: 'Vanguard Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Infuses taunting challenge (inflicts Challenged condition for 1 turn on hit/crit)',
    icon: '⚔️',
    modifier: {
      id: 'shard_vanguard_shard',
      name: 'Vanguard Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'CONDITION',
          conditionType: 'CHALLENGED',
          durationTurns: 1,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  venom_shard: {
    id: 'venom_shard',
    name: 'Venom Shard',
    category: 'AFFLICTION',
    compatibility: 'HOSTILE_TARGETING',
    description: 'Infuses deadly venom (inflicts Poison condition for 1 turn on hit/crit)',
    icon: '🧪',
    modifier: {
      id: 'shard_venom_shard',
      name: 'Venom Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'CONDITION',
          conditionType: 'POISON',
          durationTurns: 1,
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },

  // === SUPPORT (6) ===
  aegis_shard: {
    id: 'aegis_shard',
    name: 'Aegis Shard',
    category: 'SUPPORT',
    compatibility: 'DAMAGING_ATTACK',
    description: 'Reinforces personal defenses (+1 Armor to self for 1 turn on hit/crit)',
    icon: '🛡️',
    modifier: {
      id: 'shard_aegis_shard',
      name: 'Aegis Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'ARMOR_BUFF',
          magnitude: 1,
          durationTurns: 1,
          targetScope: 'SELF',
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  flourish_shard: {
    id: 'flourish_shard',
    name: 'Flourish Shard',
    category: 'SUPPORT',
    compatibility: 'DAMAGING_ATTACK',
    description: 'Grants evasive flair (+2 Evasion to self for 1 turn on hit/crit)',
    icon: '🪶',
    modifier: {
      id: 'shard_flourish_shard',
      name: 'Flourish Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'STAT_MODIFIER',
          magnitude: 2,
          durationTurns: 1,
          targetScope: 'SELF',
          statModifiers: {
            evasion: 2
          },
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  },
  purifying_shard: {
    id: 'purifying_shard',
    name: 'Purifying Shard',
    category: 'SUPPORT',
    compatibility: 'FRIENDLY_OR_SELF',
    description: 'Weaves cleansing starlight (purges negative status conditions from target ally or self)',
    icon: '🕊️',
    modifier: {
      id: 'shard_purifying_shard',
      name: 'Purifying Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'CLEANSE',
          applyOn: 'ALWAYS'
        }
      ]
    }
  },
  shadow_shard: {
    id: 'shadow_shard',
    name: 'Shadow Shard',
    category: 'SUPPORT',
    compatibility: 'ANY',
    description: 'Infuses elusive cloaking (grants Stealth to self for 1 turn after executing ability)',
    icon: '🌫️',
    modifier: {
      id: 'shard_shadow_shard',
      name: 'Shadow Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'CONDITION',
          conditionType: 'STEALTH',
          durationTurns: 1,
          targetScope: 'SELF',
          applyOn: 'ALWAYS',
          timing: 'POST_ACTION'
        }
      ]
    }
  },
  tempo_shard: {
    id: 'tempo_shard',
    name: 'Tempo Shard',
    category: 'SUPPORT',
    compatibility: 'FRIENDLY_OR_SELF',
    description: 'Quickens action cadence (+15 Initiative to target ally or self)',
    icon: '⏱️',
    modifier: {
      id: 'shard_tempo_shard',
      name: 'Tempo Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'INITIATIVE_BOOST',
          magnitude: 15,
          applyOn: 'ALWAYS'
        }
      ]
    }
  },
  warding_shard: {
    id: 'warding_shard',
    name: 'Warding Shard',
    category: 'SUPPORT',
    compatibility: 'DAMAGING_ATTACK',
    description: 'Conjures arcane shielding (+1 Ward to self for 1 turn on hit/crit)',
    icon: '💠',
    modifier: {
      id: 'shard_warding_shard',
      name: 'Warding Shard',
      isPermanent: true,
      appendEffects: [
        {
          type: 'WARD_BUFF',
          magnitude: 1,
          durationTurns: 1,
          targetScope: 'SELF',
          applyOn: 'HIT_OR_CRIT'
        }
      ]
    }
  }
};

export const ALL_ASTRAL_SHARDS: readonly AstralAugmentShard[] = Object.values(ASTRAL_AUGMENT_SHARDS).sort((a, b) =>
  a.name.localeCompare(b.name)
);

export function getShardById(id: string): AstralAugmentShard | undefined {
  return (ASTRAL_AUGMENT_SHARDS as Record<string, AstralAugmentShard>)[id];
}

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

