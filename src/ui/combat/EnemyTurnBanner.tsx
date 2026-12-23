import { CombatUnit } from '../../core/combat/types';
import { resolveTokenAssetPath } from '../common/tokenAssets';

export interface EnemyTurnBannerProps {
  readonly activeCu: CombatUnit | undefined;
  readonly actionDescription: string | null;
}

export function EnemyTurnBanner({
  activeCu,
  actionDescription
}: EnemyTurnBannerProps) {
  if (!activeCu) return null;

  const currentAp = activeCu.currentAp;
  const tokenSrc = resolveTokenAssetPath(activeCu.unit);

  return (
    <div className="combat-action-bar-container enemy-turn-bar">
      {/* Unit Thumbnail */}
      <div className="enemy-turn-avatar-block">
        {tokenSrc ? (
          <img
            src={tokenSrc}
            alt={activeCu.unit.name}
            className="enemy-turn-avatar-img pixel-art"
          />
        ) : (
          <span className="enemy-turn-avatar-fallback" role="img" aria-label="Rival contender">🎯</span>
        )}
      </div>

      {/* Unit Identification */}
      <div className="enemy-turn-identity">
        <div className="enemy-turn-tag-row">
          <span className="enemy-badge">Rival Turn</span>
        </div>
        <span className="enemy-turn-name">{activeCu.unit.name}</span>
      </div>

      {/* Live Action Status Banner */}
      <div className="enemy-intent-pill">
        <span className="enemy-intent-pulse" />
        <span className="enemy-intent-text">
          {actionDescription ?? 'Sizing up the trial grounds...'}
        </span>
      </div>

      {/* Hostile AP Counter */}
      <div
        className="ap-counter-pill hostile-ap"
        title={`Action Points: ${currentAp} / 3`}
      >
        <span className="ap-label hostile">AP</span>
        <div className="ap-dots">
          {[0, 1, 2].map((pip) => (
            <div
              key={pip}
              className={`ap-dot hostile ${pip < currentAp ? 'filled' : 'spent'}`}
            />
          ))}
        </div>
        <span className="ap-text">{currentAp}/3</span>
      </div>
    </div>
  );
}
