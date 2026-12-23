import { useState, useMemo, useCallback } from 'react';
import { CampaignState } from '../../core/campaign/types';
import {
  PyramidChallengeStarRank,
  PyramidStarRank,
  getCompanyUnlockedClasses,
  getNextChallengeStarRank,
  getPyramidBoardStats,
  getPyramidNeighbors,
  getReachableTriangles,
  getTileOwner,
  getTileStarRank,
  getTriangleRivalIntentIds
} from '../../core/campaign/pyramidBoard';
import { RivalCompany } from '../../core/campaign/rivalCompany';
import { computeCampaignStandings } from '../../core/campaign/leagueScoring';
import { formatConjunctionDecreeGoal } from '../../core/campaign/conjunction';
import { computeSquadThreat, computeUnitThreat } from '../../core/campaign/threatBudget';
import { CLASSES_BY_ID } from '../../data/classes';
import { resolveTokenAssetPath } from '../combat/tokenAssets';
import { getClassDisplayName } from '../common/classDisplay';
import {
  LivingPyramidSvg,
  PLAYER_LIGHT_HEX,
  PLAYER_PRIMARY_HEX,
  PyramidLens
} from '../pyramid/LivingPyramidSvg';
import { LeagueStandingsPanel } from './LeagueStandingsPanel';
import { SpriteHintBanner } from '../common/SpriteHintBanner';
import './LivingPyramidView.css';

export interface LivingPyramidViewProps {
  readonly campaign: CampaignState;
  readonly onStageTriangle: (triangleId: string) => void;
  readonly onOpenGuide?: (entryId: string) => void;
  readonly initialPinnedClassId?: string | null;
  readonly initialHoveredClassId?: string | null;
  readonly initialLens?: PyramidLens;
}

export function formatStarRankLabel(rank: PyramidStarRank): string {
  switch (rank) {
    case 0:
      return '0★ Dormant';
    case 1:
      return '1★ Kindled';
    case 2:
      return '2★ Radiant';
    case 3:
      return '3★ Ascendant Sanctuary';
  }
}

export function formatChallengeStarRankLabel(rank: PyramidChallengeStarRank): string {
  switch (rank) {
    case 1:
      return '1★ Kindled';
    case 2:
      return '2★ Radiant';
    case 3:
      return '3★ Ascendant';
  }
}

export function formatChallengeEscalationNote(rank: PyramidChallengeStarRank): string {
  switch (rank) {
    case 1:
      return 'Standard stage threat';
    case 2:
      return '+15% Enemy Threat';
    case 3:
      return '+30% Enemy Threat · Locks Sanctuary';
  }
}

export function formatStageButtonLabel(
  rank: PyramidChallengeStarRank,
  isFaceOff = false
): string {
  if (isFaceOff) {
    return `⚔ Stage ${rank}★ Rival Face-Off`;
  }
  switch (rank) {
    case 1:
      return '✦ Stage 1★ Trial Ground';
    case 2:
      return '✦ Stage 2★ Radiant Ground';
    case 3:
      return '✦ Stage 3★ Ascendant Ground';
  }
}

export function formatClaimOwnerLabel(
  ownerId: string,
  rivalCompanies?: readonly RivalCompany[]
): string {
  if (ownerId === 'player') {
    return 'Your Company';
  }
  const rival = rivalCompanies?.find((r) => r.id === ownerId);
  return rival ? rival.name : ownerId;
}

export function resolveInspectedClassId(
  hoveredClassId: string | null,
  pinnedClassId: string | null,
  stagedTriangleId: string | null
): string | null {
  return hoveredClassId ?? pinnedClassId ?? stagedTriangleId;
}

export function LivingPyramidView({
  campaign,
  onStageTriangle,
  onOpenGuide,
  initialPinnedClassId = null,
  initialHoveredClassId = null,
  initialLens = 'territory'
}: LivingPyramidViewProps) {
  const [hoveredClassId, setHoveredClassId] = useState<string | null>(initialHoveredClassId);
  const [pinnedClassId, setPinnedClassId] = useState<string | null>(initialPinnedClassId);
  const [activeLens, setActiveLens] = useState<PyramidLens>(initialLens);

  const { pyramidBoard, roster, currentEncounter, stage, rivalCompanies } = campaign;
  const stagedTriangleId = pyramidBoard.stagedTriangleId;

  const rivalsById = useMemo(
    () => new Map(rivalCompanies.map((rival) => [rival.id, rival])),
    [rivalCompanies]
  );

  const standings = useMemo(() => computeCampaignStandings(campaign), [campaign]);

  const handleSelectStandingsCompany = useCallback((companyId: string) => {
    if (companyId === 'player') {
      setActiveLens((prev) => (prev === 'my-reach' ? 'territory' : 'my-reach'));
    } else {
      setActiveLens(companyId);
    }
  }, []);

  const companyUnlockedIds = useMemo(
    () => getCompanyUnlockedClasses(roster),
    [roster]
  );

  const reachableIds = useMemo(
    () => new Set(getReachableTriangles(pyramidBoard, companyUnlockedIds)),
    [pyramidBoard, companyUnlockedIds]
  );

  const activeRival = useMemo(() => {
    if (activeLens === 'territory' || activeLens === 'my-reach') {
      return null;
    }
    return rivalsById.get(activeLens) ?? null;
  }, [activeLens, rivalsById]);

  const activeRivalUnlockedIds = useMemo(
    () => (activeRival ? getCompanyUnlockedClasses(activeRival.roster) : undefined),
    [activeRival]
  );

  const activeRivalReachableIds = useMemo(
    () =>
      activeRival && activeRivalUnlockedIds
        ? new Set(getReachableTriangles(pyramidBoard, activeRivalUnlockedIds, activeRival.id))
        : undefined,
    [activeRival, activeRivalUnlockedIds, pyramidBoard]
  );

  const activeRivalClaimedCount = useMemo(() => {
    if (!activeRival) return 0;
    let count = 0;
    for (const tile of Object.values(pyramidBoard.tiles)) {
      if (getTileOwner(tile) === activeRival.id) {
        count += 1;
      }
    }
    return count;
  }, [activeRival, pyramidBoard.tiles]);

  const activeRivalTargetId = useMemo(() => {
    if (!activeRival) return null;
    const intent = pyramidBoard.rivalIntents.find((i) => i.rivalId === activeRival.id);
    return intent?.triangleId ?? null;
  }, [activeRival, pyramidBoard.rivalIntents]);

  const activeRivalSquad = useMemo(() => {
    if (!activeRival) return [];
    const squadSet = new Set(activeRival.activeSquadIds);
    return activeRival.roster.filter((u) => squadSet.has(u.id));
  }, [activeRival]);

  const activeRivalReserves = useMemo(() => {
    if (!activeRival) return [];
    const squadSet = new Set(activeRival.activeSquadIds);
    return activeRival.roster.filter((u) => !squadSet.has(u.id));
  }, [activeRival]);

  const boardStats = useMemo(
    () => getPyramidBoardStats(pyramidBoard),
    [pyramidBoard]
  );
  const isAllSanctuariesLocked = boardStats.lockedCount >= boardStats.totalTiles;

  const handlePinTile = useCallback((classId: string) => {
    setPinnedClassId(classId);
  }, []);

  const inspectedClassId = resolveInspectedClassId(
    hoveredClassId,
    pinnedClassId,
    stagedTriangleId
  );
  const inspectedClass = inspectedClassId ? CLASSES_BY_ID[inspectedClassId] : undefined;
  const inspectedTile = inspectedClassId
    ? pyramidBoard.tiles[inspectedClassId] ?? { claims: [] }
    : undefined;
  const inspectedStarRank: PyramidStarRank = inspectedTile
    ? getTileStarRank(inspectedTile)
    : 0;
  const inspectedNextRank: PyramidChallengeStarRank | null = inspectedTile
    ? getNextChallengeStarRank(inspectedTile)
    : null;
  const isInspectedLocked = inspectedStarRank >= 3;
  const isInspectedReachable = inspectedClassId ? reachableIds.has(inspectedClassId) : false;
  const isInspectedStaged = inspectedClassId !== null && stagedTriangleId === inspectedClassId;
  const isInspectedUnlocked = inspectedClassId
    ? companyUnlockedIds.has(inspectedClassId)
    : false;

  const inspectedIntentRivals = useMemo(() => {
    if (!inspectedClassId) return [];
    return getTriangleRivalIntentIds(pyramidBoard, inspectedClassId)
      .map((id) => rivalsById.get(id))
      .filter((r): r is RivalCompany => Boolean(r));
  }, [inspectedClassId, pyramidBoard, rivalsById]);

  const isInspectedRivalLocked = inspectedIntentRivals.length >= 2;
  const inspectedFaceOffRival =
    inspectedIntentRivals.length === 1 ? inspectedIntentRivals[0] : null;

  const prerequisiteNeighborNames = useMemo(() => {
    if (!inspectedClassId || isInspectedReachable || isInspectedLocked) {
      return [];
    }
    return getPyramidNeighbors(inspectedClassId).map(
      (id) => CLASSES_BY_ID[id]?.name ?? id
    );
  }, [inspectedClassId, isInspectedReachable, isInspectedLocked]);

  const stagedClass = stagedTriangleId ? CLASSES_BY_ID[stagedTriangleId] : undefined;
  const stagedTile = stagedTriangleId
    ? pyramidBoard.tiles[stagedTriangleId] ?? { claims: [] }
    : null;
  const stagedChallengeRank: PyramidChallengeStarRank =
    currentEncounter?.pyramidContext?.starRank ??
    (stagedTile ? getNextChallengeStarRank(stagedTile) : null) ??
    1;
  const stagedIntentRival = useMemo(() => {
    const contextRivalId = currentEncounter?.pyramidContext?.rivalCompanyId;
    if (contextRivalId) {
      return rivalsById.get(contextRivalId) ?? null;
    }
    if (!stagedTriangleId) return null;
    const ids = getTriangleRivalIntentIds(pyramidBoard, stagedTriangleId);
    if (ids.length !== 1) return null;
    return rivalsById.get(ids[0]) ?? null;
  }, [currentEncounter, stagedTriangleId, pyramidBoard, rivalsById]);

  const enemyUnits = useMemo(() => {
    if (!stagedTriangleId || !currentEncounter) return [];
    return currentEncounter.units.filter((u) => u.unit.faction === 'ENEMY');
  }, [stagedTriangleId, currentEncounter]);

  const estimatedEnemyThreat = useMemo(
    () => enemyUnits.reduce((sum, u) => sum + computeUnitThreat(u.unit), 0),
    [enemyUnits]
  );

  const activeRivalTargetRivalCount = activeRivalTargetId
    ? getTriangleRivalIntentIds(pyramidBoard, activeRivalTargetId).length
    : 0;

  return (
    <div className="living-pyramid-view" data-testid="living-pyramid-view">
      {/* Primary Board Column */}
      <section className="lp-board-column">
        {onOpenGuide && (
          <SpriteHintBanner
            hintId="pyramid-intro"
            message="Pick a glowing Trial Ground to challenge for League Points toward the Conjunction Decree — watch for Rival Intent Banners to spot head-to-head Face-Offs!"
            guideEntryId="living-pyramid-and-conjunction"
            onOpenGuide={onOpenGuide}
          />
        )}
        <div className="lp-board-summary-bar font-mono" data-testid="lp-board-summary">
          <div className="lp-summary-metrics">
            <span className="lp-metric-pill lp-metric-kindled" data-testid="lp-kindled-count">
              ★ Kindled: {boardStats.kindledCount} / {boardStats.totalTiles}
            </span>
            <span className="lp-metric-pill lp-metric-locked" data-testid="lp-locked-count">
              ✦ Locked: {boardStats.lockedCount} / {boardStats.totalTiles}
            </span>
            <span className="lp-metric-pill lp-metric-open" data-testid="lp-open-count">
              ◇ Open Reach: {reachableIds.size}
            </span>
            {isAllSanctuariesLocked && (
              <span className="lp-metric-pill lp-metric-complete" data-testid="lp-all-locked-badge">
                ✦ All 100 Sanctuaries Locked
              </span>
            )}
            {onOpenGuide && (
              <button
                type="button"
                className="lp-help-btn font-mono"
                onClick={() => onOpenGuide('living-pyramid-and-conjunction')}
                aria-label="Open Living Pyramid & Conjunction guide"
                title="How the Living Pyramid & Conjunction League work"
                data-testid="lp-help-btn"
              >
                ?
              </button>
            )}
          </div>
          {(() => {
            const isTerritoryLegend =
              activeLens === 'territory' || (activeLens !== 'my-reach' && !activeRival);
            return (
              <div
                className="lp-legend font-ui"
                aria-label="Pyramid legend"
                data-testid="lp-legend"
                data-legend-mode={isTerritoryLegend ? 'territory' : 'company'}
              >
                {isTerritoryLegend ? (
                  <>
                    <span className="lp-legend-item">
                      <span className="lp-swatch lp-swatch--territory-open" />
                      0★ Open
                    </span>
                    <span className="lp-legend-item">
                      <span className="lp-swatch lp-swatch--claimed" />
                      1★–2★ Claimed
                    </span>
                    <span className="lp-legend-item">
                      <span className="lp-swatch lp-swatch--locked" />
                      3★ Locked
                    </span>
                    <span className="lp-legend-item">
                      <span className="lp-swatch lp-swatch--staged" />
                      Staged
                    </span>
                    <span className="lp-legend-item">
                      <span className="lp-swatch lp-swatch--rival-bout">⚔</span>
                      Rival Bout
                    </span>
                  </>
                ) : (
                  (() => {
                    const lensPrimary = activeRival
                      ? activeRival.bannerColor.primaryHex
                      : PLAYER_PRIMARY_HEX;
                    const lensLight = activeRival
                      ? activeRival.bannerColor.lightHex
                      : PLAYER_LIGHT_HEX;
                    return (
                      <>
                        <span className="lp-legend-item">
                          <span
                            className="lp-swatch lp-swatch--company-owned"
                            style={{
                              backgroundColor: lensPrimary,
                              borderColor: lensLight
                            }}
                          />
                          Owned
                        </span>
                        <span className="lp-legend-item">
                          <span
                            className="lp-swatch lp-swatch--company-open"
                            style={{
                              backgroundColor: `${lensPrimary}3d`,
                              borderColor: lensLight
                            }}
                          />
                          Open Reach
                        </span>
                        <span className="lp-legend-item">
                          <span
                            className="lp-swatch lp-swatch--company-unlocked"
                            style={{
                              backgroundColor: `${lensPrimary}24`,
                              borderColor: lensLight
                            }}
                          />
                          Unlocked
                        </span>
                        <span className="lp-legend-item">
                          <span className="lp-swatch lp-swatch--holder-star">★</span>
                          Holder ★
                        </span>
                        {activeRival ? (
                          <span className="lp-legend-item">
                            <span
                              className="lp-swatch lp-swatch--rival-intent"
                              style={{
                                backgroundColor: `${lensPrimary}45`,
                                borderColor: lensLight,
                                color: lensLight
                              }}
                            >
                              ⚑
                            </span>
                            Intent
                          </span>
                        ) : (
                          <span className="lp-legend-item">
                            <span className="lp-swatch lp-swatch--staged" />
                            Staged
                          </span>
                        )}
                      </>
                    );
                  })()
                )}
              </div>
            );
          })()}
        </div>

        {/* Embedded 1-Line Territory League Standings Strip (Floating Overlay Dropdown) */}
        <LeagueStandingsPanel
          standings={standings}
          h2hLedger={campaign.h2hLedger}
          round={stage}
          decreeGoalLabel={formatConjunctionDecreeGoal(campaign.conjunctionDecree)}
          expandMode="overlay"
          selectedCompanyId={activeLens === 'my-reach' ? 'player' : activeRival?.id ?? null}
          onSelectCompany={handleSelectStandingsCompany}
        />

        {/* Compact 5-Mode Pyramid Lens Toggle */}
        <div
          className="lp-lens-bar font-ui"
          role="group"
          aria-label="Pyramid lens toggle"
          data-testid="lp-lens-toggle"
        >
          <span className="lp-lens-label font-mono">Lens</span>
          <div className="lp-lens-pills">
            <button
              type="button"
              className={`lp-lens-btn ${activeLens === 'territory' ? 'lp-lens-btn--active' : ''}`}
              aria-pressed={activeLens === 'territory'}
              onClick={() => setActiveLens('territory')}
              data-testid="lp-lens-territory"
            >
              Territory
            </button>
            <button
              type="button"
              className={`lp-lens-btn ${activeLens === 'my-reach' ? 'lp-lens-btn--active' : ''}`}
              aria-pressed={activeLens === 'my-reach'}
              onClick={() => setActiveLens('my-reach')}
              data-testid="lp-lens-my-reach"
            >
              My Reach
            </button>
            {rivalCompanies.map((rival) => {
              const isSelected = activeLens === rival.id;
              return (
                <button
                  key={rival.id}
                  type="button"
                  className={`lp-lens-btn lp-lens-btn--rival ${isSelected ? 'lp-lens-btn--active' : ''}`}
                  aria-pressed={isSelected}
                  style={
                    isSelected
                      ? {
                          borderColor: rival.bannerColor.lightHex,
                          backgroundColor: `${rival.bannerColor.primaryHex}33`,
                          color: '#f8fafc'
                        }
                      : undefined
                  }
                  onClick={() => setActiveLens(rival.id)}
                  data-testid={`lp-lens-${rival.id}`}
                >
                  <span
                    className="lp-lens-dot"
                    style={{ backgroundColor: rival.bannerColor.primaryHex }}
                  />
                  {rival.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lp-svg-stage">
          <LivingPyramidSvg
            board={pyramidBoard}
            companyUnlockedIds={companyUnlockedIds}
            reachableIds={reachableIds}
            rivalCompanies={rivalCompanies}
            activeLens={activeLens}
            activeRivalUnlockedIds={activeRivalUnlockedIds}
            activeRivalReachableIds={activeRivalReachableIds}
            hoveredClassId={hoveredClassId}
            pinnedClassId={pinnedClassId}
            onHoverTile={setHoveredClassId}
            onPinTile={handlePinTile}
          />
        </div>
      </section>

      {/* Right Sidebar: Node Inspector + (Rival Scouting Card OR Staged Recon) */}
      <aside className="lp-sidebar">
        <section className="lp-inspector-card" data-testid="lp-node-inspector">
          {inspectedClass && inspectedClassId ? (
            <>
              <header className="lp-inspector-header">
                <div className="lp-inspector-title-group">
                  <span className="lp-tier-badge font-mono">
                    Tier {inspectedClass.totalPoints}
                  </span>
                  {isInspectedUnlocked && (
                    <span className="lp-unlocked-badge font-mono">
                      ✦ Unlocked
                    </span>
                  )}
                </div>
                <h2 className="lp-inspector-name font-display" data-testid="lp-inspector-class-name">
                  {inspectedClass.name}
                </h2>
              </header>

              {/* Discipline Recipe */}
              <div className="lp-recipe-row font-mono" data-testid="lp-inspector-recipe">
                <span className="lp-recipe-chip lp-recipe-force">
                  Force {inspectedClass.requirements.fighter}
                </span>
                <span className="lp-recipe-chip lp-recipe-finesse">
                  Finesse {inspectedClass.requirements.rogue}
                </span>
                <span className="lp-recipe-chip lp-recipe-focus">
                  Focus {inspectedClass.requirements.mage}
                </span>
              </div>

              {/* Star Rank & Claim History */}
              <div className="lp-status-block">
                <div className="lp-status-row">
                  <span className="lp-status-label font-ui">Star Rank</span>
                  <span
                    className={`lp-star-rank-pill lp-star-rank--${inspectedStarRank} font-mono`}
                    data-testid="lp-inspector-star-rank"
                  >
                    {formatStarRankLabel(inspectedStarRank)}
                  </span>
                </div>
                {inspectedTile && inspectedTile.claims.length > 0 && (
                  <ul
                    className="lp-claim-history font-ui"
                    data-testid="lp-inspector-claim-history"
                  >
                    {inspectedTile.claims.map((claim) => (
                      <li
                        key={`${claim.starRank}-${claim.round}-${claim.ownerId}`}
                        className="lp-claim-row"
                        data-testid={`lp-claim-row-${claim.starRank}`}
                      >
                        <span className="lp-claim-stars font-mono">
                          {'★'.repeat(claim.starRank)}
                        </span>
                        <span className="lp-claim-owner">
                          {formatClaimOwnerLabel(claim.ownerId, rivalCompanies)}
                        </span>
                        <span className="lp-claim-round font-mono">
                          Round {claim.round}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Single-Rival Intent Indicator */}
              {inspectedIntentRivals.length === 1 && (
                <div
                  className="lp-intent-notice font-ui"
                  data-testid="lp-inspector-rival-intent"
                >
                  <span className="lp-intent-notice-label">Rival Intent</span>
                  <button
                    type="button"
                    className="lp-intent-chip"
                    style={{
                      borderColor: inspectedIntentRivals[0].bannerColor.primaryHex,
                      backgroundColor: `${inspectedIntentRivals[0].bannerColor.primaryHex}24`
                    }}
                    onClick={() => setActiveLens(inspectedIntentRivals[0].id)}
                    data-testid={`lp-intent-jump-${inspectedIntentRivals[0].id}`}
                  >
                    <span
                      className="lp-lens-dot"
                      style={{ backgroundColor: inspectedIntentRivals[0].bannerColor.primaryHex }}
                    />
                    <span>{inspectedIntentRivals[0].name}</span>
                  </button>
                </div>
              )}

              {/* Reachability, Rival Lockout & Stage Action */}
              <div className="lp-action-block">
                {isInspectedLocked ? (
                  <div className="lp-reach-note lp-reach-note--locked font-ui" data-testid="lp-inspector-locked">
                    Ascendant Sanctuary — permanently locked
                  </div>
                ) : isInspectedRivalLocked ? (
                  <div
                    className="lp-reach-note lp-reach-note--rival-locked font-ui"
                    data-testid="lp-inspector-rival-lockout"
                  >
                    <span className="lp-rival-lockout-heading">
                      ⚔ Rival Bout: {inspectedIntentRivals[0].name} vs. {inspectedIntentRivals[1].name}
                    </span>
                    <span className="lp-rival-lockout-sub">
                      Locked for this round while rival companies contend.
                    </span>
                  </div>
                ) : isInspectedReachable && inspectedNextRank ? (
                  <div className="lp-stage-stack">
                    {inspectedFaceOffRival ? (
                      <div
                        className="lp-next-challenge lp-next-challenge--faceoff font-ui"
                        style={{
                          borderColor: `${inspectedFaceOffRival.bannerColor.primaryHex}99`,
                          backgroundColor: `${inspectedFaceOffRival.bannerColor.primaryHex}1c`
                        }}
                        data-testid="lp-inspector-next-challenge"
                      >
                        <div className="lp-next-challenge-header">
                          <span className="lp-next-challenge-label">⚔ Rival Face-Off</span>
                          <span className="lp-next-challenge-rank font-mono">
                            {formatChallengeStarRankLabel(inspectedNextRank)}
                          </span>
                        </div>
                        <span
                          className="lp-next-challenge-note font-mono"
                          data-testid="lp-inspector-faceoff-stakes"
                        >
                          Equal-cap vs. {inspectedFaceOffRival.name} · Winner claims +{inspectedNextRank} LP &amp; H2H
                          {inspectedNextRank === 3 ? ' · Locks Sanctuary' : ''}
                        </span>
                      </div>
                    ) : (
                      <div
                        className={`lp-next-challenge lp-next-challenge--${inspectedNextRank} font-ui`}
                        data-testid="lp-inspector-next-challenge"
                      >
                        <div className="lp-next-challenge-header">
                          <span className="lp-next-challenge-label">Next Challenge</span>
                          <span className="lp-next-challenge-rank font-mono">
                            {formatChallengeStarRankLabel(inspectedNextRank)}
                          </span>
                        </div>
                        <span className="lp-next-challenge-note font-mono">
                          {formatChallengeEscalationNote(inspectedNextRank)}
                        </span>
                      </div>
                    )}

                    {isInspectedStaged ? (
                      <button
                        type="button"
                        className="lp-stage-btn lp-stage-btn--staged font-ui"
                        disabled
                        data-testid="stage-trial-ground-btn"
                      >
                        ✓ Staged ({inspectedNextRank}★{inspectedFaceOffRival ? ' Face-Off' : ''}) for Round {stage}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={`lp-stage-btn font-ui ${inspectedFaceOffRival ? 'lp-stage-btn--faceoff' : ''}`}
                        onClick={() => onStageTriangle(inspectedClassId)}
                        data-testid="stage-trial-ground-btn"
                      >
                        {formatStageButtonLabel(inspectedNextRank, Boolean(inspectedFaceOffRival))}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="lp-reach-note lp-reach-note--beyond font-ui" data-testid="lp-inspector-beyond-reach">
                    <span className="lp-reach-heading">Beyond Reach</span>
                    {prerequisiteNeighborNames.length > 0 && (
                      <span className="lp-reach-prereqs">
                        Unlock or claim adjacent: {prerequisiteNeighborNames.join(', ')}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="lp-inspector-empty font-ui" data-testid="lp-inspector-empty">
              Select a constellation
            </div>
          )}
        </section>

        {/* Lower Sidebar Slot: Mutually Exclusive Rival Scouting Card OR Staged Recon */}
        {activeRival ? (
          <section
            className="lp-scouting-card"
            style={{ borderTopColor: activeRival.bannerColor.primaryHex }}
            data-testid="lp-rival-scouting-card"
          >
            <header className="lp-scouting-header">
              <div className="lp-scouting-title-row">
                <span
                  className="lp-scouting-banner-pill font-mono"
                  style={{
                    backgroundColor: `${activeRival.bannerColor.primaryHex}30`,
                    borderColor: activeRival.bannerColor.primaryHex,
                    color: activeRival.bannerColor.lightHex
                  }}
                >
                  {activeRival.bannerColor.label} Banner
                </span>
                <span className="lp-scouting-stats font-mono">
                  ★ {activeRivalClaimedCount} · ✦ {activeRivalUnlockedIds?.size ?? 0} · ◇ {activeRivalReachableIds?.size ?? 0}
                </span>
              </div>
              <h3 className="lp-scouting-name font-display" data-testid="lp-scouting-company-name">
                {activeRival.name}
              </h3>
            </header>

            <div className="lp-scouting-target-row font-ui" data-testid="lp-scouting-target">
              <span className="lp-status-label">Round Intent</span>
              {activeRivalTargetId ? (
                <button
                  type="button"
                  className="lp-scouting-target-btn font-mono"
                  onClick={() => handlePinTile(activeRivalTargetId)}
                  data-testid="lp-scouting-target-btn"
                >
                  {activeRivalTargetRivalCount >= 2 ? '⚔ ' : '⚑ '}
                  {CLASSES_BY_ID[activeRivalTargetId]?.name ?? activeRivalTargetId}
                </button>
              ) : (
                <span className="lp-scouting-target-none font-mono">None</span>
              )}
            </div>

            <div className="lp-recon-subheader font-ui">
              <span>Active Squad ({activeRivalSquad.length})</span>
              <span className="font-mono">{computeSquadThreat(activeRivalSquad)} pts</span>
            </div>

            <div className="lp-enemy-list" data-testid="lp-scouting-active-squad">
              {activeRivalSquad.map((unit) => {
                const tokenSrc = resolveTokenAssetPath(unit);
                return (
                  <div
                    key={unit.id}
                    className="lp-enemy-card"
                    data-testid={`rival-unit-${unit.id}`}
                  >
                    <div
                      className="lp-enemy-avatar-wrap"
                      style={{ borderColor: `${activeRival.bannerColor.primaryHex}66` }}
                    >
                      {tokenSrc ? (
                        <img
                          src={tokenSrc}
                          alt={unit.name}
                          className="lp-enemy-avatar pixel-art"
                        />
                      ) : (
                        <span className="lp-enemy-fallback">{unit.name.charAt(0)}</span>
                      )}
                    </div>
                    <div className="lp-enemy-info">
                      <div className="lp-enemy-name font-ui">{unit.name}</div>
                      <div className="lp-enemy-class font-mono">
                        Lv {unit.progression.currentLevel} {getClassDisplayName(unit.loadout.activeClassId)}
                      </div>
                    </div>
                    <span className="lp-scouting-unit-threat font-mono">
                      {computeUnitThreat(unit)} pts
                    </span>
                  </div>
                );
              })}
            </div>

            {activeRivalReserves.length > 0 && (
              <>
                <div className="lp-recon-subheader font-ui">
                  <span>Reserves ({activeRivalReserves.length})</span>
                </div>
                <div className="lp-scouting-reserves" data-testid="lp-scouting-reserves">
                  {activeRivalReserves.map((unit) => (
                    <div key={unit.id} className="lp-reserve-row font-mono" data-testid={`rival-reserve-${unit.id}`}>
                      <span className="lp-reserve-name font-ui">{unit.name}</span>
                      <span className="lp-reserve-meta">
                        Lv {unit.progression.currentLevel} {getClassDisplayName(unit.loadout.activeClassId)} · {computeUnitThreat(unit)} pts
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        ) : (
          stagedTriangleId &&
          currentEncounter && (
            <section className="lp-recon-card" data-testid="lp-staged-recon">
              <header className="lp-recon-header">
                <div className="lp-recon-title-group">
                  <span className="lp-recon-badge font-mono" data-testid="lp-recon-star-rank">
                    Staged · {formatChallengeStarRankLabel(stagedChallengeRank)} · Round {stage}
                  </span>
                  <h3 className="lp-recon-title font-display" data-testid="lp-recon-ground-name">
                    {stagedClass?.name ?? stagedTriangleId}
                  </h3>
                </div>
                <span className="lp-recon-budget-pill font-mono" data-testid="lp-recon-budget">
                  Budget: {estimatedEnemyThreat || 30} pts
                </span>
              </header>

              {stagedIntentRival && (
                <div
                  className="lp-recon-intent-note lp-recon-faceoff-banner font-ui"
                  style={{
                    borderColor: `${stagedIntentRival.bannerColor.primaryHex}88`,
                    backgroundColor: `${stagedIntentRival.bannerColor.primaryHex}20`
                  }}
                  data-testid="lp-recon-rival-intent-note"
                >
                  <span
                    className="lp-lens-dot"
                    style={{ backgroundColor: stagedIntentRival.bannerColor.primaryHex }}
                  />
                  <span>
                    ⚔ Rival Face-Off vs. <strong>{stagedIntentRival.name}</strong> · Equal-cap (+{stagedChallengeRank} LP &amp; H2H)
                  </span>
                </div>
              )}

              <div className="lp-recon-subheader font-ui">
                <span>
                  {stagedIntentRival ? 'Rival Squad' : 'Contenders'} ({enemyUnits.length})
                </span>
              </div>

              <div className="lp-enemy-list">
                {enemyUnits.map(({ unit }) => {
                  const tokenSrc = resolveTokenAssetPath(unit);
                  return (
                    <div
                      key={unit.id}
                      className="lp-enemy-card"
                      data-testid={`enemy-intel-${unit.id}`}
                    >
                      <div className="lp-enemy-avatar-wrap">
                        {tokenSrc ? (
                          <img
                            src={tokenSrc}
                            alt={unit.name}
                            className="lp-enemy-avatar pixel-art"
                          />
                        ) : (
                          <span className="lp-enemy-fallback">{unit.name.charAt(0)}</span>
                        )}
                      </div>
                      <div className="lp-enemy-info">
                        <div className="lp-enemy-name font-ui">{unit.name}</div>
                        <div className="lp-enemy-class font-mono">
                          Lv {unit.progression.currentLevel} {getClassDisplayName(unit.loadout.activeClassId)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )
        )}
      </aside>
    </div>
  );
}
