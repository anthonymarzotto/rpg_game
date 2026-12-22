import { useState, useMemo, useEffect, useCallback } from 'react';
import { Unit } from '../../core/types/unit';
import { InBattleXp } from '../../core/combat/types';
import { calculateRetainedPartyXp } from '../../core/campaign/transitions';
import { LEVEL_XP_THRESHOLDS } from '../../core/config/balance';
import { MAX_LEVEL } from '../../core/progression/pyramid';
import { resolveTokenAssetPath } from './tokenAssets';
import { SpriteHintBanner } from '../common/SpriteHintBanner';
import './HarvestDistributionModal.css';

export interface HarvestDistributionModalProps {
  readonly isOpen: boolean;
  readonly outcome: 'VICTORY' | 'DEFEAT';
  readonly squadUnits: readonly Unit[];
  readonly earnedPool: InBattleXp;
  readonly onConfirm: (allocations: Record<string, InBattleXp>) => void;
  readonly onOpenGuide?: (entryId: string) => void;
}

const ARCHETYPES: {
  key: keyof InBattleXp;
  attrKey: keyof Unit['baseAttributes'];
  label: string;
  icon: string;
  tag: string;
}[] = [
  { key: 'fighter', attrKey: 'force', label: 'Force', icon: '⚔️', tag: 'FORCE' },
  { key: 'rogue', attrKey: 'finesse', label: 'Finesse', icon: '🗡️', tag: 'FINESSE' },
  { key: 'mage', attrKey: 'focus', label: 'Focus', icon: '✨', tag: 'FOCUS' }
];

export function focusLevelUpPool(
  retainedPool: InBattleXp,
  squadUnits: readonly Unit[]
): Record<string, InBattleXp> {
  const allocations: Record<string, InBattleXp> = {};
  for (const unit of squadUnits) {
    allocations[unit.id] = { fighter: 0, rogue: 0, mage: 0 };
  }
  if (squadUnits.length === 0) return allocations;

  const archetypes: (keyof InBattleXp)[] = ['fighter', 'rogue', 'mage'];
  for (const arch of archetypes) {
    let remaining = retainedPool[arch] ?? 0;
    if (remaining <= 0) continue;

    const unitEntries = squadUnits.map((unit, index) => {
      const currentLevel = unit.progression?.currentLevel ?? 0;
      const isMaxLevel = currentLevel >= MAX_LEVEL;
      const threshold = LEVEL_XP_THRESHOLDS[currentLevel] ?? 5;
      const base = unit.progression?.accumulatedXp?.[arch] ?? 0;
      const needed = Math.max(0, threshold - base);
      return { id: unit.id, index, isMaxLevel, base, needed };
    });

    const thresholdCandidates = unitEntries
      .filter((entry) => !entry.isMaxLevel && entry.needed > 0)
      .sort((a, b) => {
        if (a.needed !== b.needed) return a.needed - b.needed;
        if (a.base !== b.base) return b.base - a.base;
        return a.index - b.index;
      });

    for (const candidate of thresholdCandidates) {
      if (remaining <= 0) break;
      const grant = Math.min(remaining, candidate.needed);
      allocations[candidate.id][arch] += grant;
      remaining -= grant;
    }

    if (remaining > 0) {
      const nonMaxFallback = unitEntries
        .filter((entry) => !entry.isMaxLevel)
        .sort((a, b) => {
          if (a.base !== b.base) return b.base - a.base;
          return a.index - b.index;
        })[0];
      const targetId = nonMaxFallback?.id ?? squadUnits[0].id;
      allocations[targetId][arch] += remaining;
    }
  }

  return allocations;
}

export function HarvestDistributionModal({
  isOpen,
  outcome,
  squadUnits,
  earnedPool,
  onConfirm,
  onOpenGuide
}: HarvestDistributionModalProps) {
  const retainedPool = useMemo(
    () => calculateRetainedPartyXp(earnedPool, outcome),
    [earnedPool?.fighter, earnedPool?.rogue, earnedPool?.mage, outcome]
  );

  const squadUnitIds = useMemo(
    () => squadUnits.map((u) => u.id).join(','),
    [squadUnits]
  );

  const initialAllocations = useMemo(() => {
    const map: Record<string, InBattleXp> = {};
    for (const u of squadUnits) {
      map[u.id] = { fighter: 0, rogue: 0, mage: 0 };
    }
    return map;
  }, [squadUnitIds]);

  const [allocations, setAllocations] = useState<Record<string, InBattleXp>>(initialAllocations);
  const [selectedUnitId, setSelectedUnitId] = useState<string>(squadUnits[0]?.id ?? '');

  useEffect(() => {
    if (isOpen) {
      setAllocations(initialAllocations);
      if (squadUnits[0]?.id) {
        setSelectedUnitId(squadUnits[0].id);
      }
    }
  }, [isOpen, squadUnitIds]);

  const selectedUnit = useMemo(() => {
    return squadUnits.find((u) => u.id === selectedUnitId) ?? squadUnits[0];
  }, [squadUnits, selectedUnitId]);

  const allocatedTotals = useMemo(() => {
    const totals: InBattleXp = { fighter: 0, rogue: 0, mage: 0 };
    for (const alloc of Object.values(allocations)) {
      totals.fighter += alloc.fighter ?? 0;
      totals.rogue += alloc.rogue ?? 0;
      totals.mage += alloc.mage ?? 0;
    }
    return totals;
  }, [allocations]);

  const remainingPool = useMemo(() => {
    return {
      fighter: Math.max(0, retainedPool.fighter - allocatedTotals.fighter),
      rogue: Math.max(0, retainedPool.rogue - allocatedTotals.rogue),
      mage: Math.max(0, retainedPool.mage - allocatedTotals.mage)
    };
  }, [retainedPool, allocatedTotals]);

  const totalRemaining =
    remainingPool.fighter + remainingPool.rogue + remainingPool.mage;
  const isPoolDepleted = totalRemaining === 0;

  const handleAutoFill = useCallback(() => {
    setAllocations(focusLevelUpPool(retainedPool, squadUnits));
  }, [squadUnits, retainedPool]);

  const handleAdjust = (unitId: string, archetype: keyof InBattleXp, delta: 1 | -1) => {
    if (delta === 1 && remainingPool[archetype] <= 0) return;
    const current = allocations[unitId]?.[archetype] ?? 0;
    if (delta === -1 && current <= 0) return;

    setAllocations((prev) => ({
      ...prev,
      [unitId]: {
        ...(prev[unitId] ?? { fighter: 0, rogue: 0, mage: 0 }),
        [archetype]: current + delta
      }
    }));
  };

  const handleReset = () => {
    setAllocations(initialAllocations);
  };

  const handleConfirm = () => {
    if (!isPoolDepleted) return;
    onConfirm(allocations);
  };

  if (!isOpen) return null;

  const isVictory = outcome === 'VICTORY';

  return (
    <div className="harvest-modal-backdrop" role="dialog" aria-modal="true" data-testid="harvest-modal">
      <div className="harvest-modal-card">
        {/* Header */}
        <div className="harvest-header">
          <span className={`harvest-badge ${isVictory ? 'victory' : 'defeat'}`}>
            {isVictory ? '✦ Bout Triumph — Bells Sound Twice!' : '🏳️ Honorable Yield'}
          </span>
          <h2>{isVictory ? 'Share Trail Experience' : 'Lessons from a Tough Bout'}</h2>
          <p>
            {isVictory
              ? 'Your company won the bout! Share the lessons learned among your staged wayfarers.'
              : "Your company yielded with honor and stepped to the sidelines. Half of the bout's experience carries back to the campfire."}
          </p>
          <div className="harvest-focus-tip font-ui" data-testid="harvest-focus-tip">
            <span>✦ Tip: Focus XP into one stat on a Wayfarer to reach their Req XP threshold and Ascend.</span>
            {onOpenGuide && (
              <button
                type="button"
                className="harvest-help-btn font-mono"
                onClick={() => onOpenGuide('xp-and-ascension')}
                aria-label="Open XP & Ascension guide"
                title="How XP & Class Ascension work"
                data-testid="harvest-help-btn"
              >
                ?
              </button>
            )}
          </div>
        </div>

        {onOpenGuide && (
          <SpriteHintBanner
            hintId="harvest-xp"
            message="Share your company's XP pool here! Focus one stat on a Wayfarer to cross their Req XP threshold and unlock Ascension, or click Focus Level-Ups."
            guideEntryId="xp-and-ascension"
            onOpenGuide={onOpenGuide}
          />
        )}

        {/* Pool Summary Ribbon */}
        <div className="harvest-pool-ribbon" data-testid="harvest-pool-ribbon">
          <div className="pool-ribbon-title">
            <span className="pool-label">Available Pool</span>
            <span className="pool-subtext">
              {totalRemaining > 0
                ? `${totalRemaining} XP remaining to allocate`
                : 'All XP distributed!'}
            </span>
          </div>

          <div className="pool-pills">
            {ARCHETYPES.map(({ key, label, icon }) => (
              <div
                key={key}
                className={`pool-pill pool-pill-${key} ${remainingPool[key] > 0 ? 'has-xp' : 'empty'}`}
                data-testid={`pool-pill-${key}`}
              >
                <span className="pill-icon">{icon}</span>
                <span className="pill-name">{label}</span>
                <span className="pill-val">
                  {remainingPool[key]}
                  <span className="pill-total"> / {retainedPool[key]}</span>
                </span>
              </div>
            ))}
          </div>

          <div className="pool-actions">
            <button
              type="button"
              className="btn-harvest-action btn-autofill"
              onClick={handleAutoFill}
              data-testid="harvest-autofill-btn"
            >
              ⚡ Focus Level-Ups
            </button>
            <button
              type="button"
              className="btn-harvest-action btn-reset"
              onClick={handleReset}
              data-testid="harvest-reset-btn"
            >
              ↺ Reset
            </button>
          </div>
        </div>

        {/* Main Content Layout: Left Dock, Right Inspector */}
        <div className="harvest-main-layout" data-testid="harvest-main-layout">
          {/* Squad Dock (Left) */}
          <div className="harvest-squad-dock" role="tablist" aria-label="Squad Members" data-testid="harvest-squad-dock">
            <div className="dock-header">
              <span className="dock-title">The Staging Dais</span>
              <span className="dock-count">{squadUnits.length} {squadUnits.length === 1 ? 'Wayfarer' : 'Wayfarers'}</span>
            </div>

            <div className="dock-list">
              {squadUnits.map((unit) => {
                const isSelected = unit.id === selectedUnit?.id;
                const tokenSrc = resolveTokenAssetPath(unit);
                const unitAlloc = allocations[unit.id] ?? { fighter: 0, rogue: 0, mage: 0 };
                const baseAcc = unit.progression?.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
                const currentLevel = unit.progression?.currentLevel ?? 0;
                const isMaxLevel = currentLevel >= MAX_LEVEL;
                const threshold = LEVEL_XP_THRESHOLDS[currentLevel] ?? 5;

                const totalUnitAlloc = (unitAlloc.fighter ?? 0) + (unitAlloc.rogue ?? 0) + (unitAlloc.mage ?? 0);
                const hasLevelReady = !isMaxLevel && (
                  (baseAcc.fighter ?? 0) + (unitAlloc.fighter ?? 0) >= threshold ||
                  (baseAcc.rogue ?? 0) + (unitAlloc.rogue ?? 0) >= threshold ||
                  (baseAcc.mage ?? 0) + (unitAlloc.mage ?? 0) >= threshold
                );

                return (
                  <button
                    key={unit.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`dock-unit-item ${isSelected ? 'active' : ''}`}
                    onClick={() => setSelectedUnitId(unit.id)}
                    data-testid={`dock-unit-${unit.id}`}
                  >
                    {tokenSrc ? (
                      <img src={tokenSrc} alt={unit.name} className="dock-token pixel-art" />
                    ) : (
                      <div className="dock-token-fallback">{unit.name.charAt(0)}</div>
                    )}
                    <div className="dock-meta">
                      <div className="dock-name-row">
                        <span className="dock-name">{unit.name}</span>
                        {hasLevelReady && (
                          <span className="dock-star-badge" title="Level Up Ready" data-testid={`dock-star-${unit.id}`}>★</span>
                        )}
                      </div>
                      <div className="dock-sub-row">
                        <span className="dock-class">
                          {unit.loadout?.activeClassId ? unit.loadout.activeClassId.toUpperCase() : 'NOVICE'}
                        </span>
                        <span className="dock-level">Lvl {currentLevel}</span>
                      </div>
                      <div className="dock-alloc-row">
                        <span className={`dock-alloc-badge ${totalUnitAlloc > 0 ? 'allocated' : ''}`}>
                          {totalUnitAlloc > 0 ? `+${totalUnitAlloc} XP` : '0 XP'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unit Inspector (Right) */}
          {selectedUnit && (() => {
            const unit = selectedUnit;
            const tokenSrc = resolveTokenAssetPath(unit);
            const unitAlloc = allocations[unit.id] ?? { fighter: 0, rogue: 0, mage: 0 };
            const baseAcc = unit.progression?.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
            const currentLevel = unit.progression?.currentLevel ?? 0;
            const isMaxLevel = currentLevel >= MAX_LEVEL;
            const threshold = LEVEL_XP_THRESHOLDS[currentLevel] ?? 5;

            return (
              <div className="harvest-inspector-panel" data-testid={`harvest-inspector-${unit.id}`}>
                <div className="inspector-header">
                  {tokenSrc ? (
                    <img src={tokenSrc} alt={unit.name} className="inspector-token pixel-art" />
                  ) : (
                    <div className="inspector-token-fallback">{unit.name.charAt(0)}</div>
                  )}
                  <div className="inspector-meta">
                    <span className="inspector-name">{unit.name}</span>
                    <div className="inspector-submeta">
                      <span className="unit-class-badge">
                        {unit.loadout?.activeClassId ? unit.loadout.activeClassId.toUpperCase() : 'NOVICE'}
                      </span>
                      <span className="unit-level-badge" data-testid={`unit-level-badge-${unit.id}`}>
                        Level {currentLevel} {!isMaxLevel ? `(Req: ${threshold} XP)` : '(MAX)'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="unit-stepper-list">
                  {ARCHETYPES.map(({ key, attrKey, label, icon, tag }) => {
                    const currentAlloc = unitAlloc[key] ?? 0;
                    const baseVal = baseAcc[key] ?? 0;
                    const attrRank = unit.baseAttributes?.[attrKey] ?? 0;
                    const canAdd = remainingPool[key] > 0;
                    const canSubtract = currentAlloc > 0;
                    const projectedVal = baseVal + currentAlloc;
                    const isThresholdMet = !isMaxLevel && projectedVal >= threshold;

                    return (
                      <div key={key} className={`stepper-row stepper-${key}`}>
                        <div className="stepper-label">
                          <span className="stepper-icon">{icon}</span>
                          <span className="stepper-tag">{tag}</span>
                          <span
                            className="stepper-attr-rank font-mono"
                            title={`Current ${label} Rank: ${attrRank}`}
                            data-testid={`stepper-rank-${unit.id}-${key}`}
                          >
                            {attrRank}
                          </span>
                        </div>

                        <div className="stepper-controls">
                          <button
                            type="button"
                            className="btn-step btn-minus"
                            disabled={!canSubtract}
                            onClick={() => handleAdjust(unit.id, key, -1)}
                            data-testid={`btn-minus-${unit.id}-${key}`}
                            aria-label={`Decrease ${label} XP for ${unit.name}`}
                          >
                            -
                          </button>
                          <span
                            className={`stepper-value ${currentAlloc > 0 ? 'allocated' : ''}`}
                            data-testid={`alloc-val-${unit.id}-${key}`}
                          >
                            {currentAlloc}
                          </span>
                          <button
                            type="button"
                            className="btn-step btn-plus"
                            disabled={!canAdd}
                            onClick={() => handleAdjust(unit.id, key, 1)}
                            data-testid={`btn-plus-${unit.id}-${key}`}
                            aria-label={`Increase ${label} XP for ${unit.name}`}
                          >
                            +
                          </button>
                        </div>

                        <div
                          className={`stepper-projected-pill ${isThresholdMet ? 'threshold-met' : ''} ${currentAlloc > 0 ? 'allocated' : ''}`}
                          data-testid={`projected-pill-${unit.id}-${key}`}
                        >
                          <span className="projected-val">{projectedVal} XP</span>
                          {isThresholdMet && (
                            <span className="milestone-star" data-testid={`milestone-star-${unit.id}-${key}`} aria-label="Level ready">
                              ★
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Footer Actions */}
        <div className="harvest-footer">
          <div
            className="harvest-confirm-wrapper"
            data-testid="harvest-confirm-wrapper"
            title={!isPoolDepleted ? 'Allocate all remaining XP to continue' : undefined}
          >
            <button
              type="button"
              className={`btn-harvest-confirm ${isVictory ? 'btn-victory' : 'btn-defeat'}`}
              disabled={!isPoolDepleted}
              onClick={handleConfirm}
              data-testid="harvest-confirm-btn"
            >
              {isVictory ? '✦ Return to The Nexus' : '⛺ Regroup at The Nexus'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
