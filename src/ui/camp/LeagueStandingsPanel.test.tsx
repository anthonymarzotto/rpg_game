import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createInitialPyramidBoard,
  recordStarClaim
} from '../../core/campaign/pyramidBoard';
import {
  computeLeagueStandings,
  createEmptyHeadToHeadLedger,
  recordHeadToHeadResult
} from '../../core/campaign/leagueScoring';
import {
  LeagueStandingsPanel,
  formatMovementDelta,
  formatMovementSymbol
} from './LeagueStandingsPanel';

describe('LeagueStandingsPanel', () => {
  it('renders collapsed strip with rank movement arrows and omits expanded tables by default', () => {
    let board = createInitialPyramidBoard();
    board = recordStarClaim(board, 'warrior', 'rival-1', 1);
    board = recordStarClaim(board, 'warrior', 'rival-1', 2);
    board = recordStarClaim(board, 'thief', 'player', 1);

    const h2h = recordHeadToHeadResult(createEmptyHeadToHeadLedger(), 'rival-1', 'player');
    const standings = computeLeagueStandings(
      [
        { id: 'player', name: 'Your Company', isPlayer: true, accentHex: '#f59e0b', leaguePoints: 1, victories: 1, defeats: 1 },
        { id: 'rival-1', name: 'Crimson Banner', accentHex: '#ef4444', leaguePoints: 3, victories: 2, defeats: 0 },
        { id: 'rival-2', name: 'Teal Veil', accentHex: '#14b8a6', leaguePoints: 0, victories: 0, defeats: 2 }
      ],
      board,
      h2h,
      101,
      { player: 1, 'rival-1': 2, 'rival-2': 3 }
    );

    const html = renderToStaticMarkup(
      <LeagueStandingsPanel
        standings={standings}
        h2hLedger={h2h}
        round={3}
        decreeGoalLabel="First to 45 LP"
      />
    );

    expect(html).toContain('data-testid="league-standings-strip"');
    expect(html).toContain('Standings · R3');
    expect(html).toContain('data-testid="ls-decree-goal"');
    expect(html).toContain('First to 45 LP');
    expect(html).toContain('Crimson Banner');
    expect(html).toContain('3 LP');
    expect(html).toContain('▲');
    expect(html).toContain('▼');
    expect(html).toContain('Details ▾');
    expect(html).not.toContain('data-testid="league-standings-expanded"');
  });

  it('renders expanded League Table (Pos, Move, LP, W-L, Tiles, 1★/2★/3★ Claims Won) and Head-to-Head matrix', () => {
    let board = createInitialPyramidBoard();
    board = recordStarClaim(board, 'warrior', 'rival-1', 1);
    board = recordStarClaim(board, 'warrior', 'rival-1', 2);
    board = recordStarClaim(board, 'warrior', 'rival-1', 3); // 1★ + 2★ + 3★ = 6 LP, 1 tile owned
    board = recordStarClaim(board, 'thief', 'player', 1); // 1★ = 1 LP, then flipped
    board = recordStarClaim(board, 'thief', 'rival-2', 2); // 2★ = 2 LP

    let h2h = createEmptyHeadToHeadLedger();
    h2h = recordHeadToHeadResult(h2h, 'rival-1', 'player');
    h2h = recordHeadToHeadResult(h2h, 'rival-1', 'rival-2');

    const standings = computeLeagueStandings(
      [
        { id: 'player', name: 'Your Company', isPlayer: true, accentHex: '#f59e0b', leaguePoints: 1, victories: 1, defeats: 2 },
        { id: 'rival-1', name: 'Crimson Banner', accentHex: '#ef4444', leaguePoints: 6, victories: 3, defeats: 0 },
        { id: 'rival-2', name: 'Teal Veil', accentHex: '#14b8a6', leaguePoints: 2, victories: 1, defeats: 2 }
      ],
      board,
      h2h,
      102,
      { 'rival-1': 2, 'rival-2': 3, player: 1 }
    );

    expect(formatMovementSymbol(standings[0])).toBe('▲');
    expect(formatMovementDelta(standings[0])).toBe('▲ +1');
    expect(formatMovementDelta(standings[2])).toBe('▼ -2');

    const html = renderToStaticMarkup(
      <LeagueStandingsPanel
        standings={standings}
        h2hLedger={h2h}
        round={4}
        defaultExpanded
      />
    );

    expect(html).toContain('data-testid="league-standings-expanded"');
    expect(html).toContain('data-testid="league-standings-table"');
    expect(html).toContain('data-testid="league-h2h-matrix"');
    expect(html).toContain('Hide ▴');
    expect(html).toContain('▲ +1');
    expect(html).toContain('▼ -2');
    expect(html).toContain('data-testid="ls-h2h-rival-1-vs-player"');
    expect(html).toContain('1-0');
    expect(html).toContain('0-1');
  });

  it('supports overlay expandMode and body-only hideStrip mode cleanly', () => {
    const board = createInitialPyramidBoard();
    const h2h = createEmptyHeadToHeadLedger();
    const standings = computeLeagueStandings(
      [
        { id: 'player', name: 'Silver Lantern', isPlayer: true, accentHex: '#d97706', leaguePoints: 2, victories: 1, defeats: 0 },
        { id: 'rival-1', name: 'Crimson Banner', accentHex: '#ef4444', leaguePoints: 1, victories: 1, defeats: 0 }
      ],
      board,
      h2h,
      103
    );

    const overlayHtml = renderToStaticMarkup(
      <LeagueStandingsPanel
        standings={standings}
        h2hLedger={h2h}
        round={2}
        expandMode="overlay"
        defaultExpanded
      />
    );
    expect(overlayHtml).toContain('data-expand-mode="overlay"');
    expect(overlayHtml).toContain('league-standings-panel--overlay');
    expect(overlayHtml).toContain('ls-expanded-body--overlay');
    expect(overlayHtml).toContain('data-testid="league-standings-strip"');
    expect(overlayHtml).toContain('data-testid="league-standings-expanded"');

    const bodyOnlyHtml = renderToStaticMarkup(
      <LeagueStandingsPanel
        standings={standings}
        h2hLedger={h2h}
        hideStrip
      />
    );
    expect(bodyOnlyHtml).not.toContain('data-testid="league-standings-strip"');
    expect(bodyOnlyHtml).toContain('data-testid="league-standings-expanded"');
    expect(bodyOnlyHtml).toContain('data-testid="league-standings-table"');
    expect(bodyOnlyHtml).toContain('data-testid="league-h2h-matrix"');
  });
});
