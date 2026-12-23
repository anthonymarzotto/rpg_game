import { Unit } from '../../core/types/unit';
import { HeroCard } from './HeroCard';
import {
  BASE_RECRUIT_THREAT,
  computeSquadThreat,
  getStageDeploymentBudget
} from '../../core/campaign/threatBudget';
import './ActiveSquadDock.css';

export interface ActiveSquadDockProps {
  readonly activeSquad: readonly Unit[];
  readonly stage?: number;
  readonly deploymentBudget?: number;
  readonly onInspectHero: (unit: Unit) => void;
  readonly onBenchHero: (unitId: string) => void;
  readonly onSwapHero: (unitId: string) => void;
  readonly onHoverHero?: (unitId: string | null) => void;
  readonly swappingHeroId?: string | null;
  readonly hasFittingReserve?: boolean;
  readonly onRecruitNovice?: () => void;
  readonly onOpenGuide?: (entryId: string) => void;
}

export function ActiveSquadDock({
  activeSquad,
  stage,
  deploymentBudget,
  onInspectHero,
  onBenchHero,
  onSwapHero,
  onHoverHero,
  swappingHeroId = null,
  hasFittingReserve = false,
  onRecruitNovice,
  onOpenGuide
}: ActiveSquadDockProps) {
  const canBench = activeSquad.length > 1;
  const deployedThreat = computeSquadThreat(activeSquad);
  const effectiveBudget =
    deploymentBudget ?? (stage != null ? getStageDeploymentBudget(stage) : undefined);

  const remainingPts = effectiveBudget != null ? Math.max(0, effectiveBudget - deployedThreat) : 0;
  const hasRemainingBudget = effectiveBudget != null ? deployedThreat < effectiveBudget : false;
  const showDirectRecruit =
    !hasFittingReserve && remainingPts >= BASE_RECRUIT_THREAT && Boolean(onRecruitNovice);

  return (
    <section className="active-squad-dock" data-testid="active-squad-dock">
      <header className="squad-dock-header">
        <h2 className="squad-dock-title font-display">
          <span>✦ The Staging Dais</span>
          <span className="squad-count-badge font-mono" data-testid="vanguard-points-badge">
            {effectiveBudget != null
              ? `${deployedThreat} / ${effectiveBudget} Pts (${activeSquad.length} Staged)`
              : `${activeSquad.length} Staged`}
          </span>
          {onOpenGuide && (
            <button
              type="button"
              className="dais-help-btn font-mono"
              onClick={() => onOpenGuide('squad-and-dais')}
              aria-label="Open Squad & Dais guide"
              title="How The Staging Dais & Squad Points work"
              data-testid="dais-help-btn"
            >
              ?
            </button>
          )}
        </h2>
      </header>

      <div className="squad-dock-grid">
        {activeSquad.map((unit) => (
          <HeroCard
            key={unit.id}
            unit={unit}
            onInspect={onInspectHero}
            onBench={onBenchHero}
            onSwap={onSwapHero}
            onHover={onHoverHero}
            canBench={canBench}
            isSwapping={swappingHeroId === unit.id}
          />
        ))}

        {hasRemainingBudget && (
          <div className="empty-squad-slot" data-testid="vacant-budget-slot">
            <div className="empty-slot-plus">+</div>
            <span className="empty-slot-label font-ui">Room on the Dais</span>
            <span className="empty-slot-capacity font-mono">{remainingPts} pts open on the Dais</span>
            <span className="empty-slot-hint font-ui">
              {hasFittingReserve
                ? 'Stage a resting Wayfarer from Campfire Commons, or Ascend a hero.'
                : remainingPts < BASE_RECRUIT_THREAT
                  ? 'Swap or Ascend a Wayfarer to use the remaining capacity.'
                  : 'No resting Wayfarers fit yet — welcome a Novice or Ascend a hero.'}
            </span>
            {showDirectRecruit && (
              <button
                type="button"
                className="empty-slot-recruit-btn font-ui"
                onClick={onRecruitNovice}
                data-testid="dais-recruit-novice-btn"
              >
                + Welcome a Novice
              </button>
            )}
            {onOpenGuide && (
              <button
                type="button"
                className="empty-slot-guide-link font-ui"
                onClick={() => onOpenGuide('squad-and-dais')}
                data-testid="vacant-dais-help-btn"
              >
                How Squad Points Work
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
