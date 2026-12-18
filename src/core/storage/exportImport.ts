import { CampaignState } from '../campaign/types';
import { isValidConjunctionDecree } from '../campaign/conjunction';
import {
  isValidRivalCompanyWish,
  isValidWayfarerBackground
} from '../campaign/wishes';
import {
  SaveSlotId,
  SAVE_SLOT_IDS,
  SAVE_VERSION,
  SaveEnvelope,
  ImportSaveResult
} from './types';

/**
 * Serializes a campaign into a formatted JSON string wrapped in a SaveEnvelope.
 */
export function exportCampaignJson(
  slotId: SaveSlotId,
  campaign: CampaignState
): string {
  const envelope: SaveEnvelope = {
    version: SAVE_VERSION,
    slotId,
    savedAt: Date.now(),
    campaign
  };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Triggers a browser file download of the exported save JSON.
 * Gracefully no-ops in headless environments.
 */
export function triggerSaveDownload(
  slotId: SaveSlotId,
  campaign: CampaignState
): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return;
  }

  const jsonString = exportCampaignJson(slotId, campaign);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  const filename = `astral_tactics_${slotId}_stage${campaign.stage}.json`;
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parses and validates an imported JSON save string.
 * Strictly verifies envelope structure and version compatibility.
 */
export function importCampaignJson(
  jsonString: string,
  targetSlotId?: SaveSlotId
): ImportSaveResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return {
      success: false,
      error: 'Malformed JSON: Unable to parse file.'
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      success: false,
      error: 'Invalid save file format: Expected an object.'
    };
  }

  const envelope = parsed as Partial<SaveEnvelope>;

  if (envelope.version !== SAVE_VERSION) {
    return {
      success: false,
      error: `Incompatible save version: Expected version ${SAVE_VERSION}, received ${String(envelope.version)}.`
    };
  }

  if (!envelope.campaign || typeof envelope.campaign !== 'object') {
    return {
      success: false,
      error: 'Invalid save file: Missing campaign payload.'
    };
  }

  const campaign = envelope.campaign as Partial<CampaignState>;
  const board = campaign.pyramidBoard as
    | {
        readonly tiles?: unknown;
        readonly stagedTriangleId?: unknown;
        readonly rivalIntents?: unknown;
      }
    | undefined;
  const hasValidRivalIntents =
    Array.isArray(board?.rivalIntents) &&
    board.rivalIntents.every((intent) => {
      if (!intent || typeof intent !== 'object') return false;
      const entry = intent as Record<string, unknown>;
      return (
        typeof entry.rivalId === 'string' &&
        (entry.triangleId === null || typeof entry.triangleId === 'string')
      );
    });
  const hasValidPyramidBoard =
    Boolean(board) &&
    typeof board === 'object' &&
    board !== null &&
    Boolean(board.tiles) &&
    typeof board.tiles === 'object' &&
    !Array.isArray(board.tiles) &&
    (board.stagedTriangleId === null || typeof board.stagedTriangleId === 'string') &&
    hasValidRivalIntents;

  const hasValidRivalCompanies =
    Array.isArray(campaign.rivalCompanies) &&
    campaign.rivalCompanies.length > 0 &&
    campaign.rivalCompanies.every((rival) => {
      if (!rival || typeof rival !== 'object') return false;
      const r = rival as Record<string, unknown>;
      return (
        typeof r.id === 'string' &&
        typeof r.name === 'string' &&
        Array.isArray(r.roster) &&
        Array.isArray(r.activeSquadIds) &&
        isValidRivalCompanyWish(r.companyWish)
      );
    });

  const hasValidRosterBackgrounds =
    Array.isArray(campaign.roster) &&
    campaign.roster.every((unit) => {
      if (!unit || typeof unit !== 'object') return false;
      const u = unit as Record<string, unknown>;
      return (
        typeof u.id === 'string' &&
        (u.background === undefined || isValidWayfarerBackground(u.background))
      );
    });

  const hasValidLeaguePoints =
    typeof campaign.leaguePoints === 'number' &&
    Number.isFinite(campaign.leaguePoints) &&
    campaign.leaguePoints >= 0;

  const h2h = campaign.h2hLedger;
  const hasValidH2hLedger =
    Boolean(h2h) &&
    typeof h2h === 'object' &&
    !Array.isArray(h2h) &&
    Object.values(h2h as Record<string, unknown>).every((row) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
      return Object.values(row as Record<string, unknown>).every((rec) => {
        if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return false;
        const pair = rec as Record<string, unknown>;
        return (
          typeof pair.wins === 'number' &&
          Number.isInteger(pair.wins) &&
          pair.wins >= 0 &&
          typeof pair.losses === 'number' &&
          Number.isInteger(pair.losses) &&
          pair.losses >= 0
        );
      });
    });

  const prevRanks = campaign.previousRankByCompanyId;
  const hasValidPreviousRanks =
    prevRanks === undefined ||
    (Boolean(prevRanks) &&
      typeof prevRanks === 'object' &&
      !Array.isArray(prevRanks) &&
      Object.values(prevRanks as Record<string, unknown>).every(
        (rank) => typeof rank === 'number' && Number.isFinite(rank) && rank >= 1
      ));

  const hasValidConjunctionDecree = isValidConjunctionDecree(campaign.conjunctionDecree);

  const validCompanyIds = new Set<string>(['player']);
  if (hasValidRivalCompanies && Array.isArray(campaign.rivalCompanies)) {
    for (const rival of campaign.rivalCompanies) {
      validCompanyIds.add(rival.id);
    }
  }

  const validRosterUnitIds = new Set<string>();
  if (Array.isArray(campaign.roster)) {
    for (const unit of campaign.roster) {
      if (unit && typeof unit === 'object' && typeof (unit as Record<string, unknown>).id === 'string') {
        validRosterUnitIds.add((unit as Record<string, unknown>).id as string);
      }
    }
  }

  const rawResult: unknown = campaign.conjunctionResult;
  let hasValidConjunctionResult = rawResult === undefined;
  if (rawResult !== undefined && rawResult !== null && typeof rawResult === 'object' && !Array.isArray(rawResult)) {
    const res = rawResult as Record<string, unknown>;
    const hasValidGrantedWishUnitId =
      res.grantedWishUnitId === undefined ||
      (res.winnerCompanyId === 'player' &&
        typeof res.grantedWishUnitId === 'string' &&
        validRosterUnitIds.has(res.grantedWishUnitId));

    hasValidConjunctionResult =
      typeof res.concludedAtRound === 'number' &&
      Number.isInteger(res.concludedAtRound) &&
      res.concludedAtRound >= 1 &&
      typeof res.concludedAt === 'number' &&
      Number.isFinite(res.concludedAt) &&
      (res.reason === 'DECREE_FULFILLED' || res.reason === 'BOARD_EXHAUSTED') &&
      typeof res.winnerCompanyId === 'string' &&
      validCompanyIds.has(res.winnerCompanyId) &&
      typeof res.decidedByLot === 'boolean' &&
      hasValidGrantedWishUnitId;
  }

  if (
    typeof campaign.id !== 'string' ||
    typeof campaign.stage !== 'number' ||
    !Array.isArray(campaign.roster) ||
    !hasValidRosterBackgrounds ||
    !hasValidPyramidBoard ||
    !hasValidRivalCompanies ||
    !hasValidLeaguePoints ||
    !hasValidH2hLedger ||
    !hasValidPreviousRanks ||
    !hasValidConjunctionDecree ||
    !hasValidConjunctionResult
  ) {
    return {
      success: false,
      error: 'Corrupted save file: Missing essential campaign properties.'
    };
  }

  // Resolve assigned slot ID (target override, envelope slot, or fallback to first slot)
  let resolvedSlotId: SaveSlotId = 'slot-1';
  if (targetSlotId && SAVE_SLOT_IDS.includes(targetSlotId)) {
    resolvedSlotId = targetSlotId;
  } else if (envelope.slotId && SAVE_SLOT_IDS.includes(envelope.slotId)) {
    resolvedSlotId = envelope.slotId;
  }

  const validatedEnvelope: SaveEnvelope = {
    version: SAVE_VERSION,
    slotId: resolvedSlotId,
    savedAt: typeof envelope.savedAt === 'number' ? envelope.savedAt : Date.now(),
    campaign: envelope.campaign as CampaignState
  };

  return {
    success: true,
    envelope: validatedEnvelope
  };
}
