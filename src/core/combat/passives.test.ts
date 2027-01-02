import { describe, it, expect } from 'vitest';
import { createRadialArena } from '../grid/templates';
import { createRecruit } from '../units/unitFactory';
import { createCombatState, executeAbility, executeMove } from './resolver';
import { advanceTurnClock, endActiveTurn } from './turnClock';
import { getEffectiveSpeed, getEffectiveArmor, getEffectiveWard } from './effectiveVitals';
import { MockDiceRoller } from './dice';
import { resolveDamage } from './damageEngine';
import {
  MOMENTUM,
  UNYIELDING,
  QUICKSTEP,
  ARCANE_AEGIS,
  STRIKE
} from '../../data/packages';
import {
  getPassiveStatModifier,
  evaluateRollPassives,
  onTurnStartPassives
} from './passives';
import { CombatUnit } from './types';
import { Unit } from '../types/unit';

function createTestCombatUnit(passives: CombatUnit['passives'] = []): CombatUnit {
  const recruit = createRecruit('hero', 'Hero');
  return {
    unit: recruit,
    faction: recruit.faction,
    currentHp: recruit.effectiveVitals.maxHp,
    currentAp: recruit.effectiveVitals.maxAp,
    initiativeGauge: 0,
    isDefeated: false,
    inBattleXp: { fighter: 0, rogue: 0, mage: 0 },
    activeModifiers: [],
    activeConditions: [],
    abilityModifiers: [],
    abilities: [],
    passives,
    facing: 0
  };
}

describe('Phase 1.3: Passive Trait Evaluation Pipeline', () => {
  describe('Headless Passive Evaluator Functions', () => {
    it('getPassiveStatModifier returns 0 when passives array is empty or undefined', () => {
      expect(getPassiveStatModifier(undefined, 'armor')).toBe(0);
      expect(getPassiveStatModifier([], 'speed')).toBe(0);
    });

    it('getPassiveStatModifier sums modifiers across multiple passives', () => {
      const passives = [UNYIELDING, QUICKSTEP, ARCANE_AEGIS];
      expect(getPassiveStatModifier(passives, 'armor')).toBe(1);
      expect(getPassiveStatModifier(passives, 'speed')).toBe(2);
      expect(getPassiveStatModifier(passives, 'ward')).toBe(1);
      expect(getPassiveStatModifier(passives, 'evasion')).toBe(0);
    });

    it('evaluateRollPassives checks distance threshold and consumes trigger', () => {
      const cu = createTestCombatUnit([MOMENTUM]);
      cu.hexesMovedThisTurn = 1;

      // 1 hex < 2 minHexes -> no advantage
      const res1 = evaluateRollPassives(cu);
      expect(res1.grantsAdvantage).toBe(false);
      expect(cu.hexesMovedThisTurn).toBe(1);

      // 2 hexes >= 2 minHexes -> grants advantage and consumes
      cu.hexesMovedThisTurn = 2;
      const res2 = evaluateRollPassives(cu);
      expect(res2.grantsAdvantage).toBe(true);
      expect(cu.hexesMovedThisTurn).toBe(0);
    });

    it('onTurnStartPassives resets turn-scoped counters', () => {
      const cu = createTestCombatUnit();
      cu.hexesMovedThisTurn = 3;
      onTurnStartPassives(cu);
      expect(cu.hexesMovedThisTurn).toBe(0);
    });
  });

  describe('Cross-Class Wildcard Passives Integration', () => {
    it('Warrior with innate Unyielding (+1 Armor) + wildcard Momentum gets both benefits', () => {
      const heroUnit: Unit = {
        ...createRecruit('warrior_hero', 'Alden'),
        progression: {
          unitId: 'warrior_hero',
          currentLevel: 1,
          archetypePoints: { fighter: 1, rogue: 0, mage: 0 },
          constellation: ['warrior'],
          milestoneSelections: {}
        },
        loadout: {
          activeClassId: 'warrior',
          wildcardAbilityIds: [],
          wildcardPassiveIds: ['momentum']
        }
      };

      const goblin = createRecruit('goblin', 'Goblin');
      const arena = createRadialArena(3);
      arena.setUnitPosition('warrior_hero', { q: 0, r: 0 });
      arena.setUnitPosition('goblin', { q: 2, r: 0 });

      const state = createCombatState(arena, [heroUnit, goblin], 'warrior_hero');
      const heroCu = state.units.get('warrior_hero')!;

      // 1. Check Unyielding passive gives +1 Armor
      expect(heroCu.passives.some((p) => p.id === 'unyielding')).toBe(true);
      expect(heroCu.passives.some((p) => p.id === 'momentum')).toBe(true);
      expect(getEffectiveArmor(heroCu)).toBe(heroUnit.effectiveVitals.armor + 1);

      // 2. Move 2 hexes towards goblin
      executeMove(state, 'warrior_hero', { q: 1, r: -1 });
      executeMove(state, 'warrior_hero', { q: 1, r: 0 });
      expect(heroCu.hexesMovedThisTurn).toBe(2);

      // 3. Attack with Strike (Warrior core ability) -> Momentum triggers Advantage
      const dice = new MockDiceRoller({ d20Rolls: [4, 17], damageRolls: [5] });
      const result = executeAbility(state, 'warrior_hero', STRIKE, { targetUnitId: 'goblin' }, dice);

      expect(result.type).toBe('ATTACK');
      if (result.type === 'ATTACK') {
        expect(result.details.d20Roll).toBe(17); // Picked higher d20 roll from Advantage
        expect(result.details.hitOutcome).toBe('SOLID_HIT');
      }

      // 4. Momentum consumed
      expect(heroCu.hexesMovedThisTurn).toBe(0);
    });

    it('Thief with innate Quickstep (+2 Speed) + wildcard Unyielding (+1 Armor) stacks properly', () => {
      const thiefUnit: Unit = {
        ...createRecruit('thief_hero', 'Lyra'),
        progression: {
          unitId: 'thief_hero',
          currentLevel: 1,
          archetypePoints: { fighter: 0, rogue: 1, mage: 0 },
          constellation: ['thief', 'warrior'],
          milestoneSelections: {}
        },
        loadout: {
          activeClassId: 'thief',
          wildcardAbilityIds: [],
          wildcardPassiveIds: ['unyielding']
        }
      };

      const arena = createRadialArena(3);
      arena.setUnitPosition('thief_hero', { q: 0, r: 0 });
      const state = createCombatState(arena, [thiefUnit]);
      const thiefCu = state.units.get('thief_hero')!;

      // Base Speed 12 + 2 = 14
      expect(getEffectiveSpeed(thiefCu)).toBe(thiefUnit.effectiveVitals.speed + 2);
      // Base Armor 0 + 1 = 1
      expect(getEffectiveArmor(thiefCu)).toBe(thiefUnit.effectiveVitals.armor + 1);
    });

    it('Wizard with innate Arcane Aegis (+1 Ward) + wildcard Quickstep (+2 Speed) stacks properly', () => {
      const wizardUnit: Unit = {
        ...createRecruit('wizard_hero', 'Vael'),
        progression: {
          unitId: 'wizard_hero',
          currentLevel: 1,
          archetypePoints: { fighter: 0, rogue: 0, mage: 1 },
          constellation: ['wizard', 'thief'],
          milestoneSelections: {}
        },
        loadout: {
          activeClassId: 'wizard',
          wildcardAbilityIds: [],
          wildcardPassiveIds: ['quickstep']
        }
      };

      const arena = createRadialArena(3);
      arena.setUnitPosition('wizard_hero', { q: 0, r: 0 });
      const state = createCombatState(arena, [wizardUnit]);
      const wizardCu = state.units.get('wizard_hero')!;

      // Base Ward 0 + 1 = 1
      expect(getEffectiveWard(wizardCu)).toBe(wizardUnit.effectiveVitals.ward + 1);
      // Base Speed 10 + 2 = 12
      expect(getEffectiveSpeed(wizardCu)).toBe(wizardUnit.effectiveVitals.speed + 2);
    });
  });

  describe('Turn Clock Integration', () => {
    it('resets hexesMovedThisTurn when a unit ends their turn or starts their turn via turnClock', () => {
      const arena = createRadialArena(3);
      const hero = createRecruit('hero', 'Alden');
      const enemy = createRecruit('enemy', 'Goblin');

      arena.setUnitPosition('hero', { q: 0, r: 0 });
      arena.setUnitPosition('enemy', { q: 2, r: 0 });

      const state = createCombatState(arena, [hero, enemy], 'hero');
      const heroCu = state.units.get('hero')!;

      // Move 1 hex
      executeMove(state, 'hero', { q: 1, r: -1 });
      expect(heroCu.hexesMovedThisTurn).toBe(1);

      // End hero's turn - dismissed immediately at turn end
      endActiveTurn(state);
      expect(heroCu.hexesMovedThisTurn).toBe(0);

      // Now enemy or hero will be active. Set hero to have moved hexes and simulate advanceTurnClock activating hero.
      heroCu.hexesMovedThisTurn = 4;
      heroCu.initiativeGauge = 100; // Force hero to be selected next
      const nextActiveId = advanceTurnClock(state);

      if (nextActiveId === 'hero') {
        expect(heroCu.hexesMovedThisTurn).toBe(0);
      }
    });

    it('only applies Momentum Advantage to the first attack after moving, and dismisses on turn end', () => {
      const arena = createRadialArena(3);
      const hero = createRecruit('hero', 'Alden'); // Novice with Momentum
      const enemy = createRecruit('enemy', 'Goblin');

      arena.setUnitPosition('hero', { q: 0, r: 0 });
      arena.setUnitPosition('enemy', { q: 1, r: 0 });

      const state = createCombatState(arena, [hero, enemy], 'hero');
      const heroCu = state.units.get('hero')!;
      heroCu.currentAp = 10;

      // 1. Move 2 hexes to prime Momentum
      executeMove(state, 'hero', { q: 0, r: 1 });
      executeMove(state, 'hero', { q: 0, r: 0 });
      expect(heroCu.hexesMovedThisTurn).toBe(2);

      // 2. First attack gets Advantage from Momentum
      const firstDice = new MockDiceRoller({ d20Rolls: [5, 18], damageRolls: [3] });
      const firstResult = executeAbility(state, 'hero', STRIKE, { targetUnitId: 'enemy' }, firstDice);
      expect(firstResult.type).toBe('ATTACK');
      if (firstResult.type === 'ATTACK') {
        expect(firstResult.details.d20Roll).toBe(18); // Higher roll chosen via Advantage
      }

      // 3. Momentum is consumed after the first attack
      expect(heroCu.hexesMovedThisTurn).toBe(0);

      // 4. Second attack without moving does NOT get Advantage
      const secondDice = new MockDiceRoller({ d20Rolls: [14, 2], damageRolls: [3] });
      const secondResult = executeAbility(state, 'hero', STRIKE, { targetUnitId: 'enemy' }, secondDice);
      expect(secondResult.type).toBe('ATTACK');
      if (secondResult.type === 'ATTACK') {
        expect(secondResult.details.d20Roll).toBe(14); // Normal roll: first d20 taken, not 2
      }

      // 5. Move 2 hexes again to prime Momentum once more
      executeMove(state, 'hero', { q: 0, r: 1 });
      executeMove(state, 'hero', { q: 0, r: 0 });
      expect(heroCu.hexesMovedThisTurn).toBe(2);

      // 6. Ending turn dismisses Momentum
      endActiveTurn(state);
      expect(heroCu.hexesMovedThisTurn).toBe(0);
    });
  });

  describe('Target Force Passive Evaluation', () => {
    const HIGHWAY_TOLL_FORCE_MOCK = {
      id: 'highway_toll_force_mock',
      name: 'Highway Toll Force Mock',
      description: '+2 flat physical damage vs targets with Force > actor Force',
      hook: 'ALWAYS' as const,
      targetForceBonus: {
        requireTargetForceExceedsActor: true,
        flatDamageBonus: 2,
        damageTypeFilter: 'PHYSICAL' as const
      }
    };

    it('adds flat damage bonus when target Force exceeds actor Force, even if target Armor is 0', () => {
      // Actor has Force 1
      const actorCu = createTestCombatUnit([HIGHWAY_TOLL_FORCE_MOCK]);
      (actorCu.unit as any).baseAttributes = { force: 1, finesse: 2, focus: 0 };

      // Target has Force 2, but Armor 0 (e.g. shredded)
      const targetCu = createTestCombatUnit();
      (targetCu.unit as any).baseAttributes = { force: 2, finesse: 1, focus: 0 };
      (targetCu.unit.effectiveVitals as any).armor = 0;

      const mockDice = new MockDiceRoller({ damageRolls: [4] });
      // STRIKE: 1d6 + Force (1 Force) = 5 base + 2 (Highway Toll) = 7 raw. 0 Armor.
      const result = resolveDamage('SOLID_HIT', STRIKE, actorCu, targetCu, mockDice);

      expect(result.rawDamage).toBe(7);
      expect(result.damageDealt).toBe(7);
      expect(result.damageBreakdown).toContain('+3');
    });

    it('does not add flat damage bonus when target Force is equal or lower than actor Force', () => {
      // Actor has Force 2
      const actorCu = createTestCombatUnit([HIGHWAY_TOLL_FORCE_MOCK]);
      (actorCu.unit as any).baseAttributes = { force: 2, finesse: 2, focus: 0 };

      // Target has Force 1
      const targetCu = createTestCombatUnit();
      (targetCu.unit as any).baseAttributes = { force: 1, finesse: 2, focus: 0 };

      const mockDice = new MockDiceRoller({ damageRolls: [4] });
      // STRIKE: 1d6 + Force (2 Force) = 6 base. No Highway Toll.
      const result = resolveDamage('SOLID_HIT', STRIKE, actorCu, targetCu, mockDice);

      expect(result.rawDamage).toBe(6);
    });
  });

  describe('Distinct-Ability Cycle Passive Evaluation (abilityCycle)', () => {
    const CYCLE_PASSIVE = {
      id: 'fluid_arsenal_mock',
      name: 'Fluid Arsenal',
      description: 'Mock 3-attack cycle passive.',
      hook: 'ALWAYS' as const,
      abilityCycle: {
        cycleLength: 3,
        eligibleFilter: 'ATTACK' as const,
        advanceOn: 'GRAZE_OR_BETTER' as const,
        breakOnRepeat: true,
        attackRollByStep: [0, 1, 2],
        flatDamageByStep: [0, 1, 2],
        badgeLabel: 'Arsenal',
        climax: {
          name: 'Tempo Surge',
          initiativeBoost: 25,
          statModifiers: { armor: 1, ward: 1 },
          durationTurns: 1,
          shout: 'TEMPO SURGE!'
        }
      }
    };

    const makeAttack = (id: string) => ({ ...STRIKE, id, name: id });

    it('escalates bonuses on steps 2 and 3, pops climax on connect, and resets to 0/3', async () => {
      const { evaluateAbilityCycleBonus, applyAbilityCyclePostAction } = await import('./passives');
      const actor = createTestCombatUnit([CYCLE_PASSIVE]);
      const atkA = makeAttack('atk_a');
      const atkB = makeAttack('atk_b');
      const atkC = makeAttack('atk_c');

      expect(evaluateAbilityCycleBonus(actor, atkA)).toMatchObject({
        stepNumber: 1,
        attackRollBonus: 0,
        flatDamageBonus: 0,
        willTriggerClimax: false,
        isRepeatBreak: false
      });
      const r1 = applyAbilityCyclePostAction(actor, atkA, 'GRAZE');
      expect(r1.triggeredClimax).toBe(false);
      expect(actor.abilityCycleIds).toEqual(['atk_a']);

      expect(evaluateAbilityCycleBonus(actor, atkB)).toMatchObject({
        stepNumber: 2,
        attackRollBonus: 1,
        flatDamageBonus: 1,
        willTriggerClimax: false,
        isRepeatBreak: false
      });
      const r2 = applyAbilityCyclePostAction(actor, atkB, 'SOLID_HIT');
      expect(r2.triggeredClimax).toBe(false);
      expect(actor.abilityCycleIds).toEqual(['atk_a', 'atk_b']);

      expect(evaluateAbilityCycleBonus(actor, atkC)).toMatchObject({
        stepNumber: 3,
        attackRollBonus: 2,
        flatDamageBonus: 2,
        willTriggerClimax: true,
        isRepeatBreak: false
      });
      const r3 = applyAbilityCyclePostAction(actor, atkC, 'GRAZE');
      expect(r3.triggeredClimax).toBe(true);
      expect(r3.climax?.initiativeBoost).toBe(25);
      expect(actor.abilityCycleIds).toEqual([]);
    });

    it('hard-breaks on repeat (1/3 on connect, 0/3 on miss) and preserves progress on distinct miss or utility', async () => {
      const { evaluateAbilityCycleBonus, applyAbilityCyclePostAction } = await import('./passives');
      const actor = createTestCombatUnit([CYCLE_PASSIVE]);
      const atkA = makeAttack('atk_a');
      const atkB = makeAttack('atk_b');
      const atkC = makeAttack('atk_c');
      const utility = { ...STRIKE, id: 'temper_mock', damageType: 'NONE' as const, defenseTarget: 'NONE' as const };

      applyAbilityCyclePostAction(actor, atkA, 'SOLID_HIT');
      applyAbilityCyclePostAction(actor, atkB, 'SOLID_HIT');
      expect(actor.abilityCycleIds).toEqual(['atk_a', 'atk_b']);

      // Non-attack utility preserves state
      expect(evaluateAbilityCycleBonus(actor, utility).isEligible).toBe(false);
      applyAbilityCyclePostAction(actor, utility, 'SOLID_HIT');
      expect(actor.abilityCycleIds).toEqual(['atk_a', 'atk_b']);

      // Distinct miss preserves state (while still qualifying for step-3 roll bonus prior to roll)
      expect(evaluateAbilityCycleBonus(actor, atkC).attackRollBonus).toBe(2);
      const missRes = applyAbilityCyclePostAction(actor, atkC, 'MISS');
      expect(missRes.updated).toBe(false);
      expect(actor.abilityCycleIds).toEqual(['atk_a', 'atk_b']);

      // Repeat connect breaks cycle -> resets to [atk_a]
      expect(evaluateAbilityCycleBonus(actor, atkA)).toMatchObject({
        isRepeatBreak: true,
        attackRollBonus: 0,
        flatDamageBonus: 0
      });
      const repeatHit = applyAbilityCyclePostAction(actor, atkA, 'SOLID_HIT');
      expect(repeatHit.brokeCycle).toBe(true);
      expect(actor.abilityCycleIds).toEqual(['atk_a']);

      // Repeat miss breaks cycle -> resets to []
      const repeatMiss = applyAbilityCyclePostAction(actor, atkA, 'MISS');
      expect(repeatMiss.brokeCycle).toBe(true);
      expect(actor.abilityCycleIds).toEqual([]);
    });

    it('persists abilityCycleIds across turn end and next turn start', () => {
      const arena = createRadialArena(3);
      const hero = createRecruit('hero', 'Alden');
      const enemy = createRecruit('enemy', 'Goblin');
      arena.setUnitPosition('hero', { q: 0, r: 0 });
      arena.setUnitPosition('enemy', { q: 1, r: 0 });

      const state = createCombatState(arena, [hero, enemy], 'hero');
      const heroCu = state.units.get('hero')!;
      (heroCu as { passives: typeof heroCu.passives }).passives = [CYCLE_PASSIVE];
      heroCu.abilityCycleIds = ['atk_a'];

      endActiveTurn(state);
      expect(heroCu.abilityCycleIds).toEqual(['atk_a']);
      heroCu.initiativeGauge = 100;
      advanceTurnClock(state);
      expect(heroCu.abilityCycleIds).toEqual(['atk_a']);
    });
  });
});

