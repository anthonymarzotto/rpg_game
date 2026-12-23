import { LeagueStandingEntry } from '../../core/campaign/leagueScoring';

export function formatMovementDelta(entry: LeagueStandingEntry): string {
  if (entry.movement === 'up') return `▲ +${entry.rankDelta}`;
  if (entry.movement === 'down') return `▼ ${entry.rankDelta}`;
  return '—';
}

export interface StandingsTableProps {
  readonly standings: readonly LeagueStandingEntry[];
  readonly variant: 'detailed' | 'compact';
  readonly onSelectCompany?: (companyId: string) => void;
  readonly selectedCompanyId?: string | null;
}

export function StandingsTable({
  standings,
  variant,
  onSelectCompany,
  selectedCompanyId = null
}: StandingsTableProps) {
  const isDetailed = variant === 'detailed';

  return (
    <table
      className={isDetailed ? 'ls-table font-mono' : 'rr-standings-table font-mono'}
      data-testid={isDetailed ? 'league-standings-table' : undefined}
    >
      <thead>
        <tr>
          <th>Pos</th>
          <th>Move</th>
          <th className={isDetailed ? 'ls-col-company' : 'rr-col-company'}>Company</th>
          <th>LP</th>
          <th>W-L</th>
          <th>Tiles</th>
          {isDetailed && (
            <>
              <th title="1★ Claims Won (1 LP each)">1★</th>
              <th title="2★ Claims Won (2 LP each)">2★</th>
              <th title="3★ Sanctuary Claims Won (3 LP each)">3★</th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {standings.map((entry) => {
          const isSelected = isDetailed && selectedCompanyId === entry.companyId;
          const rowClassName = isDetailed
            ? `${entry.isPlayer ? 'ls-row--player' : ''} ${isSelected ? 'ls-row--selected' : ''}`
            : entry.isPlayer
              ? 'rr-row--player'
              : '';

          return (
            <tr
              key={entry.companyId}
              className={rowClassName}
              data-testid={
                isDetailed
                  ? `ls-table-row-${entry.companyId}`
                  : `rr-standing-row-${entry.companyId}`
              }
            >
              <td className={isDetailed ? 'ls-cell-pos' : undefined}>#{entry.rank}</td>
              <td className={`ls-move ls-move--${entry.movement}`}>
                {formatMovementDelta(entry)}
              </td>
              <td className={`${isDetailed ? 'ls-col-company' : 'rr-col-company'} font-ui`}>
                {isDetailed && onSelectCompany ? (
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
                  <span className={isDetailed ? 'ls-company-label' : 'rr-company-label'}>
                    <span
                      className="ls-color-dot"
                      style={{ backgroundColor: entry.accentHex }}
                    />
                    <span>{entry.companyName}</span>
                  </span>
                )}
              </td>
              <td className={isDetailed ? 'ls-cell-lp' : 'rr-cell-lp'}>{entry.leaguePoints}</td>
              <td>
                {entry.victories}-{entry.defeats}
              </td>
              <td>{entry.ownedTiles}</td>
              {isDetailed && (
                <>
                  <td>{entry.claimsWon.star1}</td>
                  <td>{entry.claimsWon.star2}</td>
                  <td className="ls-cell-sanctuary">{entry.claimsWon.star3}</td>
                </>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
