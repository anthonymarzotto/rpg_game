import { PyramidChallengeStarRank } from '../../core/campaign/pyramidBoard';
import { RivalCompany } from '../../core/campaign/rivalCompany';
import { Unit } from '../../core/types/unit';
import { resolveTokenAssetPath } from '../common/tokenAssets';
import { getClassDisplayName } from '../common/classDisplay';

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

export interface StagedReconPanelProps {
  readonly variant: 'popover' | 'card';
  readonly stagedClassName: string;
  readonly stagedChallengeRank: PyramidChallengeStarRank;
  readonly round: number;
  readonly enemyThreatBudget: number;
  readonly faceOffRival: RivalCompany | null;
  readonly enemies: readonly { readonly unit: Unit }[];
}

export function StagedReconPanel({
  variant,
  stagedClassName,
  stagedChallengeRank,
  round,
  enemyThreatBudget,
  faceOffRival,
  enemies
}: StagedReconPanelProps) {
  const isCard = variant === 'card';
  const budgetText = `Budget: ${enemyThreatBudget || 30} pts`;
  const rankLabel = `Staged · ${formatChallengeStarRankLabel(stagedChallengeRank)} · Round ${round}`;
  const squadHeading = `${faceOffRival ? 'Rival Squad' : 'Contenders'} (${enemies.length})`;

  const enemyRows = enemies.map(({ unit }) => {
    const tokenSrc = resolveTokenAssetPath(unit);
    const classMeta = `Lv ${unit.progression.currentLevel} ${getClassDisplayName(unit.loadout.activeClassId)}`;

    if (isCard) {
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
            <div className="lp-enemy-class font-mono">{classMeta}</div>
          </div>
        </div>
      );
    }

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
            <span className="camp-recon-popover-fallback">{unit.name.charAt(0)}</span>
          )}
        </div>
        <div className="camp-recon-popover-enemy-info">
          <span className="camp-recon-popover-enemy-name font-ui">{unit.name}</span>
          <span className="camp-recon-popover-enemy-class font-mono">{classMeta}</span>
        </div>
      </div>
    );
  });

  if (isCard) {
    return (
      <section className="lp-recon-card" data-testid="lp-staged-recon">
        <header className="lp-recon-header">
          <div className="lp-recon-title-group">
            <span className="lp-recon-badge font-mono" data-testid="lp-recon-star-rank">
              {rankLabel}
            </span>
            <h3 className="lp-recon-title font-display" data-testid="lp-recon-ground-name">
              {stagedClassName}
            </h3>
          </div>
          <span className="lp-recon-budget-pill font-mono" data-testid="lp-recon-budget">
            {budgetText}
          </span>
        </header>

        {faceOffRival && (
          <div
            className="lp-recon-intent-note lp-recon-faceoff-banner font-ui"
            style={{
              borderColor: `${faceOffRival.bannerColor.primaryHex}88`,
              backgroundColor: `${faceOffRival.bannerColor.primaryHex}20`
            }}
            data-testid="lp-recon-rival-intent-note"
          >
            <span
              className="lp-lens-dot"
              style={{ backgroundColor: faceOffRival.bannerColor.primaryHex }}
            />
            <span>
              ⚔ Rival Face-Off vs. <strong>{faceOffRival.name}</strong> · Equal-cap (+{stagedChallengeRank} LP &amp; H2H)
            </span>
          </div>
        )}

        <div className="lp-recon-subheader font-ui">
          <span>{squadHeading}</span>
        </div>

        <div className="lp-enemy-list">{enemyRows}</div>
      </section>
    );
  }

  return (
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
            {rankLabel}
          </span>
          <span className="camp-recon-popover-title font-display">{stagedClassName}</span>
        </div>
        <span className="camp-recon-popover-budget font-mono">{budgetText}</span>
      </div>

      {faceOffRival && (
        <div
          className="camp-recon-faceoff-banner font-ui"
          style={{
            borderColor: `${faceOffRival.bannerColor.primaryHex}88`,
            backgroundColor: `${faceOffRival.bannerColor.primaryHex}22`
          }}
          data-testid="camp-recon-faceoff-banner"
        >
          <span
            className="ls-color-dot"
            style={{ backgroundColor: faceOffRival.bannerColor.primaryHex }}
          />
          <span>
            ⚔ Rival Face-Off vs. <strong>{faceOffRival.name}</strong>
          </span>
        </div>
      )}

      <div className="camp-recon-popover-sub font-ui">{squadHeading}</div>

      <div className="camp-recon-popover-list">{enemyRows}</div>
    </div>
  );
}
