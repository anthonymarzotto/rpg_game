import { useMemo } from 'react';
import { Unit } from '../../core/types/unit';
import {
  checkHeroLevelReady,
  getHeroDisplayTitle,
  resolveUnitEquippedPassives
} from '../common/heroUtils';
import { computeUnitThreat } from '../../core/campaign/threatBudget';
import { UnitCard, buildUnitStatEntries } from '../common/UnitCard';
import './HeroCard.css';

export interface HeroCardProps {
  readonly unit: Unit;
  readonly onInspect: (unit: Unit) => void;
  readonly onBench?: (unitId: string) => void;
  readonly onSwap?: (unitId: string) => void;
  readonly onHover?: (unitId: string | null) => void;
  readonly canBench?: boolean;
  readonly isSwapping?: boolean;
}

export function HeroCard({
  unit,
  onInspect,
  onBench,
  onSwap,
  onHover,
  canBench = true,
  isSwapping = false
}: HeroCardProps) {
  const levelStatus = checkHeroLevelReady(unit);
  const maxHp = unit.effectiveVitals.maxHp;
  const unitThreat = computeUnitThreat(unit);

  const equippedPassives = useMemo(() => resolveUnitEquippedPassives(unit), [unit]);
  const stats = useMemo(
    () => buildUnitStatEntries({ unit, passives: equippedPassives }),
    [unit, equippedPassives]
  );

  const passiveEntries = useMemo(
    () =>
      equippedPassives.map((p) => ({
        passive: p,
        testId: `hero-passive-chip-${p.id}`
      })),
    [equippedPassives]
  );

  const classTag = `Lv ${unit.progression.currentLevel} ${getHeroDisplayTitle(unit)}`;

  return (
    <UnitCard
      mode="camp"
      unit={unit}
      roleBadgeText={classTag}
      className={`hero-card ${levelStatus.isReady ? 'level-ready' : ''} ${isSwapping ? 'swapping-active' : ''}`}
      testId={`hero-card-${unit.id}`}
      onMouseEnter={() => onHover?.(unit.id)}
      onMouseLeave={() => onHover?.(null)}
      headerRight={
        <span
          className="hero-threat-pill font-mono"
          title={`Trial Budget Weight: ${unitThreat} Pts`}
          data-testid={`hero-threat-${unit.id}`}
        >
          {unitThreat} Pts
        </span>
      }
      subtitleRight={
        <span
          className="unit-card-hp-pill font-mono"
          title={`Maximum HP: ${maxHp}`}
          data-testid={`hero-hp-${unit.id}`}
        >
          ❤️ {maxHp} HP
        </span>
      }
      stats={stats}
      passives={passiveEntries}
      banner={
        levelStatus.isReady ? (
          <div className="hero-level-ready-banner font-ui" data-testid="level-ready-banner">
            ✦ ASCENSION READY!
          </div>
        ) : undefined
      }
      footer={
        <div className="hero-card-actions">
          <button
            type="button"
            className="hero-action-btn primary font-ui"
            onClick={() => onInspect(unit)}
            data-testid="hero-inspect-btn"
          >
            {levelStatus.isReady ? '✦ Ascend' : 'Inspect'}
          </button>

          {onSwap && (
            <button
              type="button"
              className={`hero-action-btn secondary ${isSwapping ? 'swapping' : ''} font-ui`}
              onClick={() => onSwap(unit.id)}
              data-testid="hero-swap-btn"
            >
              {isSwapping ? 'Cancel' : 'Swap'}
            </button>
          )}

          {onBench && (
            <button
              type="button"
              className="hero-action-btn secondary font-ui"
              onClick={() => onBench(unit.id)}
              disabled={!canBench}
              title={canBench ? 'Rest in Campfire Commons' : 'Cannot rest the only wayfarer on The Staging Dais'}
              data-testid="hero-bench-btn"
            >
              Rest
            </button>
          )}
        </div>
      }
    />
  );
}
