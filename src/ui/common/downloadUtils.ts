import { CampaignState } from '../../core/campaign/types';
import { exportCampaignJson } from '../../core/storage/exportImport';
import { SaveSlotId } from '../../core/storage/types';

/**
 * Triggers a browser file download for a text/JSON payload.
 * Gracefully no-ops in headless environments.
 */
export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = 'application/json'
): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Copies text to the browser clipboard with a textarea fallback for non-HTTPS contexts.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Triggers a browser file download of the exported campaign save JSON.
 */
export function triggerSaveDownload(
  slotId: SaveSlotId,
  campaign: CampaignState
): void {
  const jsonString = exportCampaignJson(slotId, campaign);
  const filename = `astral_tactics_${slotId}_stage${campaign.stage}.json`;
  downloadTextFile(filename, jsonString, 'application/json');
}
