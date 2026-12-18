import { describe, it, expect } from 'vitest';
import { createCampaign } from '../campaign/campaignFactory';
import { exportCampaignJson, importCampaignJson } from './exportImport';
import { SAVE_VERSION } from './types';

describe('exportImport', () => {
  it('serializes a campaign into valid JSON with envelope metadata', () => {
    const campaign = createCampaign({ name: 'Export Test Run' });
    const json = exportCampaignJson('slot-2', campaign);

    expect(typeof json).toBe('string');
    const parsed = JSON.parse(json);

    expect(parsed.version).toBe(SAVE_VERSION);
    expect(parsed.slotId).toBe('slot-2');
    expect(parsed.savedAt).toBeTypeOf('number');
    expect(parsed.campaign.name).toBe('Export Test Run');
    expect(parsed.campaign.roster).toHaveLength(campaign.roster.length);
  });

  it('successfully imports a valid exported JSON string preserving pyramidBoard, rivalCompanies, and league state', () => {
    const base = createCampaign({ name: 'Round-Trip Run' });
    const rival1Id = base.rivalCompanies[0].id;
    const campaign = {
      ...base,
      leaguePoints: 4,
      h2hLedger: {
        player: { [rival1Id]: { wins: 2, losses: 1 } },
        [rival1Id]: { player: { wins: 1, losses: 2 } }
      },
      previousRankByCompanyId: {
        player: 3,
        [rival1Id]: 1
      },
      pyramidBoard: {
        ...base.pyramidBoard,
        stagedTriangleId: 'thief',
        tiles: {
          ...base.pyramidBoard.tiles,
          thief: {
            claims: [{ starRank: 1 as const, ownerId: 'player', round: 2 }]
          }
        }
      }
    };
    const exportedJson = exportCampaignJson('slot-1', campaign);

    const result = importCampaignJson(exportedJson);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.envelope.slotId).toBe('slot-1');
      expect(result.envelope.version).toBe(SAVE_VERSION);
      expect(result.envelope.campaign.name).toBe('Round-Trip Run');
      expect(result.envelope.campaign.stage).toBe(1);
      expect(result.envelope.campaign.pyramidBoard.stagedTriangleId).toBe('thief');
      expect(result.envelope.campaign.pyramidBoard.tiles['thief']).toEqual({
        claims: [{ starRank: 1, ownerId: 'player', round: 2 }]
      });
      expect(result.envelope.campaign.pyramidBoard.rivalIntents).toEqual(
        campaign.pyramidBoard.rivalIntents
      );
      expect(result.envelope.campaign.rivalCompanies).toEqual(campaign.rivalCompanies);
      expect(result.envelope.campaign.leaguePoints).toBe(4);
      expect(result.envelope.campaign.h2hLedger).toEqual(campaign.h2hLedger);
      expect(result.envelope.campaign.previousRankByCompanyId).toEqual(
        campaign.previousRankByCompanyId
      );
      expect(result.envelope.campaign.conjunctionDecree).toEqual({
        type: 'LP_TARGET',
        targetLp: 45
      });
    }
  });

  it('round-trips a concluded campaign with minimal canonical conjunctionResult and grantedWishUnitId', () => {
    const base = createCampaign({ name: 'Concluded Run', seed: 515 });
    const concluded = {
      ...base,
      stage: 28,
      leaguePoints: 45,
      conjunctionResult: {
        concludedAtRound: 28,
        concludedAt: 1700001234567,
        reason: 'DECREE_FULFILLED' as const,
        winnerCompanyId: 'player',
        decidedByLot: true,
        grantedWishUnitId: base.roster[0].id
      }
    };

    const json = exportCampaignJson('slot-2', concluded);
    const result = importCampaignJson(json);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.envelope.campaign.conjunctionResult).toEqual(concluded.conjunctionResult);
      expect(result.envelope.campaign.roster[0].background).toEqual(base.roster[0].background);
      expect(result.envelope.campaign.rivalCompanies[0].companyWish).toEqual(
        base.rivalCompanies[0].companyWish
      );
    }
  });

  it('allows overriding target slot during import', () => {
    const campaign = createCampaign({ name: 'Slot Override Run' });
    const exportedJson = exportCampaignJson('slot-1', campaign);

    const result = importCampaignJson(exportedJson, 'slot-3');
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.envelope.slotId).toBe('slot-3');
    }
  });

  it('rejects malformed JSON strings', () => {
    const malformed = '{ invalid json : true ';
    const result = importCampaignJson(malformed);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('Malformed JSON');
    }
  });

  it('rejects save files with incompatible version (including legacy v9, v8, v7, v6, v5, and v4 saves)', () => {
    const campaign = createCampaign();
    for (const badVersion of [3, 4, 5, 6, 7, 8, 9, 999]) {
      const legacyEnvelope = {
        version: badVersion,
        slotId: 'slot-1',
        savedAt: Date.now(),
        campaign
      };

      const result = importCampaignJson(JSON.stringify(legacyEnvelope));
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain('Incompatible save version');
      }
    }
  });

  it('rejects save files missing essential campaign fields, pyramidBoard, rivalCompanies, or league fields', () => {
    const base = createCampaign();
    const { pyramidBoard: _omitted, ...withoutPyramidBoard } = base;
    const { rivalCompanies: _omittedRivals, ...withoutRivals } = base;
    const { leaguePoints: _omittedLp, ...withoutLp } = base;
    const { h2hLedger: _omittedH2h, ...withoutH2h } = base;
    const { conjunctionDecree: _omittedDecree, ...withoutDecree } = base;

    for (const brokenCampaign of [
      { name: 'Broken Run' },
      withoutPyramidBoard,
      { ...withoutPyramidBoard, pyramidBoard: { tiles: {} } },
      { ...base, pyramidBoard: { tiles: base.pyramidBoard.tiles, stagedTriangleId: null } },
      {
        ...base,
        pyramidBoard: {
          ...base.pyramidBoard,
          rivalIntents: [{ rivalId: 'rival-1', triangleId: 123 }]
        }
      },
      withoutRivals,
      { ...withoutRivals, rivalCompanies: [] },
      { ...withoutRivals, rivalCompanies: [{ id: 'rival-1' }] },
      withoutLp,
      { ...base, leaguePoints: -1 },
      withoutH2h,
      { ...base, h2hLedger: [] },
      { ...base, h2hLedger: { player: { 'rival-1': { wins: -1, losses: 0 } } } },
      { ...base, previousRankByCompanyId: { player: 0 } },
      withoutDecree,
      { ...base, conjunctionDecree: { type: 'LP_TARGET', targetLp: 0 } },
      { ...base, conjunctionDecree: { type: 'BOGUS', targetLp: 45 } },
      { ...base, conjunctionResult: null },
      {
        ...base,
        conjunctionResult: {
          concludedAtRound: 0,
          concludedAt: 1000,
          reason: 'DECREE_FULFILLED',
          winnerCompanyId: 'player',
          decidedByLot: false
        }
      },
      {
        ...base,
        conjunctionResult: {
          concludedAtRound: 20,
          concludedAt: 1000,
          reason: 'INVALID_REASON',
          winnerCompanyId: 'player',
          decidedByLot: false
        }
      },
      {
        ...base,
        conjunctionResult: {
          concludedAtRound: 20,
          concludedAt: 1000,
          reason: 'DECREE_FULFILLED',
          winnerCompanyId: 'unknown-company',
          decidedByLot: false
        }
      },
      {
        ...base,
        conjunctionResult: {
          concludedAtRound: 20,
          concludedAt: 1000,
          reason: 'DECREE_FULFILLED',
          winnerCompanyId: 'player',
          decidedByLot: 'nope'
        }
      },
      {
        ...base,
        roster: [
          {
            ...base.roster[0],
            background: { origin: '', wish: base.roster[0].background!.wish }
          },
          ...base.roster.slice(1)
        ]
      },
      {
        ...base,
        rivalCompanies: [
          { ...base.rivalCompanies[0], companyWish: undefined },
          ...base.rivalCompanies.slice(1)
        ]
      },
      {
        ...base,
        conjunctionResult: {
          concludedAtRound: 20,
          concludedAt: 1000,
          reason: 'DECREE_FULFILLED',
          winnerCompanyId: 'player',
          decidedByLot: false,
          grantedWishUnitId: 'nonexistent-unit'
        }
      },
      {
        ...base,
        conjunctionResult: {
          concludedAtRound: 20,
          concludedAt: 1000,
          reason: 'DECREE_FULFILLED',
          winnerCompanyId: base.rivalCompanies[0].id,
          decidedByLot: false,
          grantedWishUnitId: base.roster[0].id
        }
      }
    ]) {
      const invalidSave = {
        version: SAVE_VERSION,
        slotId: 'slot-1',
        savedAt: Date.now(),
        campaign: brokenCampaign
      };

      const result = importCampaignJson(JSON.stringify(invalidSave));
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain('Corrupted save file');
      }
    }
  });
});
