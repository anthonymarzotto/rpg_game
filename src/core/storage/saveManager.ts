import { get, set, del } from 'idb-keyval';
import { CampaignState } from '../campaign/types';
import {
  DEFAULT_TERRAIN_BIOME,
  isTerrainBiome,
  isTerrainSurface
} from '../grid/terrain';
import {
  SaveSlotId,
  SAVE_SLOT_IDS,
  SLOT_LABELS,
  SAVE_VERSION,
  SaveEnvelope,
  SlotSummary,
  getStorageStore
} from './types';
import { validateSaveEnvelope } from './validateSaveEnvelope';

// In-memory fallback map for non-browser or test environments lacking IndexedDB
const memoryStorage = new Map<string, SaveEnvelope>();

/**
 * Resets the in-memory storage fallback. Intended for test isolation.
 */
export function clearMemoryStorage(): void {
  memoryStorage.clear();
}

/**
 * Injects a raw envelope into in-memory storage. Intended for testing corruption/incompatible versions.
 */
export function injectRawSave(slotId: SaveSlotId, raw: SaveEnvelope): void {
  memoryStorage.set(slotId, raw);
}

/**
 * Saves a campaign state to a specific slot wrapped in a versioned envelope.
 */
export async function saveCampaignSlot(
  slotId: SaveSlotId,
  campaign: CampaignState
): Promise<SaveEnvelope> {
  const envelope: SaveEnvelope = {
    version: SAVE_VERSION,
    slotId,
    savedAt: Date.now(),
    campaign
  };

  const store = getStorageStore();
  if (store) {
    await set(slotId, envelope, store);
  } else {
    memoryStorage.set(slotId, envelope);
  }

  return envelope;
}

/**
 * Loads a campaign state from a specific slot.
 * Returns null if the slot is empty, structurally corrupted, or if the save version is incompatible.
 */
export async function loadCampaignSlot(
  slotId: SaveSlotId
): Promise<CampaignState | null> {
  const store = getStorageStore();
  let raw: unknown;

  if (store) {
    raw = await get(slotId, store);
  } else {
    raw = memoryStorage.get(slotId);
  }

  if (raw === undefined || raw === null) {
    return null;
  }

  const validation = validateSaveEnvelope(raw, slotId);
  if (!validation.success) {
    return null;
  }

  // Hydrate saved encounters that omit biome or include non-surface terrainType values
  const loaded = validation.envelope.campaign;
  if (loaded.currentEncounter) {
    const enc = loaded.currentEncounter;
    const biome = isTerrainBiome(enc.biome) ? enc.biome : DEFAULT_TERRAIN_BIOME;
    const sanitizedOverrides = enc.tileOverrides?.map((ov) => ({
      ...ov,
      terrainType: isTerrainSurface(ov.terrainType) ? ov.terrainType : undefined
    }));
    if (biome !== enc.biome || sanitizedOverrides) {
      return {
        ...loaded,
        currentEncounter: {
          ...enc,
          biome,
          ...(sanitizedOverrides ? { tileOverrides: sanitizedOverrides } : {})
        }
      };
    }
  }

  return loaded;
}

/**
 * Clears/deletes a save slot completely.
 */
export async function deleteCampaignSlot(
  slotId: SaveSlotId
): Promise<void> {
  const store = getStorageStore();
  if (store) {
    await del(slotId, store);
  }
  memoryStorage.delete(slotId);
}

/**
 * Returns metadata summaries for all 3 slots for lightweight UI rendering.
 */
export async function getSlotSummaries(): Promise<readonly SlotSummary[]> {
  const store = getStorageStore();
  const summaries: SlotSummary[] = [];

  for (const slotId of SAVE_SLOT_IDS) {
    let raw: unknown;
    if (store) {
      raw = await get(slotId, store);
    } else {
      raw = memoryStorage.get(slotId);
    }

    if (raw === undefined || raw === null) {
      summaries.push({
        slotId,
        label: SLOT_LABELS[slotId],
        isEmpty: true
      });
      continue;
    }

    const validation = validateSaveEnvelope(raw, slotId);

    if (!validation.success) {
      summaries.push({
        slotId,
        label: SLOT_LABELS[slotId],
        isEmpty: false,
        isCorrupted: true
      });
      continue;
    }

    const envelope = validation.envelope;
    const campaign = envelope.campaign;
    const conjunctionResult = campaign.conjunctionResult;
    const isConcluded = Boolean(conjunctionResult);
    const isPlayerWinner = conjunctionResult
      ? conjunctionResult.winnerCompanyId === 'player'
      : undefined;
    const winnerName = conjunctionResult
      ? conjunctionResult.winnerCompanyId === 'player'
        ? campaign.name?.trim() || 'Your Company'
        : campaign.rivalCompanies.find((r) => r.id === conjunctionResult.winnerCompanyId)?.name
      : undefined;

    summaries.push({
      slotId,
      label: SLOT_LABELS[slotId],
      isEmpty: false,
      isCorrupted: false,
      campaignName: campaign.name,
      stage: campaign.stage,
      rosterCount: campaign.roster?.length ?? 0,
      victories: campaign.history?.victories ?? 0,
      defeats: campaign.history?.defeats ?? 0,
      savedAt: envelope.savedAt,
      ...(isConcluded ? { isConcluded, isPlayerWinner, winnerName } : {})
    });
  }

  return summaries;
}

/**
 * Finds the first unoccupied save slot, or null if all 3 slots are occupied.
 */
export async function getFirstOpenSlot(): Promise<SaveSlotId | null> {
  const summaries = await getSlotSummaries();
  const openSlot = summaries.find((s) => s.isEmpty);
  return openSlot ? openSlot.slotId : null;
}
