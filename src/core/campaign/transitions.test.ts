import { describe, it, expect } from 'vitest';
import { createCampaign } from './campaignFactory';
import { InBattleXp } from '../combat/types';
import {
  beginCampaignRoundResolution,
  finalizeCampaignRound,
  resolveCampaignRound,
  resolveCampaignVictory,
  resolveCampaignDefeat,
  calculateRetainedPartyXp,
  allocateCampArchetypePoint,
  updateCampUnitLoadout,
  setCampActiveSquad,
  stagePyramidTriangle,
  recruitNovice,
  grantFallingStarWish,
  CampaignBattleResult
} from './transitions';
import { resolveConjunctionEpilogue } from './wishes';
import { createRng } from '../prng';
import { computeCampaignStandings, getHeadToHeadRecord } from './leagueScoring';
import {
  PYRAMID_TILES,
  createInitialPyramidBoard,
  recordStarClaim
} from './pyramidBoard';
import { resolveSingleOffscreenBout } from './rivalBoutResolver';

describe('Campaign State Transitions & Lifecycle Reducers', () => {
  it('calculateRetainedPartyXp: retains 100% on victory and 50% (floored) on defeat', () => {
    const pool = { fighter: 5, rogue: 4, mage: 1 };

    const victoryRetained = calculateRetainedPartyXp(pool, 'VICTORY');
    expect(victoryRetained).toEqual({ fighter: 5, rogue: 4, mage: 1 });

    const defeatRetained = calculateRetainedPartyXp(pool, 'DEFEAT');
    expect(defeatRetained).toEqual({ fighter: 2, rogue: 2, mage: 0 });
  });

  it('resolves campaign victory: banks XP, records 1★ claim on 0★ staged triangle, advances stage, clears staged selection', () => {
    const initial = stagePyramidTriangle(createCampaign({ seed: 100 }), 'warrior');
    const hero1 = initial.roster[0];

    const battleResult = {
      encounterId: 'stage-1-battle',
      encounterName: 'Trial by Fire',
      outcome: 'VICTORY' as const,
      unitXpGains: {
        [hero1.id]: { fighter: 3, rogue: 2, mage: 0 }
      }
    };

    const nextState = resolveCampaignVictory(initial, battleResult);

    expect(nextState.stage).toBe(2);
    expect(nextState.history.victories).toBe(1);
    expect(nextState.history.defeats).toBe(0);
    expect(nextState.history.records).toHaveLength(1);
    expect(nextState.history.records[0]).toMatchObject({
      stage: 1,
      outcome: 'VICTORY',
      encounterId: 'stage-1-battle'
    });

    const updatedHero1 = nextState.roster.find((u) => u.id === hero1.id)!;
    expect(updatedHero1.progression.accumulatedXp).toEqual({
      fighter: 3,
      rogue: 2,
      mage: 0
    });

    // Basic 1★ claim recorded and staged ground cleared for explicit next pick
    expect(nextState.pyramidBoard.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 }
    ]);
    expect(nextState.pyramidBoard.stagedTriangleId).toBeNull();
    expect(nextState.currentEncounter).toBeUndefined();
  });

  it('escalates 0★ -> 1★ -> 2★ -> 3★ Ascendant Sanctuary across victories, unlocks adjacent grounds, and locks at 3★', () => {
    const raw = createCampaign({ seed: 150 });
    const soloBase = { ...raw, pyramidBoard: { ...raw.pyramidBoard, rivalIntents: [] } };
    const stagedStage1 = stagePyramidTriangle(soloBase, 'warrior');
    expect(stagedStage1.currentEncounter?.pyramidContext).toEqual({
      triangleId: 'warrior',
      starRank: 1
    });

    const unitXpGains: Record<string, InBattleXp> = {};
    for (const id of stagedStage1.activeSquadIds) {
      unitXpGains[id] = { fighter: 6, rogue: 0, mage: 0 };
    }

    const victoryResult: CampaignBattleResult = {
      encounterId: 'stage-1-battle',
      encounterName: 'Round 1',
      outcome: 'VICTORY',
      unitXpGains
    };

    const afterStage1Raw = resolveCampaignVictory(stagedStage1, victoryResult);
    const afterStage1 = {
      ...afterStage1Raw,
      pyramidBoard: { ...afterStage1Raw.pyramidBoard, rivalIntents: [] }
    };
    expect(afterStage1.currentEncounter).toBeUndefined();
    expect(afterStage1.pyramidBoard.stagedTriangleId).toBeNull();
    expect(afterStage1.leaguePoints).toBe(1);
    expect(afterStage1.pyramidBoard.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 }
    ]);

    // Company-cleared adjacency: winning Warrior opened Knight even before any unit spends XP
    const stagedKnight = stagePyramidTriangle(afterStage1, 'knight');
    expect(stagedKnight.pyramidBoard.stagedTriangleId).toBe('knight');
    expect(stagedKnight.currentEncounter?.pyramidContext).toEqual({
      triangleId: 'knight',
      starRank: 1
    });

    // Re-staging Warrior now targets 2★ Radiant
    const restagedStage2 = stagePyramidTriangle(afterStage1, 'warrior');
    expect(restagedStage2.currentEncounter?.pyramidContext).toEqual({
      triangleId: 'warrior',
      starRank: 2
    });
    const afterStage2Raw = resolveCampaignVictory(restagedStage2, {
      ...victoryResult,
      encounterId: 'stage-2-battle',
      encounterName: 'Round 2'
    });
    const afterStage2 = {
      ...afterStage2Raw,
      pyramidBoard: { ...afterStage2Raw.pyramidBoard, rivalIntents: [] }
    };
    expect(afterStage2.leaguePoints).toBe(3); // 1 + 2
    expect(afterStage2.pyramidBoard.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 },
      { starRank: 2, ownerId: 'player', round: 2 }
    ]);
    expect(afterStage2.pyramidBoard.stagedTriangleId).toBeNull();
    expect(afterStage2.currentEncounter).toBeUndefined();

    // Re-staging Warrior now targets 3★ Ascendant and locks permanently on victory
    const restagedStage3 = stagePyramidTriangle(afterStage2, 'warrior');
    expect(restagedStage3.currentEncounter?.pyramidContext).toEqual({
      triangleId: 'warrior',
      starRank: 3
    });
    const afterStage3 = resolveCampaignVictory(restagedStage3, {
      ...victoryResult,
      encounterId: 'stage-3-battle',
      encounterName: 'Round 3'
    });
    expect(afterStage3.leaguePoints).toBe(6); // 1 + 2 + 3
    expect(afterStage3.pyramidBoard.tiles['warrior'].claims).toEqual([
      { starRank: 1, ownerId: 'player', round: 1 },
      { starRank: 2, ownerId: 'player', round: 2 },
      { starRank: 3, ownerId: 'player', round: 3 }
    ]);
    expect(afterStage3.pyramidBoard.stagedTriangleId).toBeNull();
    expect(afterStage3.currentEncounter).toBeUndefined();

    // Warrior is now permanently locked as a 3★ Ascendant Sanctuary
    expect(() => stagePyramidTriangle(afterStage3, 'warrior')).toThrow(
      /not currently open and reachable/
    );
  });


  it('resolves Guardian campaign defeat under Shared Global Round Clock: advances stage, clears staged ground, awards 0 LP, credits 50% XP', () => {
    const raw = createCampaign({ seed: 200 });
    const uncontested = {
      ...raw,
      pyramidBoard: {
        ...raw.pyramidBoard,
        rivalIntents: [
          { rivalId: 'rival-1', triangleId: 'thief' },
          { rivalId: 'rival-2', triangleId: 'wizard' },
          { rivalId: 'rival-3', triangleId: 'wizard' }
        ]
      }
    };
    const initial = stagePyramidTriangle(uncontested, 'warrior');
    const hero1 = initial.roster[0];
    const rawPool = { fighter: 6, rogue: 3, mage: 0 };
    const retainedPool = calculateRetainedPartyXp(rawPool, 'DEFEAT'); // { fighter: 3, rogue: 1, mage: 0 }

    const battleResult = {
      encounterId: 'stage-1-battle',
      encounterName: 'Round 1',
      outcome: 'DEFEAT' as const,
      unitXpGains: {
        [hero1.id]: retainedPool
      }
    };

    const nextState = resolveCampaignDefeat(initial, battleResult);

    expect(nextState.stage).toBe(2);
    expect(nextState.pyramidBoard.stagedTriangleId).toBeNull();
    expect(nextState.pyramidBoard.tiles['warrior'].claims).toEqual([]);
    expect(nextState.currentEncounter).toBeUndefined();
    expect(nextState.leaguePoints).toBe(0);
    expect(nextState.history.victories).toBe(0);
    expect(nextState.history.defeats).toBe(1);
    expect(nextState.history.records).toHaveLength(1);
    expect(nextState.history.records[0].outcome).toBe('DEFEAT');
    // Off-screen rivals also resolved their Round 1 bouts
    expect(
      nextState.rivalCompanies.every((r) => r.record.victories + r.record.defeats === 1)
    ).toBe(true);

    // 50% retained XP allocated to hero1 is credited into accumulatedXp
    const updatedHero1 = nextState.roster.find((u) => u.id === hero1.id)!;
    expect(updatedHero1.progression.accumulatedXp).toEqual({
      fighter: 3,
      rogue: 1,
      mage: 0
    });
  });

  it('allocates archetype points in Camp: advances level, unlocks class, preserves excess and cross-archetype XP', () => {
    const initial = stagePyramidTriangle(createCampaign({ seed: 300 }), 'warrior');
    const hero1 = initial.roster[0];

    // Seed hero with 7 Fighter XP and 5 Rogue XP
    const stateWithXp = {
      ...initial,
      roster: initial.roster.map((u) =>
        u.id === hero1.id
          ? {
              ...u,
              progression: {
                ...u.progression,
                accumulatedXp: { fighter: 7, rogue: 5, mage: 1 }
              }
            }
          : u
      )
    };

    // Level up in Fighter (Threshold for Level 0 -> 1 is 5 XP)
    const leveledState = allocateCampArchetypePoint(stateWithXp, hero1.id, 'FIGHTER');
    const leveledHero = leveledState.roster.find((u) => u.id === hero1.id)!;

    expect(leveledHero.progression.currentLevel).toBe(1);
    expect(leveledHero.progression.archetypePoints).toEqual({ fighter: 1, rogue: 0, mage: 0 });
    expect(leveledHero.progression.constellation).toContain('warrior');
    expect(leveledHero.baseAttributes.force).toBe(1);
    expect(leveledHero.effectiveVitals.armor).toBe(1);

    // 7 - 5 = 2 Fighter XP left; Rogue 5 and Mage 1 are completely preserved!
    expect(leveledHero.progression.accumulatedXp).toEqual({
      fighter: 2,
      rogue: 5,
      mage: 1
    });

    // Synchronizes placed unit in pending encounter
    const placedInEncounter = leveledState.currentEncounter?.units.find((p) => p.unit.id === hero1.id);
    expect(placedInEncounter?.unit.progression.currentLevel).toBe(1);
    expect(placedInEncounter?.unit.baseAttributes.force).toBe(leveledHero.baseAttributes.force);
  });

  it('rejects leveling up if accumulated XP does not meet threshold', () => {
    const initial = createCampaign({ seed: 400 });
    const hero1 = initial.roster[0];

    // Hero only has 3 Fighter XP (needs 5)
    const stateWithLowXp = {
      ...initial,
      roster: initial.roster.map((u) =>
        u.id === hero1.id
          ? {
              ...u,
              progression: {
                ...u.progression,
                accumulatedXp: { fighter: 3, rogue: 0, mage: 0 }
              }
            }
          : u
      )
    };

    expect(() => {
      allocateCampArchetypePoint(stateWithLowXp, hero1.id, 'FIGHTER');
    }).toThrow(/does not have enough FIGHTER XP/);
  });

  it('supports updating equipped loadout with unlocked class and valid wildcards in Camp', () => {
    const initial = stagePyramidTriangle(createCampaign({ seed: 500 }), 'warrior');
    const hero1 = initial.roster[0];

    // Give hero warrior unlocked with starter abilities
    const warriorHero = {
      ...hero1,
      starterAbilityIds: ['strike', 'quick_thrust', 'spark'],
      progression: {
        ...hero1.progression,
        currentLevel: 1,
        archetypePoints: { fighter: 1, rogue: 0, mage: 0 },
        constellation: ['warrior']
      }
    };
    const stateWithWarrior = {
      ...initial,
      roster: initial.roster.map((u) => (u.id === hero1.id ? warriorHero : u))
    };

    const newLoadout = {
      activeClassId: 'warrior',
      wildcardAbilityIds: ['quick_thrust', 'spark'],
      wildcardPassiveIds: ['momentum']
    };

    const updatedState = updateCampUnitLoadout(stateWithWarrior, hero1.id, newLoadout);
    const updatedHero = updatedState.roster.find((u) => u.id === hero1.id)!;

    expect(updatedHero.loadout.activeClassId).toBe('warrior');
    expect(updatedHero.loadout.wildcardAbilityIds).toEqual(['quick_thrust', 'spark']);

    const placedInEncounter = updatedState.currentEncounter?.units.find((p) => p.unit.id === hero1.id);
    expect(placedInEncounter?.unit.loadout.activeClassId).toBe('warrior');
    expect(placedInEncounter?.unit.loadout.wildcardAbilityIds).toEqual(['quick_thrust', 'spark']);
  });

  it('stages reachable Living Pyramid triangles deterministically and rejects unreachable or 3★ locked tiles', () => {
    const raw = createCampaign({ seed: 600 });
    const initial = {
      ...raw,
      pyramidBoard: { ...raw.pyramidBoard, rivalIntents: [] }
    };
    expect(initial.pyramidBoard.stagedTriangleId).toBeNull();
    expect(initial.currentEncounter).toBeUndefined();

    const stagedWarrior1 = stagePyramidTriangle(initial, 'warrior');
    expect(stagedWarrior1.pyramidBoard.stagedTriangleId).toBe('warrior');
    expect(stagedWarrior1.currentEncounter).toBeDefined();
    const warriorEnemies = stagedWarrior1.currentEncounter!.units
      .filter((p) => p.unit.faction === 'ENEMY')
      .map((p) => p.unit);
    expect(warriorEnemies.some((u) => u.loadout.activeClassId === 'warrior')).toBe(true);

    const stagedThief = stagePyramidTriangle(stagedWarrior1, 'thief');
    expect(stagedThief.pyramidBoard.stagedTriangleId).toBe('thief');
    const thiefEnemies = stagedThief.currentEncounter!.units
      .filter((p) => p.unit.faction === 'ENEMY')
      .map((p) => p.unit);
    expect(thiefEnemies.some((u) => u.loadout.activeClassId === 'thief')).toBe(true);

    const stagedWizard = stagePyramidTriangle(stagedThief, 'wizard');
    expect(stagedWizard.pyramidBoard.stagedTriangleId).toBe('wizard');
    expect(stagedWizard.currentEncounter!.id).not.toBe(stagedWarrior1.currentEncounter!.id);
    const wizardEnemies = stagedWizard.currentEncounter!.units
      .filter((p) => p.unit.faction === 'ENEMY')
      .map((p) => p.unit);
    expect(wizardEnemies.some((u) => u.loadout.activeClassId === 'wizard')).toBe(true);

    // Re-staging warrior in the same stage reproduces the identical deterministic encounter
    const stagedWarrior2 = stagePyramidTriangle(stagedWizard, 'warrior');
    expect(stagedWarrior2.pyramidBoard.stagedTriangleId).toBe('warrior');
    expect(stagedWarrior2.currentEncounter).toEqual(stagedWarrior1.currentEncounter);

    // Staging dual-discipline (warlock) and unauthored T5 (pugilist) triangles when reachable produces themed squads
    const withAdvancedConstellation = {
      ...initial,
      stage: 6,
      roster: initial.roster.map((u, idx) =>
        idx === 0
          ? {
              ...u,
              progression: {
                ...u.progression,
                constellation: ['warrior', 'knight', 'cavalier', 'shield-bearer', 'wizard', 'sorcerer', 'warlock']
              }
            }
          : u
      )
    };
    const stagedWarlock = stagePyramidTriangle(withAdvancedConstellation, 'warlock');
    const warlockEnemies = stagedWarlock.currentEncounter!.units
      .filter((p) => p.unit.faction === 'ENEMY')
      .map((p) => p.unit);
    expect(warlockEnemies.some((u) => u.loadout.activeClassId === 'warlock')).toBe(true);
    expect(
      warlockEnemies.every((u) => u.progression.archetypePoints.rogue === 0)
    ).toBe(true);

    const stagedPugilist = stagePyramidTriangle(withAdvancedConstellation, 'pugilist');
    const pugilistEnemies = stagedPugilist.currentEncounter!.units
      .filter((p) => p.unit.faction === 'ENEMY')
      .map((p) => p.unit);
    expect(
      pugilistEnemies.some(
        (u) =>
          u.loadout.activeClassId === 'shield-bearer' &&
          u.progression.currentLevel === 5 &&
          u.baseAttributes.force === 3 &&
          u.baseAttributes.finesse === 2
      )
    ).toBe(true);

    // Rejects Beyond Reach triangle for all-Novice company
    expect(() => stagePyramidTriangle(initial, 'knight')).toThrow(/not currently open and reachable/);

    // Rejects 3★ locked Ascendant Sanctuary triangle
    const withLockedWarrior = {
      ...initial,
      pyramidBoard: {
        ...initial.pyramidBoard,
        tiles: {
          ...initial.pyramidBoard.tiles,
          warrior: {
            claims: [
              { starRank: 1 as const, ownerId: 'player', round: 1 },
              { starRank: 2 as const, ownerId: 'rival-1', round: 2 },
              { starRank: 3 as const, ownerId: 'player', round: 3 }
            ]
          }
        }
      }
    };
    expect(() => stagePyramidTriangle(withLockedWarrior, 'warrior')).toThrow(
      /not currently open and reachable/
    );
  });

  it('keeps currentEncounter undefined when configuring active squad before staging a triangle', () => {
    const initial = createCampaign({ seed: 650, initialSquadSize: 4 });
    const squad3 = [initial.roster[0].id, initial.roster[1].id, initial.roster[2].id];
    const updated = setCampActiveSquad(initial, squad3);

    expect(updated.activeSquadIds).toEqual(squad3);
    expect(updated.currentEncounter).toBeUndefined();
    expect(updated.pyramidBoard.stagedTriangleId).toBeNull();
  });

  it('configures active combat squad within stage deployment budget and preserves enemy incursion', () => {
    const raw = createCampaign({ seed: 700, initialSquadSize: 4 });
    const initial = stagePyramidTriangle(
      { ...raw, pyramidBoard: { ...raw.pyramidBoard, rivalIntents: [] } },
      'warrior'
    );
    expect(initial.roster).toHaveLength(4);

    const initialEnemies = initial.currentEncounter!.units.filter((u) => u.unit.faction === 'ENEMY');
    const squad3 = [initial.roster[0].id, initial.roster[1].id, initial.roster[2].id];
    const stateSquad = setCampActiveSquad(initial, squad3);

    expect(stateSquad.activeSquadIds).toEqual(squad3);
    const playerUnits = stateSquad.currentEncounter!.units.filter((u) => u.unit.faction === 'PLAYER');
    expect(playerUnits).toHaveLength(3);

    // Enemy units and encounter ID remain identical (stable incursion recon)
    const afterEnemies = stateSquad.currentEncounter!.units.filter((u) => u.unit.faction === 'ENEMY');
    expect(afterEnemies.map((e) => e.unit.id)).toEqual(initialEnemies.map((e) => e.unit.id));
    expect(stateSquad.currentEncounter!.id).toBe(initial.currentEncounter!.id);
  });

  it('allows configuring an over-budget squad in camp while synchronizing placed units', () => {
    // Stage 1 budget is 30 points.
    // 2 Level 1 units = 2 * 25 = 50 points > 30 points
    const initial = stagePyramidTriangle(createCampaign({ seed: 750, initialSquadSize: 4 }), 'warrior');
    const promotedRoster = initial.roster.map((u) => ({
      ...u,
      progression: { ...u.progression, currentLevel: 1 }
    }));
    const statePromoted = { ...initial, roster: promotedRoster };

    const overBudgetSquad = [promotedRoster[0].id, promotedRoster[1].id]; // 2 * 25 = 50 > 30
    const stateSquad = setCampActiveSquad(statePromoted, overBudgetSquad);
    expect(stateSquad.activeSquadIds).toEqual(overBudgetSquad);
    const placedPlayers = stateSquad.currentEncounter!.units.filter((u) => u.unit.faction === 'PLAYER');
    expect(placedPlayers.map((p) => p.unit.id)).toEqual(overBudgetSquad);
  });

  it('allows deploying more than 3 units if within stage deployment budget', () => {
    // In Stage 2, budget is 80 points. 4 Level-0 Novices = 40 points <= 80 points
    const initial = createCampaign({ seed: 760, initialSquadSize: 4 });
    const stage2State = stagePyramidTriangle({ ...initial, stage: 2 }, 'warrior');

    const squad4 = initial.roster.map((u) => u.id); // 4 * 10 = 40 pts
    const stateSquad = setCampActiveSquad(stage2State, squad4);
    expect(stateSquad.activeSquadIds).toHaveLength(4);
    const placedPlayers = stateSquad.currentEncounter!.units.filter((u) => u.unit.faction === 'PLAYER');
    expect(placedPlayers).toHaveLength(4);
  });


  it('recruits a fresh Level-0 Novice into the campaign roster', () => {
    const initial = createCampaign({ seed: 800 });
    expect(initial.roster).toHaveLength(4);

    const updated = recruitNovice(initial);
    expect(updated.roster).toHaveLength(5);

    const recruited = updated.roster[4];
    expect(recruited.progression.currentLevel).toBe(0);
    expect(recruited.loadout.activeClassId).toBe('novice');
    expect(recruited.effectiveVitals.maxHp).toBeGreaterThan(0);
    expect(recruited.id).toContain('unit-5');
  });

  it('assigns deterministic gender and gender-matched names when recruiting Novices in camp', () => {
    const initial = createCampaign({ seed: 801 });

    // rng() < 0.5 -> male, rng() >= 0.5 -> female
    const withMale = recruitNovice(initial, { rng: () => 0.1 });
    const withFemale = recruitNovice(initial, { rng: () => 0.9 });

    const maleRecruit = withMale.roster[4];
    const femaleRecruit = withFemale.roster[4];

    expect(maleRecruit.gender).toBe('male');
    expect(femaleRecruit.gender).toBe('female');
    expect(maleRecruit.name.split(' ').length).toBeGreaterThanOrEqual(2);
    expect(femaleRecruit.name.split(' ').length).toBeGreaterThanOrEqual(2);
    expect(maleRecruit.name).not.toBe(femaleRecruit.name);
  });

  it('allocates off-node archetype point with Wayfarer Attunement, unlocked ability, and shard', () => {
    const initial = createCampaign({ seed: 900 });
    const hero1 = initial.roster[0];

    // Give hero 1 Fighter level and enough Rogue XP to reach level 2 (off-node 1,1,0)
    const stateL1 = allocateCampArchetypePoint(
      {
        ...initial,
        roster: initial.roster.map((u) =>
          u.id === hero1.id
            ? {
                ...u,
                progression: {
                  ...u.progression,
                  accumulatedXp: { fighter: 5, rogue: 10, mage: 0 }
                }
              }
            : u
        )
      },
      hero1.id,
      'FIGHTER'
    );

    const heroL1 = stateL1.roster.find((u) => u.id === hero1.id)!;
    expect(heroL1.progression.currentLevel).toBe(1);
    expect(heroL1.progression.archetypePoints).toEqual({ fighter: 1, rogue: 0, mage: 0 });

    // Level up in Rogue to reach (1, 1, 0) - off-node coordinate
    const baseArmorL1 = heroL1.effectiveVitals.armor;
    const baseHpL1 = heroL1.effectiveVitals.maxHp;

    const stateL2 = allocateCampArchetypePoint(stateL1, hero1.id, 'ROGUE', {
      attunementId: 'wayfarer_bastion',
      unlockedAbilityId: 'toxic_shiv',
      earnedShardId: 'starlight_lens'
    });

    const heroL2 = stateL2.roster.find((u) => u.id === hero1.id)!;
    expect(heroL2.progression.currentLevel).toBe(2);
    expect(heroL2.progression.archetypePoints).toEqual({ fighter: 1, rogue: 1, mage: 0 });
    // Off-node milestone recorded
    expect(heroL2.progression.offNodeMilestones).toContain('1,1,0');
    // Constellation did not add an off-node (still just warrior)
    expect(heroL2.progression.constellation).toEqual(['warrior']);
    // Attunement recorded
    expect(heroL2.progression.earnedAttunements).toEqual(['wayfarer_bastion']);
    // Ability unlocked
    expect(heroL2.progression.unlockedAbilityIds).toEqual(['toxic_shiv']);
    // Shard earned
    expect(heroL2.loadout.earnedShards).toEqual(['starlight_lens']);

    // Vitals gained +6 Max HP and +1 Armor from wayfarer_bastion (on top of level 2 base scaling)
    // Level scaling: +5 HP from level 1 -> 2. So total HP increase = 5 + 6 = 11
    expect(heroL2.effectiveVitals.maxHp).toBe(baseHpL1 + 5 + 6);
    expect(heroL2.effectiveVitals.armor).toBe(baseArmorL1 + 1);
  });

  it('rejects staging a triangle locked out by 2 clashing Rival Companies and stages an equal-cap Rival Face-Off on single-rival tiles', () => {
    const base = createCampaign({ seed: 101 });
    const rival3 = base.rivalCompanies[2];
    const withLockout = {
      ...base,
      pyramidBoard: {
        ...base.pyramidBoard,
        rivalIntents: [
          { rivalId: 'rival-1', triangleId: 'warrior' },
          { rivalId: 'rival-2', triangleId: 'warrior' },
          { rivalId: rival3.id, triangleId: 'wizard' }
        ]
      }
    };

    expect(() => stagePyramidTriangle(withLockout, 'warrior')).toThrow(
      /locked out by a Rival-vs-Rival bout/
    );

    // Single-rival tile stages a live equal-cap Rival Face-Off against rival3's actual active squad
    const stagedWizard = stagePyramidTriangle(withLockout, 'wizard');
    expect(stagedWizard.pyramidBoard.stagedTriangleId).toBe('wizard');
    expect(stagedWizard.currentEncounter?.pyramidContext).toEqual({
      triangleId: 'wizard',
      starRank: 1,
      rivalCompanyId: rival3.id,
      rivalCompanyName: rival3.name
    });
    const enemyIds = stagedWizard.currentEncounter!.units
      .filter((p) => p.unit.faction === 'ENEMY')
      .map((p) => p.unit.id);
    expect(enemyIds).toEqual(rival3.activeSquadIds);
  });

  it('resolves live Rival Face-Offs symmetrically on Victory and Defeat and refreshes rivalIntents on both under Shared Global Round Clock', () => {
    const base = createCampaign({ seed: 202 });
    const rival1 = base.rivalCompanies[0];
    const withCustomIntents = {
      ...base,
      pyramidBoard: {
        ...base.pyramidBoard,
        tiles: {
          ...base.pyramidBoard.tiles,
          warrior: {
            claims: [
              { starRank: 1 as const, ownerId: 'player', round: 1 },
              { starRank: 2 as const, ownerId: 'player', round: 2 }
            ]
          }
        },
        rivalIntents: [
          { rivalId: rival1.id, triangleId: 'warrior' },
          { rivalId: 'rival-2', triangleId: 'thief' },
          { rivalId: 'rival-3', triangleId: 'wizard' }
        ]
      }
    };

    const staged = stagePyramidTriangle(withCustomIntents, 'warrior');
    expect(staged.currentEncounter?.pyramidContext?.rivalCompanyId).toBe(rival1.id);

    // Defeat in a 3★ Face-Off awards rival1 the 3★ Sanctuary lock, 3 LP, H2H win, and 100% real combat XP,
    // while advancing stage and refreshing rivalIntents (excluding the newly locked warrior sanctuary)
    const afterDefeat = resolveCampaignDefeat(staged, {
      encounterId: 'stage-1-defeat',
      encounterName: 'Round 1 Face-Off',
      outcome: 'DEFEAT',
      unitXpGains: {},
      rivalEnemyXp: { fighter: 10, rogue: 0, mage: 0 }
    });
    expect(afterDefeat.stage).toBe(2);
    expect(afterDefeat.leaguePoints).toBe(0);
    expect(afterDefeat.pyramidBoard.tiles['warrior'].claims).toHaveLength(3);
    expect(afterDefeat.pyramidBoard.tiles['warrior'].claims[2]).toEqual({
      starRank: 3,
      ownerId: rival1.id,
      round: 1
    });
    const updatedRival1OnDefeat = afterDefeat.rivalCompanies.find((r) => r.id === rival1.id)!;
    expect(updatedRival1OnDefeat.leaguePoints).toBe(3);
    expect(updatedRival1OnDefeat.record).toEqual({ victories: 1, defeats: 0 });
    // Rival 1 received 100% of { fighter: 10 } into AI Camp Phase (leveled at least 1 unit)
    expect(
      updatedRival1OnDefeat.roster.some((u) => u.progression.currentLevel >= 1)
    ).toBe(true);
    expect(getHeadToHeadRecord(afterDefeat.h2hLedger, rival1.id, 'player')).toEqual({
      wins: 1,
      losses: 0
    });
    expect(getHeadToHeadRecord(afterDefeat.h2hLedger, 'player', rival1.id)).toEqual({
      wins: 0,
      losses: 1
    });
    expect(afterDefeat.pyramidBoard.rivalIntents).toHaveLength(3);
    expect(
      afterDefeat.pyramidBoard.rivalIntents.every((intent) => intent.triangleId !== 'warrior')
    ).toBe(true);

    // Victory in the same 3★ Face-Off locks warrior for player (+3 LP, H2H win) and gives rival1 50% XP
    const afterVictory = resolveCampaignVictory(staged, {
      encounterId: 'stage-1-win',
      encounterName: 'Round 1 Face-Off',
      outcome: 'VICTORY',
      unitXpGains: {},
      rivalEnemyXp: { fighter: 10, rogue: 0, mage: 0 }
    });
    expect(afterVictory.stage).toBe(2);
    expect(afterVictory.leaguePoints).toBe(3);
    expect(afterVictory.pyramidBoard.tiles['warrior'].claims[2]).toEqual({
      starRank: 3,
      ownerId: 'player',
      round: 1
    });
    const updatedRival1OnWin = afterVictory.rivalCompanies.find((r) => r.id === rival1.id)!;
    expect(updatedRival1OnWin.leaguePoints).toBe(0);
    expect(updatedRival1OnWin.record).toEqual({ victories: 0, defeats: 1 });
    expect(getHeadToHeadRecord(afterVictory.h2hLedger, 'player', rival1.id)).toEqual({
      wins: 1,
      losses: 0
    });
    expect(afterVictory.pyramidBoard.rivalIntents).toHaveLength(3);
    expect(
      afterVictory.pyramidBoard.rivalIntents.every((intent) => intent.triangleId !== 'warrior')
    ).toBe(true);
  });

  it('produces identical deterministic results between two-phase stepwise resolution and synchronous resolveCampaignRound', () => {
    const base = createCampaign({ seed: 303 });
    const staged = stagePyramidTriangle(base, 'warrior');
    const battleResult: CampaignBattleResult = {
      encounterId: staged.currentEncounter!.id,
      encounterName: staged.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: { [staged.roster[0].id]: { fighter: 5, rogue: 0, mage: 0 } },
      rivalEnemyXp: { fighter: 4, rogue: 2, mage: 0 }
    };

    const syncResult = resolveCampaignRound(staged, battleResult);

    const pending = beginCampaignRoundResolution(staged, battleResult);
    let board = pending.board;
    let rivals = pending.rivalCompanies;
    let h2h = pending.h2hLedger;
    const earnedXp: Record<string, InBattleXp> = { ...pending.earnedXpByRivalId };

    for (const descriptor of pending.offscreenDescriptors) {
      const step = resolveSingleOffscreenBout({
        board,
        rivalCompanies: rivals,
        h2hLedger: h2h,
        descriptor,
        stage: pending.round,
        seed: pending.roundSeed
      });
      board = step.board;
      rivals = step.rivalCompanies;
      h2h = step.h2hLedger;
      for (const [id, xp] of Object.entries(step.outcome.retainedXpByRivalId)) {
        earnedXp[id] = xp;
      }
    }

    const stepwiseCampaign = finalizeCampaignRound(pending, board, rivals, h2h, earnedXp);

    expect(stepwiseCampaign.stage).toBe(syncResult.campaign.stage);
    expect(stepwiseCampaign.leaguePoints).toBe(syncResult.campaign.leaguePoints);
    expect(stepwiseCampaign.h2hLedger).toEqual(syncResult.campaign.h2hLedger);
    expect(stepwiseCampaign.pyramidBoard).toEqual(syncResult.campaign.pyramidBoard);
    expect(stepwiseCampaign.rivalCompanies).toEqual(syncResult.campaign.rivalCompanies);
    expect(stepwiseCampaign.previousRankByCompanyId).toEqual(
      syncResult.campaign.previousRankByCompanyId
    );
  });

  it('concludes the Conjunction at end of round on DECREE_FULFILLED, freezing stage/seed and clearing next-round intents', () => {
    const base = createCampaign({
      seed: 4500,
      conjunctionDecree: { type: 'LP_TARGET', targetLp: 45 }
    });
    const rival1 = base.rivalCompanies[0];
    const ready: typeof base = {
      ...base,
      stage: 27,
      leaguePoints: 44,
      rivalCompanies: [
        { ...rival1, leaguePoints: 46 },
        base.rivalCompanies[1],
        base.rivalCompanies[2]
      ],
      pyramidBoard: {
        ...base.pyramidBoard,
        rivalIntents: []
      }
    };
    const staged = stagePyramidTriangle(ready, 'warrior');
    const pending = beginCampaignRoundResolution(staged, {
      encounterId: staged.currentEncounter!.id,
      encounterName: staged.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: {}
    });

    const concluded = finalizeCampaignRound(
      pending,
      pending.board,
      pending.rivalCompanies,
      pending.h2hLedger,
      pending.earnedXpByRivalId
    );

    expect(concluded.stage).toBe(27);
    expect(concluded.currentSeed).toBe(ready.currentSeed);
    expect(concluded.pyramidBoard.rivalIntents).toEqual([]);
    expect(concluded.pyramidBoard.stagedTriangleId).toBeNull();
    expect(concluded.currentEncounter).toBeUndefined();
    expect(concluded.conjunctionResult).toBeDefined();
    expect(concluded.conjunctionResult!.concludedAtRound).toBe(27);
    expect(concluded.conjunctionResult!.reason).toBe('DECREE_FULFILLED');
    expect(concluded.conjunctionResult!.winnerCompanyId).toBe(rival1.id);
    expect(concluded.conjunctionResult!.decidedByLot).toBe(false);

    const derivedStandings = computeCampaignStandings(concluded);
    expect(derivedStandings[0].companyId).toBe(rival1.id);
  });

  it('flags decidedByLot when an N-way full tie for #1 concludes the Conjunction', () => {
    const base = createCampaign({
      seed: 6100,
      conjunctionDecree: { type: 'LP_TARGET', targetLp: 45 }
    });
    let board = createInitialPyramidBoard();
    board = recordStarClaim(board, 'thief', base.rivalCompanies[0].id, 1);
    board = recordStarClaim(board, 'wizard', base.rivalCompanies[1].id, 1);
    board = recordStarClaim(board, 'knight', base.rivalCompanies[2].id, 1);

    const ready: typeof base = {
      ...base,
      stage: 30,
      leaguePoints: 44,
      rivalCompanies: base.rivalCompanies.map((r) => ({ ...r, leaguePoints: 45 })),
      pyramidBoard: {
        ...board,
        rivalIntents: []
      }
    };

    const staged = stagePyramidTriangle(ready, 'warrior');
    const pending = beginCampaignRoundResolution(staged, {
      encounterId: staged.currentEncounter!.id,
      encounterName: staged.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: {}
    });

    const concluded = finalizeCampaignRound(
      pending,
      pending.board,
      pending.rivalCompanies,
      pending.h2hLedger,
      pending.earnedXpByRivalId
    );

    expect(concluded.conjunctionResult).toBeDefined();
    expect(concluded.conjunctionResult!.reason).toBe('DECREE_FULFILLED');
    expect(concluded.conjunctionResult!.decidedByLot).toBe(true);
    expect(computeCampaignStandings(concluded)[0].companyId).toBe(
      concluded.conjunctionResult!.winnerCompanyId
    );
  });

  it('concludes with BOARD_EXHAUSTED if all 100 triangles reach 3★ below targetLp', () => {
    const base = createCampaign({
      seed: 7200,
      conjunctionDecree: { type: 'LP_TARGET', targetLp: 500 }
    });
    let board = createInitialPyramidBoard();
    for (const tile of PYRAMID_TILES) {
      if (tile.classId === 'warrior') {
        board = recordStarClaim(board, tile.classId, 'player', 1);
        board = recordStarClaim(board, tile.classId, 'player', 2);
      } else {
        board = recordStarClaim(board, tile.classId, 'player', 1);
        board = recordStarClaim(board, tile.classId, 'player', 2);
        board = recordStarClaim(board, tile.classId, 'player', 3);
      }
    }

    const ready: typeof base = {
      ...base,
      stage: 99,
      leaguePoints: 300,
      pyramidBoard: {
        ...board,
        rivalIntents: []
      }
    };

    const staged = stagePyramidTriangle(ready, 'warrior');
    const pending = beginCampaignRoundResolution(staged, {
      encounterId: staged.currentEncounter!.id,
      encounterName: staged.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: {}
    });

    const concluded = finalizeCampaignRound(
      pending,
      pending.board,
      pending.rivalCompanies,
      pending.h2hLedger,
      pending.earnedXpByRivalId
    );

    expect(concluded.stage).toBe(99);
    expect(concluded.conjunctionResult).toBeDefined();
    expect(concluded.conjunctionResult!.reason).toBe('BOARD_EXHAUSTED');
    expect(concluded.conjunctionResult!.winnerCompanyId).toBe('player');
    expect(concluded.conjunctionResult!.grantedWishUnitId).toBeUndefined();
    expect(concluded.pyramidBoard.rivalIntents).toEqual([]);
  });

  it('recruitNovice assigns a unique Wayfarer background avoiding active roster wishes', () => {
    let state = createCampaign({ seed: 3030 });
    const rng = createRng(909);
    for (let i = 0; i < 6; i++) {
      state = recruitNovice(state, { rng });
    }
    const wishIds = state.roster.map((u) => u.background?.wish.id);
    expect(wishIds.every((id) => typeof id === 'string')).toBe(true);
    expect(new Set(wishIds).size).toBe(state.roster.length);
  });

  it('grantFallingStarWish sets grantedWishUnitId on Player win, derives epilogue, and guards invalid grants', () => {
    const active = createCampaign({ seed: 5050 });
    expect(() => grantFallingStarWish(active, active.roster[0].id)).toThrow(/concluded/i);

    const playerWon: typeof active = {
      ...active,
      conjunctionResult: {
        concludedAtRound: 22,
        concludedAt: 1000,
        reason: 'DECREE_FULFILLED',
        winnerCompanyId: 'player',
        decidedByLot: false
      }
    };
    expect(resolveConjunctionEpilogue(playerWon)).toBeNull();
    expect(() => grantFallingStarWish(playerWon, 'missing-unit')).toThrow(/does not exist/i);

    const chosen = playerWon.roster[1];
    const granted = grantFallingStarWish(playerWon, chosen.id);
    expect(granted.conjunctionResult!.grantedWishUnitId).toBe(chosen.id);

    const epilogue = resolveConjunctionEpilogue(granted);
    expect(epilogue).not.toBeNull();
    expect(epilogue!.recipientType).toBe('WAYFARER');
    expect(epilogue!.recipientId).toBe(chosen.id);
    expect(epilogue!.recipientName).toBe(chosen.name);
    expect(epilogue!.epilogue).not.toMatch(/[{}]/);

    // Rejects duplicate grant
    expect(() => grantFallingStarWish(granted, playerWon.roster[0].id)).toThrow(/already been bestowed/i);

    // Rival victory derives epilogue immediately without grantedWishUnitId and rejects player grant
    const rivalWinner = active.rivalCompanies[0];
    const rivalWon: typeof active = {
      ...active,
      conjunctionResult: {
        concludedAtRound: 24,
        concludedAt: 2000,
        reason: 'DECREE_FULFILLED',
        winnerCompanyId: rivalWinner.id,
        decidedByLot: false
      }
    };
    expect(() => grantFallingStarWish(rivalWon, active.roster[0].id)).toThrow(/Rival Company/i);
    const rivalEpilogue = resolveConjunctionEpilogue(rivalWon);
    expect(rivalEpilogue).not.toBeNull();
    expect(rivalEpilogue!.recipientType).toBe('RIVAL_COMPANY');
    expect(rivalEpilogue!.companyName).toBe(rivalWinner.name);
    expect(rivalEpilogue!.epilogue).not.toMatch(/[{}]/);
  });
});

