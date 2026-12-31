import { Unit, Faction } from '../core/types/unit';
import { TriadAttributes } from '../core/types/stats';
import { HexCoord } from '../core/grid/hex';
import { createRecruit } from '../core/units/unitFactory';
import { computeDerivedVitals } from '../core/units/vitals';
import { CLASS_CATALOG, CLASSES_BY_ID } from '../data/classes';
import { CLASS_PACKAGES } from '../data/packages';
import { buildEncounterState, EncounterDefinition } from '../core/combat/encounter';
import { executeAiTurn } from '../core/ai/decisionEngine';
import { SeededDiceRoller } from '../core/combat/dice';
import { InBattleXp } from '../core/combat/types';

export interface SimulationCombatantConfig {
  readonly id?: string;
  readonly name?: string;
  readonly classId: string;
  readonly level?: number;
  readonly normalizedLevel?: number;
  readonly rng?: () => number;
  readonly baseAttributes?: Partial<TriadAttributes>;
  readonly wildcardAbilityIds?: readonly string[];
  readonly wildcardPassiveIds?: readonly string[];
}

export interface CombatSimulationOptions {
  readonly combatantA: SimulationCombatantConfig;
  readonly combatantB: SimulationCombatantConfig;
  readonly trials?: number;
  readonly maxTurnsPerTrial?: number;
  readonly arenaRadius?: number;
  readonly startingCoords?: {
    readonly a: HexCoord;
    readonly b: HexCoord;
  };
  readonly alternateFactions?: boolean;
  readonly baseSeed?: number;
}

export interface CombatantMetrics {
  readonly name: string;
  readonly classId: string;
  readonly wins: number;
  readonly winRatePercent: number;
  readonly totalTurns: number;
  readonly avgTurnsPerTrial: number;
  readonly turnSharePercent: number;
  readonly totalDamageDealt: number;
  readonly avgDamageDealt: number;
  readonly totalXpCurrent: number;
  readonly avgXpCurrent: number;
  readonly totalXpDirectionA: number;
  readonly avgXpDirectionA: number;
  readonly abilityUsages: Readonly<Record<string, number>>;
}

export interface SimulationResult {
  readonly trials: number;
  readonly totalTurns: number;
  readonly avgTurnsPerTrial: number;
  readonly timeouts: number;
  readonly timeoutRatePercent: number;
  readonly combatantA: CombatantMetrics;
  readonly combatantB: CombatantMetrics;
  readonly partyXpPool: {
    readonly total: InBattleXp;
    readonly avgPerTrial: InBattleXp;
  };
}

/**
 * Returns the highest tier (totalPoints) among all authored classes in CLASS_PACKAGES.
 * Normalized parity benchmarks scale lower-tier classes up to this ceiling automatically
 * so higher-tier classes are never dropped below their natural tier as new tiers are authored.
 */
export function getHighestAuthoredTier(): number {
  let maxTier = 1;
  for (const classId of Object.keys(CLASS_PACKAGES)) {
    const tier = CLASSES_BY_ID[classId]?.totalPoints ?? 1;
    if (tier > maxTier) {
      maxTier = tier;
    }
  }
  return maxTier;
}

/**
 * Computes archetype-weighted attribute distribution for a normalized combatant at a target level.
 * Guarantees minimum class requirements are met, then distributes remaining points randomly
 * among the class's non-zero requirement archetypes.
 */
export function computeNormalizedAttributes(
  classId: string,
  targetLevel = getHighestAuthoredTier(),
  rng?: () => number
): TriadAttributes {
  const classDef = CLASS_CATALOG.find((c) => c.id === classId);
  const req = classDef?.requirements ?? { fighter: 1, rogue: 0, mage: 0 };

  const baseForce = req.fighter;
  const baseFinesse = req.rogue;
  const baseFocus = req.mage;
  const currentTotal = baseForce + baseFinesse + baseFocus;
  const remaining = Math.max(0, targetLevel - currentTotal);

  const eligible: ('force' | 'finesse' | 'focus')[] = [];
  if (baseForce > 0) eligible.push('force');
  if (baseFinesse > 0) eligible.push('finesse');
  if (baseFocus > 0) eligible.push('focus');

  if (eligible.length === 0) {
    eligible.push('force');
  }

  let force = baseForce;
  let finesse = baseFinesse;
  let focus = baseFocus;

  for (let i = 0; i < remaining; i++) {
    const pick = rng ? eligible[Math.floor(rng() * eligible.length)] : eligible[0];
    if (pick === 'force') force += 1;
    else if (pick === 'finesse') finesse += 1;
    else focus += 1;
  }

  return { force, finesse, focus };
}

/**
 * Creates a fully initialized combatant Unit configured for automated simulations.
 * Automatically derives standard base attributes from class requirements if not explicitly specified,
 * or scales lower-tier attributes and vitals up to a normalized level when normalizedLevel is set
 * (never dropping a higher-tier class below its natural tier).
 */
export function createSimulatedCombatant(
  config: SimulationCombatantConfig,
  faction: Faction = 'PLAYER',
  suffix = '1'
): Unit {
  const classDef = CLASS_CATALOG.find((c) => c.id === config.classId);
  const id = config.id ?? `${config.classId}-${suffix}`;
  const name = config.name ?? classDef?.name ?? config.classId;
  const naturalTier = classDef?.totalPoints ?? 3;
  const level =
    config.normalizedLevel !== undefined
      ? Math.max(config.normalizedLevel, naturalTier)
      : (config.level ?? naturalTier);

  const normalizedAttrs = config.normalizedLevel !== undefined
    ? computeNormalizedAttributes(config.classId, level, config.rng)
    : undefined;

  const defaultForce = normalizedAttrs?.force ?? classDef?.requirements.fighter ?? 1;
  const defaultFinesse = normalizedAttrs?.finesse ?? classDef?.requirements.rogue ?? 0;
  const defaultFocus = normalizedAttrs?.focus ?? classDef?.requirements.mage ?? 0;

  const baseAttributes: TriadAttributes = {
    force: config.baseAttributes?.force ?? defaultForce,
    finesse: config.baseAttributes?.finesse ?? defaultFinesse,
    focus: config.baseAttributes?.focus ?? defaultFocus
  };

  const recruit = createRecruit(id, name, {
    faction,
    loadout: {
      activeClassId: config.classId,
      wildcardAbilityIds: config.wildcardAbilityIds ? [...config.wildcardAbilityIds] : [],
      wildcardPassiveIds: config.wildcardPassiveIds ? [...config.wildcardPassiveIds] : [],
      earnedShards: [],
      slotAugments: {}
    }
  });

  return {
    ...recruit,
    baseAttributes,
    effectiveVitals: computeDerivedVitals(baseAttributes, level)
  };
}

/**
 * Executes a batch of automated headless 1v1 combat trials between two combatant definitions.
 * Evaluates win rates, turn economy shares, damage outputs, timeouts, and XP generation under both
 * the current system (1 XP / action) and Direction A (XP = ability.apCost).
 */
export function runCombatSimulation(options: CombatSimulationOptions): SimulationResult {
  const trials = options.trials ?? 50;
  const maxTurnsPerTrial = options.maxTurnsPerTrial ?? 100;
  const arenaRadius = options.arenaRadius ?? 3;
  const coordA = options.startingCoords?.a ?? { q: -1, r: 0 };
  const coordB = options.startingCoords?.b ?? { q: 2, r: 0 };
  const alternateFactions = options.alternateFactions ?? true;
  const baseSeed = options.baseSeed ?? 42000;

  let totalTurns = 0;
  let timeouts = 0;
  let winsA = 0;
  let winsB = 0;

  let turnsA = 0;
  let turnsB = 0;
  let totalDmgA = 0;
  let totalDmgB = 0;
  let totalXpCurA = 0;
  let totalXpCurB = 0;
  let totalXpDirAA = 0;
  let totalXpDirAB = 0;
  let totalPartyFighter = 0;
  let totalPartyRogue = 0;
  let totalPartyMage = 0;

  const usagesA: Record<string, number> = {};
  const usagesB: Record<string, number> = {};

  let resolvedNameA = options.combatantA.name;
  let resolvedNameB = options.combatantB.name;

  for (let i = 0; i < trials; i++) {
    const factionA: Faction = alternateFactions && i % 2 === 1 ? 'ENEMY' : 'PLAYER';
    const factionB: Faction = factionA === 'PLAYER' ? 'ENEMY' : 'PLAYER';

    const unitA = createSimulatedCombatant(options.combatantA, factionA, 'A');
    const unitB = createSimulatedCombatant(options.combatantB, factionB, 'B');

    resolvedNameA = unitA.name;
    resolvedNameB = unitB.name;

    const encounter: EncounterDefinition = {
      id: `sim-trial-${i}`,
      name: `Simulation Duel ${i + 1}`,
      biome: 'meadow',
      arenaRadius,
      units: [
        { unit: unitA, coord: coordA },
        { unit: unitB, coord: coordB }
      ],
      objectives: [
        {
          id: 'obj-defeat-opponents',
          description: 'Defeat all opponents',
          condition: {
            kind: 'FACTION_DEFEATED',
            faction: factionA === 'PLAYER' ? 'ENEMY' : 'PLAYER'
          }
        }
      ]
    };

    const diceRoller = new SeededDiceRoller(baseSeed + i * 17);
    const state = buildEncounterState(encounter, diceRoller);

    let trialTurns = 0;
    while (state.outcome === 'IN_PROGRESS' && trialTurns < maxTurnsPerTrial) {
      trialTurns++;
      const activeId = state.activeUnitId;
      const isActorA = activeId === unitA.id;
      const isActorB = activeId === unitB.id;

      if (isActorA) turnsA++;
      else if (isActorB) turnsB++;

      const actions = executeAiTurn(state, activeId, { diceRoller });
      for (const act of actions) {
        if (act.type === 'ABILITY') {
          const abId = act.ability.id;
          const apCost = act.ability.apCost ?? 1;
          if (isActorA) {
            usagesA[abId] = (usagesA[abId] ?? 0) + 1;
            totalXpCurA += 1;
            totalXpDirAA += apCost;
          } else if (isActorB) {
            usagesB[abId] = (usagesB[abId] ?? 0) + 1;
            totalXpCurB += 1;
            totalXpDirAB += apCost;
          }
        }
      }
    }

    totalTurns += trialTurns;

    const cuA = state.units.get(unitA.id)!;
    const cuB = state.units.get(unitB.id)!;

    const dmgDealtByA = unitB.effectiveVitals.maxHp - Math.max(0, cuB.currentHp);
    const dmgDealtByB = unitA.effectiveVitals.maxHp - Math.max(0, cuA.currentHp);
    totalDmgA += dmgDealtByA;
    totalDmgB += dmgDealtByB;

    const aDead = cuA.isDefeated || cuA.currentHp <= 0;
    const bDead = cuB.isDefeated || cuB.currentHp <= 0;

    if (bDead && !aDead) {
      winsA++;
    } else if (aDead && !bDead) {
      winsB++;
    } else {
      timeouts++;
    }

    totalPartyFighter += state.partyXpPool?.fighter ?? 0;
    totalPartyRogue += state.partyXpPool?.rogue ?? 0;
    totalPartyMage += state.partyXpPool?.mage ?? 0;
  }

  const avgTurnsPerTrial = trials > 0 ? Math.round((totalTurns / trials) * 10) / 10 : 0;
  const timeoutRatePercent = trials > 0 ? Math.round((timeouts / trials) * 1000) / 10 : 0;

  const buildMetrics = (
    name: string,
    classId: string,
    wins: number,
    turns: number,
    dmg: number,
    xpCur: number,
    xpDirA: number,
    usages: Record<string, number>
  ): CombatantMetrics => ({
    name,
    classId,
    wins,
    winRatePercent: trials > 0 ? Math.round((wins / trials) * 1000) / 10 : 0,
    totalTurns: turns,
    avgTurnsPerTrial: trials > 0 ? Math.round((turns / trials) * 10) / 10 : 0,
    turnSharePercent: totalTurns > 0 ? Math.round((turns / totalTurns) * 1000) / 10 : 0,
    totalDamageDealt: dmg,
    avgDamageDealt: trials > 0 ? Math.round((dmg / trials) * 10) / 10 : 0,
    totalXpCurrent: xpCur,
    avgXpCurrent: trials > 0 ? Math.round((xpCur / trials) * 10) / 10 : 0,
    totalXpDirectionA: xpDirA,
    avgXpDirectionA: trials > 0 ? Math.round((xpDirA / trials) * 10) / 10 : 0,
    abilityUsages: usages
  });

  return {
    trials,
    totalTurns,
    avgTurnsPerTrial,
    timeouts,
    timeoutRatePercent,
    combatantA: buildMetrics(
      resolvedNameA ?? options.combatantA.classId,
      options.combatantA.classId,
      winsA,
      turnsA,
      totalDmgA,
      totalXpCurA,
      totalXpDirAA,
      usagesA
    ),
    combatantB: buildMetrics(
      resolvedNameB ?? options.combatantB.classId,
      options.combatantB.classId,
      winsB,
      turnsB,
      totalDmgB,
      totalXpCurB,
      totalXpDirAB,
      usagesB
    ),
    partyXpPool: {
      total: {
        fighter: totalPartyFighter,
        rogue: totalPartyRogue,
        mage: totalPartyMage
      },
      avgPerTrial: {
        fighter: trials > 0 ? Math.round((totalPartyFighter / trials) * 10) / 10 : 0,
        rogue: trials > 0 ? Math.round((totalPartyRogue / trials) * 10) / 10 : 0,
        mage: trials > 0 ? Math.round((totalPartyMage / trials) * 10) / 10 : 0
      }
    }
  };
}

/**
 * Formats a SimulationResult into an ASCII report suitable for developer logs or console display.
 */
export function formatSimulationReport(result: SimulationResult): string {
  const formatAbilities = (usages: Readonly<Record<string, number>>): string => {
    const entries = Object.entries(usages).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) return 'None';
    return entries.map(([id, count]) => `${id} (${count})`).join(', ');
  };

  const cA = result.combatantA;
  const cB = result.combatantB;

  return [
    '================================================================================',
    'COMBAT BALANCE SIMULATION REPORT',
    `Trials: ${result.trials} | Total Turns: ${result.totalTurns} | Avg Turns/Trial: ${result.avgTurnsPerTrial} | Timeouts: ${result.timeouts} (${result.timeoutRatePercent}%)`,
    '--------------------------------------------------------------------------------',
    `Combatant A: ${cA.name} (${cA.classId})`,
    `  - Wins:          ${cA.wins} / ${result.trials} (${cA.winRatePercent}%)`,
    `  - Turn Share:    ${cA.totalTurns} turns (${cA.avgTurnsPerTrial} avg / duel — ${cA.turnSharePercent}%)`,
    `  - Damage Dealt:  ${cA.totalDamageDealt} total (${cA.avgDamageDealt} avg / duel)`,
    `  - XP (Current):  ${cA.avgXpCurrent} avg / duel (${cA.totalXpCurrent} total)`,
    `  - XP (Dir A):    ${cA.avgXpDirectionA} avg / duel (${cA.totalXpDirectionA} total)`,
    `  - Top Abilities: ${formatAbilities(cA.abilityUsages)}`,
    '--------------------------------------------------------------------------------',
    `Combatant B: ${cB.name} (${cB.classId})`,
    `  - Wins:          ${cB.wins} / ${result.trials} (${cB.winRatePercent}%)`,
    `  - Turn Share:    ${cB.totalTurns} turns (${cB.avgTurnsPerTrial} avg / duel — ${cB.turnSharePercent}%)`,
    `  - Damage Dealt:  ${cB.totalDamageDealt} total (${cB.avgDamageDealt} avg / duel)`,
    `  - XP (Current):  ${cB.avgXpCurrent} avg / duel (${cB.totalXpCurrent} total)`,
    `  - XP (Dir A):    ${cB.avgXpDirectionA} avg / duel (${cB.totalXpDirectionA} total)`,
    `  - Top Abilities: ${formatAbilities(cB.abilityUsages)}`,
    '--------------------------------------------------------------------------------',
    `Shared Party XP Pool: FRC ${result.partyXpPool.total.fighter} (${result.partyXpPool.avgPerTrial.fighter} avg) | FIN ${result.partyXpPool.total.rogue} (${result.partyXpPool.avgPerTrial.rogue} avg) | FOC ${result.partyXpPool.total.mage} (${result.partyXpPool.avgPerTrial.mage} avg)`,
    '================================================================================'
  ].join('\n');
}
