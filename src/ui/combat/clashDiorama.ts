import { Ability, AbilityEffectType } from '../../core/types/ability';
import { Unit } from '../../core/types/unit';
import {
  BIOME_DEFAULT_SURFACE,
  DEFAULT_TERRAIN_BIOME,
  TerrainBiome,
  TerrainSurface
} from '../../core/grid/terrain';
import { TERRAIN_SURFACE_STYLES } from './terrainTextures';
import { PixelRotation } from '../common/tokenAssets';

export type AttackDeliveryStyle = 'MELEE' | 'RANGED' | 'MAGIC';
export type ClashAttackDirection = 'FG_TO_BG' | 'BG_TO_FG';
export type ClashSlotRole = 'ATTACKER' | 'TARGET';

export interface ClashPerspective {
  readonly foregroundRole: ClashSlotRole;
  readonly backgroundRole: ClashSlotRole;
  readonly attackDirection: ClashAttackDirection;
  readonly foregroundRotation: PixelRotation;
  readonly backgroundRotation: PixelRotation;
}

export interface ElevationOffsets {
  readonly fgOffsetY: number;
  readonly bgOffsetY: number;
  readonly fgCliffHeight: number;
  readonly bgCliffHeight: number;
  readonly relativeDelta: number;
}

export interface PlatformPalette {
  readonly surface: TerrainSurface;
  readonly topPrimary: string;
  readonly topSecondary: string;
  readonly topHighlight: string;
  readonly lip: string;
  readonly wallLight: string;
  readonly wallDark: string;
  readonly bevelHi: string;
  readonly bevelLo: string;
}

const MELEE_GAP_CLOSER_EFFECTS: ReadonlySet<AbilityEffectType> = new Set<AbilityEffectType>([
  'RUSH_CHARGE',
  'AERIAL_VAULT',
  'PENETRATE_STEP',
  'TELEPORT'
]);

/**
 * Assigns Shining Force over-the-shoulder diorama slots:
 * - Standard player-vs-enemy clashes keep the player anchored in foreground-right (`north-west`)
 *   and the enemy in background-left (`south-east`), regardless of who initiates the attack.
 * - Same-faction (e.g. CHARMED) or neutral clashes without a player-vs-enemy pairing fall back
 *   to attacker in foreground-right and target in background-left.
 */
export function resolveClashPerspective(
  attackerUnit?: Pick<Unit, 'faction'>,
  targetUnit?: Pick<Unit, 'faction'>
): ClashPerspective {
  const attackerIsPlayer = attackerUnit?.faction === 'PLAYER';
  const targetIsPlayer = targetUnit?.faction === 'PLAYER';

  if (targetIsPlayer && !attackerIsPlayer) {
    return {
      foregroundRole: 'TARGET',
      backgroundRole: 'ATTACKER',
      attackDirection: 'BG_TO_FG',
      foregroundRotation: 'north-west',
      backgroundRotation: 'south-east'
    };
  }

  return {
    foregroundRole: 'ATTACKER',
    backgroundRole: 'TARGET',
    attackDirection: 'FG_TO_BG',
    foregroundRotation: 'north-west',
    backgroundRotation: 'south-east'
  };
}

/**
 * Classifies an attack ability into MELEE, RANGED, or MAGIC delivery visuals
 * strictly from its existing metadata.
 */
export function classifyAttackDelivery(
  ability?: Pick<Ability, 'damageType' | 'range' | 'effects'>
): AttackDeliveryStyle {
  if (!ability) {
    return 'MELEE';
  }
  if (ability.damageType === 'MAGICAL') {
    return 'MAGIC';
  }
  if (
    ability.range <= 1 ||
    ability.effects.some((effect) => MELEE_GAP_CLOSER_EFFECTS.has(effect.type))
  ) {
    return 'MELEE';
  }
  return 'RANGED';
}

/**
 * Computes bounded vertical platform offsets and cliff skirt heights from
 * the foreground and background combatant elevations.
 */
export function computeElevationOffsets(
  fgElevation = 0,
  bgElevation = 0
): ElevationOffsets {
  const safeFg = Number.isFinite(fgElevation) ? Math.max(0, Math.min(3, Math.floor(fgElevation))) : 0;
  const safeBg = Number.isFinite(bgElevation) ? Math.max(0, Math.min(3, Math.floor(bgElevation))) : 0;
  const relativeDelta = Math.max(-2, Math.min(2, safeFg - safeBg));

  if (relativeDelta > 0) {
    return {
      fgOffsetY: -Math.min(18, relativeDelta * 9),
      bgOffsetY: Math.min(10, relativeDelta * 5),
      fgCliffHeight: 14 + relativeDelta * 8,
      bgCliffHeight: 10,
      relativeDelta
    };
  }

  if (relativeDelta < 0) {
    const absDelta = -relativeDelta;
    return {
      fgOffsetY: Math.min(10, absDelta * 5),
      bgOffsetY: -Math.min(18, absDelta * 9),
      fgCliffHeight: 10,
      bgCliffHeight: 14 + absDelta * 8,
      relativeDelta
    };
  }

  return {
    fgOffsetY: 0,
    bgOffsetY: 0,
    fgCliffHeight: 12,
    bgCliffHeight: 10,
    relativeDelta: 0
  };
}

/**
 * Resolves terrain platform colors from TERRAIN_SURFACE_STYLES for the given
 * tile surface (falling back to the arena biome default) and elevation tier.
 */
export function resolvePlatformPalette(
  surface?: TerrainSurface,
  elevation = 0,
  biome: TerrainBiome = DEFAULT_TERRAIN_BIOME
): PlatformPalette {
  const effectiveSurface: TerrainSurface =
    surface ?? BIOME_DEFAULT_SURFACE[biome] ?? 'grass';
  const style = TERRAIN_SURFACE_STYLES[effectiveSurface] ?? TERRAIN_SURFACE_STYLES.grass;
  const safeElev = Number.isFinite(elevation) ? Math.floor(elevation) : 0;
  const tierIdx = Math.max(0, Math.min(style.elevTiers.length - 1, safeElev));
  const tier = style.elevTiers[tierIdx] ?? style.elevTiers[0];

  return {
    surface: effectiveSurface,
    topPrimary: tier.top[2],
    topSecondary: tier.top[1],
    topHighlight: tier.top[3],
    lip: tier.lip,
    wallLight: style.wall[2],
    wallDark: style.wall[0],
    bevelHi: style.bevelHi,
    bevelLo: style.bevelLo
  };
}
