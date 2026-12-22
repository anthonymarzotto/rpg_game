import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCombatSimulation } from './useCombatSimulation';
import { DiceMode } from './devDice';
import { createNoviceSandboxEncounter } from '../../data/encounters/noviceSandbox';
import { HexGridSvg } from './HexGridSvg';
import { ActionBar } from './ActionBar';
import { EnemyTurnBanner } from './EnemyTurnBanner';
import { UnitStatusCard } from './UnitStatusCard';
import { CombatLogPanel } from './CombatLogPanel';
import { BattleDefeatModal } from './BattleDefeatModal';
import { InitiativeRibbon } from './InitiativeRibbon';
import { preloadCombatUnitTokens } from './tokenAssets';
import { preloadObstacleTokens } from './obstacleAssets';
import { AISpeedMode } from './asyncTurnSequencer';
import { EncounterDefinition } from '../../core/combat/encounter';
import { CombatState, InBattleXp } from '../../core/combat/types';
import { isUnitConcealedFromPlayer } from '../../core/combat/conditions';
import { SquadMemberVictorySummary } from './useCombatSimulation';
import { TrialExportModal } from './TrialExportModal';
import { TrialErrorBoundary } from './TrialErrorBoundary';
import { HarvestDistributionModal } from './HarvestDistributionModal';
import { AstralCodexModal, CodexShelf } from '../common/AstralCodexModal';
import { SpriteHintBanner } from '../common/SpriteHintBanner';
import { HeroProgressionDrawer } from '../camp/HeroProgressionDrawer';
import { resolveArenaBackground, computeBackgroundTransform, hashString } from './arenaBackground';
import { DiceTumblerTray } from './DiceTumblerTray';
import { isLocalhost } from '../../core/config/environment';
import {
  computeArenaCamera,
  computeCenterUnitPan,
  screenDeltaToViewBoxDelta,
  PanOffset
} from './cameraGeometry';
import './CombatArena.css';

export interface CombatArenaProps {
  readonly encounter?: EncounterDefinition;
  readonly startInDeployment?: boolean;
  readonly initialInspectedUnitId?: string | null;
  readonly onVictory?: (result: { state: CombatState; unitXpGains?: Record<string, InBattleXp>; summaries?: readonly SquadMemberVictorySummary[] }) => void;
  readonly onDefeat?: (result: { state: CombatState; unitXpGains?: Record<string, InBattleXp> }) => void;
  readonly onExit?: () => void;
}

export function handleArenaContextMenu(
  e: { preventDefault: () => void },
  actionMode: string,
  selectAction: (ability: null) => void,
  isDrag = false
) {
  e.preventDefault();
  if (!isDrag && actionMode === 'ABILITY') {
    selectAction(null);
  }
}

export function CombatArena({
  encounter,
  startInDeployment,
  initialInspectedUnitId,
  onVictory,
  onDefeat,
  onExit
}: CombatArenaProps = {}) {
  const [fieldZoom, setFieldZoom] = useState<number>(1.0);
  const [panOffset, setPanOffset] = useState<PanOffset>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    initialPanX: number;
    initialPanY: number;
    didMove: boolean;
  } | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [ribbonHoveredUnitId, setRibbonHoveredUnitId] = useState<string | null>(null);
  const [isHarvestModalOpen, setIsHarvestModalOpen] = useState<boolean>(false);
  const [harvestOutcome, setHarvestOutcome] = useState<'VICTORY' | 'DEFEAT'>('VICTORY');
  const [codexState, setCodexState] = useState<{
    isOpen: boolean;
    shelf: CodexShelf;
    entryId?: string;
  }>({ isOpen: false, shelf: 'guide', entryId: 'combat-and-ap' });

  const openGuide = useCallback((entryId?: string) => {
    setCodexState({ isOpen: true, shelf: 'guide', entryId: entryId ?? 'combat-and-ap' });
  }, []);

  const closeCodex = useCallback(() => {
    setCodexState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const activeEncounter = useMemo(
    () => encounter ?? createNoviceSandboxEncounter(),
    [encounter]
  );

  const {
    state,
    activeCu,
    phase,
    selectedDeploymentUnitId,
    deploymentZoneCoords,
    handleAutoArrangeDeployment,
    handleConfirmDeployment,
    aiSpeed,
    setAiSpeed,
    hostileActionStatus,
    isOpeningInitiativeActive,
    skipOpeningInitiative,
    actionMode,
    selectedAbility,
    hoveredCoord,
    setHoveredCoord,
    inspectedUnitId,
    setInspectedUnitId,
    diceMode,
    setDiceMode,
    diceTrayMode,
    cycleDiceTrayMode,
    isDiceTrayEnabled,
    activeDiceRoll,
    floatingTexts,
    reachableCoords,
    abilityRangeCoords,
    candidateTargetCoords,
    targetPreview,
    movePreview,
    facingCompassCoord,
    handleSelectFacing,
    squadSummaries,
    isVictoryModalOpen,
    setIsVictoryModalOpen,
    isDefeatModalOpen,
    setIsDefeatModalOpen,
    selectAction,
    handleTileClick,
    handleEndTurn,
    handleRematch,
    handleResetEncounter
  } = useCombatSimulation({ encounter: activeEncounter, startInDeployment, initialInspectedUnitId });

  const isCampaignVictory = isVictoryModalOpen;
  const isCampaignDefeat = Boolean(onDefeat && isDefeatModalOpen);
  const effectiveHarvestModalOpen = isHarvestModalOpen || isCampaignVictory || isCampaignDefeat;
  const effectiveHarvestOutcome: 'VICTORY' | 'DEFEAT' = isCampaignDefeat
    ? 'DEFEAT'
    : isCampaignVictory
      ? 'VICTORY'
      : harvestOutcome;

  const allTiles = useMemo(() => state.arena.getAllTiles(), [state.arena]);
  const arenaCamera = useMemo(
    () => computeArenaCamera(allTiles, fieldZoom, panOffset),
    [allTiles, fieldZoom, panOffset]
  );

  const handleCanvasWheel = (e: React.WheelEvent) => {
    // Smooth mouse-wheel field zoom
    if (e.deltaY < 0) {
      setFieldZoom((z) => Math.min(1.8, Math.round((z + 0.05) * 100) / 100));
    } else if (e.deltaY > 0) {
      setFieldZoom((z) => Math.max(0.6, Math.round((z - 0.05) * 100) / 100));
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button === 2) {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        initialPanX: panOffset.x,
        initialPanY: panOffset.y,
        didMove: false
      };
      setIsDragging(true);
    }
  };

  // Window mousemove and mouseup listeners while dragging
  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 5) {
        dragRef.current.didMove = true;
      }
      const container = canvasContainerRef.current;
      const containerWidth = container?.clientWidth || 800;
      const containerHeight = container?.clientHeight || 600;
      const viewBoxDelta = screenDeltaToViewBoxDelta(
        dx,
        dy,
        arenaCamera.bounds.width,
        arenaCamera.bounds.height,
        containerWidth,
        containerHeight
      );
      const newPanX = dragRef.current.initialPanX + viewBoxDelta.dx;
      const newPanY = dragRef.current.initialPanY + viewBoxDelta.dy;
      setPanOffset({
        x: Math.max(-arenaCamera.bounds.maxPanX, Math.min(arenaCamera.bounds.maxPanX, Math.round(newPanX))),
        y: Math.max(-arenaCamera.bounds.maxPanY, Math.min(arenaCamera.bounds.maxPanY, Math.round(newPanY)))
      });
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 2 || e.buttons === 0) {
        setIsDragging(false);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, arenaCamera.bounds]);

  // Keyboard arrow key camera panning
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.getAttribute('contenteditable') === 'true')
      ) {
        return;
      }
      if (isExportModalOpen || effectiveHarvestModalOpen) {
        return;
      }

      const STEP = 40;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setPanOffset((p) => ({
          x: p.x,
          y: Math.max(-arenaCamera.bounds.maxPanY, p.y - STEP)
        }));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setPanOffset((p) => ({
          x: p.x,
          y: Math.min(arenaCamera.bounds.maxPanY, p.y + STEP)
        }));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPanOffset((p) => ({
          x: Math.max(-arenaCamera.bounds.maxPanX, p.x - STEP),
          y: p.y
        }));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPanOffset((p) => ({
          x: Math.min(arenaCamera.bounds.maxPanX, p.x + STEP),
          y: p.y
        }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [arenaCamera.bounds.maxPanX, arenaCamera.bounds.maxPanY, isExportModalOpen, effectiveHarvestModalOpen]);

  const handleResetView = () => {
    setFieldZoom(1.0);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleCanvasContextMenu = useCallback(
    (e: React.MouseEvent) => {
      const didDrag = dragRef.current?.didMove ?? false;
      handleArenaContextMenu(e, actionMode, selectAction, didDrag);
      if (dragRef.current) {
        dragRef.current = null;
      }
    },
    [actionMode, selectAction]
  );

  const hoveredUnitCu = useMemo(() => {
    if (!hoveredCoord) return undefined;
    const unitId = state.arena.getUnitAt(hoveredCoord);
    const cu = unitId ? state.units.get(unitId) : undefined;
    return cu && !isUnitConcealedFromPlayer(cu) ? cu : undefined;
  }, [hoveredCoord, state.arena, state.units]);

  // Two-way highlight: active if either a visible hex field unit or visible timeline ribbon chip is hovered
  const visibleRibbonHoverId =
    ribbonHoveredUnitId && !isUnitConcealedFromPlayer(state.units.get(ribbonHoveredUnitId))
      ? ribbonHoveredUnitId
      : null;
  const highlightedUnitId = visibleRibbonHoverId ?? hoveredUnitCu?.unit.id ?? null;

  // Effective hovered unit for UnitStatusCard: priority to visible ribbon hover if active, else field hover
  const effectiveHoveredUnitCu = useMemo(() => {
    if (visibleRibbonHoverId) {
      return state.units.get(visibleRibbonHoverId);
    }
    return hoveredUnitCu;
  }, [visibleRibbonHoverId, hoveredUnitCu, state.units]);

  const inspectedDrawerCu = useMemo(() => {
    if (!inspectedUnitId) return undefined;
    const cu = state.units.get(inspectedUnitId);
    return cu && !isUnitConcealedFromPlayer(cu) ? cu : undefined;
  }, [inspectedUnitId, state.units]);

  // Squad members for defeat modal display
  const playerSquadUnits = useMemo(() => {
    if (squadSummaries.length > 0) {
      return squadSummaries;
    }
    return Array.from(state.units.values())
      .filter((cu) => cu.faction === 'PLAYER')
      .map((cu) => ({ unit: cu.unit, earnedXp: cu.inBattleXp }));
  }, [squadSummaries, state.units]);

  // Deployed squad units for harvest distribution
  const deployedSquadUnits = useMemo(() => {
    return Array.from(state.units.values())
      .filter((cu) => (cu.faction ?? cu.unit.faction ?? 'PLAYER') === 'PLAYER')
      .map((cu) => cu.unit);
  }, [state.units]);

  // Preload token sprites strictly for active combatants and obstacles to eliminate asset pop-in
  useEffect(() => {
    const combatUnits = Array.from(state.units.values()).map((cu) => cu.unit);
    preloadCombatUnitTokens(combatUnits);
    preloadObstacleTokens(['ruins']);
  }, [state.units]);

  // Stable encounter-derived terrain noise seed so textures & micro-props never shift between Deployment and Begin Bout
  const terrainSeed = useMemo(
    () => hashString(activeEncounter.id),
    [activeEncounter.id]
  );

  // Deterministically resolved procedural astral background and parallax transform
  const bgConfig = useMemo(
    () => resolveArenaBackground(activeEncounter.id, activeEncounter.background),
    [activeEncounter.id, activeEncounter.background]
  );

  const backgroundTransform = useMemo(
    () => computeBackgroundTransform(bgConfig, fieldZoom, panOffset),
    [bgConfig, fieldZoom, panOffset]
  );

  return (
    <TrialErrorBoundary
      state={state}
      encounterName={activeEncounter.name}
      onReset={handleResetEncounter}
    >
      <div className="combat-arena-container">
        {/* Procedural Astral Background Layers */}
        <div
          className="arena-backdrop-layer"
          data-testid="arena-backdrop-layer"
          style={{
            backgroundImage: `url(${bgConfig.image})`,
            transform: backgroundTransform,
            filter: bgConfig.filter
          }}
          aria-hidden="true"
        />
        <div className="arena-backdrop-vignette" aria-hidden="true" />

        {/* Top Testbed Bar */}
        <div className="testbed-top-bar">
          <div className="testbed-title-block">
            <h2>🔔 Tournament Bout</h2>
            <span className="testbed-badge">{activeEncounter.name ?? 'Celestial Bout'}</span>
          </div>

          {/* Dev Controls: Dice, Speed, Zoom */}
          <div className="testbed-center-controls">
            {/* Arena Zoom Controls */}
            <div className="dev-zoom-controls" title="Scroll wheel over arena also zooms">
              <span className="dev-label">🔍 Zoom:</span>
              <button
                className="btn-zoom"
                onClick={() => setFieldZoom((z) => Math.max(0.6, Math.round((z - 0.1) * 10) / 10))}
                title="Zoom out arena"
              >
                −
              </button>
              <span className="zoom-value">{Math.round(fieldZoom * 100)}%</span>
              <button
                className="btn-zoom"
                onClick={() => setFieldZoom((z) => Math.min(1.8, Math.round((z + 0.1) * 10) / 10))}
                title="Zoom in arena"
              >
                +
              </button>
              {(fieldZoom !== 1.0 || panOffset.x !== 0 || panOffset.y !== 0) && (
                <button
                  className="btn-zoom-reset"
                  onClick={handleResetView}
                  title="Reset view (zoom 100% and center camera)"
                  data-testid="btn-reset-view"
                >
                  ⟲
                </button>
              )}
              {onExit && (
                <button
                  type="button"
                  className="btn-arena-exit font-ui"
                  onClick={onExit}
                  title="Return to The Nexus"
                >
                  ⛺ The Nexus
                </button>
              )}
            </div>

            {/* AI Speed Controls */}
            <div className="dev-speed-controls">
              <span className="dev-label">⚡ Speed:</span>
              {(
                [
                  { mode: 'NORMAL', label: '1x' },
                  { mode: 'FAST', label: '2x' },
                  { mode: 'INSTANT', label: 'Instant' }
                ] as const
              ).map(({ mode, label }) => (
                <button
                  key={mode}
                  className={`btn-speed ${aiSpeed === mode ? 'active' : ''}`}
                  onClick={() => setAiSpeed(mode as AISpeedMode)}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Visual Dice Tumbler Tray Toggle */}
            <button
              type="button"
              className={`btn-dice-tray-toggle font-ui ${isDiceTrayEnabled ? 'active' : ''}`}
              onClick={cycleDiceTrayMode}
              title="Cycle 2.5D visual dice tray mode: All Attacks, Player Only, or Off"
              data-testid="btn-toggle-dice-tray"
            >
              🎲 Tray: {diceTrayMode === 'ALL' ? 'ALL' : diceTrayMode === 'PLAYER_ONLY' ? 'PLAYER' : 'OFF'}
            </button>

            {/* Dev Dice Roll Overrides (Localhost only) */}
            {isLocalhost() && (
              <div className="dev-dice-controls">
                <span className="dev-label">🎲 Dice:</span>
                {(['NORMAL', 'FORCE_CRIT', 'FORCE_GRAZE', 'FORCE_MISS'] as DiceMode[]).map((mode) => (
                  <button
                    key={mode}
                    className={`btn-dice-mode ${diceMode === mode ? 'active' : ''}`}
                    onClick={() => setDiceMode(mode)}
                  >
                    {mode === 'NORMAL'
                      ? 'Random'
                      : mode === 'FORCE_CRIT'
                        ? 'Nat 20'
                        : mode === 'FORCE_GRAZE'
                          ? 'Graze'
                          : 'Miss'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Global Controls */}
          <div className="testbed-actions">
            {state.outcome !== 'IN_PROGRESS' && (onVictory || onDefeat) && !effectiveHarvestModalOpen && (
              <button
                type="button"
                className="btn-testbed harvest-reopen-btn font-ui"
                onClick={() => {
                  setHarvestOutcome(state.outcome === 'DEFEAT' ? 'DEFEAT' : 'VICTORY');
                  setIsHarvestModalOpen(true);
                }}
              >
                ✦ Post-Bout Summary
              </button>
            )}
            <button
              type="button"
              className="btn-testbed combat-guide-btn font-ui"
              onClick={() => openGuide('combat-and-ap')}
              title="Open Field Guide & Astral Codex"
              data-testid="combat-codex-btn"
            >
              🧭 Field Guide
            </button>
            <button
              type="button"
              className="btn-testbed export-btn font-ui"
              onClick={() => setIsExportModalOpen(true)}
              title="Export bout state and AI decision telemetry for debugging"
              data-testid="btn-open-trial-export"
            >
              📋 Export Bout
            </button>
            <button className="btn-testbed reset-btn" onClick={handleResetEncounter} title="Restores all contenders and HP to start">
              ↺ Reset Bout
            </button>
          </div>

        </div>

        {/* Main Arena Content Layout */}
        <div className="arena-main-layout">
          {/* CTB Timeline Initiative Ribbon Floating Overlay */}
          <div className="arena-ribbon-dock">
            <InitiativeRibbon
              state={state}
              highlightedUnitId={highlightedUnitId}
              onHoverUnit={(id) => {
                if (id && isUnitConcealedFromPlayer(state.units.get(id))) {
                  setRibbonHoveredUnitId(null);
                  return;
                }
                setRibbonHoveredUnitId(id);
              }}
              onSelectUnit={(id) => {
                if (isUnitConcealedFromPlayer(state.units.get(id))) {
                  return;
                }
                const unitCoord = state.arena.getUnitPosition(id);
                if (unitCoord) {
                  const elev = state.arena.getElevation(unitCoord) ?? 0;
                  const centerPan = computeCenterUnitPan(unitCoord, elev, allTiles, fieldZoom);
                  setPanOffset(centerPan);
                }
              }}
            />
          </div>

          {/* Status Overlay HUD */}
          <UnitStatusCard
            activeCu={activeCu}
            targetPreview={targetPreview}
            hoveredUnitCu={effectiveHoveredUnitCu}
            allUnits={state.units}
          />

          {/* Center SVG Hex Arena */}
          <div
            ref={canvasContainerRef}
            className={`arena-canvas-container ${isDragging ? 'is-panning' : ''}`}
            onWheel={handleCanvasWheel}
            onMouseDown={handleCanvasMouseDown}
            onClick={isOpeningInitiativeActive ? skipOpeningInitiative : undefined}
            onContextMenu={handleCanvasContextMenu}
          >
            <HexGridSvg
              state={state}
              reachableCoords={reachableCoords}
              abilityRangeCoords={abilityRangeCoords}
              candidateTargetCoords={candidateTargetCoords}
              hoveredCoord={hoveredCoord}
              highlightedUnitId={highlightedUnitId}
              deploymentZoneCoords={deploymentZoneCoords}
              selectedDeploymentUnitId={selectedDeploymentUnitId}
              terrainSeed={terrainSeed}
              floatingTexts={floatingTexts}
              targetPreview={targetPreview}
              movePreview={movePreview}
              facingCompassCoord={facingCompassCoord}
              onSelectFacing={handleSelectFacing}
              zoom={fieldZoom}
              panOffset={panOffset}
              onTileClick={handleTileClick}
              onTileHover={setHoveredCoord}
            />

            {/* 2.5D Polyhedral Visual Dice Tray Overlay */}
            {activeDiceRoll && (
              <DiceTumblerTray
                attackerName={activeDiceRoll.attackerName}
                targetName={activeDiceRoll.targetName}
                abilityName={activeDiceRoll.abilityName}
                diceBreakdown={activeDiceRoll.diceBreakdown}
                attackerUnit={activeDiceRoll.attackerUnit}
                targetUnit={activeDiceRoll.targetUnit}
                attackerHp={activeDiceRoll.attackerHp}
                attackerMaxHp={activeDiceRoll.attackerMaxHp}
                targetHpBefore={activeDiceRoll.targetHpBefore}
                targetHpAfter={activeDiceRoll.targetHpAfter}
                targetMaxHp={activeDiceRoll.targetMaxHp}
                attackDelivery={activeDiceRoll.attackDelivery}
                biome={activeDiceRoll.biome}
                attackerSurface={activeDiceRoll.attackerSurface}
                targetSurface={activeDiceRoll.targetSurface}
                attackerElevation={activeDiceRoll.attackerElevation}
                targetElevation={activeDiceRoll.targetElevation}
                backgroundConfig={bgConfig}
                terrainSeed={terrainSeed}
                onComplete={activeDiceRoll.onComplete}
              />
            )}
          </div>

          {/* Right Combat Log Panel */}
          <CombatLogPanel
            logEntries={state.combatLog}
            turnNumber={state.turnNumber}
            combatants={Array.from(state.units.values()).map((cu) => ({
              id: cu.unit.id,
              name: cu.unit.name,
              faction: cu.faction ?? cu.unit.faction
            }))}
          />
        </div>

        {/* Floating Tactical Action Bar, Deployment Bar, or Hostile Turn Banner */}
        {phase === 'DEPLOYMENT' ? (
          <div
            className="combat-action-bar-container deployment-bar"
            data-testid="deployment-bar"
          >
            <div className="deployment-status-block">
              <div className="deployment-badge-row">
                <span className="deployment-phase-badge">✦ Opening Formation</span>
              </div>
              <span className="deployment-prompt-text">
                {selectedDeploymentUnitId && state.units.get(selectedDeploymentUnitId) ? (
                  <>
                    Staging <strong>{state.units.get(selectedDeploymentUnitId)!.unit.name}</strong> — Click any highlighted West hex to move, or another companion to swap
                  </>
                ) : (
                  'Select a companion and click any highlighted West hex to position or swap'
                )}
              </span>
            </div>

            <div className="action-buttons-group">
              <button
                type="button"
                className="btn-action deployment-auto-btn"
                onClick={handleAutoArrangeDeployment}
                title="Reset company positions to role-aware formation"
                data-testid="btn-deployment-auto-arrange"
              >
                <span className="action-icon">🔀</span>
                <div className="action-text-block">
                  <span className="action-name">Auto-Arrange</span>
                  <span className="action-cost">Tactical Formation</span>
                </div>
              </button>

              <button
                type="button"
                className="btn-action deployment-begin-btn"
                onClick={handleConfirmDeployment}
                title="Sound the opening bell and roll initiative"
                data-testid="btn-begin-trial"
              >
                <span className="action-icon">🔔</span>
                <div className="action-text-block">
                  <span className="action-name">Begin Bout</span>
                  <span className="action-cost">Opening Bell</span>
                </div>
              </button>
            </div>
          </div>
        ) : phase === 'HOSTILE_TURN' ? (
          <EnemyTurnBanner
            activeCu={activeCu}
            actionDescription={isOpeningInitiativeActive ? 'Rolling initiative...' : hostileActionStatus}
          />
        ) : (
          <>
            {phase === 'PLAYER_ACTION' && (
              <div className="combat-sprite-hint-dock" data-testid="combat-sprite-hint-dock">
                <SpriteHintBanner
                  hintId="combat-ap-move"
                  message="Each Wayfarer has 3 AP per turn. Click Move (1 AP) to reposition or pick an Ability — unspent AP brings their next turn sooner."
                  guideEntryId="combat-and-ap"
                  onOpenGuide={openGuide}
                />
              </div>
            )}
            <ActionBar
              state={state}
              activeCu={activeCu}
              actionMode={actionMode}
              selectedAbility={selectedAbility}
              onSelectAction={selectAction}
              onEndTurn={handleEndTurn}
            />
          </>
        )}

        {/* Post-Battle Defeat Modal (used in standalone dev sandbox when onDefeat callback is omitted) */}
        {!onDefeat && (
          <BattleDefeatModal
            isOpen={isDefeatModalOpen}
            squadMembers={playerSquadUnits}
            onRetry={handleResetEncounter}
          />
        )}

        {/* Post-Battle Party XP Harvest & Allocation Modal */}
        <HarvestDistributionModal
          isOpen={effectiveHarvestModalOpen}
          outcome={effectiveHarvestOutcome}
          squadUnits={deployedSquadUnits}
          earnedPool={state.partyXpPool ?? { fighter: 0, rogue: 0, mage: 0 }}
          onOpenGuide={openGuide}
          onConfirm={(allocations) => {
            setIsHarvestModalOpen(false);
            setIsVictoryModalOpen(false);
            setIsDefeatModalOpen(false);
            if (effectiveHarvestOutcome === 'VICTORY') {
              if (onVictory) {
                onVictory({ state, unitXpGains: allocations, summaries: squadSummaries });
              } else {
                handleRematch();
              }
            } else {
              if (onDefeat) {
                onDefeat({ state, unitXpGains: allocations });
              } else {
                handleResetEncounter();
              }
            }
          }}
        />

        {/* Trial Export & Diagnostics Modal */}
        <TrialExportModal
          isOpen={isExportModalOpen}
          state={state}
          encounterName={activeEncounter.name}
          onClose={() => setIsExportModalOpen(false)}
        />

        {/* Read-Only Hero Progression Drawer (In-Battle Unit Details) */}
        {inspectedDrawerCu && (
          <HeroProgressionDrawer
            hero={inspectedDrawerCu.unit}
            readOnly={true}
            combatUnit={inspectedDrawerCu}
            allCombatUnits={state.units}
            onClose={() => setInspectedUnitId(null)}
          />
        )}

        {/* Unified Field Guide & World Lore Modal */}
        <AstralCodexModal
          isOpen={codexState.isOpen}
          onClose={closeCodex}
          initialShelf={codexState.shelf}
          initialEntryId={codexState.entryId}
        />
      </div>
    </TrialErrorBoundary>
  );
}

