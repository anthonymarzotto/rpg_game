import { HexCoord, hexDistance, getHexLine, getHexesInRange } from '../grid/hex';
import { Ability } from '../types/ability';
import { CombatState, CombatUnit, ValidationResult } from './types';
import { getEffectiveMove, createLoSScreeningPredicate } from './effectiveVitals';
import { getEffectiveAbility } from './modifiers';
import { getConditionDefinition, getConcealedOpposingUnitIds } from './conditions';
import { computeEffectiveRange } from './range';
import { getBastionZocHexKeys } from './bastionStance';
import { getRoughTerrainHexKeys } from './battlefieldZones';
import { resolveAerialVaultLandingHex } from './aerialVault';
import { Arena, LineOfSightObstruction } from '../grid/arena';

function checkActiveSourceConditionCap(
  state: CombatState | undefined,
  actorUnitId: string | undefined,
  effectiveAbility: Ability
): ValidationResult | undefined {
  if (!state || !actorUnitId) return undefined;
  for (const eff of effectiveAbility.effects ?? []) {
    if (eff.type === 'CONDITION' && eff.conditionType) {
      const def = getConditionDefinition(eff.conditionType);
      if (def?.maxActivePerSource !== undefined) {
        const activeHolders: string[] = [];
        for (const u of state.units.values()) {
          if (u.isDefeated || u.currentHp <= 0) continue;
          if (!state.arena.getUnitPosition(u.unit.id)) continue;
          if (u.activeConditions?.some((c) => c.type === eff.conditionType && c.sourceUnitId === actorUnitId)) {
            activeHolders.push(u.unit.name);
          }
        }
        if (activeHolders.length >= def.maxActivePerSource) {
          return {
            valid: false,
            code: 'SOURCE_CAP_REACHED',
            reason: `${effectiveAbility.name} is already active on ${activeHolders.join(', ')}.`
          };
        }
      }
    }
  }
  return undefined;
}

/**
 * Evaluates caster-level ability availability (independent of target selection)
 * for Action Bar button disabling and hover tooltip explanations.
 * Returns a concise reason string if the ability cannot currently be cast, or undefined when castable.
 */
export function getAbilityCastLockoutReason(
  state: CombatState | undefined,
  actorCu: CombatUnit | undefined,
  ability: Ability
): string | undefined {
  if (!actorCu || actorCu.isDefeated) {
    return 'Unit is defeated or unavailable.';
  }

  const effectiveAbility = getEffectiveAbility(ability, actorCu.abilityModifiers);

  if (effectiveAbility.oncePerTurn && actorCu.abilitiesUsedThisTurn?.includes(effectiveAbility.id)) {
    return `${effectiveAbility.name} can only be used once per turn.`;
  }

  const sourceCapError = checkActiveSourceConditionCap(state, actorCu.unit.id, effectiveAbility);
  if (sourceCapError && !sourceCapError.valid) {
    return sourceCapError.reason;
  }

  if (actorCu.currentAp < effectiveAbility.apCost) {
    return `Requires ${effectiveAbility.apCost} AP (have ${actorCu.currentAp}).`;
  }

  return undefined;
}

function checkBlockedByTargetConditions(
  targetCu: CombatUnit | undefined,
  effectiveAbility: Ability
): ValidationResult | undefined {
  if (!targetCu) return undefined;
  for (const eff of effectiveAbility.effects ?? []) {
    if (eff.type === 'CONDITION' && eff.conditionType) {
      const def = getConditionDefinition(eff.conditionType);
      if (def?.blockedByTargetConditions && def.blockedByTargetConditions.length > 0) {
        for (const blockingType of def.blockedByTargetConditions) {
          if (targetCu.activeConditions?.some((c) => c.type === blockingType)) {
            return {
              valid: false,
              code: 'CONDITION_BLOCKED',
              reason: `Cannot apply ${eff.conditionType} while ${targetCu.unit.name} is afflicted with ${blockingType}.`
            };
          }
        }
      }
    }
  }
  return undefined;
}

/**
 * Calculates all arena tile coordinates that fall within the effective reach of an ability,
 * accounting for active ability modifiers, relative elevation vantage (for ranged),
 * vertical reach limits (for melee), and arena boundaries.
 */
export function getAbilityRangeCoords(
  arena: Arena,
  actorCoord: HexCoord,
  ability: Ability,
  cu?: CombatUnit,
  state?: CombatState
): HexCoord[] {
  const effectiveAbility = cu?.abilityModifiers
    ? getEffectiveAbility(ability, cu.abilityModifiers)
    : ability;

  if (checkActiveSourceConditionCap(state, cu?.unit.id, effectiveAbility)) {
    return [];
  }

  if (effectiveAbility.targetType === 'SELF') {
    return arena.hasTile(actorCoord) ? [actorCoord] : [];
  }

  const isWalkableStep = Boolean(effectiveAbility.effects?.some((e) => e.type === 'WALKABLE_STEP'));
  if (isWalkableStep) {
    const isBlinded = Boolean(cu?.activeConditions?.some((c) => c.type === 'BLINDED'));
    const maxSteps = isBlinded ? Math.min(effectiveAbility.range, 1) : effectiveAbility.range;
    if (state && cu) {
      const zocKeys = getBastionZocHexKeys(state, cu.unit.id);
      const roughKeys = getRoughTerrainHexKeys(state);
      const concealedIds = getConcealedOpposingUnitIds(state, cu.unit.id);
      return arena.getReachableHexes(actorCoord, maxSteps, {
        terminalHexKeys: zocKeys,
        roughTerrainHexKeys: roughKeys,
        passableOccupiedUnitIds: concealedIds
      });
    }
    return arena.getReachableHexes(actorCoord, maxSteps);
  }

  const actorElevation = arena.getElevation(actorCoord);

  if (effectiveAbility.range <= 1) {
    const candidates = getHexesInRange(actorCoord, 1);
    const maxReach = effectiveAbility.reachElevationDelta ?? 1;
    const ignoresReach = cu?.passives?.some((p) => p.ignoresElevationPenalty);

    return candidates.filter((coord) => {
      if (!arena.hasTile(coord)) return false;
      const targetElevation = arena.getElevation(coord);
      const elevationDelta = actorElevation - targetElevation;
      if (!ignoresReach && Math.abs(elevationDelta) > maxReach) {
        return false;
      }
      return true;
    });
  }

  // Ranged abilities (range >= 2):
  // Vantage grants +1 range per level of positive elevation difference, and TELEMETRY grants +2 Range.
  const telemetryPadding = state ? 2 : 0;
  const maxPotentialRange = effectiveAbility.range + Math.max(0, actorElevation) + telemetryPadding;
  const candidates = getHexesInRange(actorCoord, maxPotentialRange);

  return candidates.filter((coord) => {
    if (!arena.hasTile(coord)) return false;
    const targetElevation = arena.getElevation(coord);
    if (effectiveAbility.sameElevationOnly && targetElevation !== actorElevation) {
      return false;
    }
    const dist = hexDistance(actorCoord, coord);
    if (effectiveAbility.minRange !== undefined && dist < effectiveAbility.minRange) {
      return false;
    }
    const occId = state ? arena.getUnitAt(coord) : undefined;
    const occCu = occId && state ? state.units.get(occId) : undefined;
    const { effectiveRange } = computeEffectiveRange({
      ability: effectiveAbility,
      actorCu: cu,
      actorElevation,
      targetElevation,
      targetCu: occCu
    });
    return dist <= effectiveRange;
  });
}

function validateElevationReachAndRange(
  actorElevation: number,
  targetElevation: number,
  effectiveAbility: Ability,
  cu: CombatUnit,
  dist: number,
  targetCu?: CombatUnit
): ValidationResult | undefined {
  if (effectiveAbility.minRange !== undefined && dist < effectiveAbility.minRange) {
    return {
      valid: false,
      code: 'MIN_RANGE',
      reason: `Target inside minimum range deadzone (distance ${dist} < min range ${effectiveAbility.minRange}).`
    };
  }
  const { effectiveRange, elevationDelta } = computeEffectiveRange({
    ability: effectiveAbility,
    actorCu: cu,
    actorElevation,
    targetElevation,
    targetCu
  });
  if (effectiveAbility.range <= 1) {
    const maxReach = effectiveAbility.reachElevationDelta ?? 1;
    const ignoresReach = cu.passives?.some((p) => p.ignoresElevationPenalty);
    if (!ignoresReach && Math.abs(elevationDelta) > maxReach) {
      return {
        valid: false,
        code: 'VERTICAL_REACH',
        reason: `Target is vertically out of reach (elevation difference ${Math.abs(elevationDelta)} > reach ${maxReach}).`
      };
    }
  }

  if (dist > effectiveRange) {
    return {
      valid: false,
      code: 'OUT_OF_RANGE',
      reason: `Target out of range (distance ${dist} > range ${effectiveRange}).`
    };
  }
  return undefined;
}

/**
 * Checks if the active unit can legally move to destination.
 */
export function canMove(
  state: CombatState,
  actorUnitId: string,
  destination: HexCoord
): ValidationResult {
  if (state.activeUnitId !== actorUnitId) {
    return { valid: false, code: 'INVALID_ACTOR', reason: 'Unit is not currently active.' };
  }
  const cu = state.units.get(actorUnitId);
  if (!cu || cu.isDefeated) {
    return { valid: false, code: 'INVALID_ACTOR', reason: 'Unit is defeated or does not exist.' };
  }
  if (cu.currentAp < 1) {
    return { valid: false, code: 'INSUFFICIENT_AP', reason: 'Insufficient AP to move (costs 1 AP).' };
  }

  const currentCoord = state.arena.getUnitPosition(actorUnitId);
  if (!currentCoord) {
    return { valid: false, code: 'INVALID_POSITION', reason: 'Unit is not placed on the arena.' };
  }

  const effectiveMove = getEffectiveMove(cu);
  const zocKeys = getBastionZocHexKeys(state, actorUnitId);
  const roughKeys = getRoughTerrainHexKeys(state);
  const concealedIds = getConcealedOpposingUnitIds(state, actorUnitId);
  const reachable = state.arena.getReachableHexes(currentCoord, effectiveMove, {
    terminalHexKeys: zocKeys,
    roughTerrainHexKeys: roughKeys,
    passableOccupiedUnitIds: concealedIds
  });

  if (!reachable.some((h) => h.q === destination.q && h.r === destination.r)) {
    return {
      valid: false,
      code: 'OUT_OF_RANGE',
      reason: `Destination (${destination.q}, ${destination.r}) is not reachable.`
    };
  }

  return { valid: true };
}

export interface AbilityTargetOptions {
  readonly coord?: HexCoord;
  readonly targetUnitId?: string;
  readonly originCoord?: HexCoord;
  readonly ignoreApCheck?: boolean;
}

/**
 * Evaluates whether an ability can be cast against a target,
 * taking into account all active ability modifiers on the caster.
 */
export function canExecuteAbility(
  state: CombatState,
  actorUnitId: string,
  ability: Ability,
  target?: AbilityTargetOptions
): ValidationResult {
  if (state.activeUnitId !== actorUnitId) {
    return { valid: false, code: 'INVALID_ACTOR', reason: 'Unit is not currently active.' };
  }
  const cu = state.units.get(actorUnitId);
  if (!cu || cu.isDefeated) {
    return { valid: false, code: 'INVALID_ACTOR', reason: 'Unit is defeated or does not exist.' };
  }

  const effectiveAbility = getEffectiveAbility(ability, cu.abilityModifiers);

  if (!target?.ignoreApCheck && cu.currentAp < effectiveAbility.apCost) {
    return {
      valid: false,
      code: 'INSUFFICIENT_AP',
      reason: `Insufficient AP (requires ${effectiveAbility.apCost}, has ${cu.currentAp}).`
    };
  }
  if (effectiveAbility.oncePerTurn && cu.abilitiesUsedThisTurn?.includes(effectiveAbility.id)) {
    return {
      valid: false,
      code: 'ONCE_PER_TURN',
      reason: `${effectiveAbility.name} can only be used once per turn.`
    };
  }

  const sourceCapError = checkActiveSourceConditionCap(state, actorUnitId, effectiveAbility);
  if (sourceCapError) return sourceCapError;

  const actorCoord = target?.originCoord ?? state.arena.getUnitPosition(actorUnitId);
  if (!actorCoord) {
    return { valid: false, code: 'INVALID_POSITION', reason: 'Actor not placed on arena.' };
  }

  if (effectiveAbility.targetType === 'SELF') {
    return { valid: true };
  }

  const actorElevation = state.arena.getElevation(actorCoord);

  if (effectiveAbility.targetType === 'HEX') {
    const destCoord = target?.coord ?? (target?.targetUnitId ? state.arena.getUnitPosition(target.targetUnitId) : undefined);
    if (!destCoord) {
      return {
        valid: false,
        code: 'INVALID_POSITION',
        reason: 'Missing destination coordinate for hex-targeted ability.'
      };
    }

    const isWalkableStep = Boolean(effectiveAbility.effects?.some((e) => e.type === 'WALKABLE_STEP'));
    if (isWalkableStep) {
      const isBlinded = Boolean(cu.activeConditions?.some((c) => c.type === 'BLINDED'));
      const maxSteps = isBlinded ? Math.min(effectiveAbility.range, 1) : effectiveAbility.range;
      const zocKeys = getBastionZocHexKeys(state, actorUnitId);
      const roughKeys = getRoughTerrainHexKeys(state);
      const concealedIds = getConcealedOpposingUnitIds(state, actorUnitId);
      const reachable = state.arena.getReachableHexes(actorCoord, maxSteps, {
        terminalHexKeys: zocKeys,
        roughTerrainHexKeys: roughKeys,
        passableOccupiedUnitIds: concealedIds
      });
      if (!reachable.some((h) => h.q === destCoord.q && h.r === destCoord.r)) {
        return {
          valid: false,
          code: 'OUT_OF_RANGE',
          reason: `Destination (${destCoord.q}, ${destCoord.r}) is not reachable within ${maxSteps} walkable step(s).`
        };
      }
      return { valid: true };
    }

    const hexOccupantId = state.arena.getUnitAt(destCoord);
    const hexTargetCu = hexOccupantId ? state.units.get(hexOccupantId) : undefined;
    const dist = hexDistance(actorCoord, destCoord);
    const rangeError = validateElevationReachAndRange(
      actorElevation,
      state.arena.getElevation(destCoord),
      effectiveAbility,
      cu,
      dist,
      hexTargetCu
    );
    if (rangeError) return rangeError;

    const destElevation = state.arena.getElevation(destCoord);
    if (effectiveAbility.sameElevationOnly && destElevation !== actorElevation) {
      return {
        valid: false,
        code: 'VERTICAL_REACH',
        reason: `Target is at a different elevation (${destElevation} vs ${actorElevation}); ${effectiveAbility.name} requires same elevation.`
      };
    }

    const destTile = state.arena.getTile(destCoord);
    if (!destTile) {
      return {
        valid: false,
        code: 'INVALID_POSITION',
        reason: `Destination (${destCoord.q}, ${destCoord.r}) does not exist in arena.`
      };
    }
    if (!destTile.isWalkable) {
      return {
        valid: false,
        code: 'INVALID_POSITION',
        reason: `Destination (${destCoord.q}, ${destCoord.r}) is not walkable.`
      };
    }
    const isAoE = (effectiveAbility.aoeRadius ?? 0) > 0 || Boolean(effectiveAbility.coneTemplate);
    if (!isAoE && destTile.occupiedByUnitId) {
      return {
        valid: false,
        code: 'INVALID_POSITION',
        reason: `Destination (${destCoord.q}, ${destCoord.r}) is already occupied.`
      };
    }

    const isDamaging = effectiveAbility.damageType !== 'NONE';
    const isTeleport = effectiveAbility.effects?.some((e) => e.type === 'TELEPORT');
    const isIndirectArtillery = effectiveAbility.effects?.some(
      (e) => e.type === 'DELAYED_BOMBARDMENT' || e.type === 'SHRAPNEL_RUBBLE'
    );
    if (isDamaging && !isTeleport && !isIndirectArtillery && dist > 1) {
      const obstruction = state.arena.getLineOfSightObstruction(actorCoord, destCoord, {
        isUnitScreening: createLoSScreeningPredicate(state, cu, effectiveAbility)
      });
      if (obstruction) {
        return {
          valid: false,
          code: 'LOS_BLOCKED',
          reason: formatLoSObstructionReason(state, obstruction)
        };
      }
    }

    return { valid: true };
  }

  const targetUnitId =
    effectiveAbility.targetType === 'ALLY' && !target?.targetUnitId
      ? actorUnitId
      : target?.targetUnitId;

  if (effectiveAbility.targetType === 'SINGLE_TARGET' || effectiveAbility.targetType === 'ALLY') {
    if (!targetUnitId) {
      return { valid: false, code: 'INVALID_TARGET', reason: 'Missing target unit.' };
    }
    const targetCu = state.units.get(targetUnitId);
    if (!targetCu || targetCu.isDefeated) {
      return { valid: false, code: 'INVALID_TARGET', reason: 'Target unit does not exist or is defeated.' };
    }
    const targetCoord = state.arena.getUnitPosition(targetUnitId);
    if (!targetCoord) {
      return { valid: false, code: 'INVALID_POSITION', reason: 'Target unit not placed on arena.' };
    }

    if (effectiveAbility.targetType === 'SINGLE_TARGET') {
      if (targetUnitId === actorUnitId) {
        return { valid: false, code: 'INVALID_TARGET', reason: 'Cannot target self with this ability.' };
      }
      if (
        cu.faction &&
        targetCu.faction &&
        cu.faction === targetCu.faction
      ) {
        return { valid: false, code: 'INVALID_TARGET', reason: 'Cannot attack a friendly unit.' };
      }
      for (const cond of targetCu.activeConditions ?? []) {
        const def = getConditionDefinition(cond.type);
        if (def?.canBeTargeted && !def.canBeTargeted(cond, cu, targetCu, effectiveAbility)) {
          return {
            valid: false,
            code: 'CONDITION_BLOCKED',
            reason: 'Cannot target a stealthed unit directly.'
          };
        }
      }
    }

    if (effectiveAbility.targetType === 'ALLY') {
      if (effectiveAbility.effects?.some((e) => e.type === 'POSITION_SWAP') && targetUnitId === actorUnitId) {
        return { valid: false, code: 'INVALID_TARGET', reason: 'Cannot swap positions with self.' };
      }
      if (
        targetUnitId !== actorUnitId &&
        cu.faction &&
        targetCu.faction &&
        cu.faction !== targetCu.faction
      ) {
        return {
          valid: false,
          code: 'INVALID_TARGET',
          reason: 'Cannot cast an ally ability on an enemy unit.'
        };
      }
    }

    const blockedError = checkBlockedByTargetConditions(targetCu, effectiveAbility);
    if (blockedError) return blockedError;

    const dist = hexDistance(actorCoord, targetCoord);
    const rangeError = validateElevationReachAndRange(
      actorElevation,
      state.arena.getElevation(targetCoord),
      effectiveAbility,
      cu,
      dist,
      targetCu
    );
    if (rangeError) return rangeError;

    const isRush = effectiveAbility.effects?.some((e) => e.type === 'RUSH_CHARGE');
    if (isRush) {
      if (dist < 2) {
        return {
          valid: false,
          code: 'MIN_RANGE',
          reason: `${effectiveAbility.name} requires at least 2 hexes of charging distance.`
        };
      }
      const isStraightLine =
        actorCoord.q === targetCoord.q ||
        actorCoord.r === targetCoord.r ||
        actorCoord.q + actorCoord.r === targetCoord.q + targetCoord.r;
      if (!isStraightLine) {
        return {
          valid: false,
          code: 'PATH_BLOCKED',
          reason: `${effectiveAbility.name} must follow an unobstructed straight hex ray.`
        };
      }
      const line = getHexLine(actorCoord, targetCoord);
      for (let i = 1; i < line.length - 1; i++) {
        const hex = line[i];
        const tile = state.arena.getTile(hex);
        if (!tile || !tile.isWalkable) {
          return {
            valid: false,
            code: 'PATH_BLOCKED',
            reason: `Charge trajectory through (${hex.q}, ${hex.r}) is blocked.`
          };
        }
        const occupantId = state.arena.getUnitAt(hex);
        if (occupantId && occupantId !== actorUnitId) {
          return {
            valid: false,
            code: 'PATH_BLOCKED',
            reason: `Charge trajectory is obstructed by a unit at (${hex.q}, ${hex.r}).`
          };
        }
      }
    }

    const isLinePierce = effectiveAbility.effects?.some((e) => e.type === 'LINE_PIERCE');
    if (isLinePierce && dist > 1) {
      const isStraightLine =
        actorCoord.q === targetCoord.q ||
        actorCoord.r === targetCoord.r ||
        actorCoord.q + actorCoord.r === targetCoord.q + targetCoord.r;
      if (!isStraightLine) {
        return {
          valid: false,
          code: 'PATH_BLOCKED',
          reason: `${effectiveAbility.name} must follow a straight hex ray.`
        };
      }
    }

    const isAerialVault = effectiveAbility.effects?.some((e) => e.type === 'AERIAL_VAULT');
    if (isAerialVault) {
      if (dist < 2) {
        return {
          valid: false,
          code: 'MIN_RANGE',
          reason: `${effectiveAbility.name} requires at least 2 hexes of diving distance.`
        };
      }
      const landingHex = resolveAerialVaultLandingHex(state, actorCoord, targetCoord);
      if (!landingHex) {
        return {
          valid: false,
          code: 'PATH_BLOCKED',
          reason: 'Target is surrounded; no valid landing hex.'
        };
      }
    } else {
      const obstruction = state.arena.getLineOfSightObstruction(actorCoord, targetCoord, {
        isUnitScreening: createLoSScreeningPredicate(state, cu, effectiveAbility)
      });
      if (obstruction) {
        return {
          valid: false,
          code: 'LOS_BLOCKED',
          reason: formatLoSObstructionReason(state, obstruction)
        };
      }
    }
  }

  return { valid: true };
}

/**
 * Formats an informative, user-facing explanation for why Line-of-Sight is blocked.
 */
export function formatLoSObstructionReason(
  state: CombatState,
  obstruction: LineOfSightObstruction
): string {
  const { coord, type, elevation, label, occupiedByUnitId } = obstruction;
  const hexStr = `(${coord.q}, ${coord.r})`;

  switch (type) {
    case 'UNIT': {
      const blockingUnit = occupiedByUnitId ? state.units.get(occupiedByUnitId) : undefined;
      const unitName = blockingUnit?.unit?.name ?? 'a unit';
      return `Line-of-Sight is blocked: screened by ${unitName} at ${hexStr}.`;
    }
    case 'OBSTACLE': {
      const obstacleLabel = label ? label : 'an obstacle';
      return `Line-of-Sight is blocked by ${obstacleLabel} at ${hexStr}.`;
    }
    case 'HILL': {
      return `Line-of-Sight is blocked by high terrain (+${elevation}) at ${hexStr}.`;
    }
    case 'VOID':
    default: {
      return `Line-of-Sight is blocked at ${hexStr}.`;
    }
  }
}

