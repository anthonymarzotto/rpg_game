import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { UnitStatusCard } from './UnitStatusCard';
import { createRecruit } from '../../core/units/unitFactory';
import { CombatUnit } from '../../core/combat/types';
import { TargetPreview } from '../../core/combat/targetPreview';

function createMockCombatUnit(overrides: Partial<CombatUnit> = {}): CombatUnit {
  const recruit = overrides.unit ?? createRecruit('hero-1', 'Hero');
  return {
    unit: recruit,
    faction: 'PLAYER',
    currentHp: 12,
    currentAp: 3,
    initiativeGauge: 50,
    isDefeated: false,
    inBattleXp: { fighter: 0, rogue: 0, mage: 0 },
    activeModifiers: [],
    activeConditions: [],
    abilityModifiers: [],
    abilities: [],
    passives: [],
    facing: 0,
    ...overrides
  };
}

function createMockTargetPreview(rollAdvantage?: 'ADVANTAGE' | 'DISADVANTAGE' | 'NORMAL'): TargetPreview {
  return {
    targetUnitId: 'enemy-1',
    targetName: 'Enemy Goblin',
    toHitChance: 55,
    targetDefense: 14,
    defenseType: 'Evasion',
    diceDescription: '1d6 + force',
    damageRange: '3 – 8 (Armor: 1)',
    isBlockedLoS: false,
    expectedDamage: 4.5,
    combatArc: 'FRONT',
    isFlankAdvantage: false,
    hasLoS: true,
    mitigation: 1,
    mitigationType: 'Armor',
    targetCurrentHp: 9,
    targetMaxHp: 15,
    rollAdvantage
  };
}

describe('UnitStatusCard Component', () => {
  it('renders (Adv) badge, target HP bar, and Armor label on physical Target Preview', () => {
    const activeCu = createMockCombatUnit();
    const targetPreview = createMockTargetPreview('ADVANTAGE');

    const html = renderToStaticMarkup(
      <UnitStatusCard activeCu={activeCu} targetPreview={targetPreview} />
    );

    expect(html).toContain('Hit Chance:');
    expect(html).toContain('(Adv)');
    expect(html).toContain('roll-advantage-badge adv');
    expect(html).not.toContain('(Disadv)');
    expect(html).toContain('data-testid="target-preview-hp"');
    expect(html).toContain('HP: 9 / 15');
    expect(html).toContain('(Armor: 1)');
    expect(html).not.toContain('(Soak:');
  });

  it('renders Ward label on magical Target Preview and omits target HP for ground AoE without center target', () => {
    const activeCu = createMockCombatUnit();
    const magicalPreview: TargetPreview = {
      ...createMockTargetPreview('NORMAL'),
      defenseType: 'Resolve',
      mitigationType: 'Ward',
      damageRange: '4 – 9 (Ward: 2)'
    };

    const html = renderToStaticMarkup(
      <UnitStatusCard activeCu={activeCu} targetPreview={magicalPreview} />
    );
    expect(html).toContain('(Ward: 2)');
    expect(html).toContain('HP: 9 / 15');

    const groundAoePreview: TargetPreview = {
      ...createMockTargetPreview('NORMAL'),
      targetUnitId: '',
      targetName: 'Ground Blast (2 targets)',
      targetCurrentHp: undefined,
      targetMaxHp: undefined,
      damageRange: '2 – 6 (Splash)'
    };
    const aoeHtml = renderToStaticMarkup(
      <UnitStatusCard activeCu={activeCu} targetPreview={groundAoePreview} />
    );
    expect(aoeHtml).not.toContain('data-testid="target-preview-hp"');
  });

  it('renders (Disadv) badge when target preview has Disadvantage', () => {
    const activeCu = createMockCombatUnit();
    const targetPreview = createMockTargetPreview('DISADVANTAGE');

    const html = renderToStaticMarkup(
      <UnitStatusCard activeCu={activeCu} targetPreview={targetPreview} />
    );

    expect(html).toContain('Hit Chance:');
    expect(html).toContain('(Disadv)');
    expect(html).toContain('roll-advantage-badge disadv');
    expect(html).not.toContain('(Adv)');
  });

  it('omits roll advantage badge when rollAdvantage is NORMAL', () => {
    const activeCu = createMockCombatUnit();
    const targetPreview = createMockTargetPreview('NORMAL');

    const html = renderToStaticMarkup(
      <UnitStatusCard activeCu={activeCu} targetPreview={targetPreview} />
    );

    expect(html).toContain('Hit Chance:');
    expect(html).not.toContain('(Adv)');
    expect(html).not.toContain('(Disadv)');
    expect(html).not.toContain('roll-advantage-badge');
  });

  it('renders Vantage badge when target preview includes elevationVantageRange', () => {
    const activeCu = createMockCombatUnit();
    const targetPreview = {
      ...createMockTargetPreview('ADVANTAGE'),
      elevationVantageRange: 2
    };

    const html = renderToStaticMarkup(
      <UnitStatusCard activeCu={activeCu} targetPreview={targetPreview} />
    );

    expect(html).toContain('✦ Vantage (+2 Range)');
    expect(html).toContain('advantage-indicator-badge vantage');
  });

  it('renders EXPOSED condition badge with target icon and debuff styling', () => {
    const activeCu = createMockCombatUnit();
    activeCu.activeConditions.push({
      type: 'EXPOSED',
      durationTurns: 1,
      sourceUnitId: 'knight'
    });

    const html = renderToStaticMarkup(
      <UnitStatusCard activeCu={activeCu} targetPreview={null} />
    );

    expect(html).toContain('🎯 EXPOSED (1t • knight): +Adv');
    expect(html).toContain('condition-exposed');
    expect(html).toContain('debuff');
    expect(html).toContain('condition-rich-tooltip');
    expect(html).toContain('Incoming attacks against this unit gain Advantage.');
    expect(html).not.toContain('title="EXPOSED');
  });

  it('resolves condition source unit name from allUnits map', () => {
    const activeCu = createMockCombatUnit();
    const garrick = createMockCombatUnit({
      unit: createRecruit('garrick-1', 'Garrick the Brave')
    });

    const allUnits = new Map<string, CombatUnit>([
      [activeCu.unit.id, activeCu],
      ['garrick-1', garrick]
    ]);

    activeCu.activeConditions.push({
      type: 'CHALLENGED',
      durationTurns: 2,
      sourceUnitId: 'garrick-1'
    });

    const html = renderToStaticMarkup(
      <UnitStatusCard activeCu={activeCu} targetPreview={null} allUnits={allUnits} />
    );

    expect(html).toContain('⚔️ CHALLENGED (2t • Garrick): Disadv');
    expect(html).toContain('Source: Garrick the Brave');
    expect(html).toContain('Must attack Garrick. Attacks directed at any other target suffer Disadvantage');
  });

  it('renders unified Hero Card for both Active Unit and Hovered Unit with HP bar, Initiative, and all 6 derived stats including SPD', () => {
    const activeCu = createMockCombatUnit({ initiativeGauge: 64 });
    const hoveredCu: CombatUnit = {
      ...createMockCombatUnit(),
      faction: 'ENEMY' as const,
      unit: createRecruit('enemy-goblin', 'Sneaky Goblin', { faction: 'ENEMY' }),
      currentHp: 7,
      currentAp: 2,
      initiativeGauge: 78
    };

    const html = renderToStaticMarkup(
      <UnitStatusCard
        activeCu={activeCu}
        targetPreview={null}
        hoveredUnitCu={hoveredCu}
      />
    );

    expect(html).toContain('data-testid="active-unit-card"');
    expect(html).toContain('Initiative: 64/100');
    expect(html).toContain('data-testid="inspected-unit-card"');
    expect(html).toContain('Inspected Unit');
    expect(html).toContain('Sneaky Goblin');
    expect(html).toContain('Level 0 Novice');
    expect(html).toContain('Initiative: 78/100');
    expect(html).toContain('HP: 7 / 12');
    // Both cards share the 6-column stat strip including SPD
    const spdMatches = html.match(/data-testid="unit-stat-speed"/g) ?? [];
    expect(spdMatches).toHaveLength(2);
    // Pinned card controls and old CTB Gauge wording are gone
    expect(html).not.toContain('btn-unpin');
    expect(html).not.toContain('EQUIPPED ABILITIES:');
    expect(html).not.toContain('Gauge:');
    expect(html).not.toContain('hud-xp-tracker');
  });

  describe('HUD Simplification', () => {
    it('omits individual XP trackers from player combat status cards', () => {
      const activeCu = createMockCombatUnit();
      const html = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={null} />
      );

      expect(html).not.toContain('hud-xp-tracker');
      expect(html).not.toContain('XP PROGRESS');
    });

    it('renders secondary splash targets and friendly fire indicators in target preview', () => {
      const activeCu = createMockCombatUnit();
      const targetPreview: TargetPreview = {
        ...createMockTargetPreview('NORMAL'),
        splashUnits: [
          {
            targetUnitId: 'enemy-2',
            targetName: 'Secondary Enemy',
            toHitChance: 65,
            targetDefense: 10,
            defenseType: 'Resolve',
            minDamage: 1,
            maxDamage: 4,
            expectedDamage: 2.5,
            mitigation: 0,
            isAlly: false
          },
          {
            targetUnitId: 'ally-1',
            targetName: 'Friendly Fighter',
            toHitChance: 50,
            targetDefense: 12,
            defenseType: 'Resolve',
            minDamage: 1,
            maxDamage: 4,
            expectedDamage: 2.0,
            mitigation: 0,
            isAlly: true
          }
        ]
      };

      const html = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={targetPreview} />
      );

      expect(html).toContain('Blast Targets (2)');
      expect(html).toContain('Secondary Enemy');
      expect(html).toContain('Friendly Fighter');
      expect(html).toContain('⚠ Friendly Fighter');
      expect(html).toContain('text-danger');
    });

    it('renders passive chips with rich in-engine tooltips and no native browser title attribute', () => {
      const activeCu = createMockCombatUnit({
        passives: [
          {
            id: 'momentum',
            name: 'Momentum',
            description: 'Moving 2 or more hexes in a turn grants Advantage on your next attack.',
            hook: 'ON_MOVE'
          },
          {
            id: 'unyielding',
            name: 'Unyielding',
            description: 'Gain +2 Armor while at or below 50% HP.',
            hook: 'ALWAYS'
          }
        ],
        hexesMovedThisTurn: 2
      });

      const html = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={null} />
      );

      expect(html).toContain('passive-chip-badge');
      expect(html).toContain('ready-glow');
      expect(html).toContain('passive-hover-tooltip');
      expect(html).toContain('⚡ Momentum');
      expect(html).toContain('ADVANTAGE READY');
      expect(html).toContain('Moving 2 or more hexes in a turn grants Advantage on your next attack.');
      expect(html).toContain('🛡️ Unyielding');
      expect(html).toContain('Gain +2 Armor while at or below 50% HP.');
      expect(html).not.toContain('title="Moving 2 or more hexes');
      expect(html).not.toContain('title="Gain +2 Armor');
    });

    it('renders passive chips with rich tooltips on hovered units without title attributes', () => {
      const activeCu = createMockCombatUnit({ unit: createRecruit('p1', 'Active Hero') });
      const hoveredCu = createMockCombatUnit({
        faction: 'ENEMY',
        unit: createRecruit('e1', 'Shadow Stalker', { faction: 'ENEMY' }),
        passives: [
          {
            id: 'elusive_stride',
            name: 'Elusive Stride',
            description: 'Disengaging or moving through threatened hexes costs 0 additional AP.',
            hook: 'ALWAYS'
          }
        ]
      });

      const html = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={null} hoveredUnitCu={hoveredCu} />
      );

      expect(html).toContain('inspected-passive-chip-elusive_stride');
      expect(html).toContain('passive-hover-tooltip');
      expect(html).toContain('💨 Elusive Stride');
      expect(html).toContain('Disengaging or moving through threatened hexes costs 0 additional AP.');
      expect(html).not.toContain('title="Disengaging or moving through');
    });

    it('surfaces armed Coiled Apex virtual height on passive chip, buff pill, hovered card, and target preview (B.18)', () => {
      const coiledPassive = {
        id: 'coiled_apex',
        name: 'Coiled Apex',
        description: 'Grants Apex Strike and Coiled Readiness.',
        hook: 'ALWAYS' as const,
        unspentApVirtualHeight: true,
        lowerElevationDamageBonus: 2
      };
      const activeCu = createMockCombatUnit({
        virtualElevation: 1,
        passives: [coiledPassive]
      });
      const hoveredCu = createMockCombatUnit({
        unit: createRecruit('p2', 'Hovered Dragoon'),
        virtualElevation: 1,
        passives: [coiledPassive]
      });

      const previewHtml = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={createMockTargetPreview('NORMAL')} />
      );
      expect(previewHtml).toContain('passive-chip-coiled_apex');
      expect(previewHtml).toContain('ready-glow');
      expect(previewHtml).toContain('(+1 Height)');
      expect(previewHtml).toContain('COILED (+1 HEIGHT)');
      expect(previewHtml).toContain('active-virtual-elevation');
      expect(previewHtml).toContain('🐉 COILED APEX (+1 Height)');
      expect(previewHtml).toContain('target-preview-coiled-apex');
      expect(previewHtml).toContain('🐉 Coiled Apex (+1 Height, +2 Dmg)');

      const hoveredHtml = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={null} hoveredUnitCu={hoveredCu} />
      );
      expect(hoveredHtml).toContain('inspected-passive-chip-coiled_apex');
      expect(hoveredHtml).toContain('insp-virtual-elevation');
    });

    it('surfaces Zeroed In calibration stacks on passive chip, buff pill, hovered card, and target preview', () => {
      const zeroedInPassive = {
        id: 'zeroed_in',
        name: 'Zeroed In',
        description: 'Gains stationary calibration stacks at turn end.',
        hook: 'ALWAYS' as const,
        stationaryCalibration: true
      };
      const activeCu = createMockCombatUnit({
        zeroedInStacks: 3,
        passives: [zeroedInPassive]
      });
      const hoveredCu = createMockCombatUnit({
        unit: createRecruit('p2', 'Hovered Ballistician'),
        zeroedInStacks: 2,
        passives: [zeroedInPassive]
      });

      const previewHtml = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={createMockTargetPreview('NORMAL')} />
      );
      expect(previewHtml).toContain('passive-chip-zeroed_in');
      expect(previewHtml).toContain('ready-glow');
      expect(previewHtml).toContain('(3/3)');
      expect(previewHtml).toContain('MAX CALIBRATION (3/3)');
      expect(previewHtml).toContain('active-zeroed-in');
      expect(previewHtml).toContain('🔭 ZEROED IN (3/3)');
      expect(previewHtml).toContain('+1 AoE Radius (Max Stacks)');
      expect(previewHtml).toContain('target-preview-zeroed-in');
      expect(previewHtml).toContain('🔭 Zeroed In (+3 Hit, +3 Rng, +1 AoE)');

      const hoveredHtml = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={null} hoveredUnitCu={hoveredCu} />
      );
      expect(hoveredHtml).toContain('inspected-passive-chip-zeroed_in');
      expect(hoveredHtml).toContain('(2/3)');
      expect(hoveredHtml).toContain('insp-zeroed-in');
      expect(hoveredHtml).toContain('🔭 ZEROED IN (2/3)');
    });

    it('surfaces Fluid Arsenal cycle progress, tracked ability tooltip, climax badge, and repeat-break warning', async () => {
      const { FLUID_ARSENAL } = await import('../../data/packages/weaponMaster');
      const activeCu = createMockCombatUnit({
        abilityCycleIds: ['bill_hook_and_cleave', 'feinting_dirk'],
        passives: [FLUID_ARSENAL]
      });
      const hoveredCu = createMockCombatUnit({
        unit: createRecruit('p2', 'Hovered Weapon Master'),
        abilityCycleIds: ['bill_hook_and_cleave'],
        passives: [FLUID_ARSENAL]
      });

      const climaxPreview = {
        ...createMockTargetPreview('NORMAL'),
        abilityCyclePreview: {
          passiveName: 'Fluid Arsenal',
          nextStep: 3,
          cycleLength: 3,
          willTriggerClimax: true,
          isRepeatBreak: false
        }
      };
      const climaxHtml = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={climaxPreview} />
      );
      expect(climaxHtml).toContain('passive-chip-fluid_arsenal');
      expect(climaxHtml).toContain('(2/3)');
      expect(climaxHtml).toContain('TEMPO SURGE READY');
      expect(climaxHtml).toContain('active-ability-cycle');
      expect(climaxHtml).toContain('⚔️ Arsenal 2/3');
      expect(climaxHtml).toContain('<span class="rich-tooltip-duration">Persistent</span>');
      expect(climaxHtml).toContain('class="rich-tooltip-detail"');
      expect(climaxHtml).toContain('Used:');
      expect(climaxHtml).toContain('Bill-Hook &amp; Cleave, Feinting Dirk');
      expect(climaxHtml).toContain('triggers Tempo Surge');
      expect(climaxHtml).toContain('target-preview-ability-cycle');
      expect(climaxHtml).toContain('Fluid Arsenal 3/3 (Climax!)');

      const breakPreview = {
        ...createMockTargetPreview('NORMAL'),
        abilityCyclePreview: {
          passiveName: 'Fluid Arsenal',
          nextStep: 1,
          cycleLength: 3,
          willTriggerClimax: false,
          isRepeatBreak: true,
          breakWarning: 'Breaks Fluid Arsenal cycle (2/3)'
        }
      };
      const breakHtml = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={breakPreview} />
      );
      expect(breakHtml).toContain(
        '<div class="preview-header"><span class="preview-label">Target Preview</span><span class="los-badge clear">✔ Clear LoS</span></div>'
      );
      expect(breakHtml).toContain('data-testid="target-preview-badges"');
      expect(breakHtml).toContain('target-preview-ability-cycle-warning');
      expect(breakHtml).toContain('Breaks Fluid Arsenal cycle (2/3)');

      const hoveredHtml = renderToStaticMarkup(
        <UnitStatusCard activeCu={activeCu} targetPreview={null} hoveredUnitCu={hoveredCu} />
      );
      expect(hoveredHtml).toContain('inspected-passive-chip-fluid_arsenal');
      expect(hoveredHtml).toContain('insp-ability-cycle');
      expect(hoveredHtml).toContain('⚔️ Arsenal 1/3');
    });
  });
});
