import { CombatUnit } from '../../core/combat/types';
import { TargetPreview } from '../../core/combat/targetPreview';
import {
  formatConditionBadge,
  formatModifierBadge,
  getUnitStatusBadges
} from '../common/conditionBadges';
import {
  ConditionTooltipContent,
  ConditionBadgeItem
} from '../common/ConditionBadgeItem';
import {
  UnitCard,
  buildUnitStatEntries,
  getPassiveIcon,
  getPassiveChipState,
  PassiveTooltipContent,
  PassiveBadgeItem
} from '../common/UnitCard';
import { getClassDisplayName } from '../common/classDisplay';

export {
  formatConditionBadge,
  formatModifierBadge,
  ConditionTooltipContent,
  ConditionBadgeItem,
  getPassiveIcon,
  getPassiveChipState,
  PassiveTooltipContent,
  PassiveBadgeItem
};

function renderUnitStatusBadges(
  cu: CombatUnit,
  prefix: string,
  getUnitName: (id: string) => string
) {
  const entries = getUnitStatusBadges(cu, getUnitName);
  if (entries.length === 0) {
    return null;
  }

  return (
    <div className="active-modifiers-row">
      {entries.map((entry) => (
        <ConditionBadgeItem
          key={`${prefix}-${entry.key}`}
          badge={entry.badge}
          testId={`${prefix}-${entry.key}`}
        />
      ))}
    </div>
  );
}

export interface UnitStatusCardProps {
  readonly activeCu: CombatUnit | undefined;
  readonly targetPreview: TargetPreview | null;
  readonly hoveredUnitCu?: CombatUnit;
  readonly allUnits?: ReadonlyMap<string, CombatUnit>;
}

function formatRoleTitle(cu: CombatUnit): string {
  const level = cu.unit.progression?.currentLevel ?? 0;
  const className = getClassDisplayName(cu.unit.loadout?.activeClassId);
  return `Level ${level} ${className}`;
}

function buildCombatUnitCardProps(
  cu: CombatUnit,
  kicker: string,
  badgePrefix: string,
  passiveTestIdPrefix: string,
  getUnitName: (id: string) => string
) {
  const maxHp = cu.unit.effectiveVitals.maxHp;
  const maxAp = cu.unit.effectiveVitals.maxAp ?? 3;
  const stats = buildUnitStatEntries(cu, { unit: cu.unit, passives: cu.passives });
  const passives = (cu.passives ?? []).map((p) => {
    const { isReady, counterText, readyTag } = getPassiveChipState(cu, p);
    return {
      passive: p,
      isReady,
      counterText,
      readyTag,
      testId: `${passiveTestIdPrefix}-${p.id}`
    };
  });

  return {
    mode: 'combat' as const,
    unit: cu.unit,
    faction: cu.faction ?? cu.unit.faction ?? 'PLAYER',
    roleBadgeText: formatRoleTitle(cu),
    topBannerLabel: kicker,
    headerRight: (
      <span className="unit-card-initiative-meta font-mono">
        AP: {cu.currentAp}/{maxAp} • Initiative: {cu.initiativeGauge}/100
      </span>
    ),
    currentHp: cu.currentHp,
    maxHp,
    stats,
    passives,
    statusBadges: renderUnitStatusBadges(cu, badgePrefix, getUnitName)
  };
}

export function UnitStatusCard({
  activeCu,
  targetPreview,
  hoveredUnitCu,
  allUnits
}: UnitStatusCardProps) {
  if (!activeCu) return null;

  const isMomentumAdvantage =
    (activeCu.hexesMovedThisTurn ?? 0) >= 2 &&
    (activeCu.passives ?? []).some((p) => p.id === 'momentum');

  const inspectedCu =
    !targetPreview && hoveredUnitCu && hoveredUnitCu.unit.id !== activeCu.unit.id
      ? hoveredUnitCu
      : undefined;

  const getUnitName = (id: string) => allUnits?.get(id)?.unit.name ?? id;

  const activeCardProps = buildCombatUnitCardProps(
    activeCu,
    'Active Unit',
    'active',
    'passive-chip',
    getUnitName
  );

  const inspectedCardProps = inspectedCu
    ? buildCombatUnitCardProps(
        inspectedCu,
        'Inspected Unit',
        'insp',
        'inspected-passive-chip',
        getUnitName
      )
    : undefined;

  const hasTargetHp =
    targetPreview !== null &&
    targetPreview.targetCurrentHp !== undefined &&
    targetPreview.targetMaxHp !== undefined &&
    targetPreview.targetMaxHp > 0;
  const targetHpPercent = hasTargetHp
    ? Math.max(0, Math.min(100, (targetPreview!.targetCurrentHp! / targetPreview!.targetMaxHp!) * 100))
    : 0;

  const hasPreviewBadges =
    targetPreview !== null &&
    !targetPreview.isBlockedLoS &&
    ((activeCu.virtualElevation ?? 0) > 0 ||
      (activeCu.zeroedInStacks ?? 0) > 0 ||
      Boolean(targetPreview.abilityCyclePreview?.isRepeatBreak) ||
      Boolean(
        targetPreview.abilityCyclePreview &&
          !targetPreview.abilityCyclePreview.isRepeatBreak &&
          targetPreview.abilityCyclePreview.nextStep >= 2
      ) ||
      (targetPreview.elevationVantageRange !== undefined &&
        targetPreview.elevationVantageRange > 0) ||
      targetPreview.isFlankAdvantage ||
      isMomentumAdvantage);

  return (
    <div className="combat-status-overlay">
      {/* 1. Active Unit Status Card (Unified Hero Card) */}
      <UnitCard
        {...activeCardProps}
        className="unit-hud-card player-hud-card"
        testId="active-unit-card"
      />

      {/* 2. Target Hover Preview Card */}
      {targetPreview && (
        <div
          className={`target-preview-card ${targetPreview.isBlockedLoS ? 'blocked-los' : ''}`}
          data-testid="target-preview-card"
        >
          <div className="preview-header">
            <span className="preview-label">Target Preview</span>
            {targetPreview.isBlockedLoS ? (
              <span className="los-badge blocked">✖ Obstructed</span>
            ) : (
              <span className="los-badge clear">✔ Clear LoS</span>
            )}
          </div>
          <div className="preview-target-name">{targetPreview.targetName}</div>

          {/* Primary Target HP Bar */}
          {hasTargetHp && (
            <div className="preview-hp-block" data-testid="target-preview-hp">
              <div className="preview-hp-track">
                <div
                  className={`preview-hp-fill ${targetHpPercent <= 30 ? 'critical' : ''}`.trim()}
                  style={{ width: `${targetHpPercent}%` }}
                />
              </div>
              <span className="preview-hp-label font-mono">
                HP: {targetPreview.targetCurrentHp} / {targetPreview.targetMaxHp}
              </span>
            </div>
          )}

          {/* Active Conditions & Modifiers on Target (if present) */}
          {hoveredUnitCu && renderUnitStatusBadges(hoveredUnitCu, 'targ', getUnitName)}

          {targetPreview.isBlockedLoS ? (
            <div className="preview-blocked-msg">{targetPreview.blockReason}</div>
          ) : (
            <div className="preview-details-grid">
              <div>
                <span>Hit Chance:</span>{' '}
                <b className="text-gold preview-hit-percent">{targetPreview.toHitChance}%</b>
                {targetPreview.rollAdvantage === 'ADVANTAGE' && (
                  <span className="roll-advantage-badge adv" title="Rolling with Advantage (higher of 2d20)">
                    (Adv)
                  </span>
                )}
                {targetPreview.rollAdvantage === 'DISADVANTAGE' && (
                  <span className="roll-advantage-badge disadv" title="Rolling with Disadvantage (lower of 2d20)">
                    (Disadv)
                  </span>
                )}
              </div>
              <div>
                Target {targetPreview.defenseType}: <b>{targetPreview.targetDefense}</b>
              </div>
              <div className="preview-damage-row">
                Damage Profile: <b>{targetPreview.damageRange}</b>
              </div>
              {targetPreview.splashUnits && targetPreview.splashUnits.length > 0 && (
                <div className="preview-splash-list">
                  <div className="splash-list-title text-muted">Blast Targets ({targetPreview.splashUnits.length}):</div>
                  {targetPreview.splashUnits.map((sp) => (
                    <div key={sp.targetUnitId} className={`splash-target-item ${sp.isAlly ? 'text-danger' : ''}`}>
                      <span className="splash-target-name">{sp.isAlly ? '⚠ ' : '💥 '}{sp.targetName}</span>
                      <span className="splash-target-hit">{sp.toHitChance}% to hit</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {hasPreviewBadges && (
            <div className="preview-badges-row" data-testid="target-preview-badges">
              {(activeCu.virtualElevation ?? 0) > 0 && (
                <span
                  className="advantage-indicator-badge"
                  title="Coiled Apex: Virtual Height grants +2 Attack Roll and +2 Apex Strike Damage on this attack"
                  data-testid="target-preview-coiled-apex"
                >
                  🐉 Coiled Apex (+{activeCu.virtualElevation} Height, +2 Dmg)
                </span>
              )}
              {(activeCu.zeroedInStacks ?? 0) > 0 && (
                <span
                  className="advantage-indicator-badge"
                  title={`Zeroed In (${activeCu.zeroedInStacks}/3): Grants +${activeCu.zeroedInStacks} Attack Roll, +${activeCu.zeroedInStacks} Range${(activeCu.zeroedInStacks ?? 0) >= 3 ? ', and +1 AoE Radius' : ''}`}
                  data-testid="target-preview-zeroed-in"
                >
                  🔭 Zeroed In (+{activeCu.zeroedInStacks} Hit, +{activeCu.zeroedInStacks} Rng{(activeCu.zeroedInStacks ?? 0) >= 3 ? ', +1 AoE' : ''})
                </span>
              )}
              {targetPreview.abilityCyclePreview?.isRepeatBreak && (
                <span
                  className="advantage-indicator-badge warning"
                  title={targetPreview.abilityCyclePreview.breakWarning ?? `${targetPreview.abilityCyclePreview.passiveName}: Repeating this ability breaks your cycle`}
                  data-testid="target-preview-ability-cycle-warning"
                >
                  ⚠️ {targetPreview.abilityCyclePreview.breakWarning ?? `Breaks ${targetPreview.abilityCyclePreview.passiveName}`}
                </span>
              )}
              {targetPreview.abilityCyclePreview &&
                !targetPreview.abilityCyclePreview.isRepeatBreak &&
                targetPreview.abilityCyclePreview.nextStep >= 2 && (
                  <span
                    className="advantage-indicator-badge"
                    title={
                      targetPreview.abilityCyclePreview.willTriggerClimax
                        ? `${targetPreview.abilityCyclePreview.passiveName} (${targetPreview.abilityCyclePreview.nextStep}/${targetPreview.abilityCyclePreview.cycleLength}): Completes cycle and triggers climax bonus on connect`
                        : `${targetPreview.abilityCyclePreview.passiveName} (${targetPreview.abilityCyclePreview.nextStep}/${targetPreview.abilityCyclePreview.cycleLength}): Distinct attack advances cycle`
                    }
                    data-testid="target-preview-ability-cycle"
                  >
                    ⚔️ {targetPreview.abilityCyclePreview.passiveName} {targetPreview.abilityCyclePreview.nextStep}/{targetPreview.abilityCyclePreview.cycleLength}
                    {targetPreview.abilityCyclePreview.willTriggerClimax ? ' (Climax!)' : ''}
                  </span>
                )}
              {targetPreview.elevationVantageRange !== undefined && targetPreview.elevationVantageRange > 0 && (
                <span className="advantage-indicator-badge vantage" title={`High Ground Vantage extends ability reach by +${targetPreview.elevationVantageRange} hexes`}>
                  ✦ Vantage (+{targetPreview.elevationVantageRange} Range)
                </span>
              )}
              {targetPreview.isFlankAdvantage && (
                <span className="advantage-indicator-badge">
                  ✦ {targetPreview.combatArc === 'REAR' ? 'Rear' : 'Flank'} (+1d6)
                </span>
              )}
              {isMomentumAdvantage && (
                <span className="advantage-indicator-badge">✦ Advantage (Momentum)</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. Hovered Unit Card (Unified Hero Card) */}
      {!targetPreview && inspectedCardProps && (
        <UnitCard
          {...inspectedCardProps}
          className="inspected-hud-card"
          testId="inspected-unit-card"
        />
      )}
    </div>
  );
}
