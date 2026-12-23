import { CampaignState } from '../campaign/types';
import {
  SaveSlotId,
  SAVE_VERSION,
  SaveEnvelope,
  ImportSaveResult
} from './types';
import { validateSaveEnvelope } from './validateSaveEnvelope';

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

  return validateSaveEnvelope(parsed, targetSlotId);
}
