import { useState, useCallback, useRef, useEffect } from 'react';
import { HexCoord } from '../../core/grid/hex';
import { CombatState, AbilityResolution, CombatEvent, DisplacementKind, HitOutcome } from '../../core/combat/types';
import { Ability } from '../../core/types/ability';
import { predictTurnOrder } from '../../core/combat/turnClock';
import { getConditionDefinition } from '../../core/combat/conditions';
import { formatDisciplineName } from '../common/combatXpUtils';

/**
 * Exhaustive default floating combat text labels per displacement kind.
 * `null` indicates a visually self-evident movement that stays silent unless explicitly overridden.
 */
export const DISPLACEMENT_DEFAULT_SHOUT: Record<DisplacementKind, string | null> = {
  KNOCKBACK: 'KNOCKBACK!',
  RETREAT: 'RETREAT!',
  TELEPORT: 'TELEPORT!',
  PULL: 'PULL!',
  CHARGE: null,
  SWAP: 'SWAP!',
  STEP: null
};

export type FloatingTextTier = 'impact' | 'standard' | 'utility';

export interface FloatingText {
  readonly id: string;
  readonly text: string;
  readonly type: 'damage' | 'crit' | 'graze' | 'miss' | 'xp' | 'buff' | 'slam' | 'initiative';
  readonly coord: HexCoord;
  readonly tier?: FloatingTextTier;
}

/**
 * Resolves the default semantic tier for a floating text item based on its type and text.
 */
export function getDefaultFloaterTier(
  type: FloatingText['type'],
  text?: string
): FloatingTextTier {
  if (text && (text.includes('Fault') || text.includes('⚠️'))) {
    return 'impact';
  }
  switch (type) {
    case 'crit':
    case 'slam':
      return 'impact';
    case 'damage':
    case 'graze':
    case 'miss':
    case 'initiative':
      return 'standard';
    case 'xp':
    case 'buff':
      return 'utility';
    default:
      return 'standard';
  }
}

/**
 * Evaluates the floating combat text string and visual style for a damage event.
 */
export function resolveDamageFloatingText(
  event: Extract<CombatEvent, { type: 'DAMAGE' }>,
  hitOutcome: HitOutcome
): { text: string; textType: FloatingText['type']; tier: FloatingTextTier } {
  const textType: FloatingText['type'] =
    event.reason === 'COLLISION' || event.reason === 'COLLATERAL' || event.reason === 'SPLASH' || event.reason === 'FALL'
      ? 'slam'
      : event.isCrit
      ? 'crit'
      : hitOutcome === 'GRAZE'
      ? 'graze'
      : 'damage';
  const prefix =
    event.label
      ? `${event.label}! `
      : event.reason === 'COLLISION'
      ? 'SLAM! '
      : event.reason === 'COLLATERAL'
      ? 'COLLISION! '
      : event.reason === 'FALL'
      ? 'FALL! '
      : event.reason === 'SPLASH'
      ? 'SPLASH! '
      : event.isCrit
      ? 'CRITICAL! '
      : hitOutcome === 'GRAZE'
      ? 'GRAZE '
      : '';

  const tier: FloatingTextTier = textType === 'crit' || textType === 'slam' ? 'impact' : 'standard';

  return {
    text: `${prefix}-${event.amount}`,
    textType,
    tier
  };
}

/**
 * Emits opening floating combat text for all units with an initial initiative roll,
 * ordered sequentially by upcoming turn order and staggered by delay.
 */
export function collectInitiativeFloatingTexts(
  state: CombatState,
  staggerMs = 250
): Array<{ text: string; type: FloatingText['type']; tier: FloatingTextTier; coord: HexCoord; delay: number }> {
  const result: Array<{ text: string; type: FloatingText['type']; tier: FloatingTextTier; coord: HexCoord; delay: number }> = [];

  // Sort units according to turn order lookahead so initiative rolls pop in sequence of action
  const turnOrder = predictTurnOrder(state, state.units.size);
  const seenUnits = new Set<string>();
  const orderedUnitIds: string[] = [];

  for (const entry of turnOrder) {
    if (!seenUnits.has(entry.unitId)) {
      seenUnits.add(entry.unitId);
      orderedUnitIds.push(entry.unitId);
    }
  }

  // Fallback for any units not in the lookahead
  for (const unitId of state.units.keys()) {
    if (!seenUnits.has(unitId)) {
      seenUnits.add(unitId);
      orderedUnitIds.push(unitId);
    }
  }

  orderedUnitIds.forEach((unitId, index) => {
    const cu = state.units.get(unitId);
    if (cu && cu.initialInitiativeRoll !== undefined) {
      const coord = state.arena.getUnitPosition(unitId);
      if (coord) {
        result.push({
          text: `🎲 ${cu.initialInitiativeRoll}`,
          type: 'initiative',
          tier: 'standard',
          coord,
          delay: index * staggerMs
        });
      }
    }
  });

  return result;
}

/**
 * Pure evaluation function that calculates all floating combat text items,
 * coordinates, styles, and delays resulting from an ability resolution.
 */
export function collectResolutionFloatingTexts(
  state: CombatState,
  resolution: AbilityResolution,
  selectedAbility: Ability,
  targetCoordBefore: HexCoord | undefined,
  playerCoord: HexCoord | undefined,
  clickedCoord: HexCoord,
  targetUnitId?: string
): Array<{ text: string; type: FloatingText['type']; tier: FloatingTextTier; coord: HexCoord; delay: number }> {
  const result: Array<{ text: string; type: FloatingText['type']; tier: FloatingTextTier; coord: HexCoord; delay: number }> = [];

  const hitOutcome = resolution.type === 'ATTACK' ? resolution.details.hitOutcome : 'SOLID_HIT';
  const multiStrikes =
    resolution.type === 'ATTACK' &&
    resolution.details.strikeBreakdowns &&
    resolution.details.strikeBreakdowns.length > 1
      ? resolution.details.strikeBreakdowns
      : undefined;

  if (resolution.type === 'ATTACK' && hitOutcome === 'MISS' && targetCoordBefore) {
    result.push({ text: 'MISS', type: 'miss', tier: 'standard', coord: targetCoordBefore, delay: 0 });
  }

  const events: readonly CombatEvent[] =
    resolution.type === 'ATTACK'
      ? resolution.details.events
      : (resolution.events ?? []);

  const attackDamageCountByUnit = new Map<string, number>();
  const connectingStrikeOutcomes = multiStrikes
    ? multiStrikes
        .filter((s) => s.diceBreakdown.hitOutcome !== 'MISS' && s.diceBreakdown.totalDamage > 0)
        .map((s) => s.diceBreakdown.hitOutcome)
    : undefined;

  for (const event of events) {
    if (event.type === 'DAMAGE') {
      const unitPos =
        event.targetUnitId === targetUnitId && targetCoordBefore
          ? targetCoordBefore
          : state.arena.getUnitPosition(event.targetUnitId);
      if (unitPos) {
        let delay = 350;
        let eventHitOutcome: HitOutcome = hitOutcome;
        if (event.reason === 'ATTACK') {
          const seqIndex = attackDamageCountByUnit.get(event.targetUnitId) ?? 0;
          attackDamageCountByUnit.set(event.targetUnitId, seqIndex + 1);
          delay = seqIndex * 200;
          if (connectingStrikeOutcomes && seqIndex < connectingStrikeOutcomes.length) {
            eventHitOutcome = connectingStrikeOutcomes[seqIndex];
          }
        }
        const { text, textType, tier } = resolveDamageFloatingText(event, eventHitOutcome);
        result.push({ text, type: textType, tier, coord: unitPos, delay });
      }
    } else if (event.type === 'MISS') {
      const unitPos = state.arena.getUnitPosition(event.targetUnitId);
      if (unitPos) {
        result.push({ text: 'RESIST!', type: 'miss', tier: 'standard', coord: unitPos, delay: 350 });
      }
    } else if (event.type === 'DISPLACEMENT') {
      const text =
        event.label === null
          ? null
          : event.label !== undefined
            ? event.label
            : DISPLACEMENT_DEFAULT_SHOUT[event.kind];
      if (text) {
        const tier: FloatingTextTier = event.kind === 'KNOCKBACK' ? 'impact' : 'standard';
        result.push({ text, type: 'buff', tier, coord: event.toCoord, delay: 250 });
      }
    } else if (event.type === 'CTB_DELAY' && typeof event.label === 'string' && event.label.length > 0) {
      const unitPos = state.arena.getUnitPosition(event.targetUnitId) ?? clickedCoord;
      result.push({
        text: event.label,
        type: 'buff',
        tier: 'utility',
        coord: unitPos,
        delay: 200
      });
    } else if (event.type === 'INITIATIVE_DELTA' && typeof event.label === 'string' && event.label.length > 0) {
      const unitPos = state.arena.getUnitPosition(event.targetUnitId) ?? playerCoord ?? clickedCoord;
      result.push({
        text: event.label,
        type: 'initiative',
        tier: 'impact',
        coord: unitPos,
        delay: 250
      });
    } else if (event.type === 'STATUS_APPLIED') {
      const unitPos = state.arena.getUnitPosition(event.targetUnitId) ?? clickedCoord;
      if (event.modifier) {
        const sign = event.modifier.value > 0 ? '+' : '';
        result.push({
          text: `${sign}${event.modifier.value} ${event.modifier.stat.toUpperCase()}`,
          type: 'buff',
          tier: 'utility',
          coord: unitPos,
          delay: 200
        });
      } else if (event.condition) {
        const condDef = getConditionDefinition(event.condition.type);
        result.push({
          text: condDef ? condDef.displayName.toUpperCase() : event.condition.type,
          type: condDef?.polarity === 'DOT' ? 'damage' : 'buff',
          tier: 'utility',
          coord: unitPos,
          delay: 200
        });
      }
    } else if (event.type === 'CONDITION_APPLIED') {
      const unitPos = state.arena.getUnitPosition(event.targetUnitId) ?? clickedCoord;
      const condDef = getConditionDefinition(event.condition.type);
      result.push({
        text: condDef ? condDef.displayName.toUpperCase() : event.condition.type,
        type: condDef?.polarity === 'DOT' ? 'damage' : 'buff',
        tier: 'utility',
        coord: unitPos,
        delay: 200
      });
    }
  }

  // Fallback for legacy BUFF resolutions without explicit STATUS_APPLIED event
  if (
    resolution.type === 'BUFF' &&
    resolution.modifierApplied &&
    resolution.modifierApplied.value !== 0 &&
    !events.some((e) => e.type === 'STATUS_APPLIED')
  ) {
    const sign = resolution.modifierApplied.value > 0 ? '+' : '';
    result.push({
      text: `${sign}${resolution.modifierApplied.value} ${resolution.modifierApplied.stat.toUpperCase()}`,
      type: 'buff',
      tier: 'utility',
      coord: clickedCoord,
      delay: 0
    });
  }

  // XP Gain Float (prefers authoritative core presentation payload, falling back for synthetic tests)
  const coreXp = resolution.presentation?.awardedXp;
  if (coreXp && coreXp.isPlayer && playerCoord) {
    const discipline = formatDisciplineName(coreXp.archetype);
    result.push({
      text: `+${coreXp.amount} ${discipline} XP`,
      type: 'xp',
      tier: 'utility',
      coord: playerCoord,
      delay: 300
    });
  } else if (!resolution.presentation && selectedAbility.archetypeTag && playerCoord) {
    const actorCu = state.units.get(state.activeUnitId);
    const isPlayer = !actorCu || (actorCu.unit.faction ?? actorCu.faction ?? 'PLAYER') === 'PLAYER';
    if (isPlayer) {
      const xpAmount = Math.max(1, selectedAbility.apCost ?? 1);
      const discipline = formatDisciplineName(selectedAbility.archetypeTag);
      result.push({
        text: `+${xpAmount} ${discipline} XP`,
        type: 'xp',
        tier: 'utility',
        coord: playerCoord,
        delay: 300
      });
    }
  }

  return result;
}

/**
 * Manages floating combat text lifecycle, animation queue, and event dispatch.
 */
export function useFloatingCombatText() {
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const timeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const clearScheduledTimers = useCallback(() => {
    for (const timer of timeoutsRef.current) {
      clearTimeout(timer);
    }
    timeoutsRef.current.clear();
  }, []);

  useEffect(() => clearScheduledTimers, [clearScheduledTimers]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timeoutsRef.current.delete(timer);
      fn();
    }, ms);
    timeoutsRef.current.add(timer);
    return timer;
  }, []);

  const addFloatingText = useCallback(
    (text: string, type: FloatingText['type'], coord: HexCoord, tier?: FloatingTextTier) => {
      const id = `${Date.now()}-${Math.random()}`;
      const resolvedTier = tier ?? getDefaultFloaterTier(type, text);
      const item: FloatingText = { id, text, type, coord, tier: resolvedTier };
      floatingTextsRef.current = [...floatingTextsRef.current, item];
      setFloatingTexts((prev) => [...prev, item]);
      scheduleTimeout(() => {
        floatingTextsRef.current = floatingTextsRef.current.filter((i) => i.id !== id);
        setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
      }, 1400);
    },
    [scheduleTimeout]
  );

  const clearFloatingTexts = useCallback(() => {
    clearScheduledTimers();
    floatingTextsRef.current = [];
    setFloatingTexts([]);
  }, [clearScheduledTimers]);

  const dispatchResolutionFeedback = useCallback(
    (
      state: CombatState,
      resolution: AbilityResolution,
      selectedAbility: Ability,
      targetCoordBefore: HexCoord | undefined,
      playerCoord: HexCoord | undefined,
      clickedCoord: HexCoord,
      targetUnitId?: string
    ) => {
      const items = collectResolutionFloatingTexts(
        state,
        resolution,
        selectedAbility,
        targetCoordBefore,
        playerCoord,
        clickedCoord,
        targetUnitId
      );

      for (const item of items) {
        if (item.delay === 0) {
          addFloatingText(item.text, item.type, item.coord, item.tier);
        } else {
          scheduleTimeout(() => {
            addFloatingText(item.text, item.type, item.coord, item.tier);
          }, item.delay);
        }
      }
    },
    [addFloatingText, scheduleTimeout]
  );

  return {
    floatingTexts,
    floatingTextsRef,
    addFloatingText,
    clearFloatingTexts,
    dispatchResolutionFeedback
  };
}
