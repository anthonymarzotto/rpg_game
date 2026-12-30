import { describe, it, expect } from 'vitest';
import {
  ALL_AUTHORED_CLASS_IDS,
  buildStageBandDefinitions,
  formatSquadSimulationMarkdown,
  resolveTierBandClassIds,
  runSquadSimulation,
  snakeDraftByTier
} from './squadSimulation';
import { createSimulatedCombatant, getHighestAuthoredTier } from './simulation';
import { computeDerivedVitals } from '../core/units/vitals';
import { CLASSES_BY_ID } from '../data/classes';
import { NOVICE_CLASS_ID } from '../data/packages';
import { getDeploymentZones, placeSquadTactically } from '../core/campaign/encounterGenerator';

describe('Squad Simulation Engine', () => {
  const parityLevel = getHighestAuthoredTier();

  it('executes a simulation batch with highest-tier normalizedLevel parity', () => {
    const result = runSquadSimulation({
      matches: 4,
      maxTurnsPerMatch: 40,
      arenaRadius: 3,
      normalizedLevel: parityLevel,
      baseSeed: 554433
    });

    expect(result.totalMatches).toBe(4);
    expect(result.teamAWins + result.teamBWins + result.timeouts).toBe(4);
    expect(result.avgTurnsPerMatch).toBeGreaterThan(0);
  });

  it('verifies that all authored combatants scale up to equal HP and attributes at highest-tier parity', () => {
    const expectedHp = computeDerivedVitals({ force: 0, finesse: 0, focus: 0 }, parityLevel).maxHp;

    for (const classId of ALL_AUTHORED_CLASS_IDS) {
      const unit = createSimulatedCombatant({ classId, normalizedLevel: parityLevel });
      expect(unit.effectiveVitals.maxHp).toBe(expectedHp);
      const totalAttrs = unit.baseAttributes.force + unit.baseAttributes.finesse + unit.baseAttributes.focus;
      expect(totalAttrs).toBe(parityLevel);
    }
  });

  it('executes fixed squad matchups at normalized level and scopes telemetry to participating classes', () => {
    const result = runSquadSimulation({
      matches: 2,
      maxTurnsPerMatch: 50,
      arenaRadius: 3,
      normalizedLevel: parityLevel,
      fixedTeamA: ['warrior', 'thief', 'wizard'],
      fixedTeamB: ['shield-bearer', 'dragoon', 'pugilist'],
      baseSeed: 12345
    });

    expect(result.totalMatches).toBe(2);
    expect(result.teamAWins + result.teamBWins + result.timeouts).toBe(2);
    expect(Object.keys(result.classTelemetry).sort()).toEqual([
      'dragoon',
      'pugilist',
      'shield-bearer',
      'thief',
      'warrior',
      'wizard'
    ]);
  });

  it('filters tier bands via resolveTierBandClassIds and expands min downward if pool is too small', () => {
    const earlyPool = resolveTierBandClassIds({ min: 1, max: 2 }, 6);
    expect(earlyPool.length).toBe(6);
    for (const cid of earlyPool) {
      const tier = CLASSES_BY_ID[cid]?.totalPoints ?? 0;
      expect(tier).toBeGreaterThanOrEqual(1);
      expect(tier).toBeLessThanOrEqual(2);
    }

    // Tier 5 alone currently has < 12 authored classes; safeguard expands min downward until >= 12 exist
    const expandedPool = resolveTierBandClassIds({ min: 5, max: 5 }, 12);
    expect(expandedPool.length).toBeGreaterThanOrEqual(12);
    expect(expandedPool).toContain('pugilist');
  });

  it('generates zero-gap stage bands covering every tier 1..highestTier for Tiers 5 through 9', () => {
    for (const highestTier of [5, 6, 7, 8, 9]) {
      const bands = buildStageBandDefinitions(highestTier);
      const coveredTiers = new Set<number>();
      for (const band of bands) {
        for (let t = band.tierRange.min; t <= band.tierRange.max; t++) {
          coveredTiers.add(t);
        }
      }
      for (let t = 1; t <= highestTier; t++) {
        expect(coveredTiers.has(t)).toBe(true);
      }
    }

    // Verify specific Tier 8 and Tier 9 coverage includes Tier 5 and Tier 6
    const t8Ranges = buildStageBandDefinitions(8).map((b) => [b.tierRange.min, b.tierRange.max]);
    expect(t8Ranges).toEqual([
      [1, 2],
      [2, 4],
      [5, 7],
      [6, 8]
    ]);

    const t9Ranges = buildStageBandDefinitions(9).map((b) => [b.tierRange.min, b.tierRange.max]);
    expect(t9Ranges).toEqual([
      [1, 2],
      [2, 4],
      [5, 7],
      [7, 9]
    ]);
  });

  it('runs tierRange-scoped stage-band batches and emits deterministic Markdown tables', () => {
    const result = runSquadSimulation({
      matches: 4,
      maxTurnsPerMatch: 40,
      arenaRadius: 4,
      squadSize: 3,
      tierRange: { min: 1, max: 2 },
      baseSeed: 991101
    });

    expect(result.totalMatches).toBe(4);
    expect(Object.keys(result.classTelemetry).length).toBe(6);
    for (const entry of Object.values(result.classTelemetry)) {
      expect(entry.tier).toBeLessThanOrEqual(2);
    }

    const md1 = formatSquadSimulationMarkdown(result, 'Early Campaign (T1–T2 | 3v3)');
    const md2 = formatSquadSimulationMarkdown(result, 'Early Campaign (T1–T2 | 3v3)');
    expect(md1).toBe(md2);
    expect(md1).toContain('## Early Campaign (T1–T2 | 3v3)');
    expect(md1).toContain('### Class Leaderboard');
    expect(md1).toContain('### Attack Roll Quality & Elevation Vantage');
    expect(md1).toContain('### Resonant vs. Kit Ability Usage');
    expect(md1).toContain('### Control & Debuff Target Dispersion');
  });

  it('balances mixed-tier drafts across teams via snakeDraftByTier', () => {
    // Mixed pool spanning Tiers 1 through 5 (6 classes -> 3v3)
    const sample = ['warrior', 'wizard', 'knight', 'dragoon', 'cavalier', 'pugilist'];
    const { teamA, teamB } = snakeDraftByTier(sample);

    expect(teamA).toHaveLength(3);
    expect(teamB).toHaveLength(3);
    expect([...teamA, ...teamB].sort()).toEqual([...sample].sort());

    const sumTiers = (ids: readonly string[]) =>
      ids.reduce((acc, cid) => acc + (CLASSES_BY_ID[cid]?.totalPoints ?? 1), 0);

    // Descending tiers [5, 4, 3, 2, 1, 1] -> A: [pugilist(5), knight(2), warrior(1)] = 8, B: [dragoon(4), cavalier(3), wizard(1)] = 8
    expect(Math.abs(sumTiers(teamA) - sumTiers(teamB))).toBeLessThanOrEqual(1);
    expect(teamA).toEqual(['pugilist', 'knight', 'warrior']);
    expect(teamB).toEqual(['dragoon', 'cavalier', 'wizard']);
  });

  it('deploys frontline anchors ahead of casters using tactical squad placement', () => {
    const deployment = getDeploymentZones(4);
    const units = [
      createSimulatedCombatant({ classId: 'wizard' }, 'PLAYER', 'A1'),
      createSimulatedCombatant({ classId: 'shield-bearer' }, 'PLAYER', 'A2')
    ];
    const placed = placeSquadTactically(units, deployment.playerCoords, [], 'PLAYER', 4);
    const wizard = placed.find((p) => p.unit.loadout?.activeClassId === 'wizard')!;
    const shieldBearer = placed.find((p) => p.unit.loadout?.activeClassId === 'shield-bearer')!;

    // Smaller |2q + r| means closer to the center frontline
    const colWizard = Math.abs(2 * wizard.coord.q + wizard.coord.r);
    const colShield = Math.abs(2 * shieldBearer.coord.q + shieldBearer.coord.r);
    expect(colShield).toBeLessThan(colWizard);
  });

  it('supports campaignThreatBudget mode via assembleEnemySquad and maps Novice telemetry to Tier 0', () => {
    // Stage 1 (40 pts) guarantees Novice recruits alongside/instead of higher tiers
    const earlyResult = runSquadSimulation({
      matches: 4,
      maxTurnsPerMatch: 50,
      arenaRadius: 4,
      campaignThreatBudget: { stage: 1, budget: 40 },
      baseSeed: 77001
    });

    expect(earlyResult.totalMatches).toBe(4);
    expect(earlyResult.teamAWins + earlyResult.teamBWins + earlyResult.timeouts).toBe(4);
    expect(earlyResult.classTelemetry[NOVICE_CLASS_ID]).toBeDefined();
    expect(earlyResult.classTelemetry[NOVICE_CLASS_ID].tier).toBe(0);
    expect(earlyResult.classTelemetry[NOVICE_CLASS_ID].name).toBe('Novice');

    // Stage 5 (200 pts) exercises mixed-tier threat-budget drafting deterministically
    const stage5A = runSquadSimulation({
      matches: 4,
      maxTurnsPerMatch: 80,
      arenaRadius: 4,
      campaignThreatBudget: { stage: 5 },
      baseSeed: 77005
    });
    const stage5B = runSquadSimulation({
      matches: 4,
      maxTurnsPerMatch: 80,
      arenaRadius: 4,
      campaignThreatBudget: { stage: 5 },
      baseSeed: 77005
    });

    expect(stage5A.totalMatches).toBe(4);
    expect(Object.keys(stage5A.classTelemetry).length).toBeGreaterThan(1);
    for (const entry of Object.values(stage5A.classTelemetry)) {
      expect(entry.matchesPlayed).toBeGreaterThan(0);
    }
    expect(stage5A).toEqual(stage5B);
  });
});
