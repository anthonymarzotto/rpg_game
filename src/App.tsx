import { useState, useCallback, useEffect } from 'react';
import { CombatArena } from './ui/combat/CombatArena';
import { StartScreen } from './ui/start/StartScreen';
import { CampHub } from './ui/camp/CampHub';
import { ConjunctionSummaryView } from './ui/camp/ConjunctionSummaryView';
import { RoundResultsModal } from './ui/camp/RoundResultsModal';
import { RivalCampLab } from './ui/dev/RivalCampLab';
import { createCampaign } from './core/campaign/campaignFactory';
import {
  beginCampaignRoundResolution,
  syncEncounterPlayerUnits,
  CampaignBattleResult,
  PendingRoundResolution
} from './core/campaign/transitions';
import { CampaignState } from './core/campaign/types';
import { CombatState, InBattleXp } from './core/combat/types';
import { aggregateFactionInBattleXp } from './core/combat/resolver';
import {
  saveCampaignSlot,
  loadCampaignSlot,
  deleteCampaignSlot,
  getSlotSummaries,
  getFirstOpenSlot
} from './core/storage/saveManager';
import { computeSquadThreat, getStageDeploymentBudget } from './core/campaign/threatBudget';
import {
  triggerSaveDownload,
  importCampaignJson
} from './core/storage/exportImport';
import { SaveSlotId, SlotSummary } from './core/storage/types';
import { isLocalhost } from './core/config/environment';
import './App.css';

export type AppView =
  | 'START'
  | 'CAMP'
  | 'CONJUNCTION_SUMMARY'
  | 'ARENA'
  | 'DEV_SANDBOX'
  | 'DEV_RIVAL_LAB';

/**
 * Resolves the active entry view for a loaded or finalized campaign:
 * concluded campaigns route directly to the Conjunction Summary screen.
 */
export function resolveCampaignEntryView(
  campaign: CampaignState
): 'CAMP' | 'CONJUNCTION_SUMMARY' {
  return campaign.conjunctionResult ? 'CONJUNCTION_SUMMARY' : 'CAMP';
}

/**
 * Launches a brand-new Round 1 Conjunction directly in the active bound save slot
 * (or the first open slot / `slot-1` if unbound) and persists it immediately.
 */
export async function beginNewConjunctionInSlot(
  activeSlotId: SaveSlotId | null,
  deps?: {
    readonly createCampaignFn?: () => CampaignState;
    readonly saveSlotFn?: (slotId: SaveSlotId, campaign: CampaignState) => Promise<unknown>;
    readonly getFirstOpenSlotFn?: () => Promise<SaveSlotId | null>;
    readonly refreshSlotsFn?: () => Promise<void>;
  }
): Promise<{ readonly slotId: SaveSlotId; readonly campaign: CampaignState }> {
  const createFn = deps?.createCampaignFn ?? createCampaign;
  const saveFn = deps?.saveSlotFn ?? saveCampaignSlot;
  const firstOpenFn = deps?.getFirstOpenSlotFn ?? getFirstOpenSlot;

  const targetSlot = activeSlotId ?? (await firstOpenFn()) ?? 'slot-1';
  const fresh = createFn();
  await saveFn(targetSlot, fresh);
  if (deps?.refreshSlotsFn) {
    await deps.refreshSlotsFn();
  }
  return { slotId: targetSlot, campaign: fresh };
}

/**
 * Validates whether a campaign is eligible to embark into the Combat Arena:
 * requires a staged Living Pyramid triangle with generated encounter, at least 1 active unit,
 * and active squad threat within the stage budget (unless overridden in localhost dev mode).
 */
export function canDeployCampaignSquad(
  campaignState: CampaignState | null,
  isDevEnvironment: boolean
): boolean {
  if (!campaignState) return false;
  if (!campaignState.pyramidBoard.stagedTriangleId || !campaignState.currentEncounter) {
    return false;
  }
  const activeSquad = campaignState.roster.filter((u) =>
    campaignState.activeSquadIds.includes(u.id)
  );
  const budget = getStageDeploymentBudget(campaignState.stage);
  const threat = computeSquadThreat(activeSquad);
  return activeSquad.length >= 1 && (isDevEnvironment || threat <= budget);
}

/**
 * Extracts a CampaignBattleResult from a completed CombatArena callback, including
 * player Harvest XP allocations and real enemy-faction combat XP for Rival Face-Offs.
 */
export function buildCampaignBattleResultFromCombat(
  campaignState: CampaignState,
  outcome: 'VICTORY' | 'DEFEAT',
  result: { readonly state: CombatState; readonly unitXpGains?: Record<string, InBattleXp> }
): CampaignBattleResult {
  let unitXpGains: Record<string, InBattleXp> = result.unitXpGains ?? {};
  if (outcome === 'VICTORY' && Object.keys(unitXpGains).length === 0) {
    for (const [unitId, combatUnit] of result.state.units) {
      if ((combatUnit.faction ?? combatUnit.unit.faction ?? 'PLAYER') === 'PLAYER') {
        unitXpGains[unitId] = combatUnit.inBattleXp;
      }
    }
  }

  return {
    encounterId: campaignState.currentEncounter?.id ?? `stage-${campaignState.stage}`,
    encounterName: campaignState.currentEncounter?.name ?? `Round ${campaignState.stage}`,
    outcome,
    unitXpGains,
    rivalEnemyXp: aggregateFactionInBattleXp(result.state, 'ENEMY')
  };
}

/**
 * Auto-saves a finalized round campaign state to its bound save slot if (and only if)
 * a slot is actively bound, avoiding overwriting slots when testing without a bound slot.
 */
export async function commitCompletedRoundAutoSave(
  activeSlotId: SaveSlotId | null,
  finalizedCampaign: CampaignState,
  saveSlotFn: (slotId: SaveSlotId, campaign: CampaignState) => Promise<unknown> = saveCampaignSlot,
  refreshSlotsFn?: () => Promise<void>
): Promise<boolean> {
  if (!activeSlotId) {
    return false;
  }
  await saveSlotFn(activeSlotId, finalizedCampaign);
  if (refreshSlotsFn) {
    await refreshSlotsFn();
  }
  return true;
}

export function App({
  initialView = 'START',
  initialCampaign = null
}: {
  readonly initialView?: AppView;
  readonly initialCampaign?: CampaignState | null;
} = {}) {
  const [currentView, setCurrentView] = useState<AppView>(initialView);
  const [campaignState, setCampaignState] = useState<CampaignState | null>(initialCampaign);
  const [activeSlotId, setActiveSlotId] = useState<SaveSlotId | null>(null);
  const [slotSummaries, setSlotSummaries] = useState<readonly SlotSummary[]>([]);
  const [isDevMenuOpen, setIsDevMenuOpen] = useState<boolean>(false);
  const [pendingRound, setPendingRound] = useState<PendingRoundResolution | null>(null);
  const [isRoundAutoSaved, setIsRoundAutoSaved] = useState<boolean>(false);
  const isDevEnvironment = isLocalhost();

  // Refresh slot metadata summaries from storage
  const refreshSlots = useCallback(async () => {
    try {
      const summaries = await getSlotSummaries();
      setSlotSummaries(summaries);
    } catch {
      // Storage unavailable or blocked
    }
  }, []);

  useEffect(() => {
    refreshSlots();
  }, [refreshSlots]);

  // Dev keyboard shortcuts: ` (Backtick) or Ctrl+Shift+D to toggle dev menu on localhost only
  useEffect(() => {
    if (!isDevEnvironment) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '`' &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        setIsDevMenuOpen((prev) => !prev);
      } else if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        setIsDevMenuOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDevEnvironment]);

  // Start Screen Actions
  const handleNewGame = useCallback(async () => {
    const targetSlot = await getFirstOpenSlot();
    if (!targetSlot) {
      return; // All slots full
    }

    const fresh = createCampaign();
    await saveCampaignSlot(targetSlot, fresh);
    setPendingRound(null);
    setIsRoundAutoSaved(false);
    setActiveSlotId(targetSlot);
    setCampaignState(fresh);
    setCurrentView('CAMP');
    await refreshSlots();
  }, [refreshSlots]);

  const handleStartNewSlot = useCallback(
    async (slotId: SaveSlotId) => {
      const fresh = createCampaign();
      await saveCampaignSlot(slotId, fresh);
      setPendingRound(null);
      setIsRoundAutoSaved(false);
      setActiveSlotId(slotId);
      setCampaignState(fresh);
      setCurrentView('CAMP');
      await refreshSlots();
    },
    [refreshSlots]
  );

  const handleResumeSlot = useCallback(
    async (slotId: SaveSlotId) => {
      const loaded = await loadCampaignSlot(slotId);
      if (loaded) {
        setPendingRound(null);
        setIsRoundAutoSaved(false);
        setActiveSlotId(slotId);
        setCampaignState(loaded);
        setCurrentView(resolveCampaignEntryView(loaded));
      }
    },
    []
  );

  const handleDeleteSlot = useCallback(
    async (slotId: SaveSlotId) => {
      await deleteCampaignSlot(slotId);
      if (activeSlotId === slotId) {
        setPendingRound(null);
        setIsRoundAutoSaved(false);
        setActiveSlotId(null);
        setCampaignState(null);
      }
      await refreshSlots();
    },
    [activeSlotId, refreshSlots]
  );

  const handleExportSlot = useCallback(async (slotId: SaveSlotId) => {
    const campaign = await loadCampaignSlot(slotId);
    if (campaign) {
      triggerSaveDownload(slotId, campaign);
    }
  }, []);

  const handleImportJson = useCallback(
    async (slotId: SaveSlotId, jsonString: string): Promise<boolean | string> => {
      const result = importCampaignJson(jsonString, slotId);
      if (!result.success) {
        return result.error;
      }

      await saveCampaignSlot(slotId, result.envelope.campaign);
      await refreshSlots();
      return true;
    },
    [refreshSlots]
  );

  // Camp Hub Actions
  const handleDeploySquad = useCallback(() => {
    if (!canDeployCampaignSquad(campaignState, isDevEnvironment)) {
      return;
    }
    setCurrentView('ARENA');
  }, [campaignState, isDevEnvironment]);

  const handleExitToTitle = useCallback(async () => {
    setPendingRound(null);
    setIsRoundAutoSaved(false);
    setCurrentView('START');
    await refreshSlots();
  }, [refreshSlots]);

  const handleSaveCampaign = useCallback(async () => {
    if (!campaignState) return;
    const targetSlot = activeSlotId ?? (await getFirstOpenSlot()) ?? 'slot-1';
    await saveCampaignSlot(targetSlot, campaignState);
    if (!activeSlotId) {
      setActiveSlotId(targetSlot);
    }
    await refreshSlots();
  }, [activeSlotId, campaignState, refreshSlots]);

  // Combat Reconciliation Actions -> Open Frame-Stepped Round Results Modal over Camp Hub
  const handleCombatVictory = useCallback(
    (result: { state: CombatState; unitXpGains?: Record<string, InBattleXp> }) => {
      if (!campaignState) {
        setCurrentView('CAMP');
        return;
      }
      const battleResult = buildCampaignBattleResultFromCombat(campaignState, 'VICTORY', result);
      const pending = beginCampaignRoundResolution(campaignState, battleResult);
      setIsRoundAutoSaved(false);
      setPendingRound(pending);
      setCurrentView('CAMP');
    },
    [campaignState]
  );

  const handleCombatDefeat = useCallback(
    (result: { state: CombatState; unitXpGains?: Record<string, InBattleXp> }) => {
      if (!campaignState) {
        setCurrentView('CAMP');
        return;
      }
      const battleResult = buildCampaignBattleResultFromCombat(campaignState, 'DEFEAT', result);
      const pending = beginCampaignRoundResolution(campaignState, battleResult);
      setIsRoundAutoSaved(false);
      setPendingRound(pending);
      setCurrentView('CAMP');
    },
    [campaignState]
  );

  const handleRoundResultsResolved = useCallback(
    (finalizedCampaign: CampaignState) => {
      setCampaignState(finalizedCampaign);
      void commitCompletedRoundAutoSave(
        activeSlotId,
        finalizedCampaign,
        saveCampaignSlot,
        refreshSlots
      )
        .then((didSave) => {
          if (didSave) {
            setIsRoundAutoSaved(true);
          }
        })
        .catch(() => {
          // Storage unavailable or blocked; player can still manually save
        });
    },
    [activeSlotId, refreshSlots]
  );

  const handleRoundResultsContinue = useCallback(() => {
    setPendingRound(null);
    setIsRoundAutoSaved(false);
    if (campaignState?.conjunctionResult) {
      setCurrentView('CONJUNCTION_SUMMARY');
    }
  }, [campaignState]);

  const handleBeginNewConjunction = useCallback(async () => {
    const { slotId, campaign } = await beginNewConjunctionInSlot(activeSlotId, {
      refreshSlotsFn: refreshSlots
    });
    setPendingRound(null);
    setIsRoundAutoSaved(false);
    setActiveSlotId(slotId);
    setCampaignState(campaign);
    setCurrentView('CAMP');
  }, [activeSlotId, refreshSlots]);

  const isAllSlotsFull =
    slotSummaries.length > 0 && slotSummaries.every((s) => !s.isEmpty);

  return (
    <div className="app-root">
      {/* Discreet floating developer controls (Localhost only) */}
      {isDevEnvironment && (
        <div className="app-dev-controls">
          <button
            type="button"
            className="app-dev-toggle-btn font-mono"
            onClick={() => setIsDevMenuOpen((prev) => !prev)}
            data-testid="app-dev-toggle-btn"
            title="Toggle Developer & Sandbox Modes (Localhost only, ` or Ctrl+Shift+D)"
          >
            🛠️ Dev Modes ▾
          </button>

          {isDevMenuOpen && (
            <div className="app-dev-menu" data-testid="app-dev-menu">
              <button
                type="button"
                className={`app-dev-menu-item ${currentView === 'START' ? 'active' : ''}`}
                onClick={() => {
                  setCurrentView('START');
                  setIsDevMenuOpen(false);
                }}
              >
                🏠 Portal
              </button>
              <button
                type="button"
                className={`app-dev-menu-item ${currentView === 'CAMP' ? 'active' : ''}`}
                onClick={() => {
                  if (!campaignState) {
                    setCampaignState(createCampaign());
                  }
                  setCurrentView('CAMP');
                  setIsDevMenuOpen(false);
                }}
              >
                ⛺ The Nexus
              </button>
              <button
                type="button"
                className={`app-dev-menu-item ${currentView === 'DEV_SANDBOX' ? 'active' : ''}`}
                onClick={() => {
                  setCurrentView('DEV_SANDBOX');
                  setIsDevMenuOpen(false);
                }}
              >
                🔔 Standalone Bout
              </button>
              <button
                type="button"
                className={`app-dev-menu-item ${currentView === 'DEV_RIVAL_LAB' ? 'active' : ''}`}
                onClick={() => {
                  setCurrentView('DEV_RIVAL_LAB');
                  setIsDevMenuOpen(false);
                }}
                data-testid="app-dev-rival-lab-btn"
              >
                🧪 Rival Camp Lab
              </button>
            </div>
          )}
        </div>
      )}

      {/* Dev Mode Banner when in isolated sandbox views (Localhost only) */}
      {isDevEnvironment && (currentView === 'DEV_SANDBOX' || currentView === 'DEV_RIVAL_LAB') && (
        <div className="app-dev-banner font-ui">
          <span>
            🛠️ Developer Mode:{' '}
            {currentView === 'DEV_RIVAL_LAB' ? 'Rival Camp Lab' : 'Standalone Bout'}
          </span>
          <button
            type="button"
            className="app-dev-back-btn"
            onClick={() => setCurrentView(campaignState ? 'CAMP' : 'START')}
          >
            ← Exit Dev Mode
          </button>
        </div>
      )}

      {/* Main Viewport */}
      <div className="app-viewport">
        {currentView === 'START' && (
          <StartScreen
            onNewGame={handleNewGame}
            canContinue={Boolean(campaignState) || slotSummaries.some((s) => !s.isEmpty && !s.isCorrupted)}
            isFull={isAllSlotsFull}
            slotSummaries={slotSummaries}
            onResumeSlot={handleResumeSlot}
            onStartNewSlot={handleStartNewSlot}
            onDeleteSlot={handleDeleteSlot}
            onExportSlot={handleExportSlot}
            onImportJson={handleImportJson}
          />
        )}

        {currentView === 'CAMP' && campaignState && (
          <>
            <CampHub
              campaign={campaignState}
              onDeploySquad={handleDeploySquad}
              onUpdateCampaign={setCampaignState}
              onExitToTitle={handleExitToTitle}
              onSaveCampaign={handleSaveCampaign}
            />
            {pendingRound && (
              <RoundResultsModal
                key={`round-results-${pendingRound.round}-${pendingRound.roundSeed}`}
                pending={pendingRound}
                isAutoSaved={isRoundAutoSaved}
                onResolved={handleRoundResultsResolved}
                onContinue={handleRoundResultsContinue}
              />
            )}
          </>
        )}

        {currentView === 'CONJUNCTION_SUMMARY' && campaignState && (
          <ConjunctionSummaryView
            campaign={campaignState}
            onBeginNewConjunction={() => {
              void handleBeginNewConjunction();
            }}
            onReturnToTitle={handleExitToTitle}
          />
        )}

        {currentView === 'ARENA' && campaignState && (
          <CombatArena
            key={`campaign-${campaignState.currentEncounter?.id ?? campaignState.stage}-${campaignState.updatedAt}`}
            encounter={
              campaignState.currentEncounter
                ? syncEncounterPlayerUnits(campaignState.currentEncounter, campaignState.roster)
                : undefined
            }
            onVictory={handleCombatVictory}
            onDefeat={handleCombatDefeat}
            onExit={() => setCurrentView('CAMP')}
          />
        )}

        {currentView === 'DEV_SANDBOX' && (
          <CombatArena
            key="dev-sandbox"
            onExit={() => setCurrentView(campaignState ? 'CAMP' : 'START')}
          />
        )}

        {isDevEnvironment && currentView === 'DEV_RIVAL_LAB' && <RivalCampLab />}
      </div>
    </div>
  );
}
