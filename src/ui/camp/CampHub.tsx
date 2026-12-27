import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { CampaignState } from '../../core/campaign/types';
import { Unit } from '../../core/types/unit';
import {
  setCampActiveSquad,
  recruitNovice,
  stagePyramidTriangle
} from '../../core/campaign/transitions';
import {
  computeSquadThreat,
  computeUnitThreat,
  getStageDeploymentBudget
} from '../../core/campaign/threatBudget';
import { computeCampaignStandings } from '../../core/campaign/leagueScoring';
import { formatConjunctionDecreeGoal } from '../../core/campaign/conjunction';
import { isLocalhost } from '../../core/config/environment';
import { CLASSES_BY_ID } from '../../data/classes';
import { resolveTokenAssetPath } from '../combat/tokenAssets';
import { getClassDisplayName } from '../common/classDisplay';
import { ActiveSquadDock } from './ActiveSquadDock';
import { ReserveBarracksTray } from './ReserveBarracksTray';
import { HeroProgressionDrawer } from './HeroProgressionDrawer';
import { NexusHearth } from './NexusHearth';
import {
  PyramidChallengeStarRank,
  getNextChallengeStarRank,
  getTriangleRivalIntentIds
} from '../../core/campaign/pyramidBoard';
import {
  LivingPyramidView,
  formatChallengeStarRankLabel
} from './LivingPyramidView';
import {
  LeagueStandingsPanel,
  formatMovementSymbol
} from './LeagueStandingsPanel';
import { AstralCodexModal, CodexShelf } from '../common/AstralCodexModal';
import { SpriteHintBanner } from '../common/SpriteHintBanner';
import './CampHub.css';

export type CampHubTab = 'camp' | 'pyramid';

export interface CampHubProps {
  readonly campaign: CampaignState;
  readonly onDeploySquad: () => void;
  readonly onUpdateCampaign: (nextState: CampaignState) => void;
  readonly onExitToTitle?: () => void;
  readonly onSaveCampaign?: () => Promise<void> | void;
  readonly initialTab?: CampHubTab;
  readonly initialStandingsOpen?: boolean;
  readonly initialInspectingHeroId?: string | null;
}

export function CampHub({
  campaign,
  onDeploySquad,
  onUpdateCampaign,
  onExitToTitle,
  onSaveCampaign,
  initialTab = 'camp',
  initialStandingsOpen = false,
  initialInspectingHeroId = null
}: CampHubProps) {
  const [activeTab, setActiveTab] = useState<CampHubTab>(initialTab);
  const [swappingHeroId, setSwappingHeroId] = useState<string | null>(null);
  const [inspectingHeroId, setInspectingHeroId] = useState<string | null>(initialInspectingHeroId);
  const [hoveredHeroId, setHoveredHeroId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [codexState, setCodexState] = useState<{
    isOpen: boolean;
    shelf: CodexShelf;
    entryId?: string;
  }>({ isOpen: false, shelf: 'guide' });
  const [isStandingsOpen, setIsStandingsOpen] = useState(initialStandingsOpen);

  const openGuide = useCallback((entryId?: string) => {
    setCodexState({ isOpen: true, shelf: 'guide', entryId });
  }, []);

  const closeCodex = useCallback(() => {
    setCodexState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  useEffect(() => {
    if (!isStandingsOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsStandingsOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isStandingsOpen]);

  const standings = useMemo(() => computeCampaignStandings(campaign), [campaign]);
  const playerStanding = useMemo(
    () => standings.find((entry) => entry.isPlayer) ?? standings[0],
    [standings]
  );

  const saveResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (saveResetTimerRef.current) {
        clearTimeout(saveResetTimerRef.current);
      }
    };
  }, []);

  const handleSave = useCallback(async () => {
    if (!onSaveCampaign || saveStatus === 'saving') return;
    setSaveStatus('saving');
    try {
      await onSaveCampaign();
      setSaveStatus('saved');
      if (saveResetTimerRef.current) {
        clearTimeout(saveResetTimerRef.current);
      }
      saveResetTimerRef.current = setTimeout(() => {
        saveResetTimerRef.current = null;
        setSaveStatus('idle');
      }, 2000);
    } catch {
      setSaveStatus('idle');
    }
  }, [onSaveCampaign, saveStatus]);

  // Active squad units in deployment order
  const activeSquad = useMemo(() => {
    return campaign.activeSquadIds
      .map((id) => campaign.roster.find((u) => u.id === id))
      .filter((u): u is Unit => Boolean(u));
  }, [campaign.activeSquadIds, campaign.roster]);

  // Reserve units not in the active squad
  const reserveHeroes = useMemo(() => {
    return campaign.roster.filter((u) => !campaign.activeSquadIds.includes(u.id));
  }, [campaign.activeSquadIds, campaign.roster]);

  // Deployment budget for the current stage and active squad points
  const deploymentBudget = useMemo(() => {
    return getStageDeploymentBudget(campaign.stage);
  }, [campaign.stage]);

  const activeSquadThreat = useMemo(() => {
    return computeSquadThreat(activeSquad);
  }, [activeSquad]);

  const hasFittingReserve = useMemo(() => {
    const openPts = Math.max(0, deploymentBudget - activeSquadThreat);
    if (openPts <= 0) return false;
    return reserveHeroes.some((unit) => computeUnitThreat(unit) <= openPts);
  }, [reserveHeroes, deploymentBudget, activeSquadThreat]);

  const stagedTriangleId = campaign.pyramidBoard.stagedTriangleId;
  const stagedClassName = stagedTriangleId
    ? CLASSES_BY_ID[stagedTriangleId]?.name ?? stagedTriangleId
    : null;
  const stagedTile = stagedTriangleId
    ? campaign.pyramidBoard.tiles[stagedTriangleId] ?? { claims: [] }
    : null;
  const stagedChallengeRank: PyramidChallengeStarRank =
    campaign.currentEncounter?.pyramidContext?.starRank ??
    (stagedTile ? getNextChallengeStarRank(stagedTile) : null) ??
    1;
  const hasStagedBout = Boolean(stagedTriangleId && campaign.currentEncounter);
  const isOverBudget = activeSquadThreat > deploymentBudget;
  const isDevEnvironment = isLocalhost();
  const isBudgetValid = !isOverBudget || isDevEnvironment;
  const canEnterBout = hasStagedBout && activeSquad.length >= 1 && isBudgetValid;

  const stagedEnemies = useMemo(() => {
    if (!hasStagedBout || !campaign.currentEncounter) return [];
    return campaign.currentEncounter.units.filter((u) => u.unit.faction === 'ENEMY');
  }, [hasStagedBout, campaign.currentEncounter]);

  const stagedEnemyThreat = useMemo(
    () => stagedEnemies.reduce((sum, u) => sum + computeUnitThreat(u.unit), 0),
    [stagedEnemies]
  );

  const stagedFaceOffRival = useMemo(() => {
    const contextRivalId = campaign.currentEncounter?.pyramidContext?.rivalCompanyId;
    if (contextRivalId) {
      return campaign.rivalCompanies.find((r) => r.id === contextRivalId) ?? null;
    }
    if (!stagedTriangleId) return null;
    const intentIds = getTriangleRivalIntentIds(campaign.pyramidBoard, stagedTriangleId);
    if (intentIds.length !== 1) return null;
    return campaign.rivalCompanies.find((r) => r.id === intentIds[0]) ?? null;
  }, [campaign.currentEncounter, campaign.pyramidBoard, campaign.rivalCompanies, stagedTriangleId]);

  const deployButtonTitle = !hasStagedBout
    ? 'Select a Trial Ground on the Living Pyramid before entering the bout.'
    : activeSquad.length < 1
    ? 'Stage at least 1 wayfarer on The Staging Dais before entering the bout.'
    : !isBudgetValid
    ? `Staged weight (${activeSquadThreat} pts) exceeds Trial Budget (${deploymentBudget} pts)`
    : isOverBudget && isDevEnvironment
    ? `Enter the tournament bout (Dev Mode: Staged weight ${activeSquadThreat} pts exceeds ${deploymentBudget} pts Trial Budget)`
    : `Step onto the Celestial Trial Grounds (${stagedClassName})`;

  // Swapping hero name for guidance banner
  const swappingHeroName = swappingHeroId
    ? campaign.roster.find((u) => u.id === swappingHeroId)?.name ?? null
    : null;

  // The hero currently inspected in the progression drawer
  const inspectingHero = inspectingHeroId
    ? campaign.roster.find((u) => u.id === inspectingHeroId) ?? null
    : null;

  // Bench a hero from active squad to reserve
  const handleBenchHero = useCallback((unitId: string) => {
    if (campaign.activeSquadIds.length <= 1) return;
    const nextSquadIds = campaign.activeSquadIds.filter((id) => id !== unitId);
    const updated = setCampActiveSquad(campaign, nextSquadIds);
    onUpdateCampaign(updated);
    if (swappingHeroId === unitId) {
      setSwappingHeroId(null);
    }
  }, [campaign, swappingHeroId, onUpdateCampaign]);

  // Deploy a reserve hero into active squad
  const handleDeployHero = useCallback((unitId: string) => {
    const candidate = campaign.roster.find((u) => u.id === unitId);
    if (!candidate) return;
    const nextSquadIds = [...campaign.activeSquadIds, unitId];
    const updated = setCampActiveSquad(campaign, nextSquadIds);
    onUpdateCampaign(updated);
  }, [campaign, onUpdateCampaign]);

  // Toggle swap mode on an active slot
  const handleToggleSwapHero = useCallback((unitId: string) => {
    setSwappingHeroId((prev) => (prev === unitId ? null : unitId));
  }, []);

  // Replace the swapping slot with the selected reserve hero
  const handleSelectForSwap = useCallback((incomingUnitId: string) => {
    if (!swappingHeroId) return;
    const nextSquadIds = campaign.activeSquadIds.map((id) =>
      id === swappingHeroId ? incomingUnitId : id
    );
    const updated = setCampActiveSquad(campaign, nextSquadIds);
    onUpdateCampaign(updated);
    setSwappingHeroId(null);
  }, [campaign, swappingHeroId, onUpdateCampaign]);

  // Recruit a new Level-0 Novice into the campaign
  const handleRecruitNovice = useCallback(() => {
    const updated = recruitNovice(campaign);
    onUpdateCampaign(updated);
  }, [campaign, onUpdateCampaign]);

  // Stage an open Living Pyramid triangle for the upcoming bout
  const handleStageTriangle = useCallback((triangleId: string) => {
    const updated = stagePyramidTriangle(campaign, triangleId);
    onUpdateCampaign(updated);
  }, [campaign, onUpdateCampaign]);

  return (
    <div className="camp-hub-root" data-testid="camp-hub">
      {/* Tier 1: Thin Utility Top Bar */}
      <header className="camp-hub-header">
        <div className="camp-header-left">
          <span className="camp-brand font-display">✦ THE NEXUS</span>
          <span className="camp-stage-badge font-mono" data-testid="camp-round-badge">
            Round {campaign.stage}
          </span>
          {playerStanding && (
            <button
              type="button"
              className={`camp-league-rank-pill font-mono ${isStandingsOpen ? 'is-open' : ''}`}
              aria-expanded={isStandingsOpen}
              onClick={() => setIsStandingsOpen((prev) => !prev)}
              title="View Territory League Standings & Head-to-Head Matrix"
              data-testid="camp-league-rank-pill"
            >
              <span className="camp-rank-num">#{playerStanding.rank}</span>
              <span className="camp-rank-sep" aria-hidden="true">·</span>
              <span className="camp-rank-lp">
                {playerStanding.leaguePoints} / {campaign.conjunctionDecree.targetLp} LP
              </span>
              <span
                className={`ls-move ls-move--${playerStanding.movement}`}
                data-testid="camp-league-rank-move"
              >
                {formatMovementSymbol(playerStanding)}
              </span>
            </button>
          )}
          <div className="camp-header-stats font-mono">
            <span className="camp-stat-win">Triumphs: {campaign.history.victories}</span>
            <span className="camp-stat-loss">Yields: {campaign.history.defeats}</span>
          </div>
        </div>

        <div className="camp-header-actions">
          <button
            type="button"
            className="camp-codex-btn font-ui"
            onClick={() => openGuide(activeTab === 'pyramid' ? 'living-pyramid-and-conjunction' : 'quick-start')}
            title="Open Field Guide"
            data-testid="camp-codex-btn"
          >
            🧭 Field Guide
          </button>
          {onSaveCampaign && (
            <button
              type="button"
              className={`camp-save-btn font-ui ${saveStatus === 'saved' ? 'saved' : ''}`}
              onClick={handleSave}
              disabled={saveStatus === 'saving'}
              title="Save company progress"
              data-testid="camp-save-btn"
            >
              {saveStatus === 'saving'
                ? '✦ Saving...'
                : saveStatus === 'saved'
                ? '✦ Saved!'
                : '✦ Save'}
            </button>
          )}
          {onExitToTitle && (
            <button
              type="button"
              className="camp-exit-btn font-ui"
              onClick={onExitToTitle}
              title="Return to Portal"
              data-testid="camp-exit-title-btn"
            >
              Portal
            </button>
          )}
        </div>
      </header>

      {/* Tier 2: Connected Underline Workspace Tab Rail + Right-Anchored Embark Action */}
      <div className="camp-tab-rail" data-testid="camp-tab-rail">
        <div className="camp-tab-rail-inner">
          <nav
            className="camp-view-tabs"
            role="tablist"
            aria-label="Camp Hub views"
            data-testid="camp-view-switcher"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'camp'}
              className={`camp-view-tab font-ui ${activeTab === 'camp' ? 'active' : ''}`}
              onClick={() => setActiveTab('camp')}
              data-testid="camp-tab-camp"
            >
              Campfire
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pyramid'}
              className={`camp-view-tab font-ui ${activeTab === 'pyramid' ? 'active' : ''}`}
              onClick={() => setActiveTab('pyramid')}
              data-testid="camp-tab-pyramid"
            >
              <span>Living Pyramid</span>
              {!hasStagedBout && (
                <span
                  className="camp-tab-attention-dot"
                  aria-label="Select trial ground"
                  data-testid="camp-pyramid-attention-dot"
                />
              )}
            </button>
          </nav>

          {/* Right-Anchored Embark Control (with left slide-out/slide-in Recon hover cap on Campfire) */}
          <div className="camp-embark-wrap">
            {hasStagedBout && stagedClassName && (
              <div
                className={`camp-recon-trigger-wrap ${activeTab === 'camp' ? 'is-expanded' : 'is-collapsed'}`}
                data-testid="camp-recon-trigger-wrap"
                data-expanded={activeTab === 'camp' ? 'true' : 'false'}
              >
                <div className="camp-recon-cap-clip">
                  <button
                    type="button"
                    className="camp-recon-trigger-btn"
                    tabIndex={activeTab === 'camp' ? 0 : -1}
                    aria-hidden={activeTab !== 'camp'}
                    aria-label={`Preview staged contenders for ${stagedClassName}`}
                    title="Preview staged contenders"
                    data-testid="camp-recon-trigger-btn"
                  >
                    <svg
                      className="camp-recon-eye-icon"
                      viewBox="0 0 20 20"
                      width="15"
                      height="15"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M1.75 10s3-5.25 8.25-5.25S18.25 10 18.25 10s-3 5.25-8.25 5.25S1.75 10 1.75 10z" />
                      <circle cx="10" cy="10" r="2.4" />
                    </svg>
                  </button>
                </div>

                {activeTab === 'camp' && (
                  <div
                    className="camp-recon-popover"
                    role="region"
                    aria-label={`Staged Recon for ${stagedClassName}`}
                    data-testid="camp-recon-popover"
                  >
                    <div className="camp-recon-popover-header">
                      <div className="camp-recon-popover-title-group">
                        <span
                          className="camp-recon-popover-badge font-mono"
                          data-testid="camp-recon-star-rank"
                        >
                          Staged · {formatChallengeStarRankLabel(stagedChallengeRank)} · Round {campaign.stage}
                        </span>
                        <span className="camp-recon-popover-title font-display">
                          {stagedClassName}
                        </span>
                      </div>
                      <span className="camp-recon-popover-budget font-mono">
                        Budget: {stagedEnemyThreat || 30} pts
                      </span>
                    </div>

                    {stagedFaceOffRival && (
                      <div
                        className="camp-recon-faceoff-banner font-ui"
                        style={{
                          borderColor: `${stagedFaceOffRival.bannerColor.primaryHex}88`,
                          backgroundColor: `${stagedFaceOffRival.bannerColor.primaryHex}22`
                        }}
                        data-testid="camp-recon-faceoff-banner"
                      >
                        <span
                          className="ls-color-dot"
                          style={{ backgroundColor: stagedFaceOffRival.bannerColor.primaryHex }}
                        />
                        <span>
                          ⚔ Rival Face-Off vs. <strong>{stagedFaceOffRival.name}</strong>
                        </span>
                      </div>
                    )}

                    <div className="camp-recon-popover-sub font-ui">
                      {stagedFaceOffRival ? 'Rival Squad' : 'Contenders'} ({stagedEnemies.length})
                    </div>

                    <div className="camp-recon-popover-list">
                      {stagedEnemies.map(({ unit }) => {
                        const tokenSrc = resolveTokenAssetPath(unit);
                        return (
                          <div
                            key={unit.id}
                            className="camp-recon-popover-enemy"
                            data-testid={`header-recon-enemy-${unit.id}`}
                          >
                            <div className="camp-recon-popover-avatar-wrap">
                              {tokenSrc ? (
                                <img
                                  src={tokenSrc}
                                  alt={unit.name}
                                  className="camp-recon-popover-avatar pixel-art"
                                />
                              ) : (
                                <span className="camp-recon-popover-fallback">
                                  {unit.name.charAt(0)}
                                </span>
                              )}
                            </div>
                            <div className="camp-recon-popover-enemy-info">
                              <span className="camp-recon-popover-enemy-name font-ui">
                                {unit.name}
                              </span>
                              <span className="camp-recon-popover-enemy-class font-mono">
                                Lv {unit.progression.currentLevel} {getClassDisplayName(unit.loadout.activeClassId)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className={`camp-enter-bout-btn font-ui ${activeTab === 'camp' && hasStagedBout ? 'has-recon-cap' : ''}`}
              onClick={onDeploySquad}
              disabled={!canEnterBout}
              title={deployButtonTitle}
              data-testid="deploy-squad-btn"
            >
              <span>✦ ENTER BOUT</span>
              {stagedClassName && (
                <>
                  <span className="camp-enter-bout-sep" aria-hidden="true">·</span>
                  <span className="camp-enter-bout-target" data-testid="camp-enter-bout-target">
                    {stagedClassName}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Twin-View Workspace */}
      <main className={`camp-hub-content ${activeTab === 'pyramid' ? 'camp-hub-content--pyramid' : ''}`}>
        {activeTab === 'camp' ? (
          <div className="camp-campfire-view" data-testid="camp-campfire-view">
            <SpriteHintBanner
              hintId="nexus-intro"
              message="Welcome to The Nexus! Stage Wayfarers on the Dais, click any hero to view their Constellation, and open the Living Pyramid tab to pick your next Trial Ground."
              guideEntryId="quick-start"
              onOpenGuide={openGuide}
            />

            {/* Full-Width Living Campfire Hearth & Cosmic Sprite */}
            <NexusHearth
              roster={campaign.roster}
              activeSquadIds={campaign.activeSquadIds}
              hoveredHeroId={hoveredHeroId}
              paused={Boolean(inspectingHero || codexState.isOpen || isStandingsOpen)}
              onInspectHero={(unit) => setInspectingHeroId(unit.id)}
              onHoverHero={setHoveredHeroId}
            />

            {/* Full-Width Active Staging Dais */}
            <ActiveSquadDock
              activeSquad={activeSquad}
              stage={campaign.stage}
              deploymentBudget={deploymentBudget}
              onInspectHero={(unit) => setInspectingHeroId(unit.id)}
              onBenchHero={handleBenchHero}
              onSwapHero={handleToggleSwapHero}
              onHoverHero={setHoveredHeroId}
              swappingHeroId={swappingHeroId}
              hasFittingReserve={hasFittingReserve}
              onRecruitNovice={handleRecruitNovice}
              onOpenGuide={openGuide}
            />

            {/* Full-Width Reserve Barracks Tray */}
            <div className="camp-reserve-section">
              <ReserveBarracksTray
                reserveHeroes={reserveHeroes}
                onInspectHero={(unit) => setInspectingHeroId(unit.id)}
                onDeployHero={handleDeployHero}
                onSelectForSwap={handleSelectForSwap}
                onRecruitNovice={handleRecruitNovice}
                onCancelSwap={() => setSwappingHeroId(null)}
                canDeploy={true}
                swappingHeroName={swappingHeroName}
              />
            </div>
          </div>
        ) : (
          <LivingPyramidView
            campaign={campaign}
            onStageTriangle={handleStageTriangle}
            onOpenGuide={openGuide}
          />
        )}
      </main>

      {/* Deep Progression Drawer */}
      {inspectingHero && (
        <HeroProgressionDrawer
          hero={inspectingHero}
          campaign={campaign}
          onClose={() => setInspectingHeroId(null)}
          onUpdateCampaign={onUpdateCampaign}
          onOpenGuide={openGuide}
        />
      )}

      <AstralCodexModal
        isOpen={codexState.isOpen}
        onClose={closeCodex}
        initialShelf={codexState.shelf}
        initialEntryId={codexState.entryId}
      />

      {/* In-Place Territory League Standings Overlay (accessible from either tab without switching) */}
      {isStandingsOpen && (
        <div
          className="camp-standings-overlay"
          data-testid="camp-standings-overlay"
          onClick={() => setIsStandingsOpen(false)}
        >
          <div
            className="camp-standings-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Territory League Standings"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="camp-standings-dialog-header">
              <div className="camp-standings-dialog-title-group">
                <span className="camp-standings-dialog-kicker font-mono">
                  Territory League · Round {campaign.stage} · {formatConjunctionDecreeGoal(campaign.conjunctionDecree)}
                </span>
                <h2 className="camp-standings-dialog-title font-display">
                  Company Standings &amp; Head-to-Head
                </h2>
              </div>
              <button
                type="button"
                className="camp-standings-close-btn font-mono"
                onClick={() => setIsStandingsOpen(false)}
                aria-label="Close Territory League Standings"
                data-testid="camp-standings-close-btn"
              >
                ✕ Close
              </button>
            </header>
            <LeagueStandingsPanel
              standings={standings}
              h2hLedger={campaign.h2hLedger}
              round={campaign.stage}
              decreeGoalLabel={formatConjunctionDecreeGoal(campaign.conjunctionDecree)}
              hideStrip
            />
          </div>
        </div>
      )}
    </div>
  );
}
