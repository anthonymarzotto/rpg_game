import { describe, it, expect } from 'vitest';
import { Unit } from '../types/unit';
import { createRecruit } from '../units/unitFactory';
import {
  computeUnitThreat,
  computeSquadThreat,
  computeStageThreatBudget,
  computeProjectedUnitThreat,
  computeProjectedSquadThreat,
  getStageDeploymentBudget,
  getStageHostileBonusThreat,
  BASE_RECRUIT_THREAT
} from './threatBudget';

function createMockUnitAtLevel(id: string, level: number): Unit {
  const recruit = createRecruit(id, `Hero-${id}`);
  return {
    ...recruit,
    progression: {
      ...recruit.progression,
      currentLevel: level
    }
  };
}

describe('Threat Budget & Challenge Rating', () => {
  it('computes 10 threat points for a Level-0 Novice', () => {
    const recruit = createRecruit('u1', 'Alden');
    expect(computeUnitThreat(recruit)).toBe(BASE_RECRUIT_THREAT);
  });

  it('scales threat points for promoted Level 1 and Level 2 units', () => {
    const lvl1 = createMockUnitAtLevel('u1', 1);
    const lvl2 = createMockUnitAtLevel('u2', 2);

    expect(computeUnitThreat(lvl1)).toBe(25);
    expect(computeUnitThreat(lvl2)).toBe(40);
  });

  it('aggregates squad threat across all active units', () => {
    const squad: Unit[] = [
      createMockUnitAtLevel('u1', 0),
      createMockUnitAtLevel('u2', 0),
      createMockUnitAtLevel('u3', 0)
    ];

    expect(computeSquadThreat(squad)).toBe(30);

    const promotedSquad: Unit[] = [
      createMockUnitAtLevel('u1', 1),
      createMockUnitAtLevel('u2', 1),
      createMockUnitAtLevel('u3', 0)
    ];

    // 25 + 25 + 10 = 60
    expect(computeSquadThreat(promotedSquad)).toBe(60);
  });

  it('scales target threat budget monotonically across stages', () => {
    const squadThreat = 30;

    expect(computeStageThreatBudget(squadThreat, 1)).toBe(30);
    expect(computeStageThreatBudget(squadThreat, 2)).toBe(33);
    expect(computeStageThreatBudget(squadThreat, 3)).toBe(36);
    expect(computeStageThreatBudget(squadThreat, 5)).toBe(42);
    expect(computeStageThreatBudget(squadThreat, 10)).toBe(57);
  });

  it('computes projected unit and squad threat accounting for pending level ascensions', () => {
    // Novice with 0 XP -> not ready, level 0 (10 pts)
    const noviceNoXp = createRecruit('u1', 'Alden');
    expect(computeProjectedUnitThreat(noviceNoXp)).toBe(10);

    // Novice with 5 Fighter XP -> qualifies for Level 1 (threshold is 5) -> projected level 1 (25 pts)
    const noviceReady: Unit = {
      ...noviceNoXp,
      progression: {
        ...noviceNoXp.progression,
        accumulatedXp: { fighter: 5, rogue: 0, mage: 0 }
      }
    };
    expect(computeProjectedUnitThreat(noviceReady)).toBe(25);

    // Promoted Level 1 unit with 10 Rogue XP -> qualifies for Level 2 (threshold is 10) -> projected level 2 (40 pts)
    const lvl1Ready: Unit = {
      ...createMockUnitAtLevel('u2', 1),
      progression: {
        ...createMockUnitAtLevel('u2', 1).progression,
        accumulatedXp: { fighter: 0, rogue: 12, mage: 0 }
      }
    };
    expect(computeProjectedUnitThreat(lvl1Ready)).toBe(40);

    // Promoted Level 1 unit with only 4 XP -> does not meet threshold 10 -> stays at level 1 (25 pts)
    const lvl1NotReady: Unit = {
      ...createMockUnitAtLevel('u3', 1),
      progression: {
        ...createMockUnitAtLevel('u3', 1).progression,
        accumulatedXp: { fighter: 4, rogue: 0, mage: 0 }
      }
    };
    expect(computeProjectedUnitThreat(lvl1NotReady)).toBe(25);

    // Squad with 2 ready units and 1 unready unit: 25 + 40 + 25 = 90
    const mixedSquad = [noviceReady, lvl1Ready, lvl1NotReady];
    expect(computeProjectedSquadThreat(mixedSquad)).toBe(90);
  });

  it('evaluates stage deployment budgets with monotonic progression', () => {
    expect(getStageDeploymentBudget(1)).toBe(40);
    expect(getStageDeploymentBudget(2)).toBe(80);
    expect(getStageDeploymentBudget(3)).toBe(120);
    expect(getStageDeploymentBudget(4)).toBe(160);
    expect(getStageDeploymentBudget(5)).toBe(200);
    expect(getStageDeploymentBudget(6)).toBe(220);
    expect(getStageDeploymentBudget(10)).toBe(300);
  });

  it('evaluates smooth proportional stage hostile bonus threat ramping from 15% early to 25% late', () => {
    // Stage 1: Opening captain bonus (+5 pts -> 45 pts enemy budget)
    expect(getStageHostileBonusThreat(1)).toBe(5);
    // Stage 2–10: 15% of stage deployment budget rounded to 5-pt steps
    expect(getStageHostileBonusThreat(2)).toBe(10); // 15% of 80 = 12 -> 10
    expect(getStageHostileBonusThreat(3)).toBe(20); // 15% of 120 = 18 -> 20
    expect(getStageHostileBonusThreat(4)).toBe(25); // 15% of 160 = 24 -> 25
    expect(getStageHostileBonusThreat(5)).toBe(30); // 15% of 200 = 30
    expect(getStageHostileBonusThreat(6)).toBe(35); // 15% of 220 = 33 -> 35
    expect(getStageHostileBonusThreat(10)).toBe(45); // 15% of 300 = 45
    // Stage 11–25+: linear ramp from 15% up to 25%
    expect(getStageHostileBonusThreat(15)).toBe(75); // ~18.33% of 400 -> 75
    expect(getStageHostileBonusThreat(25)).toBe(150); // 25% of 600 = 150
    expect(getStageHostileBonusThreat(30)).toBe(175); // 25% of 700 = 175
  });
});

