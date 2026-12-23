import { describe, it, expect, beforeEach } from 'vitest';
import { createCampaign } from '../campaign/campaignFactory';
import {
  saveCampaignSlot,
  loadCampaignSlot,
  deleteCampaignSlot,
  getSlotSummaries,
  getFirstOpenSlot,
  clearMemoryStorage,
  injectRawSave
} from './saveManager';
import { SAVE_VERSION, SaveEnvelope } from './types';

describe('saveManager', () => {
  beforeEach(() => {
    clearMemoryStorage();
  });

  it('saves and loads a campaign across discrete slots including pyramidBoard, rivalCompanies, and league state', async () => {
    const base1 = createCampaign({ name: 'Run #1', seed: 101 });
    const rival1Id = base1.rivalCompanies[0].id;
    const campaign1 = {
      ...base1,
      leaguePoints: 3,
      h2hLedger: {
        player: { [rival1Id]: { wins: 1, losses: 0 } },
        [rival1Id]: { player: { wins: 0, losses: 1 } }
      },
      previousRankByCompanyId: {
        player: 2,
        [rival1Id]: 1
      },
      pyramidBoard: {
        ...base1.pyramidBoard,
        stagedTriangleId: 'warrior',
        tiles: {
          ...base1.pyramidBoard.tiles,
          warrior: {
            claims: [{ starRank: 1 as const, ownerId: 'player', round: 1 }]
          }
        }
      }
    };
    const campaign2 = createCampaign({ name: 'Run #2', seed: 202 });

    await saveCampaignSlot('slot-1', campaign1);
    await saveCampaignSlot('slot-2', campaign2);

    const loaded1 = await loadCampaignSlot('slot-1');
    const loaded2 = await loadCampaignSlot('slot-2');
    const loaded3 = await loadCampaignSlot('slot-3');

    expect(loaded1).not.toBeNull();
    expect(loaded1?.name).toBe('Run #1');
    expect(loaded1?.roster.length).toBe(campaign1.roster.length);
    expect(loaded1?.pyramidBoard.stagedTriangleId).toBe('warrior');
    expect(loaded1?.pyramidBoard.tiles['warrior']).toEqual({
      claims: [{ starRank: 1, ownerId: 'player', round: 1 }]
    });
    expect(loaded1?.pyramidBoard.rivalIntents).toEqual(campaign1.pyramidBoard.rivalIntents);
    expect(loaded1?.rivalCompanies).toEqual(campaign1.rivalCompanies);
    expect(loaded1?.leaguePoints).toBe(3);
    expect(loaded1?.h2hLedger).toEqual(campaign1.h2hLedger);
    expect(loaded1?.previousRankByCompanyId).toEqual(campaign1.previousRankByCompanyId);
    expect(loaded1?.conjunctionDecree).toEqual({ type: 'LP_TARGET', targetLp: 45 });
    expect(loaded1?.conjunctionResult).toBeUndefined();

    expect(loaded2).not.toBeNull();
    expect(loaded2?.name).toBe('Run #2');
    expect(loaded2?.pyramidBoard.stagedTriangleId).toBeNull();
    expect(loaded2?.rivalCompanies).toEqual(campaign2.rivalCompanies);
    expect(loaded2?.leaguePoints).toBe(0);
    expect(loaded2?.h2hLedger).toEqual({});

    expect(loaded3).toBeNull();
  });

  it('deletes a save slot and restores empty state', async () => {
    const campaign = createCampaign({ name: 'Disposable Run' });
    await saveCampaignSlot('slot-1', campaign);

    expect(await loadCampaignSlot('slot-1')).not.toBeNull();

    await deleteCampaignSlot('slot-1');
    expect(await loadCampaignSlot('slot-1')).toBeNull();

    const summaries = await getSlotSummaries();
    expect(summaries[0].isEmpty).toBe(true);
  });

  it('generates accurate slot summaries for UI rendering', async () => {
    const campaign = createCampaign({ name: 'Alpha Squad' });
    await saveCampaignSlot('slot-2', campaign);

    const summaries = await getSlotSummaries();
    expect(summaries).toHaveLength(3);

    expect(summaries[0].slotId).toBe('slot-1');
    expect(summaries[0].isEmpty).toBe(true);

    expect(summaries[1].slotId).toBe('slot-2');
    expect(summaries[1].isEmpty).toBe(false);
    expect(summaries[1].campaignName).toBe('Alpha Squad');
    expect(summaries[1].stage).toBe(1);
    expect(summaries[1].rosterCount).toBe(campaign.roster.length);
    expect(summaries[1].isCorrupted).toBe(false);

    expect(summaries[2].slotId).toBe('slot-3');
    expect(summaries[2].isEmpty).toBe(true);
  });

  it('derives concluded slot summary metadata at read time for both player and rival winners', async () => {
    const playerWinBase = createCampaign({ name: 'Golden Hearth', seed: 303 });
    const rivalWinBase = createCampaign({ name: 'Night Watch', seed: 404 });
    const winningRival = rivalWinBase.rivalCompanies[1];

    await saveCampaignSlot('slot-1', {
      ...playerWinBase,
      stage: 26,
      conjunctionResult: {
        concludedAtRound: 26,
        concludedAt: 1700000000000,
        reason: 'DECREE_FULFILLED',
        winnerCompanyId: 'player',
        decidedByLot: false,
        grantedWishUnitId: playerWinBase.roster[0].id
      }
    });
    await saveCampaignSlot('slot-2', {
      ...rivalWinBase,
      stage: 29,
      conjunctionResult: {
        concludedAtRound: 29,
        concludedAt: 1700000005000,
        reason: 'DECREE_FULFILLED',
        winnerCompanyId: winningRival.id,
        decidedByLot: true
      }
    });

    const loaded1 = await loadCampaignSlot('slot-1');
    expect(loaded1?.conjunctionResult?.winnerCompanyId).toBe('player');
    expect(loaded1?.conjunctionResult?.grantedWishUnitId).toBe(playerWinBase.roster[0].id);
    expect(loaded1?.roster[0].background).toEqual(playerWinBase.roster[0].background);
    expect(loaded1?.rivalCompanies[0].companyWish).toEqual(playerWinBase.rivalCompanies[0].companyWish);

    const summaries = await getSlotSummaries();
    expect(summaries[0].isConcluded).toBe(true);
    expect(summaries[0].isPlayerWinner).toBe(true);
    expect(summaries[0].winnerName).toBe('Golden Hearth');

    expect(summaries[1].isConcluded).toBe(true);
    expect(summaries[1].isPlayerWinner).toBe(false);
    expect(summaries[1].winnerName).toBe(winningRival.name);

    expect(summaries[2].isConcluded).toBeUndefined();
  });

  it('identifies the first open slot and detects full slots', async () => {
    expect(await getFirstOpenSlot()).toBe('slot-1');

    await saveCampaignSlot('slot-1', createCampaign());
    expect(await getFirstOpenSlot()).toBe('slot-2');

    await saveCampaignSlot('slot-2', createCampaign());
    expect(await getFirstOpenSlot()).toBe('slot-3');

    await saveCampaignSlot('slot-3', createCampaign());
    expect(await getFirstOpenSlot()).toBeNull();
  });

  it('strictly invalidates saves with incompatible versions (including legacy v9, v8, v7, v6, v5, and v4 saves)', async () => {
    const campaign = createCampaign();
    for (const badVersion of [4, 5, 6, 7, 8, 9, 999]) {
      const invalidEnvelope: SaveEnvelope = {
        version: badVersion,
        slotId: 'slot-1',
        savedAt: Date.now(),
        campaign
      };

      injectRawSave('slot-1', invalidEnvelope);

      // loadCampaignSlot should refuse to load the incompatible version
      const loaded = await loadCampaignSlot('slot-1');
      expect(loaded).toBeNull();

      // getSlotSummaries should report it as corrupted
      const summaries = await getSlotSummaries();
      expect(summaries[0].isEmpty).toBe(false);
      expect(summaries[0].isCorrupted).toBe(true);
    }
  });

  it('rejects structurally corrupted current-version saves identically to importCampaignJson', async () => {
    const base = createCampaign({ name: 'Corrupt Target' });
    const { pyramidBoard: _pb, ...missingBoard } = base;
    const { rivalCompanies: _rc, ...missingRivals } = base;

    for (const malformedCampaign of [
      missingBoard,
      missingRivals,
      { ...base, leaguePoints: -5 },
      { ...base, h2hLedger: [] },
      { ...base, conjunctionDecree: { type: 'INVALID' } }
    ]) {
      injectRawSave('slot-1', {
        version: SAVE_VERSION,
        slotId: 'slot-1',
        savedAt: Date.now(),
        campaign: malformedCampaign as unknown as SaveEnvelope['campaign']
      });

      expect(await loadCampaignSlot('slot-1')).toBeNull();
      const summaries = await getSlotSummaries();
      expect(summaries[0].isEmpty).toBe(false);
      expect(summaries[0].isCorrupted).toBe(true);
    }
  });
});
