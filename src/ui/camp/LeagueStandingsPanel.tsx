import { useEffect, useRef, useState } from 'react';
import {
  HeadToHeadLedger,
  LeagueStandingEntry,
  getHeadToHeadRecord
} from '../../core/campaign/leagueScoring';
import './LeagueStandingsPanel.css';

export type LeagueStandingsExpandMode = 'inline' | 'overlay';

export interface LeagueStandingsPanelProps {
  readonly standings: readonly LeagueStandingEntry[];
  readonly h2hLedger: HeadToHeadLedger;
  readonly round?: number;
  readonly decreeGoalLabel?: string;
  readonly defaultExpanded?: boolean;
  readonly expandMode?: LeagueStandingsExpandMode;
  readonly hideStrip?: boolean;
  readonly onSelectCompany?: (companyId: string) => void;
  readonly selectedCompanyId?: string | null;
}

export function formatMovementSymbol(entry: LeagueStandingEntry): string {
  if (entry.movement === 'up') return '▲';
  if (entry.movement === 'down') return '▼';
  return '—';
}

export function formatMovementDelta(entry: LeagueStandingEntry): string {
  if (entry.movement === 'up') return `▲ +${entry.rankDelta}`;
  if (entry.movement === 'down') return `▼ ${entry.rankDelta}`;
  return '—';
}

export function LeagueStandingsPanel({
  standings,
  h2hLedger,
  round,
  decreeGoalLabel,
  defaultExpanded = false,
  expandMode = 'inline',
  hideStrip = false,
  onSelectCompany,
  selectedCompanyId = null
}: LeagueStandingsPanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded || hideStrip);
  const panelRef = useRef<HTMLElement | null>(null);

  const isExpanded = hideStrip || expanded;

  useEffect(() => {
    if (!expanded || hideStrip || expandMode !== 'overlay') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpanded(false);
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setExpanded(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [expanded, hideStrip, expandMode]);

  return (
    <section
      ref={panelRef}
      className={`league-standings-panel ${isExpanded ? 'is-expanded' : ''} ${
        expandMode === 'overlay' && !hideStrip ? 'league-standings-panel--overlay' : ''
      } ${hideStrip ? 'league-standings-panel--body-only' : ''}`}
      data-expand-mode={expandMode}
      data-testid="league-standings-panel"
    >
      {/* Compact 1-Line Standings Strip */}
      {!hideStrip && (
        <div className="ls-strip" data-testid="league-standings-strip">
          <span className="ls-strip-label font-mono">
            {round !== undefined ? `Standings · R${round}` : 'Standings'}
          </span>
          {decreeGoalLabel && (
            <span
              className="ls-decree-pill font-mono"
              data-testid="ls-decree-goal"
              title={`Active Conjunction Decree: ${decreeGoalLabel}`}
            >
              ✦ {decreeGoalLabel}
            </span>
          )}

          <div className="ls-strip-pills">
            {standings.map((entry) => {
              const isSelected = selectedCompanyId === entry.companyId;
              const clickable = Boolean(onSelectCompany);
              return (
                <button
                  key={entry.companyId}
                  type="button"
                  className={`ls-strip-pill font-ui ${entry.isPlayer ? 'ls-strip-pill--player' : ''} ${
                    isSelected ? 'ls-strip-pill--selected' : ''
                  }`}
                  onClick={clickable ? () => onSelectCompany?.(entry.companyId) : undefined}
                  disabled={!clickable}
                  data-testid={`ls-strip-pill-${entry.companyId}`}
                  style={
                    isSelected
                      ? {
                          borderColor: entry.lightHex,
                          backgroundColor: `${entry.accentHex}29`
                        }
                      : undefined
                  }
                >
                  <span className="ls-pill-rank font-mono">#{entry.rank}</span>
                  <span
                    className={`ls-move ls-move--${entry.movement} font-mono`}
                    data-testid={`ls-move-${entry.companyId}`}
                    title={
                      entry.previousRank !== null
                        ? `Previous rank #${entry.previousRank}`
                        : 'No prior rank'
                    }
                  >
                    {formatMovementSymbol(entry)}
                  </span>
                  <span
                    className="ls-color-dot"
                    style={{ backgroundColor: entry.accentHex }}
                  />
                  <span className="ls-pill-name">{entry.companyName}</span>
                  <span className="ls-pill-lp font-mono">{entry.leaguePoints} LP</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="ls-toggle-btn font-mono"
            aria-expanded={isExpanded}
            onClick={() => setExpanded((prev) => !prev)}
            data-testid="league-standings-toggle"
          >
            {isExpanded ? 'Hide ▴' : 'Details ▾'}
          </button>
        </div>
      )}

      {/* Expandable Full Standings + Head-to-Head Details */}
      {isExpanded && (
        <div
          className={`ls-expanded-body ${
            expandMode === 'overlay' && !hideStrip ? 'ls-expanded-body--overlay' : ''
          }`}
          data-testid="league-standings-expanded"
        >
          <div className="ls-table-block">
            <div className="ls-section-title font-mono">
              <span>League Table · Claims Won (1★=1 · 2★=2 · 3★=3)</span>
              {decreeGoalLabel && (
                <span className="ls-section-decree" data-testid="ls-expanded-decree-goal">
                  ✦ {decreeGoalLabel}
                </span>
              )}
            </div>
            <div className="ls-table-scroll">
              <table className="ls-table font-mono" data-testid="league-standings-table">
                <thead>
                  <tr>
                    <th>Pos</th>
                    <th>Move</th>
                    <th className="ls-col-company">Company</th>
                    <th>LP</th>
                    <th>W-L</th>
                    <th>Tiles</th>
                    <th title="1★ Claims Won (1 LP each)">1★</th>
                    <th title="2★ Claims Won (2 LP each)">2★</th>
                    <th title="3★ Sanctuary Claims Won (3 LP each)">3★</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((entry) => {
                    const isSelected = selectedCompanyId === entry.companyId;
                    return (
                      <tr
                        key={entry.companyId}
                        className={`${entry.isPlayer ? 'ls-row--player' : ''} ${
                          isSelected ? 'ls-row--selected' : ''
                        }`}
                        data-testid={`ls-table-row-${entry.companyId}`}
                      >
                        <td className="ls-cell-pos">#{entry.rank}</td>
                        <td className={`ls-move ls-move--${entry.movement}`}>
                          {formatMovementDelta(entry)}
                        </td>
                        <td className="ls-col-company font-ui">
                          {onSelectCompany ? (
                            <button
                              type="button"
                              className="ls-company-link"
                              onClick={() => onSelectCompany(entry.companyId)}
                            >
                              <span
                                className="ls-color-dot"
                                style={{ backgroundColor: entry.accentHex }}
                              />
                              <span>{entry.companyName}</span>
                            </button>
                          ) : (
                            <span className="ls-company-label">
                              <span
                                className="ls-color-dot"
                                style={{ backgroundColor: entry.accentHex }}
                              />
                              <span>{entry.companyName}</span>
                            </span>
                          )}
                        </td>
                        <td className="ls-cell-lp">{entry.leaguePoints}</td>
                        <td>
                          {entry.victories}-{entry.defeats}
                        </td>
                        <td>{entry.ownedTiles}</td>
                        <td>{entry.claimsWon.star1}</td>
                        <td>{entry.claimsWon.star2}</td>
                        <td className="ls-cell-sanctuary">{entry.claimsWon.star3}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="ls-table-block">
            <div className="ls-section-title font-mono">
              Head-to-Head Matrix (Row vs. Column · W-L)
            </div>
            <div className="ls-table-scroll">
              <table className="ls-table ls-h2h-table font-mono" data-testid="league-h2h-matrix">
                <thead>
                  <tr>
                    <th className="ls-col-company">Company</th>
                    {standings.map((col) => (
                      <th key={col.companyId} title={col.companyName}>
                        <span
                          className="ls-color-dot"
                          style={{ backgroundColor: col.accentHex }}
                        />
                        <span className="ls-h2h-col-name">{col.companyName}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {standings.map((row) => (
                    <tr key={row.companyId}>
                      <td className="ls-col-company font-ui">
                        <span className="ls-company-label">
                          <span
                            className="ls-color-dot"
                            style={{ backgroundColor: row.accentHex }}
                          />
                          <span>{row.companyName}</span>
                        </span>
                      </td>
                      {standings.map((col) => {
                        if (row.companyId === col.companyId) {
                          return (
                            <td key={col.companyId} className="ls-h2h-diag">
                              —
                            </td>
                          );
                        }
                        const rec = getHeadToHeadRecord(h2hLedger, row.companyId, col.companyId);
                        const tone =
                          rec.wins > rec.losses
                            ? 'ls-h2h-pos'
                            : rec.losses > rec.wins
                            ? 'ls-h2h-neg'
                            : 'ls-h2h-even';
                        return (
                          <td
                            key={col.companyId}
                            className={tone}
                            data-testid={`ls-h2h-${row.companyId}-vs-${col.companyId}`}
                          >
                            {rec.wins}-{rec.losses}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
