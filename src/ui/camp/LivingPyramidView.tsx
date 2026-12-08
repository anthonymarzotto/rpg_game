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
  getTileStarRank
} from '../../core/campaign/pyramidBoard';
import { computeUnitThreat } from '../../core/campaign/threatBudget';
import { CLASSES_BY_ID } from '../../data/classes';
import { resolveTokenAssetPath } from '../combat/tokenAssets';
import { LivingPyramidSvg } from '../pyramid/LivingPyramidSvg';
import './LivingPyramidView.css';

export interface LivingPyramidViewProps {
  readonly campaign: CampaignState;
  readonly onStageTriangle: (triangleId: string) => void;
  readonly initialPinnedClassId?: string | null;
  readonly initialHoveredClassId?: string | null;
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

export function formatStageButtonLabel(rank: PyramidChallengeStarRank): string {
  switch (rank) {
    case 1:
      return '✦ Stage 1★ Trial Ground';
    case 2:
      return '✦ Stage 2★ Radiant Ground';
    case 3:
      return '✦ Stage 3★ Ascendant Ground';
  }
}

export function formatClaimOwnerLabel(ownerId: string): string {
  return ownerId === 'player' ? 'Your Company' : ownerId;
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
  initialPinnedClassId = null,
  initialHoveredClassId = null
}: LivingPyramidViewProps) {
  const [hoveredClassId, setHoveredClassId] = useState<string | null>(initialHoveredClassId);
  const [pinnedClassId, setPinnedClassId] = useState<string | null>(initialPinnedClassId);

  const { pyramidBoard, roster, currentEncounter, stage } = campaign;
  const stagedTriangleId = pyramidBoard.stagedTriangleId;

  const companyUnlockedIds = useMemo(
    () => getCompanyUnlockedClasses(roster),
    [roster]
  );

  const reachableIds = useMemo(
    () => new Set(getReachableTriangles(pyramidBoard, companyUnlockedIds)),
    [pyramidBoard, companyUnlockedIds]
  );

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

  const prerequisiteNeighborNames = useMemo(() => {
    if (!inspectedClassId || isInspectedReachable || isInspectedLocked) {
      return [];
    }
    return getPyramidNeighbors(inspectedClassId)
      .map((id) => CLASSES_BY_ID[id]?.name ?? id);
  }, [inspectedClassId, isInspectedReachable, isInspectedLocked]);

  const stagedClass = stagedTriangleId ? CLASSES_BY_ID[stagedTriangleId] : undefined;
  const stagedTile = stagedTriangleId
    ? pyramidBoard.tiles[stagedTriangleId] ?? { claims: [] }
    : null;
  const stagedChallengeRank: PyramidChallengeStarRank =
    currentEncounter?.pyramidContext?.starRank ??
    (stagedTile ? getNextChallengeStarRank(stagedTile) : null) ??
    1;
  const enemyUnits = useMemo(() => {
    if (!stagedTriangleId || !currentEncounter) return [];
    return currentEncounter.units.filter((u) => u.unit.faction === 'ENEMY');
  }, [stagedTriangleId, currentEncounter]);

  const estimatedEnemyThreat = useMemo(
    () => enemyUnits.reduce((sum, u) => sum + computeUnitThreat(u.unit), 0),
    [enemyUnits]
  );

  return (
    <div className="living-pyramid-view" data-testid="living-pyramid-view">
      {/* Primary Board Column */}
      <section className="lp-board-column">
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
          </div>
          <div className="lp-legend font-ui" aria-label="Pyramid legend">
            <span className="lp-legend-item">
              <span className="lp-swatch lp-swatch--open" />
              Open
            </span>
            <span className="lp-legend-item">
              <span className="lp-swatch lp-swatch--unlocked" />
              Unlocked
            </span>
            <span className="lp-legend-item">
              <span className="lp-swatch lp-swatch--kindled" />
              1★–2★
            </span>
            <span className="lp-legend-item">
              <span className="lp-swatch lp-swatch--locked" />
              3★ Locked
            </span>
            <span className="lp-legend-item">
              <span className="lp-swatch lp-swatch--staged" />
              Staged
            </span>
          </div>
        </div>

        <div className="lp-svg-stage">
          <LivingPyramidSvg
            board={pyramidBoard}
            companyUnlockedIds={companyUnlockedIds}
            reachableIds={reachableIds}
            hoveredClassId={hoveredClassId}
            pinnedClassId={pinnedClassId}
            onHoverTile={setHoveredClassId}
            onPinTile={handlePinTile}
          />
        </div>
      </section>

      {/* Right Sidebar: Node Inspector + Staged Recon */}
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
                          {formatClaimOwnerLabel(claim.ownerId)}
                        </span>
                        <span className="lp-claim-round font-mono">
                          Trial {claim.round}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Reachability & Stage Action */}
              <div className="lp-action-block">
                {isInspectedLocked ? (
                  <div className="lp-reach-note lp-reach-note--locked font-ui" data-testid="lp-inspector-locked">
                    Ascendant Sanctuary — permanently locked
                  </div>
                ) : isInspectedReachable && inspectedNextRank ? (
                  <div className="lp-stage-stack">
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

                    {isInspectedStaged ? (
                      <button
                        type="button"
                        className="lp-stage-btn lp-stage-btn--staged font-ui"
                        disabled
                        data-testid="stage-trial-ground-btn"
                      >
                        ✓ Staged ({inspectedNextRank}★) for Trial {stage}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="lp-stage-btn font-ui"
                        onClick={() => onStageTriangle(inspectedClassId)}
                        data-testid="stage-trial-ground-btn"
                      >
                        {formatStageButtonLabel(inspectedNextRank)}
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

        {/* Staged Recon Card (rendered only when a ground is staged) */}
        {stagedTriangleId && currentEncounter && (
          <section className="lp-recon-card" data-testid="lp-staged-recon">
            <header className="lp-recon-header">
              <div className="lp-recon-title-group">
                <span className="lp-recon-badge font-mono" data-testid="lp-recon-star-rank">
                  Staged · {formatChallengeStarRankLabel(stagedChallengeRank)} · Trial {stage}
                </span>
                <h3 className="lp-recon-title font-display" data-testid="lp-recon-ground-name">
                  {stagedClass?.name ?? stagedTriangleId}
                </h3>
              </div>
              <span className="lp-recon-budget-pill font-mono" data-testid="lp-recon-budget">
                Budget: {estimatedEnemyThreat || 30} pts
              </span>
            </header>

            <div className="lp-recon-subheader font-ui">
              <span>Contenders ({enemyUnits.length})</span>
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
                        Lv {unit.progression.currentLevel} {unit.loadout.activeClassId}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}
