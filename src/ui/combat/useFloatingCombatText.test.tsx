import { describe, it, expect } from 'vitest';
import { resolveDamageFloatingText } from './useFloatingCombatText';
import { CombatEvent } from '../../core/combat/types';

describe('useFloatingCombatText: resolveDamageFloatingText', () => {
  it('formats custom BLAST label on secondary damage event', () => {
    const event: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 2,
      damageType: 'MAGICAL',
      reason: 'SPLASH',
      label: 'BLAST'
    };

    const result = resolveDamageFloatingText(event, 'SOLID_HIT');
    expect(result.text).toBe('BLAST! -2');
    expect(result.textType).toBe('slam');
  });

  it('formats custom CLEAVE label on secondary damage event', () => {
    const event: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 3,
      damageType: 'PHYSICAL',
      reason: 'COLLATERAL',
      label: 'CLEAVE'
    };

    const result = resolveDamageFloatingText(event, 'SOLID_HIT');
    expect(result.text).toBe('CLEAVE! -3');
    expect(result.textType).toBe('slam');
  });

  it('formats custom SURGE label on secondary damage event', () => {
    const event: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 2,
      damageType: 'MAGICAL',
      reason: 'COLLATERAL',
      label: 'SURGE'
    };

    const result = resolveDamageFloatingText(event, 'SOLID_HIT');
    expect(result.text).toBe('SURGE! -2');
    expect(result.textType).toBe('slam');
  });

  it('formats custom COLLISION label on bystander collision event', () => {
    const event: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 1,
      damageType: 'PHYSICAL',
      reason: 'COLLATERAL',
      label: 'COLLISION'
    };

    const result = resolveDamageFloatingText(event, 'SOLID_HIT');
    expect(result.text).toBe('COLLISION! -1');
    expect(result.textType).toBe('slam');
  });

  it('falls back to SPLASH! when reason is SPLASH and no label is specified', () => {
    const event: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 2,
      damageType: 'MAGICAL',
      reason: 'SPLASH'
    };

    const result = resolveDamageFloatingText(event, 'SOLID_HIT');
    expect(result.text).toBe('SPLASH! -2');
    expect(result.textType).toBe('slam');
  });

  it('formats primary attack hits with critical, graze, or standard prefixes', () => {
    const critEvent: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 8,
      damageType: 'PHYSICAL',
      reason: 'ATTACK',
      isCrit: true
    };
    expect(resolveDamageFloatingText(critEvent, 'CRITICAL_HIT').text).toBe('CRITICAL! -8');

    const grazeEvent: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 2,
      damageType: 'PHYSICAL',
      reason: 'ATTACK'
    };
    expect(resolveDamageFloatingText(grazeEvent, 'GRAZE').text).toBe('GRAZE -2');

    const solidEvent: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 4,
      damageType: 'PHYSICAL',
      reason: 'ATTACK'
    };
    expect(resolveDamageFloatingText(solidEvent, 'SOLID_HIT').text).toBe('-4');
  });

  it('formats unlabelled COLLISION damage as SLAM! and FALL damage as FALL!', () => {
    const wallCollisionEvent: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 3,
      damageType: 'PHYSICAL',
      reason: 'COLLISION'
    };
    const collisionResult = resolveDamageFloatingText(wallCollisionEvent, 'SOLID_HIT');
    expect(collisionResult.text).toBe('SLAM! -3');
    expect(collisionResult.textType).toBe('slam');

    const fallEvent: Extract<CombatEvent, { type: 'DAMAGE' }> = {
      type: 'DAMAGE',
      targetUnitId: 'dummy',
      amount: 5,
      damageType: 'PHYSICAL',
      reason: 'FALL'
    };
    const fallResult = resolveDamageFloatingText(fallEvent, 'SOLID_HIT');
    expect(fallResult.text).toBe('FALL! -5');
    expect(fallResult.textType).toBe('slam');
  });
});

describe('useFloatingCombatText: collectResolutionFloatingTexts', () => {
  it('collects floaters for non-attack resolutions with knockback and collision damage', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { GUST } = await import('../../data/packages/sorcerer');

    const arena = createRadialArena(3);
    const sorcerer = createRecruit('sorcerer', 'Sorcerer');
    const goblin = createRecruit('goblin', 'Goblin');
    arena.setUnitPosition('sorcerer', { q: 0, r: 0 });
    arena.setUnitPosition('goblin', { q: 1, r: 0 });
    const state = createCombatState(arena, [sorcerer, goblin], 'sorcerer');

    const resolution = {
      type: 'BUFF' as const,
      targetUnitId: 'goblin',
      modifierApplied: { stat: 'armor' as const, value: 0, durationTurns: 0 },
      events: [
        {
          type: 'DISPLACEMENT' as const,
          unitId: 'goblin',
          fromCoord: { q: 1, r: 0 },
          toCoord: { q: 2, r: 0 },
          kind: 'KNOCKBACK' as const
        },
        {
          type: 'DAMAGE' as const,
          targetUnitId: 'goblin',
          amount: 2,
          damageType: 'PHYSICAL' as const,
          reason: 'COLLISION' as const
        }
      ]
    };

    const items = collectResolutionFloatingTexts(
      state,
      resolution,
      GUST,
      { q: 1, r: 0 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      'goblin'
    );

    const knockbackItem = items.find((i) => i.text === 'KNOCKBACK!');
    expect(knockbackItem).toBeDefined();
    expect(knockbackItem?.coord).toEqual({ q: 2, r: 0 });

    const slamItem = items.find((i) => i.text === 'SLAM! -2');
    expect(slamItem).toBeDefined();
    expect(slamItem?.coord).toEqual({ q: 1, r: 0 });
  });

  it('collects TELEPORT! floater on non-attack teleportation resolution', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { SHADOW_STEP } = await import('../../data/packages/thief');

    const arena = createRadialArena(3);
    const thief = createRecruit('thief', 'Thief');
    arena.setUnitPosition('thief', { q: 0, r: 0 });
    const state = createCombatState(arena, [thief], 'thief');

    const resolution = {
      type: 'BUFF' as const,
      targetUnitId: 'thief',
      modifierApplied: { stat: 'armor' as const, value: 0, durationTurns: 0 },
      events: [
        {
          type: 'DISPLACEMENT' as const,
          unitId: 'thief',
          fromCoord: { q: 0, r: 0 },
          toCoord: { q: 2, r: 0 },
          kind: 'TELEPORT' as const
        }
      ]
    };

    const items = collectResolutionFloatingTexts(
      state,
      resolution,
      SHADOW_STEP,
      undefined,
      { q: 0, r: 0 },
      { q: 2, r: 0 },
      undefined
    );

    const teleportItem = items.find((i) => i.text === 'TELEPORT!');
    expect(teleportItem).toBeDefined();
    expect(teleportItem?.coord).toEqual({ q: 2, r: 0 });
  });

  it('collects RETREAT! floater on retreat displacement resolution (Skirmish)', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { SKIRMISH } = await import('../../data/packages/novice');

    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Hero');
    const dummy = createRecruit('dummy', 'Dummy');
    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('dummy', { q: 1, r: 0 });
    const state = createCombatState(arena, [hero, dummy], 'hero');

    const resolution = {
      type: 'ATTACK' as const,
      details: {
        hitOutcome: 'SOLID_HIT' as const,
        d20Roll: 14,
        modifier: 2,
        totalAttackScore: 16,
        defenseTargetScore: 12,
        rawDamage: 4,
        mitigation: 0,
        damageDealt: 4,
        damageBreakdown: '1d6(4)',
        effectsApplied: [],
        events: [
          {
            type: 'DAMAGE' as const,
            targetUnitId: 'dummy',
            amount: 4,
            damageType: 'PHYSICAL' as const,
            reason: 'ATTACK' as const
          },
          {
            type: 'DISPLACEMENT' as const,
            unitId: 'hero',
            fromCoord: { q: 0, r: 0 },
            toCoord: { q: -1, r: 0 },
            kind: 'RETREAT' as const
          }
        ]
      }
    };

    const items = collectResolutionFloatingTexts(
      state,
      resolution,
      SKIRMISH,
      { q: 1, r: 0 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      'dummy'
    );

    const retreatItem = items.find((i) => i.text === 'RETREAT!');
    expect(retreatItem).toBeDefined();
    expect(retreatItem?.coord).toEqual({ q: -1, r: 0 });
    expect(items.some((i) => i.text === 'KNOCKBACK!')).toBe(false);
  });

  it('formats floating XP using Force/Finesse/Focus discipline names and scales by AP cost', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');

    const arena = createRadialArena(3);
    const hero = createRecruit('hero', 'Hero');
    const enemy = createRecruit('enemy', 'Enemy', { faction: 'ENEMY' });
    arena.setUnitPosition('hero', { q: 0, r: 0 });
    arena.setUnitPosition('enemy', { q: 1, r: 0 });
    const state = createCombatState(arena, [hero, enemy], 'hero');

    const twoApRogueAbility = {
      id: 'test_2ap_rogue',
      name: 'Twin Strike',
      description: 'Test',
      apCost: 2,
      range: 1,
      targetType: 'SINGLE_TARGET' as const,
      defenseTarget: 'EVASION' as const,
      damageType: 'PHYSICAL' as const,
      archetypeTag: 'ROGUE' as const,
      effects: []
    };

    const resolution = {
      type: 'ATTACK' as const,
      details: {
        hitOutcome: 'SOLID_HIT' as const,
        d20Roll: 15,
        modifier: 2,
        totalAttackScore: 17,
        defenseTargetScore: 10,
        rawDamage: 4,
        mitigation: 0,
        damageDealt: 4,
        damageBreakdown: '4 Physical',
        effectsApplied: [],
        events: []
      }
    };

    const items = collectResolutionFloatingTexts(
      state,
      resolution,
      twoApRogueAbility,
      { q: 1, r: 0 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      'enemy'
    );

    const xpFloat = items.find((i) => i.type === 'xp');
    expect(xpFloat).toBeDefined();
    expect(xpFloat?.text).toBe('+2 Finesse XP');
    expect(xpFloat?.coord).toEqual({ q: 0, r: 0 });
  });

  it('collects multi-target splash damage and resisted miss floaters for AoE abilities', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');

    const arena = createRadialArena(3);
    const wizard = createRecruit('wizard', 'Wizard');
    const centerEnemy = createRecruit('enemy1', 'Center Guard', { faction: 'ENEMY' });
    const splashEnemy = createRecruit('enemy2', 'Splash Guard', { faction: 'ENEMY' });
    const resistEnemy = createRecruit('enemy3', 'Resisting Guard', { faction: 'ENEMY' });

    arena.setUnitPosition('wizard', { q: 0, r: 0 });
    arena.setUnitPosition('enemy1', { q: 2, r: 0 });
    arena.setUnitPosition('enemy2', { q: 2, r: 1 });
    arena.setUnitPosition('enemy3', { q: 1, r: 1 });

    const state = createCombatState(arena, [wizard, centerEnemy, splashEnemy, resistEnemy], 'wizard');

    const aoeAbility = {
      id: 'arcane_blast',
      name: 'Arcane Blast',
      description: 'Test blast',
      apCost: 1,
      range: 3,
      aoeRadius: 1,
      targetType: 'HEX' as const,
      defenseTarget: 'RESOLVE' as const,
      damageType: 'MAGICAL' as const,
      archetypeTag: 'MAGE' as const,
      effects: []
    };

    const resolution = {
      type: 'ATTACK' as const,
      details: {
        hitOutcome: 'SOLID_HIT' as const,
        d20Roll: 14,
        modifier: 3,
        totalAttackScore: 17,
        defenseTargetScore: 10,
        rawDamage: 4,
        mitigation: 0,
        damageDealt: 7,
        damageBreakdown: '4 direct + 3 splash',
        effectsApplied: [],
        events: [
          {
            type: 'DAMAGE' as const,
            targetUnitId: 'enemy1',
            amount: 4,
            damageType: 'MAGICAL' as const,
            reason: 'ATTACK' as const
          },
          {
            type: 'DAMAGE' as const,
            targetUnitId: 'enemy2',
            amount: 3,
            damageType: 'MAGICAL' as const,
            reason: 'SPLASH' as const,
            label: 'BLAST'
          },
          {
            type: 'MISS' as const,
            targetUnitId: 'enemy3',
            reason: 'SPLASH'
          }
        ]
      }
    };

    const items = collectResolutionFloatingTexts(
      state,
      resolution,
      aoeAbility,
      { q: 2, r: 0 },
      { q: 0, r: 0 },
      { q: 2, r: 0 },
      'enemy1'
    );

    const directDmg = items.find((i) => i.coord.q === 2 && i.coord.r === 0 && i.type === 'damage');
    const splashDmg = items.find((i) => i.coord.q === 2 && i.coord.r === 1 && i.type === 'slam');
    const resistMiss = items.find((i) => i.coord.q === 1 && i.coord.r === 1 && i.type === 'miss');

    expect(directDmg).toBeDefined();
    expect(directDmg?.text).toBe('-4');
    expect(splashDmg).toBeDefined();
    expect(splashDmg?.text).toBe('BLAST! -3');
    expect(resistMiss).toBeDefined();
    expect(resistMiss?.text).toBe('RESIST!');
  });

  it('keeps Ride-Through (CHARGE) silent instead of shouting KNOCKBACK! (B.17)', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { RIDE_THROUGH } = await import('../../data/packages/cavalier');

    const arena = createRadialArena(3);
    const cav = createRecruit('cav', 'Cavalier');
    const enemy = createRecruit('enemy', 'Enemy');
    arena.setUnitPosition('cav', { q: 2, r: 0 });
    arena.setUnitPosition('enemy', { q: 1, r: 0 });
    const state = createCombatState(arena, [cav, enemy], 'cav');

    const resolution = {
      type: 'ATTACK' as const,
      details: {
        hitOutcome: 'SOLID_HIT' as const,
        d20Roll: 15,
        modifier: 2,
        totalAttackScore: 17,
        defenseTargetScore: 11,
        rawDamage: 4,
        mitigation: 0,
        damageDealt: 4,
        damageBreakdown: '1d4(4)',
        effectsApplied: [],
        events: [
          {
            type: 'DAMAGE' as const,
            targetUnitId: 'enemy',
            amount: 4,
            damageType: 'PHYSICAL' as const,
            reason: 'ATTACK' as const
          },
          {
            type: 'DISPLACEMENT' as const,
            unitId: 'cav',
            fromCoord: { q: 0, r: 0 },
            toCoord: { q: 2, r: 0 },
            kind: 'CHARGE' as const,
            label: null
          }
        ]
      }
    };

    const items = collectResolutionFloatingTexts(
      state,
      resolution,
      RIDE_THROUGH,
      { q: 1, r: 0 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      'enemy'
    );

    expect(items.some((i) => i.text === 'KNOCKBACK!')).toBe(false);
    expect(items.some((i) => i.coord.q === 2 && i.coord.r === 0 && i.type === 'buff')).toBe(false);
    expect(items.find((i) => i.text === '-4')).toBeDefined();
  });

  it('shouts INTERCEPT! on the Shield-bearer only for Intercept Step and keeps rescued ally silent on displacement (B.18)', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { INTERCEPT_STEP } = await import('../../data/packages/shieldBearer');

    const arena = createRadialArena(3);
    const sb = createRecruit('sb', 'Shield-bearer');
    const ally = createRecruit('ally', 'Ally');
    // Post-swap coordinates
    arena.setUnitPosition('sb', { q: 2, r: 0 });
    arena.setUnitPosition('ally', { q: 0, r: 0 });
    const state = createCombatState(arena, [sb, ally], 'sb');

    const resolution = {
      type: 'BUFF' as const,
      targetUnitId: 'ally',
      modifierApplied: { stat: 'armor' as const, value: 2, durationTurns: 1 },
      events: [
        {
          type: 'DISPLACEMENT' as const,
          unitId: 'sb',
          fromCoord: { q: 0, r: 0 },
          toCoord: { q: 2, r: 0 },
          kind: 'SWAP' as const,
          label: 'INTERCEPT!'
        },
        {
          type: 'DISPLACEMENT' as const,
          unitId: 'ally',
          fromCoord: { q: 2, r: 0 },
          toCoord: { q: 0, r: 0 },
          kind: 'SWAP' as const,
          label: null
        },
        {
          type: 'STATUS_APPLIED' as const,
          targetUnitId: 'ally',
          modifier: { stat: 'armor' as const, value: 2, durationTurns: 1 }
        }
      ]
    };

    const items = collectResolutionFloatingTexts(
      state,
      resolution,
      INTERCEPT_STEP,
      { q: 2, r: 0 },
      { q: 0, r: 0 },
      { q: 2, r: 0 },
      'ally'
    );

    const interceptFloat = items.find((i) => i.text === 'INTERCEPT!');
    expect(interceptFloat).toBeDefined();
    expect(interceptFloat?.coord).toEqual({ q: 2, r: 0 });
    expect(interceptFloat?.tier).toBe('standard');
    expect(items.some((i) => i.text === 'KNOCKBACK!')).toBe(false);
    expect(items.some((i) => i.text === 'SWAP!')).toBe(false);
    expect(items.find((i) => i.text === '+2 ARMOR')?.coord).toEqual({ q: 0, r: 0 });
  });

  it('keeps Lance Charge actor rush silent while showing KNOCKBACK! on target, and supports custom TELEPORT & CTB_DELAY shouts', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { LANCE_CHARGE } = await import('../../data/packages/cavalier');
    const { ROOFTOP_VAULT } = await import('../../data/packages/catBurglar');

    const arena = createRadialArena(4);
    const cav = createRecruit('cav', 'Cavalier');
    const enemy = createRecruit('enemy', 'Enemy');
    arena.setUnitPosition('cav', { q: 2, r: 0 });
    arena.setUnitPosition('enemy', { q: 4, r: 0 });
    const state = createCombatState(arena, [cav, enemy], 'cav');

    const lanceResolution = {
      type: 'ATTACK' as const,
      details: {
        hitOutcome: 'SOLID_HIT' as const,
        d20Roll: 15,
        modifier: 2,
        totalAttackScore: 17,
        defenseTargetScore: 11,
        rawDamage: 6,
        mitigation: 0,
        damageDealt: 6,
        damageBreakdown: '1d8(6)',
        effectsApplied: [],
        events: [
          {
            type: 'DISPLACEMENT' as const,
            unitId: 'cav',
            fromCoord: { q: 0, r: 0 },
            toCoord: { q: 2, r: 0 },
            kind: 'CHARGE' as const
          },
          {
            type: 'DAMAGE' as const,
            targetUnitId: 'enemy',
            amount: 6,
            damageType: 'PHYSICAL' as const,
            reason: 'ATTACK' as const
          },
          {
            type: 'DISPLACEMENT' as const,
            unitId: 'enemy',
            fromCoord: { q: 3, r: 0 },
            toCoord: { q: 4, r: 0 },
            kind: 'KNOCKBACK' as const
          }
        ]
      }
    };

    const lanceItems = collectResolutionFloatingTexts(
      state,
      lanceResolution,
      LANCE_CHARGE,
      { q: 3, r: 0 },
      { q: 0, r: 0 },
      { q: 3, r: 0 },
      'enemy'
    );

    const knockbacks = lanceItems.filter((i) => i.text === 'KNOCKBACK!');
    expect(knockbacks).toHaveLength(1);
    expect(knockbacks[0].coord).toEqual({ q: 4, r: 0 });
    expect(knockbacks[0].tier).toBe('impact');

    const customVaultAndDelay = {
      type: 'BUFF' as const,
      targetUnitId: 'cav',
      modifierApplied: { stat: 'armor' as const, value: 0, durationTurns: 0 },
      events: [
        {
          type: 'DISPLACEMENT' as const,
          unitId: 'cav',
          fromCoord: { q: 0, r: 0 },
          toCoord: { q: 2, r: 0 },
          kind: 'TELEPORT' as const,
          label: 'VAULT!'
        },
        {
          type: 'CTB_DELAY' as const,
          targetUnitId: 'enemy',
          amount: 20,
          label: 'STAGGERED!'
        }
      ]
    };

    const customItems = collectResolutionFloatingTexts(
      state,
      customVaultAndDelay,
      ROOFTOP_VAULT,
      undefined,
      { q: 0, r: 0 },
      { q: 2, r: 0 },
      undefined
    );

    expect(customItems.find((i) => i.text === 'VAULT!')?.tier).toBe('standard');
    expect(customItems.some((i) => i.text === 'TELEPORT!')).toBe(false);
    const delayItem = customItems.find((i) => i.text === 'STAGGERED!');
    expect(delayItem).toBeDefined();
    expect(delayItem?.tier).toBe('utility');
    expect(delayItem?.coord).toEqual({ q: 4, r: 0 });
  });
});

describe('useFloatingCombatText: collectInitiativeFloatingTexts', () => {
  it('collects initiative floating text for units with initialInitiativeRoll', async () => {
    const { collectInitiativeFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { MockDiceRoller } = await import('../../core/combat/dice');

    const arena = createRadialArena(3);
    const hero = createRecruit('hero-1', 'Hero');
    const goblin = createRecruit('goblin-1', 'Goblin');
    arena.setUnitPosition('hero-1', { q: 0, r: 0 });
    arena.setUnitPosition('goblin-1', { q: 1, r: 0 });

    const roller = new MockDiceRoller({ d20Rolls: [17, 8] });
    const state = createCombatState(arena, [hero, goblin], undefined, undefined, undefined, roller);

    const items = collectInitiativeFloatingTexts(state);
    expect(items).toHaveLength(2);

    const heroFloat = items.find((i) => i.coord.q === 0 && i.coord.r === 0);
    const goblinFloat = items.find((i) => i.coord.q === 1 && i.coord.r === 0);

    expect(heroFloat?.text).toBe('🎲 17');
    expect(heroFloat?.type).toBe('initiative');
    expect(heroFloat?.delay).toBe(0);
    expect(goblinFloat?.text).toBe('🎲 8');
    expect(goblinFloat?.type).toBe('initiative');
    expect(goblinFloat?.tier).toBe('standard');
    expect(goblinFloat?.delay).toBe(250);
  });
});

describe('useFloatingCombatText: getDefaultFloaterTier & tiers', () => {
  it('maps types and texts to expected semantic tiers', async () => {
    const { getDefaultFloaterTier, resolveDamageFloatingText } = await import('./useFloatingCombatText');

    expect(getDefaultFloaterTier('crit')).toBe('impact');
    expect(getDefaultFloaterTier('slam')).toBe('impact');
    expect(getDefaultFloaterTier('miss', '⚠️ Action Fault')).toBe('impact');
    expect(getDefaultFloaterTier('damage')).toBe('standard');
    expect(getDefaultFloaterTier('graze')).toBe('standard');
    expect(getDefaultFloaterTier('miss')).toBe('standard');
    expect(getDefaultFloaterTier('initiative')).toBe('standard');
    expect(getDefaultFloaterTier('xp')).toBe('utility');
    expect(getDefaultFloaterTier('buff')).toBe('utility');

    const critEvent = {
      type: 'DAMAGE' as const,
      targetUnitId: 'dummy',
      amount: 8,
      damageType: 'PHYSICAL' as const,
      reason: 'ATTACK' as const,
      isCrit: true
    };
    const critRes = resolveDamageFloatingText(critEvent, 'CRITICAL_HIT');
    expect(critRes.tier).toBe('impact');

    const normalEvent = {
      type: 'DAMAGE' as const,
      targetUnitId: 'dummy',
      amount: 4,
      damageType: 'PHYSICAL' as const,
      reason: 'ATTACK' as const,
      isCrit: false
    };
    const normalRes = resolveDamageFloatingText(normalEvent, 'SOLID_HIT');
    expect(normalRes.tier).toBe('standard');
  });

  it('staggers multiple same-target multi-strike ATTACK damage floaters by 200ms increments with per-strike hit outcomes', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { FLURRY_OF_BLOWS } = await import('../../data/packages/pugilist');

    const arena = createRadialArena(3);
    const pug = createRecruit('pug', 'Pugilist');
    const dummy = createRecruit('dummy', 'Dummy');
    arena.setUnitPosition('pug', { q: 0, r: 0 });
    arena.setUnitPosition('dummy', { q: 1, r: 0 });
    const state = createCombatState(arena, [pug, dummy], 'pug');

    const makeBd = (hitOutcome: 'SOLID_HIT' | 'GRAZE' | 'CRITICAL_HIT', dmg: number) => ({
      d20Rolls: [12],
      keptD20: 12,
      advantage: 'NORMAL' as const,
      netModifier: 2,
      totalScore: 14,
      targetDefense: 12,
      defenseType: 'Evasion' as const,
      hitOutcome,
      damageDice: [{ sides: 4, roll: 3 }],
      damageModifier: 3,
      totalDamage: dmg
    });

    const resolution = {
      type: 'ATTACK' as const,
      details: {
        hitOutcome: 'CRITICAL_HIT' as const,
        d20Roll: 20,
        modifier: 6,
        totalAttackScore: 26,
        defenseTargetScore: 12,
        rawDamage: 14,
        mitigation: 0,
        damageDealt: 14,
        effectsApplied: [],
        strikeBreakdowns: [
          { strikeIndex: 1, targetHpBefore: 30, targetHpAfter: 28, diceBreakdown: makeBd('GRAZE', 2) },
          { strikeIndex: 2, targetHpBefore: 28, targetHpAfter: 24, diceBreakdown: makeBd('SOLID_HIT', 4) },
          { strikeIndex: 3, targetHpBefore: 24, targetHpAfter: 16, diceBreakdown: makeBd('CRITICAL_HIT', 8) }
        ],
        events: [
          { type: 'DAMAGE' as const, targetUnitId: 'dummy', amount: 2, damageType: 'PHYSICAL' as const, reason: 'ATTACK' as const, isCrit: false },
          { type: 'DAMAGE' as const, targetUnitId: 'dummy', amount: 4, damageType: 'PHYSICAL' as const, reason: 'ATTACK' as const, isCrit: false },
          { type: 'DAMAGE' as const, targetUnitId: 'dummy', amount: 8, damageType: 'PHYSICAL' as const, reason: 'ATTACK' as const, isCrit: true }
        ]
      }
    };

    const items = collectResolutionFloatingTexts(
      state,
      resolution,
      FLURRY_OF_BLOWS,
      { q: 1, r: 0 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      'dummy'
    );

    const dmgItems = items.filter((i) => i.type === 'graze' || i.type === 'damage' || i.type === 'crit');
    expect(dmgItems).toHaveLength(3);
    expect(dmgItems.map((i) => i.delay)).toEqual([0, 200, 400]);
    expect(dmgItems.map((i) => i.text)).toEqual(['GRAZE -2', '-4', 'CRITICAL! -8']);
  });

  it('collects TEMPO SURGE! impact floater on labeled INITIATIVE_DELTA event', async () => {
    const { collectResolutionFloatingTexts } = await import('./useFloatingCombatText');
    const { createRadialArena } = await import('../../core/grid/templates');
    const { createRecruit } = await import('../../core/units/unitFactory');
    const { createCombatState } = await import('../../core/combat/resolver');
    const { STRIKE } = await import('../../data/packages/novice');

    const arena = createRadialArena(3);
    const wm = createRecruit('wm', 'Weapon Master');
    const dummy = createRecruit('dummy', 'Dummy', { faction: 'ENEMY' });
    arena.setUnitPosition('wm', { q: 0, r: 0 });
    arena.setUnitPosition('dummy', { q: 1, r: 0 });
    const state = createCombatState(arena, [wm, dummy], 'wm');

    const resolution = {
      type: 'ATTACK' as const,
      details: {
        hitOutcome: 'SOLID_HIT' as const,
        d20Roll: 15,
        modifier: 4,
        totalAttackScore: 19,
        defenseTargetScore: 11,
        rawDamage: 8,
        mitigation: 0,
        damageDealt: 8,
        effectsApplied: [],
        events: [
          {
            type: 'DAMAGE' as const,
            targetUnitId: 'dummy',
            amount: 8,
            damageType: 'PHYSICAL' as const,
            reason: 'ATTACK' as const
          },
          {
            type: 'INITIATIVE_DELTA' as const,
            targetUnitId: 'wm',
            delta: 25,
            label: 'TEMPO SURGE!'
          }
        ]
      }
    };

    const items = collectResolutionFloatingTexts(
      state,
      resolution,
      STRIKE,
      { q: 1, r: 0 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      'dummy'
    );

    const surgeItem = items.find((i) => i.text === 'TEMPO SURGE!');
    expect(surgeItem).toBeDefined();
    expect(surgeItem?.type).toBe('initiative');
    expect(surgeItem?.tier).toBe('impact');
    expect(surgeItem?.coord).toEqual({ q: 0, r: 0 });
  });
});

