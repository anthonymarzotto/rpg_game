import { describe, it, expect } from 'vitest';
import { buildEncounterState } from '../combat/encounter';
import { createCampaign } from './campaignFactory';
import { CampaignState } from './types';
import {
  resolveCampaignVictory,
  resolveCampaignDefeat,
  calculateRetainedPartyXp,
  allocateCampArchetypePoint,
  updateCampUnitLoadout,
  stagePyramidTriangle
} from './transitions';

describe('Campaign End-to-End Headless Integration Flow', () => {
  it('executes a multi-round progression: Round 1 Victory -> Camp Level Up -> Round 2 Defeat (Global Clock) -> Round 3 Victory -> Full Class Promotions & 3★ Lockout', () => {
    // 1. Initialize New Campaign (clear rival intents where verifying deterministic solo Guardian ladder)
    const rawCampaign = createCampaign({ seed: 1001, name: 'Sovereign Blades' });
    let campaign: CampaignState = {
      ...rawCampaign,
      pyramidBoard: { ...rawCampaign.pyramidBoard, rivalIntents: [] }
    };

    expect(campaign.stage).toBe(1);
    expect(campaign.leaguePoints).toBe(0);
    expect(campaign.roster).toHaveLength(4);
    expect(campaign.rivalCompanies).toHaveLength(3);
    const [recruitA, recruitB, recruitC] = campaign.roster;

    expect(recruitA.progression.currentLevel).toBe(0);
    expect(recruitB.progression.currentLevel).toBe(0);
    expect(recruitC.progression.currentLevel).toBe(0);

    // New campaign starts unstaged until player explicitly picks an open triangle
    expect(campaign.pyramidBoard.stagedTriangleId).toBeNull();
    expect(campaign.currentEncounter).toBeUndefined();

    // Stage Warrior corner ground for Round 1
    campaign = stagePyramidTriangle(campaign, 'warrior');
    expect(campaign.pyramidBoard.stagedTriangleId).toBe('warrior');
    expect(campaign.currentEncounter).toBeDefined();
    expect(campaign.currentEncounter!.pyramidContext).toEqual({
      triangleId: 'warrior',
      starRank: 1
    });
    const stage1CombatState = buildEncounterState(campaign.currentEncounter!);
    expect(stage1CombatState.outcome).toBe('IN_PROGRESS');

    // 2. Round 1 Battle Victory
    const stage1Result = {
      encounterId: campaign.currentEncounter!.id,
      encounterName: campaign.currentEncounter!.name,
      outcome: 'VICTORY' as const,
      unitXpGains: {
        [recruitA.id]: { fighter: 5, rogue: 0, mage: 0 },
        [recruitB.id]: { fighter: 0, rogue: 5, mage: 0 },
        [recruitC.id]: { fighter: 0, rogue: 0, mage: 3 }
      }
    };

    campaign = resolveCampaignVictory(campaign, stage1Result);
    expect(campaign.stage).toBe(2);
    expect(campaign.leaguePoints).toBe(1);
    expect(campaign.history.victories).toBe(1);
    expect(campaign.history.defeats).toBe(0);
    expect(campaign.pyramidBoard.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 }
    ]);
    expect(campaign.pyramidBoard.stagedTriangleId).toBeNull();
    expect(campaign.currentEncounter).toBeUndefined();

    // 3. Camp Progression Phase 1
    // Hero A levels up to Warrior (Fighter 5 XP spent)
    campaign = allocateCampArchetypePoint(campaign, recruitA.id, 'FIGHTER');
    // Hero B levels up to Thief (Rogue 5 XP spent)
    campaign = allocateCampArchetypePoint(campaign, recruitB.id, 'ROGUE');

    // Hero C only has 3/5 Mage XP, attempting level-up fails
    expect(() => {
      allocateCampArchetypePoint(campaign, recruitC.id, 'MAGE');
    }).toThrow(/does not have enough MAGE XP/);

    const updatedA = campaign.roster.find((u) => u.id === recruitA.id)!;
    const updatedB = campaign.roster.find((u) => u.id === recruitB.id)!;
    const updatedC = campaign.roster.find((u) => u.id === recruitC.id)!;

    expect(updatedA.progression.currentLevel).toBe(1);
    expect(updatedA.progression.constellation).toContain('warrior');
    expect(updatedA.effectiveVitals.armor).toBe(1);

    expect(updatedB.progression.currentLevel).toBe(1);
    expect(updatedB.progression.constellation).toContain('thief');

    expect(updatedC.progression.currentLevel).toBe(0);
    expect(updatedC.progression.accumulatedXp!.mage).toBe(3);

    // Hero A equips Warrior active class and valid wildcards (excluding Warrior core abilities)
    const starterA = updatedA.starterAbilityIds;
    const warriorCoreIds = new Set(['strike', 'power_strike', 'cleave', 'brace']);
    const wildcardAbilitiesA = starterA.filter((id) => !warriorCoreIds.has(id));
    campaign = updateCampUnitLoadout(campaign, recruitA.id, {
      activeClassId: 'warrior',
      wildcardAbilityIds: wildcardAbilitiesA.slice(0, 2),
      wildcardPassiveIds: ['momentum']
    });

    // 4. Round 2 Encounter: Unlocking Warrior opened Knight; stage Knight (uncontested) and test Defeat
    campaign = { ...campaign, pyramidBoard: { ...campaign.pyramidBoard, rivalIntents: [] } };
    campaign = stagePyramidTriangle(campaign, 'knight');
    const stage2Encounter = campaign.currentEncounter!;
    expect(stage2Encounter.id).toContain('stage-2');
    expect(campaign.pyramidBoard.stagedTriangleId).toBe('knight');

    // Party earned 2 Mage XP before falling; 50% (1 XP) is salvaged and allocated to recruitC
    const retainedPool = calculateRetainedPartyXp({ fighter: 0, rogue: 0, mage: 2 }, 'DEFEAT');
    const stage2DefeatResult = {
      encounterId: stage2Encounter.id,
      encounterName: stage2Encounter.name,
      outcome: 'DEFEAT' as const,
      unitXpGains: {
        [recruitC.id]: retainedPool
      }
    };

    campaign = resolveCampaignDefeat(campaign, stage2DefeatResult);
    // Shared Global Round Clock advances to Round 3 and clears staged selection on Defeat
    expect(campaign.stage).toBe(3);
    expect(campaign.leaguePoints).toBe(1);
    expect(campaign.pyramidBoard.stagedTriangleId).toBeNull();
    expect(campaign.pyramidBoard.tiles['knight'].claims).toEqual([]);
    expect(campaign.currentEncounter).toBeUndefined();
    expect(campaign.history.victories).toBe(1);
    expect(campaign.history.defeats).toBe(1);

    // 50% of XP gained in failed attempt (1 Mage XP) is retained: 3 + 1 = 4
    const cAfterDefeat = campaign.roster.find((u) => u.id === recruitC.id)!;
    expect(cAfterDefeat.progression.accumulatedXp!.mage).toBe(4);

    // 5. Stage Wizard on Round 3 and win
    campaign = { ...campaign, pyramidBoard: { ...campaign.pyramidBoard, rivalIntents: [] } };
    campaign = stagePyramidTriangle(campaign, 'wizard');
    expect(campaign.pyramidBoard.stagedTriangleId).toBe('wizard');
    expect(campaign.currentEncounter!.id).not.toBe(stage2Encounter.id);

    const stage3VictoryResult = {
      encounterId: campaign.currentEncounter!.id,
      encounterName: campaign.currentEncounter!.name,
      outcome: 'VICTORY' as const,
      unitXpGains: {
        [recruitC.id]: { fighter: 0, rogue: 0, mage: 3 } // Gains 3 Mage XP (4 + 3 = 7)
      }
    };

    campaign = resolveCampaignVictory(campaign, stage3VictoryResult);
    expect(campaign.stage).toBe(4);
    expect(campaign.leaguePoints).toBe(2);
    expect(campaign.history.victories).toBe(2);
    expect(campaign.history.defeats).toBe(1);
    expect(campaign.pyramidBoard.tiles['wizard'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 3 }
    ]);
    expect(campaign.pyramidBoard.stagedTriangleId).toBeNull();
    expect(campaign.currentEncounter).toBeUndefined();

    // 6. Camp Progression Phase 2: Hero C Promotes to Wizard!
    const cBeforePromote = campaign.roster.find((u) => u.id === recruitC.id)!;
    expect(cBeforePromote.progression.accumulatedXp!.mage).toBe(7);

    campaign = allocateCampArchetypePoint(campaign, recruitC.id, 'MAGE');
    const cPromoted = campaign.roster.find((u) => u.id === recruitC.id)!;

    expect(cPromoted.progression.currentLevel).toBe(1);
    expect(cPromoted.progression.constellation).toContain('wizard');
    expect(cPromoted.progression.accumulatedXp!.mage).toBe(2);

    const promotedIds = new Set([recruitA.id, recruitB.id, recruitC.id]);
    expect(
      campaign.roster
        .filter((u) => promotedIds.has(u.id))
        .every((u) => u.progression.currentLevel === 1)
    ).toBe(true);

    // 7. Escalate Warrior to 2★ Radiant and 3★ Ascendant Sanctuary lockout
    campaign = { ...campaign, pyramidBoard: { ...campaign.pyramidBoard, rivalIntents: [] } };
    campaign = stagePyramidTriangle(campaign, 'warrior');
    expect(campaign.currentEncounter!.pyramidContext).toEqual({
      triangleId: 'warrior',
      starRank: 2
    });
    campaign = resolveCampaignVictory(campaign, {
      encounterId: campaign.currentEncounter!.id,
      encounterName: campaign.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: {}
    });
    expect(campaign.pyramidBoard.tiles['warrior'].claims).toHaveLength(2);
    expect(campaign.leaguePoints).toBe(4);

    campaign = { ...campaign, pyramidBoard: { ...campaign.pyramidBoard, rivalIntents: [] } };
    campaign = stagePyramidTriangle(campaign, 'warrior');
    expect(campaign.currentEncounter!.pyramidContext).toEqual({
      triangleId: 'warrior',
      starRank: 3
    });
    campaign = resolveCampaignVictory(campaign, {
      encounterId: campaign.currentEncounter!.id,
      encounterName: campaign.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: {}
    });
    expect(campaign.pyramidBoard.tiles['warrior'].claims).toHaveLength(3);
    expect(campaign.leaguePoints).toBe(7);
    expect(() => stagePyramidTriangle(campaign, 'warrior')).toThrow(
      /not currently open and reachable/
    );
  });

  it('completes a full Conjunction cleanly when a company reaches the active LP target', () => {
    let campaign = createCampaign({
      seed: 909,
      name: 'Starlight Accord',
      conjunctionDecree: { type: 'LP_TARGET', targetLp: 3 }
    });

    // Clear rival intents so player cleanly claims Warrior 1★ (+1 LP -> 1) then 2★ (+2 LP -> 3)
    campaign = { ...campaign, pyramidBoard: { ...campaign.pyramidBoard, rivalIntents: [] } };
    campaign = stagePyramidTriangle(campaign, 'warrior');
    campaign = resolveCampaignVictory(campaign, {
      encounterId: campaign.currentEncounter!.id,
      encounterName: campaign.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: {}
    });
    expect(campaign.conjunctionResult).toBeUndefined();
    expect(campaign.stage).toBe(2);

    campaign = { ...campaign, pyramidBoard: { ...campaign.pyramidBoard, rivalIntents: [] } };
    campaign = stagePyramidTriangle(campaign, 'warrior');
    campaign = resolveCampaignVictory(campaign, {
      encounterId: campaign.currentEncounter!.id,
      encounterName: campaign.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: {}
    });

    expect(campaign.stage).toBe(2);
    expect(campaign.leaguePoints).toBe(3);
    expect(campaign.conjunctionResult).toBeDefined();
    expect(campaign.conjunctionResult!.reason).toBe('DECREE_FULFILLED');
    expect(campaign.conjunctionResult!.winnerCompanyId).toBe('player');
    expect(campaign.pyramidBoard.rivalIntents).toEqual([]);
  });
});
