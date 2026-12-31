// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act, fireEvent, cleanup } from '@testing-library/react';
import {
  DICE_TRAY_TIMINGS,
  MULTI_STRIKE_TRAY_TIMINGS,
  DiceTumblerTray,
  SvgD20,
  SvgDamageDie
} from './DiceTumblerTray';
import { DiceRollBreakdown, StrikeBreakdownEntry } from '../../core/combat/types';
import { createRecruit } from '../../core/units/unitFactory';

function advanceToStage(target: 'STAGE1_SETTLE' | 'STAGE2_TUMBLE' | 'STAGE2_SETTLE') {
  act(() => {
    vi.advanceTimersByTime(DICE_TRAY_TIMINGS.STAGE1_TUMBLE_MS);
  });
  if (target === 'STAGE1_SETTLE') return;
  act(() => {
    vi.advanceTimersByTime(DICE_TRAY_TIMINGS.STAGE1_SETTLE_MS);
  });
  if (target === 'STAGE2_TUMBLE') return;
  act(() => {
    vi.advanceTimersByTime(DICE_TRAY_TIMINGS.STAGE2_TUMBLE_MS);
  });
}

describe('DiceTumblerTray Component', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const baseBreakdown: DiceRollBreakdown = {
    d20Rolls: [15],
    keptD20: 15,
    advantage: 'NORMAL',
    netModifier: 3,
    totalScore: 18,
    targetDefense: 12,
    defenseType: 'Evasion',
    hitOutcome: 'SOLID_HIT',
    damageDice: [{ sides: 8, roll: 5 }],
    damageModifier: 3,
    totalDamage: 6,
    mitigation: 2,
    mitigationType: 'Armor'
  };

  it('withholds resolved attack score during STAGE1_TUMBLE and reveals it on STAGE1_SETTLE (UX.11)', () => {
    const onComplete = vi.fn();
    const { container } = render(
      <DiceTumblerTray
        attackerName="Garrick"
        targetName="Ash Infiltrator"
        abilityName="Lance Charge"
        diceBreakdown={baseBreakdown}
        onComplete={onComplete}
      />
    );

    const tumbleHtml = container.innerHTML;
    expect(tumbleHtml).toContain('Garrick');
    expect(tumbleHtml).toContain('Ash Infiltrator');
    expect(tumbleHtml).toContain('Lance Charge');
    expect(tumbleHtml).toContain('Evasion 12');
    expect(tumbleHtml).toContain('Rolling vs Evasion 12...');
    expect(tumbleHtml).not.toContain('score-val');

    advanceToStage('STAGE1_SETTLE');
    const settleHtml = container.innerHTML;
    expect(settleHtml).toContain('18');
    expect(settleHtml).toContain('vs 12');
    expect(settleHtml).toContain('SOLID HIT!');
  });

  it('withholds resolved damage equation during STAGE2_TUMBLE and reveals soak math on STAGE2_SETTLE (UX.11, B.14)', () => {
    const { container } = render(
      <DiceTumblerTray
        attackerName="Warrior"
        targetName="Target"
        abilityName="Strike"
        diceBreakdown={baseBreakdown}
        onComplete={vi.fn()}
      />
    );

    advanceToStage('STAGE2_TUMBLE');
    const stage2TumbleHtml = container.innerHTML;
    expect(stage2TumbleHtml).toContain('Rolling Damage Dice...');
    expect(stage2TumbleHtml).not.toContain('6 DMG');
    expect(stage2TumbleHtml).not.toContain('- 2 Armor');

    act(() => {
      vi.advanceTimersByTime(DICE_TRAY_TIMINGS.STAGE2_TUMBLE_MS);
    });
    const stage2SettleHtml = container.innerHTML;
    expect(stage2SettleHtml).toContain('Damage Roll');
    expect(stage2SettleHtml).toContain('d8');
    expect(stage2SettleHtml).toContain('- 2 Armor');
    expect(stage2SettleHtml).toContain('6 DMG');
  });

  it('renders concise MISS stamp on missed attack check settle (UX.6)', () => {
    const missBreakdown: DiceRollBreakdown = {
      ...baseBreakdown,
      d20Rolls: [4],
      keptD20: 4,
      totalScore: 7,
      hitOutcome: 'MISS',
      totalDamage: 0
    };

    const { container } = render(
      <DiceTumblerTray
        attackerName="Rogue"
        targetName="Target"
        abilityName="Strike"
        diceBreakdown={missBreakdown}
        onComplete={vi.fn()}
      />
    );

    advanceToStage('STAGE1_SETTLE');
    const html = container.innerHTML;
    expect(html).toContain('stamp-miss');
    expect(html).toContain('>MISS<');
    expect(html).not.toContain('EVADED / MISS');
  });

  it('renders dual dice and advantage pill under ADVANTAGE', () => {
    const advantageBreakdown: DiceRollBreakdown = {
      ...baseBreakdown,
      advantage: 'ADVANTAGE',
      d20Rolls: [7, 16],
      keptD20: 16,
      totalScore: 19
    };

    const { container } = render(
      <DiceTumblerTray
        attackerName="Rogue"
        targetName="Target"
        abilityName="Quick Thrust"
        diceBreakdown={advantageBreakdown}
        onComplete={vi.fn()}
      />
    );

    const html = container.innerHTML;
    expect(html).toContain('ADVANTAGE');
    expect(html).toContain('Quick Thrust');
    expect(html).toContain('die-d20');
  });

  it('renders dual dice and disadvantage pill under DISADVANTAGE with spoiler-free layout', () => {
    const disadvantageBreakdown: DiceRollBreakdown = {
      ...baseBreakdown,
      advantage: 'DISADVANTAGE',
      d20Rolls: [18, 5],
      keptD20: 5,
      totalScore: 8,
      hitOutcome: 'MISS',
      totalDamage: 0
    };

    const { container } = render(
      <DiceTumblerTray
        attackerName="Rogue"
        targetName="Target"
        abilityName="Strike"
        diceBreakdown={disadvantageBreakdown}
        onComplete={vi.fn()}
      />
    );

    const html = container.innerHTML;
    expect(html).toContain('DISADVANTAGE');
    // Spoiler-free layout preserves the two-stage layout while pending
    expect(html).toContain('stage-damage');
    expect(html).toContain('Awaiting Attack Check...');
    expect(html).toContain('die-d20');
  });

  it('omits stage-damage only when ability has no damage dice at all', () => {
    const noDamageBreakdown: DiceRollBreakdown = {
      ...baseBreakdown,
      damageDice: [],
      totalDamage: 0
    };

    const { container } = render(
      <DiceTumblerTray
        attackerName="Cleric"
        targetName="Target"
        abilityName="Bless"
        diceBreakdown={noDamageBreakdown}
        onComplete={vi.fn()}
      />
    );

    expect(container.innerHTML).not.toContain('stage-damage');
  });

  it('renders critical hit stamp and flare on CRITICAL_HIT', () => {
    const critBreakdown: DiceRollBreakdown = {
      ...baseBreakdown,
      d20Rolls: [20],
      keptD20: 20,
      totalScore: 23,
      hitOutcome: 'CRITICAL_HIT'
    };

    const { container } = render(
      <DiceTumblerTray
        attackerName="Warrior"
        targetName="Target"
        abilityName="Power Strike"
        diceBreakdown={critBreakdown}
        onComplete={vi.fn()}
      />
    );

    advanceToStage('STAGE1_SETTLE');
    const html = container.innerHTML;
    expect(html).toContain('Power Strike');
    expect(html).toContain('score-val crit');
    expect(html).toContain('CRITICAL HIT!');
  });

  it('renders Shining Force player-anchored diorama rotations and transitions target HP / DEFEATED state on STAGE2_SETTLE', () => {
    const attacker = createRecruit('att', 'Garrick', { faction: 'PLAYER' });
    const target = createRecruit('def', 'Goblin', { faction: 'ENEMY' });

    const { container } = render(
      <DiceTumblerTray
        attackerName="Garrick"
        targetName="Goblin"
        abilityName="Strike"
        diceBreakdown={baseBreakdown}
        attackerUnit={attacker}
        targetUnit={target}
        attackerHp={16}
        attackerMaxHp={20}
        targetHpBefore={6}
        targetHpAfter={0}
        targetMaxHp={14}
        onComplete={vi.fn()}
      />
    );

    advanceToStage('STAGE2_TUMBLE');
    const rollingHtml = container.innerHTML;
    expect(rollingHtml).toContain('data-attack-direction="FG_TO_BG"');
    expect(rollingHtml).toContain('north-west.png');
    expect(rollingHtml).toContain('south-east.png');
    expect(rollingHtml).toContain('16/20');
    expect(rollingHtml).toContain('6/14');
    expect(rollingHtml).not.toContain('clash-defeated-skull-overlay');
    expect(rollingHtml).not.toContain('diorama-callout');

    act(() => {
      vi.advanceTimersByTime(DICE_TRAY_TIMINGS.STAGE2_TUMBLE_MS);
    });
    const settledHtml = container.innerHTML;
    expect(settledHtml).toContain('0/14');
    expect(settledHtml).toContain('clash-defeated-skull-overlay');
    expect(settledHtml).toContain('🏳️');
    expect(settledHtml).toContain('clash-defeated');
    expect(settledHtml).toContain('data-testid="vfx-melee-slash"');
    expect(settledHtml).toContain('data-testid="diorama-callout"');
    expect(settledHtml).toContain('-6');
  });

  it('renders SvgD20 component correctly', () => {
    const { container } = render(
      <SvgD20 value={18} displayNumber={18} isCrit={true} />
    );
    const html = container.innerHTML;

    expect(html).toContain('dice-d20');
    expect(html).toContain('18');
  });

  it('renders SvgDamageDie component for d4, d6, d8, d10, and d12 correctly', () => {
    const { container: c4 } = render(<SvgDamageDie die={{ sides: 4, roll: 3 }} displayNumber={3} />);
    expect(c4.innerHTML).toContain('sides-4');
    expect(c4.innerHTML).toContain('d4-outer-border');

    const { container: c6 } = render(<SvgDamageDie die={{ sides: 6, roll: 4 }} displayNumber={4} />);
    expect(c6.innerHTML).toContain('sides-6');
    expect(c6.innerHTML).toContain('d6-outer-border');

    const { container: c8 } = render(<SvgDamageDie die={{ sides: 8, roll: 6 }} displayNumber={6} />);
    expect(c8.innerHTML).toContain('sides-8');
    expect(c8.innerHTML).toContain('d8-outer-diamond');

    const { container: c10 } = render(<SvgDamageDie die={{ sides: 10, roll: 9 }} displayNumber={9} />);
    expect(c10.innerHTML).toContain('sides-10');
    expect(c10.innerHTML).toContain('d10-outer-border');

    const { container: c12 } = render(<SvgDamageDie die={{ sides: 12, roll: 11 }} displayNumber={11} />);
    expect(c12.innerHTML).toContain('sides-12');
    expect(c12.innerHTML).toContain('d12-center-pentagon');
  });

  it('renders attack-roll-tooltip on hover when modifierBreakdown is present (B.13)', () => {
    const breakdownWithMods: DiceRollBreakdown = {
      ...baseBreakdown,
      netModifier: 0,
      totalScore: 15,
      modifierBreakdown: [
        { label: 'Finesse', value: 2, source: 'ATTRIBUTE' },
        { label: 'Low Ground', value: -2, source: 'ELEVATION' }
      ]
    };

    const { container } = render(
      <DiceTumblerTray
        attackerName="Archer"
        targetName="Sentry"
        abilityName="Shoot"
        diceBreakdown={breakdownWithMods}
        onComplete={vi.fn()}
      />
    );

    advanceToStage('STAGE1_SETTLE');
    const trigger = container.querySelector('.has-tooltip');
    expect(trigger).not.toBeNull();
    fireEvent.mouseEnter(trigger!);

    const bodyHtml = document.body.innerHTML;
    expect(bodyHtml).toContain('attack-roll-tooltip');
    expect(bodyHtml).toContain('Attack Roll Formula');
    expect(bodyHtml).toContain('Low Ground');
    expect(bodyHtml).toContain('-2');
    expect(bodyHtml).toContain('Finesse');
    expect(bodyHtml).toContain('+2');
  });

  it('renders damage-roll-tooltip on hover inside Stage 2 equation when damageBreakdownComponents is present (UX.14)', () => {
    const breakdownWithDmgComponents: DiceRollBreakdown = {
      ...baseBreakdown,
      damageBreakdownComponents: [
        { label: 'Base Dice (1d8)', value: 5, source: 'DICE' },
        { label: 'Force Bonus', value: 3, source: 'ATTRIBUTE' },
        { label: 'Target Armor', value: -2, source: 'MITIGATION' }
      ]
    };

    const { container } = render(
      <DiceTumblerTray
        attackerName="Warrior"
        targetName="Sentry"
        abilityName="Strike"
        diceBreakdown={breakdownWithDmgComponents}
        onComplete={vi.fn()}
      />
    );

    advanceToStage('STAGE2_SETTLE');
    const trigger = container.querySelector('.stage-damage .has-tooltip');
    expect(trigger).not.toBeNull();
    fireEvent.mouseEnter(trigger!);

    const bodyHtml = document.body.innerHTML;
    expect(bodyHtml).toContain('damage-roll-tooltip');
    expect(bodyHtml).toContain('Damage Breakdown');
    expect(bodyHtml).toContain('Base Dice (1d8)');
    expect(bodyHtml).toContain('Force Bonus');
    expect(bodyHtml).toContain('Target Armor');
  });

  it('keeps defending player anchored in foreground-right on hostile attacks and applies faction classes', () => {
    const enemyAttacker = { ...createRecruit('enemy-1', 'Ash Bandit'), faction: 'ENEMY' as const };
    const playerTarget = { ...createRecruit('player-1', 'Garrick'), faction: 'PLAYER' as const };

    const { container } = render(
      <DiceTumblerTray
        attackerName="Ash Bandit"
        targetName="Garrick"
        abilityName="Slash"
        diceBreakdown={{ ...baseBreakdown, damageModifier: 0, mitigation: 0 }}
        attackerUnit={enemyAttacker}
        targetUnit={playerTarget}
        attackerHp={12}
        attackerMaxHp={15}
        targetHpBefore={20}
        targetHpAfter={14}
        targetMaxHp={20}
        onComplete={vi.fn()}
      />
    );

    advanceToStage('STAGE2_SETTLE');
    const html = container.innerHTML;

    // Hostile attack keeps player in foreground-right (north-west) and enemy in background-left (south-east)
    expect(html).toContain('data-attack-direction="BG_TO_FG"');
    expect(html).toContain('sprite-bg attacker-token faction-enemy');
    expect(html).toContain('sprite-fg target-token faction-player');
    expect(html).toContain('south-east.png');
    expect(html).toContain('north-west.png');

    // Zero damage modifier (+0) is omitted from Stage 2 equation
    expect(html).not.toContain('>+0<');
  });

  it('falls back to attacker foreground on same-faction clashes and renders elevation, biome, and delivery VFX', () => {
    const charmedA = createRecruit('p1', 'Aria', { faction: 'PLAYER' });
    const charmedB = createRecruit('p2', 'Bram', { faction: 'PLAYER' });

    const { container: rangedContainer } = render(
      <DiceTumblerTray
        attackerName="Aria"
        targetName="Bram"
        abilityName="Longshot"
        diceBreakdown={baseBreakdown}
        attackerUnit={charmedA}
        targetUnit={charmedB}
        attackDelivery="RANGED"
        biome="glacier"
        attackerSurface="ice"
        targetSurface="rock"
        attackerElevation={2}
        targetElevation={0}
        backgroundConfig={{
          image: './assets/backgrounds/background2.webp',
          scale: 1.15,
          translateX: 0,
          translateY: 0,
          flipX: false
        }}
        onComplete={vi.fn()}
      />
    );

    advanceToStage('STAGE1_SETTLE');
    const rangedTumbleHtml = rangedContainer.innerHTML;
    expect(rangedTumbleHtml).toContain('data-attack-direction="FG_TO_BG"');
    expect(rangedTumbleHtml).toContain('data-attack-delivery="RANGED"');
    expect(rangedTumbleHtml).toContain('data-testid="vfx-ranged-projectile"');
    expect(rangedTumbleHtml).toContain('data-surface="ice"');
    expect(rangedTumbleHtml).toContain('data-surface="rock"');
    expect(rangedTumbleHtml).toContain('data-elevation-offset="-18"');
    expect(rangedTumbleHtml).toContain('data-testid="diorama-fg-hex-pedestal"');
    expect(rangedTumbleHtml).toContain('data-testid="diorama-bg-hex-pedestal"');
    expect(rangedTumbleHtml).not.toContain('HIGH GROUND');
    expect(rangedTumbleHtml).toContain('background2.webp');

    cleanup();

    const { container: magicContainer } = render(
      <DiceTumblerTray
        attackerName="Aria"
        targetName="Bram"
        abilityName="Arcane Bolt"
        diceBreakdown={baseBreakdown}
        attackerUnit={charmedA}
        targetUnit={charmedB}
        attackDelivery="MAGIC"
        onComplete={vi.fn()}
      />
    );
    expect(magicContainer.innerHTML).toContain('data-testid="diorama-magic-sigil"');

    advanceToStage('STAGE2_SETTLE');
    expect(magicContainer.innerHTML).toContain('data-testid="vfx-magic-impact"');
  });

  it('renders in-stage MISS callout on STAGE1_SETTLE miss', () => {
    const missBreakdown: DiceRollBreakdown = {
      ...baseBreakdown,
      d20Rolls: [3],
      keptD20: 3,
      totalScore: 6,
      hitOutcome: 'MISS',
      totalDamage: 0
    };

    const { container } = render(
      <DiceTumblerTray
        attackerName="Rogue"
        targetName="Target"
        abilityName="Strike"
        diceBreakdown={missBreakdown}
        onComplete={vi.fn()}
      />
    );

    advanceToStage('STAGE1_SETTLE');
    const html = container.innerHTML;
    expect(html).toContain('data-testid="diorama-callout"');
    expect(html).toContain('MISS!');
  });

  it('plays rapid multi-beat combo strikes inside a single diorama with live pills, HP steps, Cadence/Stagger badges, and click skip', () => {
    const strikes: StrikeBreakdownEntry[] = [
      {
        strikeIndex: 1,
        targetHpBefore: 30,
        targetHpAfter: 26,
        cadenceStacksAfter: 1,
        diceBreakdown: {
          ...baseBreakdown,
          d20Rolls: [12],
          keptD20: 12,
          netModifier: 2,
          totalScore: 14,
          hitOutcome: 'SOLID_HIT',
          damageDice: [{ sides: 4, roll: 3 }],
          damageModifier: 3,
          totalDamage: 4
        }
      },
      {
        strikeIndex: 2,
        targetHpBefore: 26,
        targetHpAfter: 22,
        cadenceStacksAfter: 2,
        triggeredStagger: true,
        diceBreakdown: {
          ...baseBreakdown,
          d20Rolls: [10],
          keptD20: 10,
          netModifier: 4,
          totalScore: 14,
          hitOutcome: 'SOLID_HIT',
          damageDice: [{ sides: 4, roll: 3 }],
          damageModifier: 3,
          totalDamage: 4
        }
      },
      {
        strikeIndex: 3,
        targetHpBefore: 22,
        targetHpAfter: 22,
        cadenceStacksAfter: 2,
        diceBreakdown: {
          ...baseBreakdown,
          d20Rolls: [3],
          keptD20: 3,
          netModifier: 6,
          totalScore: 9,
          hitOutcome: 'MISS',
          damageDice: [],
          damageModifier: 3,
          totalDamage: 0
        }
      }
    ];

    const onComplete = vi.fn();
    const { getByTestId, queryByTestId } = render(
      <DiceTumblerTray
        attackerName="Pugilist"
        targetName="Raider"
        abilityName="Flurry of Blows"
        diceBreakdown={strikes[0].diceBreakdown}
        strikeBreakdowns={strikes}
        targetHpBefore={30}
        targetHpAfter={22}
        targetMaxHp={30}
        onComplete={onComplete}
      />
    );

    // Strike 1 starts with combo strip visible and target HP at 30/30
    expect(getByTestId('diorama-combo-strip')).toBeDefined();
    expect(getByTestId('clash-target-hp').textContent).toBe('30/30');
    expect(getByTestId('clash-diorama-stage').getAttribute('data-strike-index')).toBe('0');

    // Advance Strike 1 through STAGE1_TUMBLE -> STAGE1_SETTLE -> STAGE2_TUMBLE -> STAGE2_SETTLE
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_TUMBLE_MS);
    });
    expect(getByTestId('diorama-cadence-badge').textContent).toContain('Cadence ×1');
    expect(queryByTestId('diorama-stagger-badge')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_SETTLE_MS);
    });
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE2_TUMBLE_MS);
    });
    expect(getByTestId('clash-target-hp').textContent).toBe('26/30');
    expect(getByTestId('combo-strike-pill-0').textContent).toBe('#1HIT 4');
    expect(getByTestId('combo-strike-pill-0').className).toContain('pill-hit');
    expect(getByTestId('combo-total-pill').textContent).toContain('Total 4 dmg');
    expect(onComplete).not.toHaveBeenCalled();

    // Advance into Strike 2
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE2_SETTLE_MS);
    });
    expect(getByTestId('clash-diorama-stage').getAttribute('data-strike-index')).toBe('1');
    expect(getByTestId('clash-target-hp').textContent).toBe('26/30');

    // Strike 2 settles -> Cadence ×2 + STAGGERED badge visible!
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_TUMBLE_MS);
    });
    expect(getByTestId('diorama-cadence-badge').textContent).toContain('Cadence ×2');
    expect(getByTestId('diorama-stagger-badge').textContent).toContain('STAGGERED');

    // Advance Strike 2 damage + transition to Strike 3 (MISS)
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_SETTLE_MS);
    });
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE2_TUMBLE_MS);
    });
    expect(getByTestId('clash-target-hp').textContent).toBe('22/30');
    expect(getByTestId('combo-total-pill').textContent).toContain('Total 8 dmg');

    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE2_SETTLE_MS);
    });
    expect(getByTestId('clash-diorama-stage').getAttribute('data-strike-index')).toBe('2');

    // Strike 3 misses and completes tray
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_TUMBLE_MS);
    });
    expect(getByTestId('combo-strike-pill-2').textContent).toContain('MISS');
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_MISS_MS);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Clicking or pressing Space skips all remaining beats immediately
    cleanup();
    const onSkipComplete = vi.fn();
    const { getByTestId: getSkip } = render(
      <DiceTumblerTray
        attackerName="Pugilist"
        targetName="Raider"
        abilityName="Flurry of Blows"
        diceBreakdown={strikes[0].diceBreakdown}
        strikeBreakdowns={strikes}
        onComplete={onSkipComplete}
      />
    );
    fireEvent.click(getSkip('dice-tumbler-tray'));
    expect(onSkipComplete).toHaveBeenCalledTimes(1);
  });

  it('terminates early-KO multi-strike diorama on beat 2 with defeated badge and without a third beat', () => {
    const koStrikes: StrikeBreakdownEntry[] = [
      {
        strikeIndex: 1,
        targetHpBefore: 10,
        targetHpAfter: 5,
        cadenceStacksAfter: 1,
        diceBreakdown: {
          ...baseBreakdown,
          d20Rolls: [12],
          keptD20: 12,
          netModifier: 2,
          totalScore: 14,
          hitOutcome: 'SOLID_HIT',
          damageDice: [{ sides: 4, roll: 4 }],
          damageModifier: 3,
          totalDamage: 5
        }
      },
      {
        strikeIndex: 2,
        targetHpBefore: 5,
        targetHpAfter: 0,
        cadenceStacksAfter: 2,
        diceBreakdown: {
          ...baseBreakdown,
          d20Rolls: [14],
          keptD20: 14,
          netModifier: 4,
          totalScore: 18,
          hitOutcome: 'SOLID_HIT',
          damageDice: [{ sides: 4, roll: 4 }],
          damageModifier: 3,
          totalDamage: 5
        }
      }
    ];

    const onComplete = vi.fn();
    const { getByTestId, queryByTestId } = render(
      <DiceTumblerTray
        attackerName="Pugilist"
        targetName="Raider"
        abilityName="Flurry of Blows"
        diceBreakdown={koStrikes[0].diceBreakdown}
        strikeBreakdowns={koStrikes}
        targetHpBefore={10}
        targetHpAfter={0}
        targetMaxHp={10}
        onComplete={onComplete}
      />
    );

    // Only 2 strike pills are rendered (no 3rd beat)
    expect(getByTestId('combo-strike-pill-0')).toBeDefined();
    expect(getByTestId('combo-strike-pill-1')).toBeDefined();
    expect(queryByTestId('combo-strike-pill-2')).toBeNull();

    // Advance beat 1 completely -> beat 2
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_TUMBLE_MS);
    });
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_SETTLE_MS);
    });
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE2_TUMBLE_MS);
    });
    expect(getByTestId('clash-target-hp').textContent).toBe('5/10');
    expect(queryByTestId('clash-defeated-badge')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE2_SETTLE_MS);
    });

    // Advance beat 2 to damage settle -> target hits 0/10 and shows defeated badge
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_TUMBLE_MS);
    });
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE1_SETTLE_MS);
    });
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE2_TUMBLE_MS);
    });
    expect(getByTestId('clash-target-hp').textContent).toBe('0/10');
    expect(getByTestId('clash-defeated-badge')).toBeDefined();

    // Completes immediately after beat 2 settle
    act(() => {
      vi.advanceTimersByTime(MULTI_STRIKE_TRAY_TIMINGS.STAGE2_SETTLE_MS);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
