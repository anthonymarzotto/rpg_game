import { describe, it, expect } from 'vitest';
import { buildEncounterState } from '../combat/encounter';
import { createCampaign } from './campaignFactory';
import {
  PyramidBoardState,
  createInitialPyramidBoard,
  getTileOwner,
  getTileStarRank,
  recordStarClaim
} from './pyramidBoard';
import { draftRivalCompanies } from './rivalCompany';
import { planRivalRoundIntents } from './rivalIntent';
import {
  createEmptyHeadToHeadLedger,
  getHeadToHeadRecord
} from './leagueScoring';
import {
  buildRivalFaceOffEncounter,
  buildRivalVsRivalEncounter,
  finalizeOffscreenRivalCampPhases,
  planOffscreenRivalBouts,
  resolveSingleOffscreenBout,
  simulateHeadlessBout
} from './rivalBoutResolver';
import { InBattleXp } from '../combat/types';

describe('Rival Face-Off / Rival-vs-Rival Encounter Builders & Headless Bout Resolver', () => {
  it('assembles a playable equal-cap Player-vs-Rival Face-Off without mutating rival roster units', () => {
    const campaign = createCampaign({ seed: 4242 });
    const rival = campaign.rivalCompanies[0];
    const playerSquad = campaign.roster.filter((u) => campaign.activeSquadIds.includes(u.id));

    expect(rival.roster.every((u) => u.faction === undefined)).toBe(true);

    const encounter = buildRivalFaceOffEncounter(
      1,
      'knight',
      playerSquad,
      rival,
      9001,
      { challengeStarRank: 2 }
    );

    expect(encounter.pyramidContext).toEqual({
      triangleId: 'knight',
      starRank: 2,
      rivalCompanyId: rival.id,
      rivalCompanyName: rival.name
    });

    const placedPlayers = encounter.units.filter((p) => p.unit.faction === 'PLAYER');
    const placedEnemies = encounter.units.filter((p) => p.unit.faction === 'ENEMY');
    expect(placedPlayers.length).toBe(playerSquad.length);
    expect(placedEnemies.length).toBe(rival.activeSquadIds.length);
    expect(placedEnemies.map((p) => p.unit.id).sort()).toEqual([...rival.activeSquadIds].sort());

    // Stored rival roster units remain untouched (`faction: undefined`)
    expect(rival.roster.every((u) => u.faction === undefined)).toBe(true);

    // Builds cleanly into a playable CombatState
    const state = buildEncounterState(encounter);
    expect(state.units.size).toBe(playerSquad.length + rival.activeSquadIds.length);
  });

  it('assembles a playable Rival-vs-Rival encounter and keeps both rosters immutable', () => {
    const rivals = draftRivalCompanies(777);
    const [rivalA, rivalB] = rivals;

    const encounter = buildRivalVsRivalEncounter(
      1,
      'wizard',
      rivalA,
      rivalB,
      5150,
      { challengeStarRank: 1 }
    );

    expect(encounter.pyramidContext?.triangleId).toBe('wizard');
    expect(encounter.pyramidContext?.starRank).toBe(1);
    expect(encounter.units.filter((u) => u.unit.faction === 'PLAYER').length).toBe(
      rivalA.activeSquadIds.length
    );
    expect(encounter.units.filter((u) => u.unit.faction === 'ENEMY').length).toBe(
      rivalB.activeSquadIds.length
    );

    expect(rivalA.roster.every((u) => u.faction === undefined)).toBe(true);
    expect(rivalB.roster.every((u) => u.faction === undefined)).toBe(true);

    const state = buildEncounterState(encounter);
    expect(state.units.size).toBe(rivalA.activeSquadIds.length + rivalB.activeSquadIds.length);
  });

  it('runs simulateHeadlessBout deterministically and extracts real per-faction XP', () => {
    const rivals = draftRivalCompanies(2026);
    const encounter = buildRivalVsRivalEncounter(1, 'warrior', rivals[0], rivals[1], 1337);

    const run1 = simulateHeadlessBout(encounter, 1337);
    const run2 = simulateHeadlessBout(encounter, 1337);

    expect(run1.winnerFaction).toBe(run2.winnerFaction);
    expect(run1.turns).toBe(run2.turns);
    expect(run1.timedOut).toBe(run2.timedOut);
    expect(run1.playerXp).toEqual(run2.playerXp);
    expect(run1.enemyXp).toEqual(run2.enemyXp);
    expect(run1.elapsedMs).toBeGreaterThanOrEqual(0);

    const totalXpA = run1.playerXp.fighter + run1.playerXp.rogue + run1.playerXp.mage;
    const totalXpB = run1.enemyXp.fighter + run1.enemyXp.rogue + run1.enemyXp.mage;
    expect(totalXpA).toBeGreaterThan(0);
    expect(totalXpB).toBeGreaterThan(0);
  });

  it('resolves turn-capped stalemates deterministically without hanging', () => {
    const rivals = draftRivalCompanies(3030);
    const encounter = buildRivalVsRivalEncounter(1, 'thief', rivals[0], rivals[1], 8080);

    // Force an immediate turn-cap stalemate after 1 turn
    const run1 = simulateHeadlessBout(encounter, 8080, { maxTurns: 1 });
    const run2 = simulateHeadlessBout(encounter, 8080, { maxTurns: 1 });

    expect(run1.timedOut).toBe(true);
    expect(run1.turns).toBe(1);
    expect(run1.winnerFaction).toBe(run2.winnerFaction);
  });

  it('plans off-screen bouts excluding live Face-Off rivals and resolves Guardian & Rival-vs-Rival bouts with claims, LP, H2H, 3★ locks, and AI Camp growth', () => {
    const rivals = draftRivalCompanies(999);
    // Setup a 2★ tile on warrior for a 3★ Sanctuary lock clash, and a 0★ tile on wizard for an uncontested Guardian bout
    let board: PyramidBoardState = createInitialPyramidBoard();
    board = recordStarClaim(board, 'warrior', rivals[0].id, 1);
    board = recordStarClaim(board, 'warrior', rivals[1].id, 2);
    board = {
      ...board,
      rivalIntents: [
        { rivalId: rivals[0].id, triangleId: 'warrior' },
        { rivalId: rivals[1].id, triangleId: 'warrior' },
        { rivalId: rivals[2].id, triangleId: 'wizard' }
      ]
    };

    // Excluding rival-3 (as if player faced off against rival-3) leaves only the Rival-vs-Rival bout
    const excludedPlan = planOffscreenRivalBouts(board, rivals, rivals[2].id);
    expect(excludedPlan).toHaveLength(1);
    expect(excludedPlan[0].kind).toBe('RIVAL_VS_RIVAL');

    // Full off-screen plan has 1 Rival-vs-Rival + 1 Rival-vs-Guardians
    const fullPlan = planOffscreenRivalBouts(board, rivals);
    expect(fullPlan).toHaveLength(2);
    expect(fullPlan[0]).toEqual({
      kind: 'RIVAL_VS_RIVAL',
      triangleId: 'warrior',
      starRank: 3,
      rivalAId: rivals[0].id,
      rivalBId: rivals[1].id
    });
    expect(fullPlan[1]).toEqual({
      kind: 'RIVAL_VS_GUARDIANS',
      triangleId: 'wizard',
      starRank: 1,
      rivalId: rivals[2].id
    });

    let curBoard = board;
    let curRivals = rivals;
    let curH2h = createEmptyHeadToHeadLedger();
    const earnedXpByRival: Record<string, InBattleXp> = {};

    // 1. Resolve Rival-vs-Rival on 2★ warrior -> locks 3★ Ascendant Sanctuary + awards 3 LP + H2H
    const rvr = resolveSingleOffscreenBout({
      board: curBoard,
      rivalCompanies: curRivals,
      h2hLedger: curH2h,
      descriptor: fullPlan[0],
      stage: 3,
      seed: 12345
    });
    curBoard = rvr.board;
    curRivals = rvr.rivalCompanies;
    curH2h = rvr.h2hLedger;
    Object.assign(earnedXpByRival, rvr.outcome.retainedXpByRivalId);

    expect(rvr.outcome.kind).toBe('RIVAL_VS_RIVAL');
    expect(rvr.outcome.guardiansWon).toBe(false);
    expect(rvr.outcome.lpAwarded).toBe(3);
    expect(rvr.outcome.lockedSanctuary).toBe(true);
    expect(getTileStarRank(curBoard.tiles['warrior'])).toBe(3);
    expect(getTileOwner(curBoard.tiles['warrior'])).toBe(rvr.outcome.winnerId);

    const winnerId = rvr.outcome.winnerId!;
    const loserId = rvr.outcome.loserId!;
    expect(getHeadToHeadRecord(curH2h, winnerId, loserId)).toEqual({ wins: 1, losses: 0 });
    expect(getHeadToHeadRecord(curH2h, loserId, winnerId)).toEqual({ wins: 0, losses: 1 });
    expect(curRivals.find((r) => r.id === winnerId)!.leaguePoints).toBe(3);
    expect(curRivals.find((r) => r.id === loserId)!.leaguePoints).toBe(0);

    // 2. Resolve uncontested Rival-vs-Guardians on 0★ wizard
    const rvg = resolveSingleOffscreenBout({
      board: curBoard,
      rivalCompanies: curRivals,
      h2hLedger: curH2h,
      descriptor: fullPlan[1],
      stage: 3,
      seed: 12345
    });
    curBoard = rvg.board;
    curRivals = rvg.rivalCompanies;
    curH2h = rvg.h2hLedger;
    Object.assign(earnedXpByRival, rvg.outcome.retainedXpByRivalId);

    if (!rvg.outcome.guardiansWon) {
      expect(rvg.outcome.lpAwarded).toBe(1);
      expect(getTileStarRank(curBoard.tiles['wizard'])).toBe(1);
      expect(getTileOwner(curBoard.tiles['wizard'])).toBe(rivals[2].id);
    } else {
      expect(rvg.outcome.lpAwarded).toBe(0);
      expect(getTileStarRank(curBoard.tiles['wizard'])).toBe(0);
    }

    // 3. Finalize AI Camp Phases for Stage 4 using real combat XP
    const camped = finalizeOffscreenRivalCampPhases(curRivals, 4, 12345, earnedXpByRival);
    expect(camped.rivalCompanies).toHaveLength(3);
    for (const rival of camped.rivalCompanies) {
      // Stage 4 budget is 160 — AI Camp recruits/packs up to budget
      expect(rival.roster.length).toBeGreaterThan(4);
      expect(rival.roster.every((u) => u.faction === undefined)).toBe(true);
      expect(camped.campResultsByRivalId[rival.id].campLog.length).toBeGreaterThan(0);
    }

    // 4. Planning next round intents skips permanently locked 3★ warrior
    const nextIntents = planRivalRoundIntents(curBoard, camped.rivalCompanies, 4, 12346);
    expect(nextIntents.every((i) => i.triangleId !== 'warrior')).toBe(true);
  });

  it('explicitly handles both uncontested Rival-vs-Guardians victory (claim + LP) and defeat (unchanged tile + 0 LP)', () => {
    const rivals = draftRivalCompanies(4040);

    // 1) Guaranteed Rival victory: leveled Stage 4 rival squad fighting Stage 1 (1★) Guardians
    const boosted = finalizeOffscreenRivalCampPhases(rivals, 4, 4040, {
      [rivals[0].id]: { fighter: 40, rogue: 20, mage: 10 }
    }).rivalCompanies;
    const winBoard: PyramidBoardState = {
      ...createInitialPyramidBoard(),
      rivalIntents: [{ rivalId: boosted[0].id, triangleId: 'warrior' }]
    };
    const winRes = resolveSingleOffscreenBout({
      board: winBoard,
      rivalCompanies: boosted,
      h2hLedger: createEmptyHeadToHeadLedger(),
      descriptor: {
        kind: 'RIVAL_VS_GUARDIANS',
        triangleId: 'warrior',
        starRank: 1,
        rivalId: boosted[0].id
      },
      stage: 1,
      seed: 4041
    });

    expect(winRes.outcome.guardiansWon).toBe(false);
    expect(winRes.outcome.winnerId).toBe(boosted[0].id);
    expect(winRes.outcome.lpAwarded).toBe(1);
    expect(getTileStarRank(winRes.board.tiles['warrior'])).toBe(1);
    expect(getTileOwner(winRes.board.tiles['warrior'])).toBe(boosted[0].id);
    expect(winRes.rivalCompanies[0].leaguePoints).toBe(1);
    expect(winRes.rivalCompanies[0].record).toEqual({ victories: 1, defeats: 0 });
    const winXp = winRes.outcome.retainedXpByRivalId[boosted[0].id];
    expect(winXp.fighter + winXp.rogue + winXp.mage).toBeGreaterThan(0);

    // 2) Guaranteed Guardian victory: lone Lv.0 Novice rival fighting Stage 3 (3★ Ascendant) Guardians
    const loneRivals = rivals.map((r, idx) =>
      idx === 0 ? { ...r, activeSquadIds: [r.roster[0].id] } : r
    );
    let lossBoard = createInitialPyramidBoard();
    lossBoard = recordStarClaim(lossBoard, 'wizard', rivals[1].id, 1);
    lossBoard = recordStarClaim(lossBoard, 'wizard', rivals[1].id, 2);
    lossBoard = {
      ...lossBoard,
      rivalIntents: [{ rivalId: loneRivals[0].id, triangleId: 'wizard' }]
    };

    const lossRes = resolveSingleOffscreenBout({
      board: lossBoard,
      rivalCompanies: loneRivals,
      h2hLedger: createEmptyHeadToHeadLedger(),
      descriptor: {
        kind: 'RIVAL_VS_GUARDIANS',
        triangleId: 'wizard',
        starRank: 3,
        rivalId: loneRivals[0].id
      },
      stage: 3,
      seed: 4042
    });

    expect(lossRes.outcome.guardiansWon).toBe(true);
    expect(lossRes.outcome.winnerId).toBeNull();
    expect(lossRes.outcome.loserId).toBe(loneRivals[0].id);
    expect(lossRes.outcome.lpAwarded).toBe(0);
    expect(lossRes.outcome.lockedSanctuary).toBe(false);
    // Tile stays at 2★ owned by rival-2 (unchanged)
    expect(getTileStarRank(lossRes.board.tiles['wizard'])).toBe(2);
    expect(getTileOwner(lossRes.board.tiles['wizard'])).toBe(rivals[1].id);
    expect(lossRes.rivalCompanies[0].leaguePoints).toBe(0);
    expect(lossRes.rivalCompanies[0].record).toEqual({ victories: 0, defeats: 1 });
  });
});
