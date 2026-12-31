import { describe, it, expect } from 'vitest';
import { ALL_AUTHORED_CLASS_IDS, runSquadSimulation } from './squadSimulation';
import { createSimulatedCombatant, getHighestAuthoredTier } from './simulation';
import { computeDerivedVitals } from '../core/units/vitals';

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

  it('executes fixed squad matchups at normalized level', () => {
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
  });
});
