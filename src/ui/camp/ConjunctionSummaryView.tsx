import { useEffect, useMemo, useState } from 'react';
import { CampaignState } from '../../core/campaign/types';
import {
  computeCampaignStandings,
  getFirstPlaceLotContenders
} from '../../core/campaign/leagueScoring';
import { formatConjunctionDecreeGoal } from '../../core/campaign/conjunction';
import {
  getPyramidBoardStats,
  getTileOwner,
  getTileStarRank
} from '../../core/campaign/pyramidBoard';
import { CLASSES_BY_ID } from '../../data/classes';
import { LivingPyramidSvg } from '../pyramid/LivingPyramidSvg';
import { LeagueStandingsPanel } from './LeagueStandingsPanel';
import './ConjunctionSummaryView.css';

export interface ConjunctionSummaryViewProps {
  readonly campaign: CampaignState;
  readonly onBeginNewConjunction: () => void;
  readonly onReturnToTitle: () => void;
  readonly initialBoardModalOpen?: boolean;
}

const EMPTY_SET: ReadonlySet<string> = new Set<string>();

export function ConjunctionSummaryView({
  campaign,
  onBeginNewConjunction,
  onReturnToTitle,
  initialBoardModalOpen = false
}: ConjunctionSummaryViewProps) {
  const [isBoardOpen, setIsBoardOpen] = useState(initialBoardModalOpen);
  const [hoveredClassId, setHoveredClassId] = useState<string | null>(null);
  const [pinnedClassId, setPinnedClassId] = useState<string | null>(null);

  const standings = useMemo(() => computeCampaignStandings(campaign), [campaign]);
  const lotContenders = useMemo(
    () => getFirstPlaceLotContenders(standings, campaign.h2hLedger),
    [standings, campaign.h2hLedger]
  );
  const boardStats = useMemo(
    () => getPyramidBoardStats(campaign.pyramidBoard),
    [campaign.pyramidBoard]
  );

  const result = campaign.conjunctionResult;
  const concludedRound = result?.concludedAtRound ?? campaign.stage;
  const champion =
    standings.find((entry) => entry.companyId === result?.winnerCompanyId) ?? standings[0];
  const playerStanding = standings.find((entry) => entry.isPlayer) ?? standings[0];
  const isPlayerChampion = result
    ? result.winnerCompanyId === 'player'
    : Boolean(champion?.isPlayer);
  const decreeGoalLabel = formatConjunctionDecreeGoal(campaign.conjunctionDecree);

  useEffect(() => {
    if (!isBoardOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsBoardOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isBoardOpen]);

  const inspectedClassId = hoveredClassId ?? pinnedClassId;
  const inspectedClass = inspectedClassId ? CLASSES_BY_ID[inspectedClassId] : undefined;
  const inspectedTile = inspectedClassId
    ? campaign.pyramidBoard.tiles[inspectedClassId] ?? { claims: [] }
    : null;
  const inspectedStarRank = inspectedTile ? getTileStarRank(inspectedTile) : 0;
  const inspectedOwnerId = inspectedTile ? getTileOwner(inspectedTile) : null;
  const inspectedOwnerName = useMemo(() => {
    if (!inspectedOwnerId) return 'Dormant';
    if (inspectedOwnerId === 'player') {
      return campaign.name?.trim() || 'Your Company';
    }
    return (
      campaign.rivalCompanies.find((r) => r.id === inspectedOwnerId)?.name ?? inspectedOwnerId
    );
  }, [inspectedOwnerId, campaign.name, campaign.rivalCompanies]);

  const reasonLabel =
    result?.reason === 'BOARD_EXHAUSTED'
      ? 'All 100 Sanctuaries Locked'
      : `Decree Fulfilled · ${decreeGoalLabel}`;

  return (
    <div className="conjunction-summary-root" data-testid="conjunction-summary-view">
      <div className="conjunction-summary-container">
        {/* Champion Banner */}
        <header
          className={`cs-champion-banner ${isPlayerChampion ? 'is-player-win' : 'is-rival-win'}`}
          style={{
            borderColor: champion ? `${champion.accentHex}88` : undefined
          }}
          data-testid="conjunction-champion-banner"
        >
          <span className="cs-kicker font-mono">
            ✦ The Grand Conjunction Concludes · Round {concludedRound}
          </span>
          <div className="cs-champion-title-row">
            {champion && (
              <span
                className="cs-champion-crest"
                style={{
                  backgroundColor: champion.accentHex,
                  boxShadow: `0 0 18px ${champion.accentHex}80`
                }}
                aria-hidden="true"
              />
            )}
            <h1 className="cs-champion-name font-display" data-testid="conjunction-champion-name">
              {champion?.companyName ?? 'Champion'}
            </h1>
          </div>
          <div className="cs-champion-favor font-ui">
            Claims the Falling Star&apos;s Favor ·{' '}
            <span className="font-mono">{champion?.leaguePoints ?? 0} LP</span>
          </div>

          {result?.decidedByLot && (
            <div className="cs-lot-badge font-mono" data-testid="conjunction-starlight-lot-badge">
              ✦ Decided by Starlight Lot
              {lotContenders.length > 1 ? ` (${lotContenders.length}-way tie)` : ''}
            </div>
          )}

          <p className="cs-champion-narrative font-ui" data-testid="conjunction-epilogue-slot">
            {isPlayerChampion
              ? 'Your Wayfarers rose highest across The Firmament, earning the Falling Star’s Favor to bless the mortal realm below.'
              : `${champion?.companyName ?? 'A rival company'} climbed highest this Conjunction. Their heartfelt wish still brightens the realm below, while your Wayfarers return home richer in fellowship and craft.`}
          </p>
        </header>

        {/* Highlights Strip */}
        <section className="cs-highlights-grid" data-testid="conjunction-highlights">
          <div className="cs-stat-card">
            <span className="cs-stat-label font-mono">Rounds Played</span>
            <span className="cs-stat-value font-display">{concludedRound}</span>
          </div>
          <div className="cs-stat-card">
            <span className="cs-stat-label font-mono">Closure Condition</span>
            <span className="cs-stat-value cs-stat-value--sm font-ui">{reasonLabel}</span>
          </div>
          <div className="cs-stat-card">
            <span className="cs-stat-label font-mono">Kindled Stars</span>
            <span className="cs-stat-value font-mono">
              {boardStats.kindledCount} / {boardStats.totalTiles}
            </span>
          </div>
          <div className="cs-stat-card">
            <span className="cs-stat-label font-mono">3★ Sanctuaries</span>
            <span className="cs-stat-value font-mono">
              {boardStats.lockedCount} / {boardStats.totalTiles}
            </span>
          </div>
          <div className="cs-stat-card">
            <span className="cs-stat-label font-mono">Your Finish</span>
            <span className="cs-stat-value font-mono">
              #{playerStanding?.rank ?? 1} · {playerStanding?.leaguePoints ?? campaign.leaguePoints}{' '}
              LP ({campaign.history.victories}W-{campaign.history.defeats}L)
            </span>
          </div>
        </section>

        {/* Final 4-Company Standings & H2H Matrix */}
        <section className="cs-standings-panel" data-testid="conjunction-final-standings">
          <LeagueStandingsPanel
            standings={standings}
            h2hLedger={campaign.h2hLedger}
            round={concludedRound}
            decreeGoalLabel={decreeGoalLabel}
            hideStrip
          />
        </section>

        {/* Action Footer */}
        <footer className="cs-footer">
          <button
            type="button"
            className="cs-btn cs-btn--ghost font-ui"
            onClick={() => setIsBoardOpen(true)}
            data-testid="conjunction-inspect-board-btn"
          >
            ✦ Inspect Final Board
          </button>

          <div className="cs-footer-right">
            <button
              type="button"
              className="cs-btn cs-btn--secondary font-ui"
              onClick={onReturnToTitle}
              data-testid="conjunction-return-title-btn"
            >
              Return to Title
            </button>
            <button
              type="button"
              className="cs-btn cs-btn--primary font-ui"
              onClick={onBeginNewConjunction}
              data-testid="conjunction-begin-new-btn"
            >
              ✦ Begin New Conjunction
            </button>
          </div>
        </footer>
      </div>

      {/* Read-Only Final Board Modal */}
      {isBoardOpen && (
        <div
          className="cs-board-overlay"
          data-testid="conjunction-final-board-modal"
          onClick={() => setIsBoardOpen(false)}
        >
          <div
            className="cs-board-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Final Living Pyramid Board"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="cs-board-header">
              <div className="cs-board-title-group">
                <span className="cs-kicker font-mono">
                  Read-Only Archive · Round {concludedRound}
                </span>
                <h2 className="cs-board-title font-display">Final Living Pyramid Board</h2>
              </div>
              <button
                type="button"
                className="cs-board-close-btn font-mono"
                onClick={() => setIsBoardOpen(false)}
                data-testid="conjunction-final-board-close-btn"
              >
                ✕ Close
              </button>
            </header>

            <div className="cs-board-inspector-strip font-mono" data-testid="cs-board-inspector">
              {inspectedClass ? (
                <>
                  <strong>{inspectedClass.name}</strong>
                  <span>Tier {inspectedClass.totalPoints}</span>
                  <span>{inspectedStarRank}★</span>
                  <span>Owner: {inspectedOwnerName}</span>
                </>
              ) : (
                <span>
                  Hover or click any constellation triangle to inspect final ownership and star rank.
                </span>
              )}
            </div>

            <div className="cs-board-svg-wrap">
              <LivingPyramidSvg
                board={campaign.pyramidBoard}
                companyUnlockedIds={EMPTY_SET}
                reachableIds={EMPTY_SET}
                rivalCompanies={campaign.rivalCompanies}
                activeLens="territory"
                hoveredClassId={hoveredClassId}
                pinnedClassId={pinnedClassId}
                onHoverTile={setHoveredClassId}
                onPinTile={setPinnedClassId}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
