import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createCampaign } from '../../core/campaign/campaignFactory';
import { recordStarClaim } from '../../core/campaign/pyramidBoard';
import { ConjunctionSummaryView } from './ConjunctionSummaryView';

describe('ConjunctionSummaryView', () => {
  it('crowns the player company cleanly with derived standings, highlights, and action buttons', () => {
    const base = createCampaign({
      seed: 801,
      name: 'Golden Hearth',
      conjunctionDecree: { type: 'LP_TARGET', targetLp: 45 }
    });
    let board = base.pyramidBoard;
    board = recordStarClaim(board, 'warrior', 'player', 1);
    board = recordStarClaim(board, 'warrior', 'player', 2);
    board = recordStarClaim(board, 'warrior', 'player', 3);

    const concluded = {
      ...base,
      stage: 27,
      leaguePoints: 46,
      history: { victories: 22, defeats: 5, records: [] },
      pyramidBoard: { ...board, rivalIntents: [] },
      conjunctionResult: {
        concludedAtRound: 27,
        concludedAt: 1700000000000,
        reason: 'DECREE_FULFILLED' as const,
        winnerCompanyId: 'player',
        decidedByLot: false
      }
    };

    const html = renderToStaticMarkup(
      <ConjunctionSummaryView
        campaign={concluded}
        onBeginNewConjunction={vi.fn()}
        onReturnToTitle={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="conjunction-summary-view"');
    expect(html).toContain('data-testid="conjunction-champion-name"');
    expect(html).toContain('Golden Hearth');
    expect(html).toContain('46 LP');
    expect(html).toContain('Round 27');
    expect(html).toContain('Decree Fulfilled · First to 45 LP');
    expect(html).toContain('data-testid="league-standings-table"');
    expect(html).toContain('data-testid="league-h2h-matrix"');
    expect(html).toContain('data-testid="conjunction-inspect-board-btn"');
    expect(html).toContain('data-testid="conjunction-begin-new-btn"');
    expect(html).toContain('data-testid="conjunction-return-title-btn"');
    expect(html).not.toContain('data-testid="conjunction-starlight-lot-badge"');
    expect(html).not.toContain('data-testid="conjunction-final-board-modal"');
  });

  it('celebrates a rival company victory warmly and shows N-way Starlight Lot badge when decidedByLot is true', () => {
    const base = createCampaign({
      seed: 802,
      name: 'Silver Lantern',
      conjunctionDecree: { type: 'LP_TARGET', targetLp: 45 }
    });
    const winningRival = base.rivalCompanies[0];

    // Tie all 4 companies at 45 LP on an empty board so getFirstPlaceLotContenders sees a 4-way tie
    const concluded = {
      ...base,
      stage: 31,
      leaguePoints: 45,
      rivalCompanies: base.rivalCompanies.map((r) => ({ ...r, leaguePoints: 45 })),
      pyramidBoard: { ...base.pyramidBoard, rivalIntents: [] },
      conjunctionResult: {
        concludedAtRound: 31,
        concludedAt: 1700000005000,
        reason: 'DECREE_FULFILLED' as const,
        winnerCompanyId: winningRival.id,
        decidedByLot: true
      }
    };

    const html = renderToStaticMarkup(
      <ConjunctionSummaryView
        campaign={concluded}
        onBeginNewConjunction={vi.fn()}
        onReturnToTitle={vi.fn()}
      />
    );

    expect(html).toContain(winningRival.name);
    expect(html).toContain('is-rival-win');
    expect(html).toContain('data-testid="conjunction-starlight-lot-badge"');
    expect(html).toContain('Decided by Starlight Lot (4-way tie)');
  });

  it('renders the read-only Final Board modal without any triangle staging or bout deployment controls', () => {
    const base = createCampaign({ seed: 803, name: 'Dawn Watch' });
    const concluded = {
      ...base,
      stage: 25,
      leaguePoints: 45,
      pyramidBoard: { ...base.pyramidBoard, rivalIntents: [] },
      conjunctionResult: {
        concludedAtRound: 25,
        concludedAt: 1700000009000,
        reason: 'BOARD_EXHAUSTED' as const,
        winnerCompanyId: 'player',
        decidedByLot: false
      }
    };

    const html = renderToStaticMarkup(
      <ConjunctionSummaryView
        campaign={concluded}
        onBeginNewConjunction={vi.fn()}
        onReturnToTitle={vi.fn()}
        initialBoardModalOpen
      />
    );

    expect(html).toContain('data-testid="conjunction-final-board-modal"');
    expect(html).toContain('Final Living Pyramid Board');
    expect(html).toContain('All 100 Sanctuaries Locked');
    expect(html).not.toContain('stage-trial-ground-btn');
    expect(html).not.toContain('deploy-squad-btn');
  });
});
