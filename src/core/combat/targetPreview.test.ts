import { describe, it, expect } from 'vitest';
import { createRadialArena } from '../grid/templates';
import { createRecruit } from '../units/unitFactory';
import { createCombatState } from './resolver';
import { STRIKE, SPARK, QUICK_THRUST } from '../../data/abilities';
import { ARCANE_BLAST } from '../../data/packages/wizard';
import { computeAbilityMetrics, computeTargetPreview } from './targetPreview';
import { PassiveTrait } from '../types/passive';
import { Ability } from '../types/ability';

describe('Target Preview Calculation', () => {
  it('computes accurate toHitChance and damage range for in-range physical strike', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Hero', { faction: 'PLAYER' });
    (hero as any).baseAttributes = { force: 3, finesse: 4, focus: 0 };

    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });
    (enemy as any).effectiveVitals = {
      ...enemy.effectiveVitals,
      evasion: 14,
      armor: 2
    };

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 1, r: 0 });

    const state = createCombatState(arena, [hero, enemy], 'hero');

    // STRIKE: range 1, attackModifier: 'finesse', damage: 1d6 + force
    const preview = computeTargetPreview(state, 'hero', STRIKE, { q: 1, r: 0 });
    expect(preview).not.toBeNull();
    expect(preview!.targetUnitId).toBe('enemy');
    expect(preview!.targetName).toBe('Enemy');
    expect(preview!.defenseType).toBe('Evasion');
    expect(preview!.targetDefense).toBe(14);
    expect(preview!.isBlockedLoS).toBe(false);
    expect(preview!.rollAdvantage).toBe('NORMAL');

    // To hit: d20 + 4 >= 14 -> needed = 10 -> (21 - 10)/20 = 11/20 = 55%
    expect(preview!.toHitChance).toBe(55);

    // Min dmg: 1 (min 1d6) + 3 (force) - 2 (armor) = 2
    // Max dmg: 6 (max 1d6) + 3 (force) - 2 (armor) = 7
    expect(preview!.mitigationType).toBe('Armor');
    expect(preview!.targetCurrentHp).toBe(enemy.effectiveVitals.maxHp);
    expect(preview!.targetMaxHp).toBe(enemy.effectiveVitals.maxHp);
    expect(preview!.damageRange).toBe('2 – 7 (Armor: 2)');
    expect(preview!.diceDescription).toBe('1d6 + force');
  });

  it('labels magical attack mitigation as Ward and reports live target HP', () => {
    const arena = createRadialArena(3);
    const caster = createRecruit('caster', 'Caster', { faction: 'PLAYER' });
    (caster as any).baseAttributes = { force: 0, finesse: 0, focus: 3 };

    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });
    (enemy as any).effectiveVitals = {
      ...enemy.effectiveVitals,
      resolve: 12,
      ward: 2
    };

    arena.setUnitPosition('caster', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 2, r: 0 });

    const state = createCombatState(arena, [caster, enemy], 'caster');
    state.units.get('enemy')!.currentHp = 7;

    const preview = computeTargetPreview(state, 'caster', SPARK, { q: 2, r: 0 });
    expect(preview).not.toBeNull();
    expect(preview!.mitigationType).toBe('Ward');
    expect(preview!.targetCurrentHp).toBe(7);
    expect(preview!.targetMaxHp).toBe(enemy.effectiveVitals.maxHp);
    expect(preview!.damageRange).toContain('(Ward: 2)');
  });

  it('detects blocked Line of Sight when a terrain obstacle screens the target', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });

    // Set rock wall at (0, 1)
    const rock = arena.getTile({ q: 0, r: 1 })!;
    arena.setTile({ ...rock, isWalkable: false, elevation: 3 });

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 0, r: 2 });

    const state = createCombatState(arena, [hero, enemy], 'hero');

    // SPARK: range 3
    const preview = computeTargetPreview(state, 'hero', SPARK, { q: 0, r: 2 });
    expect(preview).not.toBeNull();
    expect(preview!.isBlockedLoS).toBe(true);
    expect(preview!.blockReason).toContain('Line-of-Sight is blocked');
  });

  it('returns null when target is out of range or tile has no valid enemy', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 2, r: 0 }); // dist 2

    const state = createCombatState(arena, [hero, enemy], 'hero');

    // QUICK_THRUST: range 1 -> enemy at dist 2 should return null
    const outOfRange = computeTargetPreview(state, 'hero', QUICK_THRUST, { q: 2, r: 0 });
    expect(outOfRange).toBeNull();

    // Empty tile
    const emptyTile = computeTargetPreview(state, 'hero', QUICK_THRUST, { q: 1, r: 0 });
    expect(emptyTile).toBeNull();
  });

  it('computes Disadvantage hit probability (p^2) when Challenged by a different enemy', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Hero', { faction: 'PLAYER' });
    (hero as any).baseAttributes = { force: 3, finesse: 4, focus: 0 };

    const challenger = createRecruit('knight', 'Knight', { faction: 'ENEMY' });
    (challenger as any).effectiveVitals = {
      ...challenger.effectiveVitals,
      evasion: 14,
      armor: 2
    };

    const target = createRecruit('goblin', 'Goblin', { faction: 'ENEMY' });
    (target as any).effectiveVitals = {
      ...target.effectiveVitals,
      evasion: 14,
      armor: 2
    };

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('knight', { q: 1, r: 0 });
    arena.setUnitPosition('goblin', { q: 0, r: 1 });

    const state = createCombatState(arena, [hero, challenger, target], 'hero');
    const heroCu = state.units.get('hero')!;

    // Apply CHALLENGED sourced from knight
    heroCu.activeConditions.push({
      type: 'CHALLENGED',
      durationTurns: 2,
      sourceUnitId: 'knight'
    });

    // Preview attack against non-challenger (goblin): should have DISADVANTAGE
    const previewOther = computeTargetPreview(state, 'hero', STRIKE, { q: 0, r: 1 });
    expect(previewOther).not.toBeNull();
    expect(previewOther!.rollAdvantage).toBe('DISADVANTAGE');
    // Normal single p = 11/20 = 0.55. Under Disadvantage: 0.55^2 = 0.3025 -> 30%
    expect(previewOther!.toHitChance).toBe(30);

    // Preview attack against challenger (knight): should be NORMAL
    const previewChallenger = computeTargetPreview(state, 'hero', STRIKE, { q: 1, r: 0 });
    expect(previewChallenger).not.toBeNull();
    expect(previewChallenger!.rollAdvantage).toBe('NORMAL');
    expect(previewChallenger!.toHitChance).toBe(55);
  });

  it('computes Disadvantage hit probability when attacking upward from severe low ground', () => {
    const arena = createRadialArena(4);
    const hero = createRecruit('hero', 'Hero', { faction: 'PLAYER' });
    (hero as any).baseAttributes = { force: 0, finesse: 0, focus: 4 };

    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });
    (enemy as any).effectiveVitals = {
      ...enemy.effectiveVitals,
      resolve: 14
    };

    // Hero at elevation 0, Enemy at elevation 2 -> elevationDelta = -2 (Low ground disadvantage)
    arena.setTile({ coord: { q: 0, r: 0 }, elevation: 0, isWalkable: true });
    arena.setTile({ coord: { q: 2, r: 0 }, elevation: 2, isWalkable: true });

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 2, r: 0 });

    const state = createCombatState(arena, [hero, enemy], 'hero');

    // SPARK has range 3, targets RESOLVE with focus
    const preview = computeTargetPreview(state, 'hero', SPARK, { q: 2, r: 0 });
    expect(preview).not.toBeNull();
    expect(preview!.rollAdvantage).toBe('DISADVANTAGE');
    // p = (21 - (14 - 4)) / 20 = 11/20 = 0.55 -> 0.55^2 = 0.3025 -> 30%
    expect(preview!.toHitChance).toBe(30);
  });

  it('computes elevationVantageRange when attacking downward from high ground with a ranged ability', () => {
    const arena = createRadialArena(5);
    const hero = createRecruit('hero', 'Hero', { faction: 'PLAYER' });
    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });

    // Hero at elevation 2, Enemy at elevation 0 -> elevationDelta = 2
    arena.setTile({ coord: { q: 0, r: 0 }, elevation: 2, isWalkable: true });
    arena.setTile({ coord: { q: 4, r: 0 }, elevation: 0, isWalkable: true });

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 4, r: 0 });

    const state = createCombatState(arena, [hero, enemy], 'hero');

    // SPARK (base range 3) against enemy at distance 4:
    // With vantage dh = 2, max range is 3 + 2 = 5 -> valid!
    const preview = computeTargetPreview(state, 'hero', SPARK, { q: 4, r: 0 });
    expect(preview).not.toBeNull();
    expect(preview!.elevationVantageRange).toBe(2);
    expect(preview!.rollAdvantage).toBe('ADVANTAGE');
  });

  it('factors in protective aura penalty in target preview', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Hero', { faction: 'PLAYER' });
    (hero as any).baseAttributes = { force: 3, finesse: 4, focus: 0 };

    const target = createRecruit('grunt', 'Grunt', { faction: 'ENEMY' });
    (target as any).effectiveVitals = {
      ...target.effectiveVitals,
      evasion: 14
    };

    const protector = createRecruit('paladin', 'Paladin', { faction: 'ENEMY' });
    const protectiveAura: PassiveTrait = {
      id: 'misfortune_ward',
      name: 'Misfortune Ward',
      description: '-2 attack roll to enemies attacking nearby allies',
      hook: 'ALWAYS',
      aura: {
        radius: 2,
        targetScope: 'ALLIES',
        attackRollPenalty: 2
      }
    };

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('grunt', { q: 1, r: 0 });
    arena.setUnitPosition('paladin', { q: 2, r: 0 }); // dist 1 to grunt

    const state = createCombatState(arena, [hero, target, protector], 'hero');
    (state.units.get('paladin') as any).passives = [protectiveAura];

    const preview = computeTargetPreview(state, 'hero', STRIKE, { q: 1, r: 0 });
    expect(preview).not.toBeNull();
    // Base modifier = 4, aura penalty = 2 -> net modifier = 2
    // needed = 14 - 2 = 12 -> p = (21 - 12)/20 = 9/20 = 45%
    expect(preview!.toHitChance).toBe(45);
  });

  it('cancels Advantage and Disadvantage to NORMAL in preview', () => {
    const arena = createRadialArena(4);
    const hero = createRecruit('hero', 'Hero', { faction: 'PLAYER' });
    (hero as any).baseAttributes = { force: 0, finesse: 0, focus: 4 };

    const challenger = createRecruit('knight', 'Knight', { faction: 'ENEMY' });
    const target = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });
    (target as any).effectiveVitals = {
      ...target.effectiveVitals,
      resolve: 14
    };

    // Hero at elevation 2, Target at elevation 0 -> High ground (+2 delta grants Advantage)
    arena.setTile({ coord: { q: 0, r: 0 }, elevation: 2, isWalkable: true });
    arena.setTile({ coord: { q: 2, r: 0 }, elevation: 0, isWalkable: true });

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('knight', { q: 0, r: 1 });
    arena.setUnitPosition('enemy', { q: 2, r: 0 });

    const state = createCombatState(arena, [hero, challenger, target], 'hero');
    const heroCu = state.units.get('hero')!;

    // Impart CHALLENGED (Disadvantage when attacking 'enemy')
    heroCu.activeConditions.push({
      type: 'CHALLENGED',
      durationTurns: 2,
      sourceUnitId: 'knight'
    });

    const preview = computeTargetPreview(state, 'hero', SPARK, { q: 2, r: 0 });
    expect(preview).not.toBeNull();
    // High Ground (Advantage) + Challenged (Disadvantage) cancel to NORMAL
    expect(preview!.rollAdvantage).toBe('NORMAL');
    // Base p = (21 - 10)/20 = 55%
    expect(preview!.toHitChance).toBe(55);
  });

  it('computes target preview for ground-targeted Arcane Blast on an empty hex catching multiple enemies', () => {
    const arena = createRadialArena(3);
    const wizard = createRecruit('wizard', 'Wizard', { faction: 'PLAYER' });
    (wizard as any).baseAttributes = { force: 0, finesse: 0, focus: 4 };

    const enemyA = createRecruit('enemyA', 'Enemy A', { faction: 'ENEMY' });
    const enemyB = createRecruit('enemyB', 'Enemy B', { faction: 'ENEMY' });
    (enemyA as any).effectiveVitals = { ...enemyA.effectiveVitals, resolve: 12, ward: 1 };
    (enemyB as any).effectiveVitals = { ...enemyB.effectiveVitals, resolve: 14, ward: 0 };

    arena.setUnitPosition('wizard', { q: 0, r: 0 });
    // Empty hex at (2, 0)
    arena.setUnitPosition('enemyA', { q: 2, r: -1 }); // dist 1 to (2, 0)
    arena.setUnitPosition('enemyB', { q: 2, r: 1 });  // dist 1 to (2, 0)

    const state = createCombatState(arena, [wizard, enemyA, enemyB], 'wizard');

    const preview = computeTargetPreview(state, 'wizard', ARCANE_BLAST, { q: 2, r: 0 });
    expect(preview).not.toBeNull();
    expect(preview!.targetName).toContain('Ground Blast (2 targets)');
    expect(preview!.damageRange).toContain('(Splash)');
    expect(preview!.splashUnits).toHaveLength(2);

    const splashA = preview!.splashUnits!.find((s) => s.targetUnitId === 'enemyA');
    const splashB = preview!.splashUnits!.find((s) => s.targetUnitId === 'enemyB');
    expect(splashA).toBeDefined();
    expect(splashB).toBeDefined();
    expect(splashA!.isAlly).toBe(false);
    expect(splashB!.isAlly).toBe(false);
    expect(splashA!.targetDefense).toBe(12);
    expect(splashB!.targetDefense).toBe(14);
    // Expected damage is combined across hostiles
    expect(preview!.expectedDamage).toBeGreaterThan(0);
  });

  it('computes direct damage and secondary splash units including friendly fire ally warning', () => {
    const arena = createRadialArena(3);
    const wizard = createRecruit('wizard', 'Wizard', { faction: 'PLAYER' });
    (wizard as any).baseAttributes = { force: 0, finesse: 0, focus: 4 };

    const targetEnemy = createRecruit('target', 'Main Target', { faction: 'ENEMY' });
    const ally = createRecruit('ally', 'Allied Rogue', { faction: 'PLAYER' });

    arena.setUnitPosition('wizard', { q: 0, r: 0 });
    arena.setUnitPosition('target', { q: 2, r: 0 }); // Center target
    arena.setUnitPosition('ally', { q: 2, r: 1 });   // Splash ring

    const state = createCombatState(arena, [wizard, targetEnemy, ally], 'wizard');

    const preview = computeTargetPreview(state, 'wizard', ARCANE_BLAST, { q: 2, r: 0 });
    expect(preview).not.toBeNull();
    expect(preview!.targetUnitId).toBe('target');
    expect(preview!.targetName).toBe('Main Target');
    expect(preview!.splashUnits).toHaveLength(1);

    const allySplash = preview!.splashUnits![0];
    expect(allySplash.targetUnitId).toBe('ally');
    expect(allySplash.targetName).toBe('Allied Rogue');
    expect(allySplash.isAlly).toBe(true);
  });

  it('includes conditional bonus damage in target preview when target is CHALLENGED', () => {
    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Hero', { faction: 'PLAYER' });
    (hero as any).baseAttributes = { force: 2, finesse: 2, focus: 0 };

    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });
    (enemy as any).effectiveVitals = {
      ...enemy.effectiveVitals,
      evasion: 10,
      armor: 1
    };

    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 1, r: 0 });

    const state = createCombatState(arena, [hero, enemy], 'hero');
    const enemyCu = state.units.get('enemy')!;

    const challengedStrike: Ability = {
      id: 'test_challenged_strike',
      name: 'Challenged Strike',
      description: 'Strike with bonus damage on challenged target',
      apCost: 1,
      range: 1,
      targetType: 'SINGLE_TARGET',
      defenseTarget: 'EVASION',
      attackModifierAttribute: 'finesse',
      damageType: 'PHYSICAL',
      effects: [
        {
          type: 'DAMAGE',
          damageProfile: { count: 1, sides: 6, modifierAttribute: 'force' }
        },
        {
          type: 'DAMAGE',
          condition: 'TARGET_CHALLENGED',
          bonusDamage: { count: 1, sides: 4 }
        }
      ]
    };

    // When enemy is not CHALLENGED: no bonus damage
    const previewWithoutChallenge = computeTargetPreview(state, 'hero', challengedStrike, { q: 1, r: 0 });
    expect(previewWithoutChallenge).not.toBeNull();
    expect(previewWithoutChallenge!.diceDescription).toBe('1d6 + force');
    // Min dmg: 1 (1d6) + 2 (force) - 1 (armor) = 2
    // Max dmg: 6 (1d6) + 2 (force) - 1 (armor) = 7
    expect(previewWithoutChallenge!.damageRange).toBe('2 – 7 (Armor: 1)');

    // Apply CHALLENGED condition
    enemyCu.activeConditions.push({
      type: 'CHALLENGED',
      durationTurns: 2,
      sourceUnitId: 'hero'
    });

    // When enemy is CHALLENGED: bonus 1d4 applied
    const previewWithChallenge = computeTargetPreview(state, 'hero', challengedStrike, { q: 1, r: 0 });
    expect(previewWithChallenge).not.toBeNull();
    expect(previewWithChallenge!.diceDescription).toBe('1d6 + force (+1d4)');
    // Min dmg: 1 (1d6) + 1 (1d4) + 2 (force) - 1 (armor) = 3
    // Max dmg: 6 (1d6) + 4 (1d4) + 2 (force) - 1 (armor) = 11
    expect(previewWithChallenge!.damageRange).toBe('3 – 11 (Armor: 1)');
  });

  it('rejects targets inside minRange deadzone in preview and allows targets at or beyond minRange', () => {
    const arena = createRadialArena(4);
    const actor = createRecruit('actor', 'Ballistician', { faction: 'PLAYER' });
    const adjEnemy = createRecruit('adj', 'Adjacent Enemy', { faction: 'ENEMY' });
    const farEnemy = createRecruit('far', 'Far Enemy', { faction: 'ENEMY' });

    arena.setUnitPosition('actor', { q: 0, r: 0 });
    arena.setUnitPosition('adj', { q: 1, r: 0 });
    arena.setUnitPosition('far', { q: 3, r: 0 });

    const state = createCombatState(arena, [actor, adjEnemy, farEnemy], 'actor');

    const deadzoneShot: Ability = {
      id: 'test_deadzone_shot',
      name: 'Deadzone Shot',
      description: 'Requires at least 2 hexes of distance.',
      apCost: 1,
      minRange: 2,
      range: 4,
      targetType: 'SINGLE_TARGET',
      defenseTarget: 'EVASION',
      attackModifierAttribute: 'finesse',
      damageType: 'PHYSICAL',
      effects: [{ type: 'DAMAGE', damageProfile: { count: 1, sides: 4, modifierAttribute: 'finesse' } }]
    };

    expect(computeTargetPreview(state, 'actor', deadzoneShot, { q: 1, r: 0 })).toBeNull();
    expect(computeTargetPreview(state, 'actor', deadzoneShot, { q: 3, r: 0 })).not.toBeNull();
  });

  it('evaluates +1 virtualElevation once in target preview (+2 hit bonus without Advantage, +2 Apex Strike damage) (B.18)', () => {
    const arena = createRadialArena(3);
    const dragoon = createRecruit('dragoon', 'Dragoon', { faction: 'PLAYER' });
    (dragoon as any).baseAttributes = { force: 2, finesse: 2, focus: 0 };
    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });
    (enemy as any).effectiveVitals = { ...enemy.effectiveVitals, evasion: 14, armor: 1 };

    arena.setUnitPosition('dragoon', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 1, r: 0 });

    const state = createCombatState(arena, [dragoon, enemy], 'dragoon');
    const dragoonCu = state.units.get('dragoon')!;
    (dragoonCu as any).passives = [
      {
        id: 'coiled_apex',
        name: 'Coiled Apex',
        description: 'Apex Strike and Coiled Readiness',
        hook: 'ALWAYS',
        unspentApVirtualHeight: true,
        lowerElevationDamageBonus: 2
      }
    ];
    dragoonCu.virtualElevation = 1;

    const strike: Ability = {
      id: 'test_strike',
      name: 'Strike',
      description: 'Strike',
      apCost: 1,
      range: 1,
      targetType: 'SINGLE_TARGET',
      defenseTarget: 'EVASION',
      attackModifierAttribute: 'finesse',
      damageType: 'PHYSICAL',
      effects: [{ type: 'DAMAGE', damageProfile: { count: 1, sides: 6, modifierAttribute: 'force' } }]
    };

    const preview = computeTargetPreview(state, 'dragoon', strike, { q: 1, r: 0 });
    expect(preview).not.toBeNull();
    // Finesse 2 + High Ground 2 = +4 vs Evasion 14 -> needed 10 -> 55% normal hit chance (NOT Advantage 79.75%)
    expect(preview!.rollAdvantage).toBe('NORMAL');
    expect(preview!.toHitChance).toBe(55);
    // 1d6 + 2 force + 2 Apex Strike - 1 armor = 4 .. 9
    expect(preview!.damageRange).toBe('4 – 9 (Armor: 1)');
  });

  it('includes allies with isAlly: true in Target Preview for Dragon Dive, Wyrmflame Breath, and Piercing Thrust (B.20)', async () => {
    const { DRAGON_DIVE, WYRMFLAME_BREATH, PIERCING_THRUST } = await import('../../data/packages/dragoon');
    const arena = createRadialArena(3);
    const dragoon = createRecruit('dragoon', 'Dragoon', { faction: 'PLAYER' });
    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });
    const ally = createRecruit('ally', 'Ally', { faction: 'PLAYER' });

    arena.setUnitPosition('dragoon', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 1, r: 0 });
    arena.setUnitPosition('ally', { q: 2, r: 0 });

    const state = createCombatState(arena, [dragoon, enemy, ally], 'dragoon');

    // Piercing Thrust: ally stands directly behind enemy at (2, 0)
    const piercePreview = computeTargetPreview(state, 'dragoon', PIERCING_THRUST, { q: 1, r: 0 });
    expect(piercePreview?.splashUnits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ targetUnitId: 'ally', isAlly: true })
      ])
    );

    // Wyrmflame Breath: ally stands in forward cone at (2, 0)
    const breathPreview = computeTargetPreview(state, 'dragoon', WYRMFLAME_BREATH, { q: 1, r: 0 });
    expect(breathPreview?.splashUnits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ targetUnitId: 'ally', isAlly: true })
      ])
    );

    // Dragon Dive: move ally first to (3, -1), then enemy to (2, 0) so far landing hex is (3, 0)
    arena.setUnitPosition('ally', { q: 3, r: -1 });
    arena.setUnitPosition('enemy', { q: 2, r: 0 });
    const divePreview = computeTargetPreview(state, 'dragoon', DRAGON_DIVE, { q: 2, r: 0 });
    expect(divePreview?.splashUnits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ targetUnitId: 'ally', isAlly: true })
      ])
    );
  });

  it('conceals hostile STEALTH enemies from player AoE Target Preview lists (B.4)', async () => {
    const { WYRMFLAME_BREATH } = await import('../../data/packages/dragoon');
    const arena = createRadialArena(3);
    const dragoon = createRecruit('dragoon', 'Dragoon', { faction: 'PLAYER' });
    const visibleEnemy = createRecruit('visible', 'Visible Foe', { faction: 'ENEMY' });
    const hiddenEnemy = createRecruit('hidden', 'Hidden Rogue', { faction: 'ENEMY' });

    arena.setUnitPosition('dragoon', { q: 0, r: 0 });
    arena.setUnitPosition('visible', { q: 1, r: 0 });
    arena.setUnitPosition('hidden', { q: 2, r: 0 });

    const state = createCombatState(arena, [dragoon, visibleEnemy, hiddenEnemy], 'dragoon');
    state.units.get('hidden')!.activeConditions.push({
      type: 'STEALTH',
      durationTurns: 2,
      sourceUnitId: 'hidden'
    });

    const preview = computeTargetPreview(state, 'dragoon', WYRMFLAME_BREATH, { q: 1, r: 0 });
    expect(preview).not.toBeNull();
    expect(preview!.splashUnits?.some((s) => s.targetUnitId === 'hidden')).toBeFalsy();
  });

  it('uses the ability own name for breath_shard augmented cones instead of hardcoding Wyrmflame Breath', async () => {
    const { SPARK } = await import('../../data/packages/novice');
    const { ASTRAL_AUGMENT_SHARDS } = await import('../../data/shards');
    const { getEffectiveAbility } = await import('./modifiers');

    const arena = createRadialArena(3);
    const caster = createRecruit('caster', 'Caster', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Foe', { faction: 'ENEMY' });
    arena.setUnitPosition('caster', { q: 0, r: 0 });
    arena.setUnitPosition('e1', { q: 2, r: 0 });

    const state = createCombatState(arena, [caster, enemy], 'caster');
    const breathSpark = getEffectiveAbility(SPARK, [ASTRAL_AUGMENT_SHARDS.breath_shard.modifier]);

    const preview = computeTargetPreview(state, 'caster', breathSpark, { q: 1, r: 0 });
    expect(preview).not.toBeNull();
    expect(preview!.targetName).toContain('Spark');
    expect(preview!.targetName).not.toContain('Wyrmflame Breath');
  });

  it('respects unscaled LINE_PIERCE damageProfile and Ward mitigation for skewer_shard magical spells', async () => {
    const { SPARK } = await import('../../data/packages/novice');
    const { ASTRAL_AUGMENT_SHARDS } = await import('../../data/shards');
    const { getEffectiveAbility } = await import('./modifiers');

    const arena = createRadialArena(3);
    const caster = {
      ...createRecruit('caster', 'Caster', { faction: 'PLAYER' }),
      baseAttributes: { force: 6, finesse: 1, focus: 3 }
    };
    const front = createRecruit('front', 'Front', { faction: 'ENEMY' });
    const rear = {
      ...createRecruit('rear', 'Rear', { faction: 'ENEMY' }),
      effectiveVitals: {
        ...createRecruit('rear', 'Rear', { faction: 'ENEMY' }).effectiveVitals,
        armor: 5,
        ward: 1
      }
    };
    arena.setUnitPosition('caster', { q: 0, r: 0 });
    arena.setUnitPosition('front', { q: 1, r: 0 });
    arena.setUnitPosition('rear', { q: 2, r: 0 });

    const state = createCombatState(arena, [caster, front, rear], 'caster');
    const skewerSpark = getEffectiveAbility(SPARK, [ASTRAL_AUGMENT_SHARDS.skewer_shard.modifier]);

    const preview = computeTargetPreview(state, 'caster', skewerSpark, { q: 1, r: 0 });
    expect(preview).not.toBeNull();
    const rearSplash = preview!.splashUnits?.find((s) => s.targetUnitId === 'rear');
    expect(rearSplash).toBeDefined();
    // Unscaled 1d4 vs Ward 1 => min 1, max 3 (does NOT add Force 6 or soak with Armor 5)
    expect(rearSplash!.mitigation).toBe(1);
    expect(rearSplash!.minDamage).toBe(1);
    expect(rearSplash!.maxDamage).toBe(3);
  });

  it('includes isolatedFlatDamage, clusteredFlatDamage, and physical Armor for fractal_shard DISTRIBUTIVE_PROOF', async () => {
    const { STRIKE } = await import('../../data/packages/novice');
    const { ASTRAL_AUGMENT_SHARDS } = await import('../../data/shards');
    const { getEffectiveAbility } = await import('./modifiers');

    const arena = createRadialArena(3);
    const attacker = {
      ...createRecruit('atk', 'Attacker', { faction: 'PLAYER' }),
      baseAttributes: { force: 2, finesse: 1, focus: 0 }
    };
    const isoTarget = createRecruit('iso', 'Solo Foe', { faction: 'ENEMY' });
    arena.setUnitPosition('atk', { q: 0, r: 0 });
    arena.setUnitPosition('iso', { q: 1, r: 0 });

    const state = createCombatState(arena, [attacker, isoTarget], 'atk');
    const fractalStrike = getEffectiveAbility(STRIKE, [ASTRAL_AUGMENT_SHARDS.fractal_shard.modifier]);

    const baseMetrics = computeAbilityMetrics(state, 'atk', STRIKE, { q: 1, r: 0 });
    const isoMetrics = computeAbilityMetrics(state, 'atk', fractalStrike, { q: 1, r: 0 });
    expect(baseMetrics).not.toBeNull();
    expect(isoMetrics).not.toBeNull();
    // Isolated +2 flat damage added cleanly
    expect(isoMetrics!.maxDamage).toBe(baseMetrics!.maxDamage + 2);

    const clusterArena = createRadialArena(3);
    const adjAlly = {
      ...createRecruit('adj', 'Adjacent Foe', { faction: 'ENEMY' }),
      effectiveVitals: {
        ...createRecruit('adj', 'Adjacent Foe', { faction: 'ENEMY' }).effectiveVitals,
        armor: 3,
        ward: 0
      }
    };
    clusterArena.setUnitPosition('atk', { q: 0, r: 0 });
    clusterArena.setUnitPosition('iso', { q: 1, r: 0 });
    clusterArena.setUnitPosition('adj', { q: 1, r: 1 });
    const clusterState = createCombatState(clusterArena, [attacker, isoTarget, adjAlly], 'atk');

    const clusterPreview = computeTargetPreview(clusterState, 'atk', fractalStrike, { q: 1, r: 0 });
    expect(clusterPreview).not.toBeNull();
    const adjSplash = clusterPreview!.splashUnits?.find((s) => s.targetUnitId === 'adj');
    expect(adjSplash).toBeDefined();
    expect(adjSplash!.minDamage).toBe(1);
    expect(adjSplash!.maxDamage).toBe(1);
    expect(adjSplash!.mitigation).toBe(3);
  });

  it('includes healthThreshold and targetForceBonus passive flat damage and returns LOS_BLOCKED code on LoS obstructions', async () => {
    const { canExecuteAbility } = await import('./validator');
    const { SPARK } = await import('../../data/packages/novice');

    const arena = createRadialArena(3);
    const caster = createRecruit('caster', 'Caster', { faction: 'PLAYER' });
    const enemy = {
      ...createRecruit('enemy', 'Heavy Foe', { faction: 'ENEMY' }),
      baseAttributes: { force: 4, finesse: 1, focus: 0 }
    };
    arena.setUnitPosition('caster', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 2, r: 0 });
    arena.setTile({ coord: { q: 1, r: 0 }, elevation: 2, isWalkable: false, label: 'RUINS' });

    const state = createCombatState(arena, [caster, enemy], 'caster');
    const actorCu = state.units.get('caster')!;
    const testPassives: PassiveTrait[] = [
      {
        id: 'test_blood_fury',
        name: 'Blood Fury',
        description: '+2 damage below 50% HP',
        hook: 'ALWAYS',
        healthThreshold: { maxPercent: 0.5, flatDamageBonus: 2 }
      },
      {
        id: 'test_giant_slayer',
        name: 'Giant Slayer',
        description: '+1 damage vs higher Force',
        hook: 'ALWAYS',
        targetForceBonus: { requireTargetForceExceedsActor: true, flatDamageBonus: 1 }
      }
    ];
    state.units.set('caster', {
      ...actorCu,
      currentHp: Math.floor(caster.effectiveVitals.maxHp * 0.5),
      passives: testPassives
    });

    const validation = canExecuteAbility(state, 'caster', SPARK, { targetUnitId: 'enemy' });
    expect(validation.valid).toBe(false);
    if (!validation.valid) {
      expect(validation.code).toBe('LOS_BLOCKED');
    }

    const preview = computeTargetPreview(state, 'caster', SPARK, { q: 2, r: 0 });
    const metrics = computeAbilityMetrics(state, 'caster', SPARK, { q: 2, r: 0 });
    expect(preview).not.toBeNull();
    expect(preview!.isBlockedLoS).toBe(true);
    // Spark 1d6 + focus(0) + Blood Fury(2) + Giant Slayer(1) => 4 – 9
    expect(metrics!.maxDamage).toBe(9);
    expect(preview!.damageRange).toContain('4 – 9');
  });

  it('scales Flurry of Blows multi-strike preview damage range, applies Force Shard once, and reflects Infighter\'s Cadence stacks', async () => {
    const { FLURRY_OF_BLOWS, INFIGHTERS_CADENCE } = await import('../../data/packages/pugilist');
    const { ASTRAL_AUGMENT_SHARDS } = await import('../../data/shards');

    const arena = createRadialArena(3);
    const pug = createRecruit('pug', 'Pugilist', { faction: 'PLAYER' });
    (pug as any).baseAttributes = { force: 3, finesse: 2, focus: 0 };
    const foe = createRecruit('foe', 'Foe', { faction: 'ENEMY' });
    (foe as any).effectiveVitals = { ...foe.effectiveVitals, evasion: 12, armor: 2 };

    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('foe', { q: 1, r: 0 });

    const state = createCombatState(arena, [pug, foe], 'pug');
    const pugCu = state.units.get('pug')!;
    (pugCu as { passives: readonly PassiveTrait[] }).passives = [INFIGHTERS_CADENCE];

    // Base Flurry (3x 1d4+3 vs Armor 2): per strike min = 1+3-2 = 2, max = 4+3-2 = 5 -> 3 strikes: 6 – 15
    const basePreview = computeTargetPreview(state, 'pug', FLURRY_OF_BLOWS, { q: 1, r: 0 });
    expect(basePreview).not.toBeNull();
    expect(basePreview!.strikeCount).toBe(3);
    expect(basePreview!.diceDescription).toBe('3× 1d4 + force');
    expect(basePreview!.damageRange).toBe('6 – 15 (Armor: 2)');
    // Strike 1 to-hit: d20+2 vs 12 -> needed 10 -> 55%
    expect(basePreview!.toHitChance).toBe(55);
    const baseExp = basePreview!.expectedDamage;

    // With 1 pre-existing Cadence stack on foe, Strike 1 to-hit rises to d20+4 vs 12 -> 65%, raising expectedDamage
    pugCu.consecutiveHitsByTargetThisTurn = { foe: 1 };
    const primedPreview = computeTargetPreview(state, 'pug', FLURRY_OF_BLOWS, { q: 1, r: 0 });
    expect(primedPreview!.toHitChance).toBe(65);
    expect(primedPreview!.expectedDamage).toBeGreaterThan(baseExp);

    // With Force Shard (+2 flatDamage once on first connecting strike): min = 4+2+2 = 8, max = 7+5+5 = 17 (NOT 12–21!)
    pugCu.consecutiveHitsByTargetThisTurn = undefined;
    pugCu.abilityModifiers = [{ ...ASTRAL_AUGMENT_SHARDS.force_shard.modifier, targetAbilityIds: [FLURRY_OF_BLOWS.id] }];
    const shardedMetrics = computeAbilityMetrics(state, 'pug', FLURRY_OF_BLOWS, { q: 1, r: 0 });
    expect(shardedMetrics!.minDamage).toBe(8);
    expect(shardedMetrics!.maxDamage).toBe(17);
  });
});
