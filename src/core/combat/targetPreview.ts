import { Ability } from '../types/ability';
import { HexCoord, hexDistance, CombatArc, getCombatArc, getHexesInRange, getHexNeighbors, getHexNeighbor, hexEquals, getForwardConeHexes, getDirectionBetween } from '../grid/hex';
import { CombatState } from './types';
import { TriadAttributes } from '../types/stats';
import {
  getEffectiveArmor,
  getEffectiveWard,
  createLoSScreeningPredicate,
  hasFriendlyAoEExclusion,
  isFriendlyUnit
} from './effectiveVitals';
import { canExecuteAbility, formatLoSObstructionReason } from './validator';
import { computeEffectiveRange } from './range';
import { computeConditionalDamageBonuses } from './damageEngine';
import {
  evaluateRollPassives,
  doesAbilityMatchConsecutiveHitCombo,
  evaluateConsecutiveHitComboBonus,
  evaluateAbilityCycleBonus
} from './passives';
import { isEffectInDistanceBand } from './effects/registry';
import { isFlankOrRear } from './flanking';
import { getEffectiveAbility } from './modifiers';
import { evaluateAttackRollContext } from './attackRoll';
import { hasBastionRangedCover } from './bastionStance';
import { resolveAerialVaultLandingHex } from './aerialVault';
import { isUnitConcealedFromPlayer } from './conditions';
import { RollAdvantage } from './dice';
import { COMBAT_RESOLUTION_CONFIG } from '../config/balance';

export interface AbilityCyclePreviewInfo {
  readonly passiveName: string;
  readonly nextStep: number;
  readonly cycleLength: number;
  readonly willTriggerClimax: boolean;
  readonly isRepeatBreak: boolean;
  readonly breakWarning?: string;
}

/**
 * Tactical metrics for secondary targets within an AoE blast zone.
 */
export interface SplashTargetMetrics {
  readonly targetUnitId: string;
  readonly targetName: string;
  readonly toHitChance: number;
  readonly targetDefense: number;
  readonly defenseType: 'Evasion' | 'Resolve';
  readonly minDamage: number;
  readonly maxDamage: number;
  readonly expectedDamage: number;
  readonly mitigation: number;
  readonly isAlly: boolean;
}

/**
 * Authoritative tactical calculations for an ability projected against a target.
 * Shared directly between the UI target preview and the AI decision engine.
 */
export interface AbilityMetrics {
  readonly targetUnitId: string;
  readonly targetName: string;
  readonly toHitChance: number;
  readonly targetDefense: number;
  readonly defenseType: 'Evasion' | 'Resolve';
  readonly minDamage: number;
  readonly maxDamage: number;
  readonly expectedDamage: number;
  readonly isFlankAdvantage: boolean;
  readonly combatArc: CombatArc;
  readonly hasLoS: boolean;
  readonly blockReason?: string;
  readonly diceDescription: string;
  readonly mitigation: number;
  readonly mitigationType?: 'Armor' | 'Ward';
  readonly targetCurrentHp?: number;
  readonly targetMaxHp?: number;
  readonly isDamaging: boolean;
  readonly rollAdvantage?: RollAdvantage;
  readonly elevationVantageRange?: number;
  readonly strikeCount?: number;
  readonly splashUnits?: readonly SplashTargetMetrics[];
  readonly abilityCyclePreview?: AbilityCyclePreviewInfo;
}

/**
 * Preview summary formatted for UI presentation.
 */
export interface TargetPreview {
  readonly targetUnitId: string;
  readonly targetName: string;
  readonly toHitChance: number;
  readonly targetDefense: number;
  readonly defenseType: 'Evasion' | 'Resolve';
  readonly diceDescription: string;
  readonly damageRange: string;
  readonly isBlockedLoS: boolean;
  readonly blockReason?: string;
  readonly expectedDamage: number;
  readonly combatArc: CombatArc;
  readonly isFlankAdvantage: boolean;
  readonly hasLoS: boolean;
  readonly mitigation: number;
  readonly mitigationType?: 'Armor' | 'Ward';
  readonly targetCurrentHp?: number;
  readonly targetMaxHp?: number;
  readonly rollAdvantage?: RollAdvantage;
  readonly elevationVantageRange?: number;
  readonly strikeCount?: number;
  readonly splashUnits?: readonly SplashTargetMetrics[];
  readonly abilityCyclePreview?: AbilityCyclePreviewInfo;
}

function getMitigationForDamageType(
  damageType: Ability['damageType'],
  cu: Parameters<typeof getEffectiveArmor>[0]
): number {
  return damageType === 'PHYSICAL' ? getEffectiveArmor(cu) : getEffectiveWard(cu);
}

function formatAttributeLabel(attr?: keyof TriadAttributes): string {
  if (attr === 'force') return 'Force';
  if (attr === 'finesse') return 'Finesse';
  if (attr === 'focus') return 'Focus';
  return '';
}

/**
 * Pure calculation function projecting hit rates, damage range, and combat arcs.
 * Supports an optional hypothetical originCoord for zero-clone spatial lookahead.
 */
export function computeAbilityMetrics(
  state: CombatState,
  actorUnitId: string,
  ability: Ability,
  targetCoord: HexCoord,
  originCoord?: HexCoord
): AbilityMetrics | null {
  const actorCu = state.units.get(actorUnitId);
  const effectiveOrigin = originCoord ?? state.arena.getUnitPosition(actorUnitId);
  if (!actorCu || !effectiveOrigin) {
    return null;
  }

  const effectiveAbility = getEffectiveAbility(ability, actorCu.abilityModifiers);
  const isHexTarget = effectiveAbility.targetType === 'HEX';
  const isSelf = effectiveAbility.targetType === 'SELF';

  const targetUnitId =
    isSelf
      ? actorUnitId
      : state.arena.getUnitAt(targetCoord);

  // If not a HEX target and there's no unit, we cannot target
  if (!targetUnitId && !isHexTarget) return null;

  const rawTargetCu = targetUnitId ? state.units.get(targetUnitId) : undefined;
  if (targetUnitId && (!rawTargetCu || rawTargetCu.isDefeated)) return null;

  const concealHostileStealth = actorCu.faction === 'PLAYER';
  const isConcealedCenterTarget =
    concealHostileStealth && isUnitConcealedFromPlayer(rawTargetCu);
  const excludeAllies =
    hasFriendlyAoEExclusion(actorCu) ||
    Boolean(effectiveAbility.effects?.some((e) => e.type === 'ALLY_REFRACTION'));
  const isSparedCenterAlly =
    isHexTarget &&
    effectiveAbility.damageType !== 'NONE' &&
    Boolean(rawTargetCu) &&
    excludeAllies &&
    isFriendlyUnit(actorCu, rawTargetCu);
  const targetCu = isSparedCenterAlly || isConcealedCenterTarget ? undefined : rawTargetCu;

  const actorElevation = state.arena.getElevation(effectiveOrigin);
  const targetElevation = state.arena.getElevation(targetCoord);
  const { effectiveRange: maxRange, elevationVantageRange } = computeEffectiveRange({
    ability: effectiveAbility,
    actorCu,
    actorElevation,
    targetElevation,
    targetCu
  });

  const dist = hexDistance(effectiveOrigin, targetCoord);
  if (!isSelf && effectiveAbility.minRange !== undefined && dist < effectiveAbility.minRange) {
    return null;
  }
  if (dist > maxRange && !isSelf) {
    return null;
  }

  const validation = canExecuteAbility(state, actorUnitId, effectiveAbility, {
    coord: targetCoord,
    targetUnitId: targetUnitId ?? undefined,
    originCoord: effectiveOrigin,
    ignoreApCheck: true
  });

  if (!validation.valid && validation.code !== 'LOS_BLOCKED') {
    return null;
  }

  const isAerialVault = effectiveAbility.effects?.some((e) => e.type === 'AERIAL_VAULT');
  const projectedLanding = isAerialVault
    ? resolveAerialVaultLandingHex(state, effectiveOrigin, targetCoord)
    : undefined;
  const strikeOrigin = projectedLanding ?? effectiveOrigin;

  const isIndirectArtillery = effectiveAbility.effects?.some(
    (e) => e.type === 'DELAYED_BOMBARDMENT' || e.type === 'SHRAPNEL_RUBBLE'
  );
  const obstruction = isAerialVault || isIndirectArtillery
    ? null
    : state.arena.getLineOfSightObstruction(effectiveOrigin, targetCoord, {
        isUnitScreening: createLoSScreeningPredicate(state, actorCu, effectiveAbility)
      });
  const hasLoS = obstruction === null;
  const blockReason = obstruction ? formatLoSObstructionReason(state, obstruction) : undefined;

  // Evaluate secondary splash targets across blast radius / cone area
  const isCone = Boolean(effectiveAbility.coneTemplate);
  const splashUnits: SplashTargetMetrics[] = [];
  if ((effectiveAbility.aoeRadius ?? 0) > 0 || isCone) {
    const splashOrigin = isAerialVault && projectedLanding ? projectedLanding : targetCoord;
    const aoeHexes = isCone
      ? getForwardConeHexes(strikeOrigin, getDirectionBetween(strikeOrigin, targetCoord))
      : getHexesInRange(splashOrigin, effectiveAbility.aoeRadius!);
    const primaryDamageEffect = effectiveAbility.effects?.find((e) => e.type === 'DAMAGE');
    const defaultSplashProfile = primaryDamageEffect?.damageProfile
      ? { count: primaryDamageEffect.damageProfile.count, sides: primaryDamageEffect.damageProfile.sides, modifierAttribute: primaryDamageEffect.damageProfile.modifierAttribute }
      : undefined;
    const splashProfile = effectiveAbility.splashDamageProfile ?? defaultSplashProfile;
    const splashFlatDamage = effectiveAbility.splashDamageProfile ? 0 : (primaryDamageEffect?.flatDamage ?? 0);
    const splashAttr = splashProfile && 'modifierAttribute' in splashProfile ? (splashProfile.modifierAttribute as keyof TriadAttributes | undefined) : undefined;
    const splashAttrMod = (splashAttr ? actorCu.unit.baseAttributes[splashAttr] : 0) + splashFlatDamage;

    for (const hex of aoeHexes) {
      if (targetCu && hexEquals(hex, targetCoord)) continue;
      if (projectedLanding && hexEquals(hex, projectedLanding)) continue;
      const secUnitId = state.arena.getUnitAt(hex);
      if (!secUnitId || secUnitId === actorUnitId) continue;
      const secCu = state.units.get(secUnitId);
      if (!secCu || secCu.isDefeated || secCu.currentHp <= 0) continue;
      if (concealHostileStealth && isUnitConcealedFromPlayer(secCu)) continue;
      const isAlly = isFriendlyUnit(actorCu, secCu);
      if (excludeAllies && isAlly) continue;

      const secElevDelta = state.arena.getElevation(strikeOrigin) - state.arena.getElevation(hex);
      const splashRollContext = evaluateAttackRollContext(actorCu, secCu, effectiveAbility, {
        state,
        originCoord: strikeOrigin,
        targetCoord: hex,
        elevationDelta: secElevDelta
      });

      const splashToHit = Math.round(splashRollContext.hitProbability * 100);
      const splashMitigation = getMitigationForDamageType(effectiveAbility.damageType, secCu);
      const secVirtualElevDelta =
        state.arena.getElevation(strikeOrigin) + (actorCu.virtualElevation ?? 0) -
        (state.arena.getElevation(hex) + (secCu.virtualElevation ?? 0));
      const secConditionalFlat = computeConditionalDamageBonuses(
        effectiveAbility,
        actorCu,
        secCu,
        secVirtualElevDelta
      ).flatBonus;

      const sCount = splashProfile?.count ?? 0;
      const sSides = splashProfile?.sides ?? 0;
      const totalSplashMod = splashAttrMod + secConditionalFlat;
      const sMin = Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, sCount + totalSplashMod - splashMitigation);
      const sMax = Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, sCount * sSides + totalSplashMod - splashMitigation);
      const avgBase = sCount * ((sSides + 1) / 2);
      const avgHit = Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, avgBase + totalSplashMod - splashMitigation);
      const expDmg = Math.round((splashToHit / 100) * avgHit * 10) / 10;

      splashUnits.push({
        targetUnitId: secCu.unit.id,
        targetName: secCu.unit.name,
        toHitChance: splashToHit,
        targetDefense: splashRollContext.targetDefense,
        defenseType: splashRollContext.defenseType,
        minDamage: sMin,
        maxDamage: sMax,
        expectedDamage: expDmg,
        mitigation: splashMitigation,
        isAlly
      });
    }
  }

  // Evaluate LINE_PIERCE secondary rear-hex target (e.g. Piercing Thrust or Skewer Shard)
  const linePierceEffect = effectiveAbility.effects?.find(
    (e) => e.type === 'LINE_PIERCE' && isEffectInDistanceBand(e, dist)
  );
  if (linePierceEffect && targetCu) {
    const dir = getDirectionBetween(effectiveOrigin, targetCoord);
    const rearHex = getHexNeighbor(targetCoord, dir);
    const rearUnitId = state.arena.getUnitAt(rearHex);
    if (rearUnitId && rearUnitId !== actorUnitId && rearUnitId !== targetCu.unit.id) {
      const rearCu = state.units.get(rearUnitId);
      if (rearCu && !rearCu.isDefeated && rearCu.currentHp > 0 && !(concealHostileStealth && isUnitConcealedFromPlayer(rearCu))) {
        const isAlly = isFriendlyUnit(actorCu, rearCu);
        if (!(excludeAllies && isAlly)) {
          const rawProfile = linePierceEffect.damageProfile ?? {
            count: 1,
            sides: 4,
            modifierAttribute: 'force' as const
          };
          const pierceAttrMod =
            !linePierceEffect.unscaled && rawProfile.modifierAttribute
              ? (actorCu.unit.baseAttributes[rawProfile.modifierAttribute] ?? 0)
              : 0;
          const rearMitigation = getMitigationForDamageType(effectiveAbility.damageType, rearCu);
          const rearConditionalFlat = computeConditionalDamageBonuses(
            effectiveAbility,
            actorCu,
            rearCu
          ).flatBonus;
          const totalPierceMod = pierceAttrMod + rearConditionalFlat;
          const pMin = Math.max(
            COMBAT_RESOLUTION_CONFIG.minimumDamage,
            rawProfile.count + totalPierceMod - rearMitigation
          );
          const pMax = Math.max(
            COMBAT_RESOLUTION_CONFIG.minimumDamage,
            rawProfile.count * rawProfile.sides + totalPierceMod - rearMitigation
          );
          const avgHit = Math.max(
            COMBAT_RESOLUTION_CONFIG.minimumDamage,
            rawProfile.count * ((rawProfile.sides + 1) / 2) + totalPierceMod - rearMitigation
          );
          const primaryRollCtx = evaluateAttackRollContext(actorCu, targetCu, effectiveAbility, {
            state,
            originCoord: strikeOrigin,
            targetCoord,
            elevationDelta: state.arena.getElevation(strikeOrigin) - targetElevation
          });
          const pierceChance = Math.round(primaryRollCtx.hitProbability * 100);
          const expDmg = Math.round((pierceChance / 100) * avgHit * 10) / 10;
          splashUnits.push({
            targetUnitId: rearCu.unit.id,
            targetName: rearCu.unit.name,
            toHitChance: pierceChance,
            targetDefense: primaryRollCtx.targetDefense,
            defenseType: primaryRollCtx.defenseType,
            minDamage: pMin,
            maxDamage: pMax,
            expectedDamage: expDmg,
            mitigation: rearMitigation,
            isAlly
          });
        }
      }
    }
  }

  // Handle ground-targeted hex with no direct center unit
  if (!targetCu) {
    if (splashUnits.length === 0) {
      return null;
    }

    const hostiles = splashUnits.filter((s) => !s.isAlly);
    const splashExpected = Math.round(hostiles.reduce((acc, s) => acc + s.expectedDamage, 0) * 10) / 10;
    const avgHitChance = Math.round(splashUnits.reduce((acc, s) => acc + s.toHitChance, 0) / splashUnits.length);
    const minDmg = splashUnits.length > 0 ? Math.min(...splashUnits.map((s) => s.minDamage)) : 0;
    const maxDmg = splashUnits.length > 0 ? Math.max(...splashUnits.map((s) => s.maxDamage)) : 0;
    const diceProfile = isCone
      ? (effectiveAbility.effects?.find((e) => e.type === 'DAMAGE')?.damageProfile ?? effectiveAbility.splashDamageProfile)
      : effectiveAbility.splashDamageProfile;
    const coneAttr =
      diceProfile && 'modifierAttribute' in diceProfile
        ? formatAttributeLabel(diceProfile.modifierAttribute as keyof TriadAttributes | undefined)
        : '';
    const diceDesc = isCone
      ? (diceProfile ? `${diceProfile.count}d${diceProfile.sides}${coneAttr ? ` + ${coneAttr}` : ''} (Cone)` : `${effectiveAbility.name} (Cone)`)
      : (diceProfile ? `${diceProfile.count}d${diceProfile.sides} (Splash)` : 'AoE Blast');

    return {
      targetUnitId: '',
      targetName: isCone ? `${effectiveAbility.name} (${splashUnits.length} targets)` : `Ground Blast (${splashUnits.length} targets)`,
      toHitChance: avgHitChance,
      targetDefense: splashUnits[0].targetDefense,
      defenseType: splashUnits[0].defenseType,
      minDamage: minDmg,
      maxDamage: maxDmg,
      expectedDamage: splashExpected,
      isFlankAdvantage: false,
      combatArc: 'FRONT',
      hasLoS,
      blockReason,
      diceDescription: diceDesc,
      mitigation: splashUnits[0].mitigation,
      isDamaging: true,
      rollAdvantage: 'NORMAL',
      elevationVantageRange,
      splashUnits
    };
  }

  // Direct center unit calculations
  const combatArc = getCombatArc(targetCu.facing, targetCoord, strikeOrigin);
  let isFlankAdvantage = false;
  let bonusDamageProfile = undefined;
  let conditionalRollBonus = 0;
  let conditionalExtraFlatDamage = 0;

  const flankEffect = effectiveAbility.effects?.find((e) => e.condition === 'FLANK_OR_REAR');
  if (flankEffect) {
    // Check if attacker arc is Flank/Rear or if an allied pincer exists
    if (combatArc === 'FLANK' || combatArc === 'REAR' || isFlankOrRear(state, actorUnitId, targetCu.unit.id)) {
      isFlankAdvantage = Boolean(flankEffect.grantsAdvantage);
      if (flankEffect.attackRollBonus) {
        conditionalRollBonus += flankEffect.attackRollBonus;
      }
      bonusDamageProfile = flankEffect.bonusDamage;
    }
  }

  let isChallengedAdvantage = false;
  const challengedEffect = effectiveAbility.effects?.find((e) => e.condition === 'TARGET_CHALLENGED');
  if (challengedEffect) {
    const isTargetChallenged = targetCu.activeConditions?.some((c) => c.type === 'CHALLENGED');
    if (isTargetChallenged) {
      isChallengedAdvantage = Boolean(challengedEffect.grantsAdvantage);
      if (challengedEffect.attackRollBonus) {
        conditionalRollBonus += challengedEffect.attackRollBonus;
      }
      bonusDamageProfile = challengedEffect.bonusDamage;
    }
  }

  const distributiveEffect = effectiveAbility.effects?.find((e) => e.type === 'DISTRIBUTIVE_PROOF');
  if (distributiveEffect && targetCu) {
    let adjacentTargetAllies = 0;
    for (const neighbor of getHexNeighbors(targetCoord)) {
      const occId = state.arena.getUnitAt(neighbor);
      if (!occId || occId === targetCu.unit.id) continue;
      const occCu = state.units.get(occId);
      if (occCu && !occCu.isDefeated && occCu.currentHp > 0 && isFriendlyUnit(targetCu, occCu)) {
        adjacentTargetAllies++;
      }
    }
    if (adjacentTargetAllies === 0) {
      if (distributiveEffect.bonusDamage) {
        bonusDamageProfile = distributiveEffect.bonusDamage;
      }
      if (distributiveEffect.isolatedFlatDamage) {
        conditionalExtraFlatDamage += distributiveEffect.isolatedFlatDamage;
      }
    } else if (adjacentTargetAllies >= 1) {
      const isFlatShardSplash = distributiveEffect.clusteredFlatDamage !== undefined;
      const distProfile = distributiveEffect.damageProfile ?? { count: 1, sides: 4 };
      const primaryRollCtxForFlat = isFlatShardSplash
        ? evaluateAttackRollContext(actorCu, targetCu, effectiveAbility, {
            state,
            originCoord: strikeOrigin,
            targetCoord,
            elevationDelta: state.arena.getElevation(strikeOrigin) - targetElevation,
            rollBonus: conditionalRollBonus
          })
        : undefined;

      for (const neighbor of getHexNeighbors(targetCoord)) {
        const occId = state.arena.getUnitAt(neighbor);
        if (!occId || occId === actorUnitId || occId === targetCu.unit.id) continue;
        const adjCu = state.units.get(occId);
        if (!adjCu || adjCu.isDefeated || adjCu.currentHp <= 0) continue;
        if (concealHostileStealth && isUnitConcealedFromPlayer(adjCu)) continue;
        const isAlly = isFriendlyUnit(actorCu, adjCu);
        if (excludeAllies && isAlly) continue;

        const adjMitigation = getMitigationForDamageType(effectiveAbility.damageType, adjCu);
        if (isFlatShardSplash && primaryRollCtxForFlat) {
          const flatAmt = Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, distributiveEffect.clusteredFlatDamage!);
          const flatChance = Math.round(primaryRollCtxForFlat.hitProbability * 100);
          const expDmg = Math.round((flatChance / 100) * flatAmt * 10) / 10;
          splashUnits.push({
            targetUnitId: adjCu.unit.id,
            targetName: adjCu.unit.name,
            toHitChance: flatChance,
            targetDefense: primaryRollCtxForFlat.targetDefense,
            defenseType: primaryRollCtxForFlat.defenseType,
            minDamage: flatAmt,
            maxDamage: flatAmt,
            expectedDamage: expDmg,
            mitigation: adjMitigation,
            isAlly
          });
        } else {
          const adjElevDelta = state.arena.getElevation(strikeOrigin) - state.arena.getElevation(neighbor);
          const adjRollContext = evaluateAttackRollContext(actorCu, adjCu, effectiveAbility, {
            state,
            originCoord: strikeOrigin,
            targetCoord: neighbor,
            elevationDelta: adjElevDelta
          });
          const adjToHit = Math.round(adjRollContext.hitProbability * 100);
          const dMin = Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, distProfile.count - adjMitigation);
          const dMax = Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, distProfile.count * distProfile.sides - adjMitigation);
          const avgHit = Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, distProfile.count * ((distProfile.sides + 1) / 2) - adjMitigation);
          const expDmg = Math.round((adjToHit / 100) * avgHit * 10) / 10;
          splashUnits.push({
            targetUnitId: adjCu.unit.id,
            targetName: adjCu.unit.name,
            toHitChance: adjToHit,
            targetDefense: adjRollContext.targetDefense,
            defenseType: adjRollContext.defenseType,
            minDamage: dMin,
            maxDamage: dMax,
            expectedDamage: expDmg,
            mitigation: adjMitigation,
            isAlly
          });
        }
      }
    }
  }

  // Evaluate declarative passive roll modifiers without consuming turn charges
  const passiveRoll = evaluateRollPassives(actorCu, { consume: false });
  const hasTacticalAdvantage = isFlankAdvantage || isChallengedAdvantage || passiveRoll.grantsAdvantage;

  // Evaluate centralized attack roll context (pass physical delta; evaluateAttackRollContext applies virtualElevation once)
  const strikeElev = state.arena.getElevation(strikeOrigin);
  const physicalStrikeElevDelta = strikeElev - targetElevation;
  const rollContext = evaluateAttackRollContext(actorCu, targetCu, effectiveAbility, {
    state,
    originCoord: strikeOrigin,
    targetCoord,
    elevationDelta: physicalStrikeElevDelta,
    rollBonus: conditionalRollBonus,
    advantage: hasTacticalAdvantage ? 'ADVANTAGE' : undefined
  });

  // Damage effect lookup
  const damageEffect = effectiveAbility.effects?.find((e) => e.type === 'DAMAGE');
  const diceProfile = damageEffect?.damageProfile;
  const flatDamage = (damageEffect?.flatDamage ?? 0) + conditionalExtraFlatDamage;

  const toHitChance = Math.round(rollContext.hitProbability * 100);

  const damageAttr = diceProfile?.modifierAttribute;
  const actorVirtual = actorCu.virtualElevation ?? 0;
  const targetVirtual = targetCu.virtualElevation ?? 0;
  const actorElev = (effectiveOrigin ? state.arena.getElevation(effectiveOrigin) : 0) + actorVirtual;
  const targetElev = (targetCoord ? state.arena.getElevation(targetCoord) : 0) + targetVirtual;
  const elevDelta = actorElev - targetElev;
  const passiveFlatBonus = computeConditionalDamageBonuses(
    effectiveAbility,
    actorCu,
    targetCu,
    elevDelta
  ).flatBonus;
  const damageModifier =
    (damageAttr ? actorCu.unit.baseAttributes[damageAttr] : 0) + flatDamage + passiveFlatBonus;

  const bonusCount = bonusDamageProfile?.count ?? 0;
  const bonusSides = bonusDamageProfile?.sides ?? 0;

  const strikeCount = Math.max(1, effectiveAbility.strikeCount ?? 1);

  let diceDesc = diceProfile
    ? `${diceProfile.count}d${diceProfile.sides} + ${damageAttr ?? ''}`
    : 'Support';
  if (flatDamage > 0) {
    diceDesc += ` +${flatDamage}`;
  }
  if (bonusDamageProfile) {
    diceDesc += ` (+${bonusCount}d${bonusSides})`;
  }
  if (strikeCount > 1 && (diceProfile || flatDamage > 0)) {
    diceDesc = `${strikeCount}× ${diceDesc}`;
  }

  const mitigationType: 'Armor' | 'Ward' =
    effectiveAbility.damageType === 'PHYSICAL' ? 'Armor' : 'Ward';
  const mitigation = getMitigationForDamageType(effectiveAbility.damageType, targetCu);

  if (!diceProfile && flatDamage === 0) {
    return {
      targetUnitId: targetCu.unit.id,
      targetName: targetCu.unit.name,
      toHitChance: 100,
      targetDefense: rollContext.targetDefense,
      defenseType: rollContext.defenseType,
      minDamage: 0,
      maxDamage: 0,
      expectedDamage: 0,
      isFlankAdvantage,
      combatArc,
      hasLoS,
      diceDescription: diceDesc,
      mitigation: 0,
      targetCurrentHp: targetCu.currentHp,
      targetMaxHp: targetCu.unit.effectiveVitals.maxHp,
      isDamaging: false,
      rollAdvantage: 'NORMAL',
      elevationVantageRange,
      splashUnits: splashUnits.length > 0 ? splashUnits : undefined
    };
  }

  const baseCount = diceProfile?.count ?? 0;
  const baseSides = diceProfile?.sides ?? 0;

  const hasCover = hasBastionRangedCover(state, targetCu, effectiveOrigin, effectiveAbility);
  const applyCover = (dmg: number): number =>
    hasCover
      ? Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, Math.floor(dmg * COMBAT_RESOLUTION_CONFIG.bastionCoverDamageMultiplier))
      : dmg;

  let minDmg = applyCover(
    Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, baseCount + bonusCount + damageModifier - mitigation)
  );
  let maxDmg = applyCover(
    Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, baseCount * baseSides + bonusCount * bonusSides + damageModifier - mitigation)
  );

  const avgBaseRoll = baseCount * ((baseSides + 1) / 2);
  const avgBonusRoll = bonusCount * ((bonusSides + 1) / 2);
  const avgUnmitigated = avgBaseRoll + avgBonusRoll + damageModifier;
  const avgHitDamage = applyCover(
    Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, avgUnmitigated - mitigation)
  );

  let centerExpectedDamage: number;
  if (strikeCount > 1) {
    const shardFlat = damageEffect?.shardFlatDamage ?? 0;
    const shardExtraDice = damageEffect?.shardExtraDiceCount ?? 0;
    const perStrikeCount = Math.max(0, baseCount - shardExtraDice);
    const perStrikeModifier = damageModifier - shardFlat;

    const repeatStrikeMin = applyCover(
      Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, perStrikeCount + bonusCount + perStrikeModifier - mitigation)
    );
    const repeatStrikeMax = applyCover(
      Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, perStrikeCount * baseSides + bonusCount * bonusSides + perStrikeModifier - mitigation)
    );

    minDmg = minDmg + (strikeCount - 1) * repeatStrikeMin;
    maxDmg = maxDmg + (strikeCount - 1) * repeatStrikeMax;

    const repeatAvgBaseRoll = perStrikeCount * ((baseSides + 1) / 2);
    const initialHits = actorCu.consecutiveHitsByTargetThisTurn?.[targetCu.unit.id] ?? 0;
    const matchingCombos = (actorCu.passives ?? [])
      .map((p) => p.consecutiveHitCombo)
      .filter((c): c is NonNullable<typeof c> => Boolean(c && doesAbilityMatchConsecutiveHitCombo(effectiveAbility, c)));
    const baseCombo = evaluateConsecutiveHitComboBonus(actorCu, targetCu, effectiveAbility);

    const computeHitProb = (netMod: number): number => {
      const needed = Math.max(1, Math.min(20, rollContext.targetDefense - netMod));
      const rawP = Math.max(0.05, Math.min(0.95, (21 - needed) / 20));
      const p =
        rollContext.finalAdvantage === 'ADVANTAGE'
          ? 1 - Math.pow(1 - rawP, 2)
          : rollContext.finalAdvantage === 'DISADVANTAGE'
            ? Math.pow(rawP, 2)
            : rawP;
      return Math.max(0.05, Math.min(0.95, p));
    };

    // Track exact probability mass over (extraHitsLanded, shardBonusConsumed) across 1..strikeCount
    let states = new Map<string, { extraHits: number; shardConsumed: boolean; prob: number }>();
    states.set('0:0', { extraHits: 0, shardConsumed: false, prob: 1 });
    let totalExpected = 0;

    for (let s = 0; s < strikeCount; s++) {
      const nextStates = new Map<string, { extraHits: number; shardConsumed: boolean; prob: number }>();
      for (const st of states.values()) {
        const totalHits = initialHits + st.extraHits;
        let comboAtkDelta = 0;
        let comboDmgDelta = 0;
        if (matchingCombos.length > 0) {
          let totalComboAtk = 0;
          let totalComboDmg = 0;
          for (const combo of matchingCombos) {
            const stacks = Math.min(combo.maxStacks, totalHits);
            totalComboAtk += stacks * combo.attackRollPerStack;
            totalComboDmg += stacks * (combo.flatDamagePerStack ?? 0);
          }
          comboAtkDelta = totalComboAtk - baseCombo.attackRollBonus;
          comboDmgDelta = totalComboDmg - baseCombo.flatDamageBonus;
        }

        const pHit = computeHitProb(rollContext.netModifier + comboAtkDelta);
        const strikeUnmitigated = st.shardConsumed
          ? repeatAvgBaseRoll + avgBonusRoll + perStrikeModifier + comboDmgDelta
          : avgBaseRoll + avgBonusRoll + damageModifier + comboDmgDelta;
        const strikeAvgDmg = applyCover(
          Math.max(COMBAT_RESOLUTION_CONFIG.minimumDamage, strikeUnmitigated - mitigation)
        );
        totalExpected += st.prob * pHit * strikeAvgDmg;

        const hitExtra = st.extraHits + (matchingCombos.length > 0 ? 1 : 0);
        const hitKey = `${hitExtra}:1`;
        const prevHit = nextStates.get(hitKey);
        nextStates.set(hitKey, {
          extraHits: hitExtra,
          shardConsumed: true,
          prob: (prevHit?.prob ?? 0) + st.prob * pHit
        });

        const missKey = `${st.extraHits}:${st.shardConsumed ? 1 : 0}`;
        const prevMiss = nextStates.get(missKey);
        nextStates.set(missKey, {
          extraHits: st.extraHits,
          shardConsumed: st.shardConsumed,
          prob: (prevMiss?.prob ?? 0) + st.prob * (1 - pHit)
        });
      }
      states = nextStates;
    }

    centerExpectedDamage = Math.round(totalExpected * 10) / 10;
  } else {
    centerExpectedDamage = Math.round((toHitChance / 100) * avgHitDamage * 10) / 10;
  }

  const enemySplashExpDmg = splashUnits
    .filter((s) => !s.isAlly)
    .reduce((acc, s) => acc + s.expectedDamage, 0);
  const totalExpectedDamage = Math.round((centerExpectedDamage + enemySplashExpDmg) * 10) / 10;

  const cycleEval = evaluateAbilityCycleBonus(actorCu, effectiveAbility);
  const abilityCyclePreview: AbilityCyclePreviewInfo | undefined =
    cycleEval.isEligible && cycleEval.passive
      ? {
          passiveName: cycleEval.passive.name,
          nextStep: cycleEval.stepNumber,
          cycleLength: cycleEval.cycleLength,
          willTriggerClimax: cycleEval.willTriggerClimax,
          isRepeatBreak: cycleEval.isRepeatBreak,
          ...(cycleEval.isRepeatBreak
            ? { breakWarning: `Repeats used ability — breaks ${cycleEval.passive.name} cycle` }
            : {})
        }
      : undefined;

  return {
    targetUnitId: targetCu.unit.id,
    targetName: targetCu.unit.name,
    toHitChance,
    targetDefense: rollContext.targetDefense,
    defenseType: rollContext.defenseType,
    minDamage: minDmg,
    maxDamage: maxDmg,
    expectedDamage: totalExpectedDamage,
    isFlankAdvantage,
    combatArc,
    hasLoS,
    blockReason,
    diceDescription: diceDesc,
    mitigation,
    mitigationType,
    targetCurrentHp: targetCu.currentHp,
    targetMaxHp: targetCu.unit.effectiveVitals.maxHp,
    isDamaging: true,
    rollAdvantage: rollContext.finalAdvantage,
    elevationVantageRange,
    strikeCount: strikeCount > 1 ? strikeCount : undefined,
    splashUnits: splashUnits.length > 0 ? splashUnits : undefined,
    ...(abilityCyclePreview ? { abilityCyclePreview } : {})
  };
}

/**
 * Computes a target preview for UI display when hovering a candidate target hex.
 */
export function computeTargetPreview(
  state: CombatState,
  actorUnitId: string,
  ability: Ability,
  targetCoord: HexCoord,
  originCoord?: HexCoord
): TargetPreview | null {
  const metrics = computeAbilityMetrics(state, actorUnitId, ability, targetCoord, originCoord);
  if (!metrics) return null;

  let damageRange = 'Buff';
  if (metrics.isDamaging) {
    if (!metrics.targetUnitId) {
      damageRange = `${metrics.minDamage} – ${metrics.maxDamage} (Splash)`;
    } else {
      const mitigationLabel = metrics.mitigationType ?? 'Armor';
      damageRange = `${metrics.minDamage} – ${metrics.maxDamage} (${mitigationLabel}: ${metrics.mitigation})`;
    }
  }

  return {
    targetUnitId: metrics.targetUnitId,
    targetName: metrics.targetName,
    toHitChance: metrics.toHitChance,
    targetDefense: metrics.targetDefense,
    defenseType: metrics.defenseType,
    diceDescription: metrics.diceDescription,
    damageRange,
    isBlockedLoS: !metrics.hasLoS,
    blockReason: !metrics.hasLoS ? (metrics.blockReason ?? 'Line-of-Sight is screened/blocked') : undefined,
    expectedDamage: metrics.expectedDamage,
    combatArc: metrics.combatArc,
    isFlankAdvantage: metrics.isFlankAdvantage,
    hasLoS: metrics.hasLoS,
    mitigation: metrics.mitigation,
    mitigationType: metrics.mitigationType,
    targetCurrentHp: metrics.targetCurrentHp,
    targetMaxHp: metrics.targetMaxHp,
    rollAdvantage: metrics.rollAdvantage,
    elevationVantageRange: metrics.elevationVantageRange,
    strikeCount: metrics.strikeCount,
    splashUnits: metrics.splashUnits,
    ...(metrics.abilityCyclePreview ? { abilityCyclePreview: metrics.abilityCyclePreview } : {})
  };
}
