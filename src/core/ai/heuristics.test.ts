import { describe, it, expect } from 'vitest';
import { Unit } from '../types/unit';
import { createRadialArena } from '../grid/templates';
import { createCombatState } from '../combat/resolver';
import {
  scoreBuffAbility,
  scoreDebuffAndUtility,
  canTeamCapitalizeOnSetup,
  scoreAbilityCycleAdjustment
} from './heuristics';
import { LEAD_THE_CHARGE, CHALLENGING_SHOUT, POMMEL_STRIKE } from '../../data/packages/knight';
import { INTERCEPT_STEP } from '../../data/packages/shieldBearer';
import { FLASH_POWDER } from '../../data/packages/catBurglar';
import { STRIKE } from '../../data/packages/novice';
import {
  BILL_HOOK_AND_CLEAVE,
  FEINTING_DIRK,
  AETHER_TEMPER,
  FLUID_ARSENAL
} from '../../data/packages/weaponMaster';

function createMockUnit(
  id: string,
  name: string,
  faction: 'PLAYER' | 'ENEMY',
  overrides?: Partial<Unit['effectiveVitals']> & {
    activeClassId?: string;
    abilities?: string[];
  }
): Unit {
  return {
    id,
    name,
    gender: 'male',
    race: 'human',
    faction,
    progression: {
      unitId: id,
      currentLevel: 1,
      archetypePoints: { fighter: 1, rogue: 0, mage: 0 },
      constellation: [],
      milestoneSelections: {}
    },
    baseAttributes: { force: 10, finesse: 10, focus: 10 },
    effectiveVitals: {
      maxHp: 30,
      maxAp: 3,
      speed: 10,
      move: 3,
      evasion: 10,
      resolve: 10,
      armor: 2,
      ward: 1,
      ...overrides
    },
    loadout: {
      activeClassId: overrides?.activeClassId ?? 'warrior',
      wildcardAbilityIds: overrides?.abilities ?? [],
      wildcardPassiveIds: []
    },
    starterAbilityIds: overrides?.abilities ?? ['strike']
  };
}

describe('AI Heuristics', () => {
  describe('scoreBuffAbility', () => {
    it('scales Lead the Charge AoE rally above 4 when unbuffed allies are inside aoeRadius', () => {
      const arena = createRadialArena(4);
      const knight = createMockUnit('knight-1', 'Enemy Knight', 'ENEMY', {
        activeClassId: 'knight',
        abilities: ['lead_the_charge', 'challenging_shout', 'pommel_strike']
      });
      const ally1 = createMockUnit('ally-1', 'Ally Vanguard', 'ENEMY');
      const ally2 = createMockUnit('ally-2', 'Ally Striker', 'ENEMY');
      const hero = createMockUnit('hero-1', 'Hero', 'PLAYER');

      arena.setUnitPosition(knight.id, { q: 0, r: 0 });
      arena.setUnitPosition(ally1.id, { q: 1, r: 0 });
      arena.setUnitPosition(ally2.id, { q: 0, r: 1 });
      arena.setUnitPosition(hero.id, { q: 4, r: 0 });

      const state = createCombatState(arena, [knight, ally1, ally2, hero], knight.id);
      const knightCu = state.units.get(knight.id)!;
      const heroCu = state.units.get(hero.id)!;

      const soloRes = scoreBuffAbility(
        knightCu,
        knightCu,
        LEAD_THE_CHARGE,
        { q: 0, r: 0 },
        { q: 0, r: 0 },
        [heroCu],
        state,
        'SUPPORT'
      );

      expect(soloRes.score).toBeGreaterThan(4);
      expect(soloRes.reason).toContain('Rally');
    });

    it('gates Intercept Step (POSITION_SWAP) to rescuing allies closer to threats than the actor', () => {
      const arena = createRadialArena(5);
      const sb = createMockUnit('sb-1', 'Shield-bearer', 'ENEMY', {
        activeClassId: 'shield-bearer',
        abilities: ['intercept_step']
      });
      const fragileAlly = createMockUnit('ally-1', 'Fragile Archer', 'ENEMY', { maxHp: 20 });
      const hero = createMockUnit('hero-1', 'Hero', 'PLAYER');

      // Threatened case: hero at (2,0), fragile ally at (1,0) [dist 1], sb at (0,0) [dist 2]
      arena.setUnitPosition(sb.id, { q: 0, r: 0 });
      arena.setUnitPosition(fragileAlly.id, { q: 1, r: 0 });
      arena.setUnitPosition(hero.id, { q: 2, r: 0 });

      const state = createCombatState(arena, [sb, fragileAlly, hero], sb.id);
      const sbCu = state.units.get(sb.id)!;
      const allyCu = state.units.get(fragileAlly.id)!;
      const heroCu = state.units.get(hero.id)!;

      const rescueRes = scoreBuffAbility(
        sbCu,
        allyCu,
        INTERCEPT_STEP,
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        [heroCu],
        state,
        'BRAWLER'
      );
      expect(rescueRes.score).toBeGreaterThan(0);

      // Non-rescue case 1: actor is already closer to hero than ally
      arena.setUnitPosition(fragileAlly.id, { q: -3, r: 0 });
      arena.setUnitPosition(sb.id, { q: 1, r: 0 });
      arena.setUnitPosition(fragileAlly.id, { q: 0, r: 0 });
      const nonRescueCloser = scoreBuffAbility(
        sbCu,
        allyCu,
        INTERCEPT_STEP,
        { q: 1, r: 0 },
        { q: 0, r: 0 },
        [heroCu],
        state,
        'BRAWLER'
      );
      expect(nonRescueCloser.score).toBe(0);

      // Non-rescue case 2: ally is unthreatened (minHostileDist > 2)
      arena.setUnitPosition(fragileAlly.id, { q: -3, r: 0 });
      arena.setUnitPosition(sb.id, { q: 0, r: 0 });
      arena.setUnitPosition(fragileAlly.id, { q: 1, r: 0 });
      arena.setUnitPosition(hero.id, { q: 4, r: 0 });
      const nonRescueFar = scoreBuffAbility(
        sbCu,
        allyCu,
        INTERCEPT_STEP,
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        [heroCu],
        state,
        'BRAWLER'
      );
      expect(nonRescueFar.score).toBe(0);
    });
  });

  describe('scoreDebuffAndUtility and canTeamCapitalizeOnSetup', () => {
    it('awards +8.0 TARGET_CHALLENGED combo bonus on Pommel Strike and still scores Challenging Shout on unchallenged hostiles', () => {
      const arena = createRadialArena(4);
      const knight = createMockUnit('knight-1', 'Knight', 'ENEMY', {
        activeClassId: 'knight',
        abilities: ['challenging_shout', 'pommel_strike']
      });
      const hero = createMockUnit('hero-1', 'Hero', 'PLAYER');

      arena.setUnitPosition(knight.id, { q: 0, r: 0 });
      arena.setUnitPosition(hero.id, { q: 1, r: 0 });

      const state = createCombatState(arena, [knight, hero], knight.id);
      const knightCu = state.units.get(knight.id)!;
      const heroCu = state.units.get(hero.id)!;

      const shoutRes = scoreDebuffAndUtility(
        knightCu,
        heroCu,
        CHALLENGING_SHOUT,
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        state,
        'SUPPORT'
      );
      expect(shoutRes.score).toBeGreaterThan(0);

      const basePommel = scoreDebuffAndUtility(
        knightCu,
        heroCu,
        POMMEL_STRIKE,
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        state,
        'SUPPORT'
      );

      heroCu.activeConditions.push({
        type: 'CHALLENGED',
        durationTurns: 2,
        sourceUnitId: knight.id
      });

      const comboPommel = scoreDebuffAndUtility(
        knightCu,
        heroCu,
        POMMEL_STRIKE,
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        state,
        'SUPPORT'
      );

      expect(comboPommel.score - basePommel.score).toBeCloseTo(8.0, 5);
    });

    it('gates 1-turn Flash Powder setup utility on whether self or a teammate can capitalize in range', () => {
      const arena = createRadialArena(8);
      const thief = createMockUnit('thief-1', 'Cat Burglar', 'ENEMY', {
        activeClassId: 'cat-burglar',
        abilities: ['flash_powder', 'strike']
      });
      const farAlly = createMockUnit('ally-far', 'Far Ally', 'ENEMY', { move: 3 });
      const hero = createMockUnit('hero-1', 'Hero', 'PLAYER');

      arena.setUnitPosition(thief.id, { q: 0, r: 0 });
      arena.setUnitPosition(hero.id, { q: 2, r: 0 });
      arena.setUnitPosition(farAlly.id, { q: -4, r: 0 }); // dist 6 from hero (> move 3 + range 1 = 4)

      const state = createCombatState(arena, [thief, farAlly, hero], thief.id);
      const thiefCu = state.units.get(thief.id)!;
      const farAllyCu = state.units.get(farAlly.id)!;
      const heroCu = state.units.get(hero.id)!;
      (thiefCu as { abilities: typeof thiefCu.abilities }).abilities = [FLASH_POWDER, STRIKE];
      (farAllyCu as { abilities: typeof farAllyCu.abilities }).abilities = [STRIKE];

      // With 1 AP remaining, thief cannot follow up with Strike (1 AP after Flash Powder costs 1 AP -> 0 AP left) and farAlly is too far
      thiefCu.currentAp = 1;
      expect(canTeamCapitalizeOnSetup(thiefCu, FLASH_POWDER, { q: 0, r: 0 }, { q: 2, r: 0 }, state)).toBe(false);
      const uncapitalizedScore = scoreDebuffAndUtility(
        thiefCu,
        heroCu,
        FLASH_POWDER,
        { q: 0, r: 0 },
        { q: 2, r: 0 },
        state,
        'SKIRMISHER'
      );
      expect(uncapitalizedScore.score).toBe(0);

      // Moving ally within move (3) + range (1) = 4 hexes of hero enables setup capitalization
      arena.setUnitPosition(farAlly.id, { q: -1, r: 0 }); // dist 3 from hero
      expect(canTeamCapitalizeOnSetup(thiefCu, FLASH_POWDER, { q: 0, r: 0 }, { q: 2, r: 0 }, state)).toBe(true);
      const capitalizedScore = scoreDebuffAndUtility(
        thiefCu,
        heroCu,
        FLASH_POWDER,
        { q: 0, r: 0 },
        { q: 2, r: 0 },
        state,
        'SKIRMISHER'
      );
      expect(capitalizedScore.score).toBeGreaterThan(0);

      // Also preserves defensive rescue utility when target threatens an adjacent ally even with no follow-up attackers
      arena.setUnitPosition(farAlly.id, { q: 3, r: 0 }); // dist 1 from hero (threatensAlly)
      farAllyCu.currentAp = 0;
      (farAllyCu as { abilities: typeof farAllyCu.abilities }).abilities = [];
      const rescueUtility = scoreDebuffAndUtility(
        thiefCu,
        heroCu,
        FLASH_POWDER,
        { q: 0, r: 0 },
        { q: 2, r: 0 },
        state,
        'SKIRMISHER'
      );
      expect(rescueUtility.score).toBeGreaterThan(0);
    });
  });

  describe('Weapon Master heuristics (Fluid Arsenal, distance-gated Bill-Hook, Aether Temper)', () => {
    it('scoreAbilityCycleAdjustment rewards distinct progression/climax and penalizes non-lethal repeats only', () => {
      const arena = createRadialArena(3);
      const wm = createMockUnit('wm-1', 'Weapon Master', 'ENEMY', {
        activeClassId: 'weapon-master'
      });
      const hero = createMockUnit('hero-1', 'Hero', 'PLAYER');
      arena.setUnitPosition(wm.id, { q: 0, r: 0 });
      arena.setUnitPosition(hero.id, { q: 1, r: 0 });

      const state = createCombatState(arena, [wm, hero], wm.id);
      const wmCu = state.units.get(wm.id)!;
      (wmCu as { passives: typeof wmCu.passives }).passives = [FLUID_ARSENAL];

      wmCu.abilityCycleIds = ['bill_hook_and_cleave'];
      expect(scoreAbilityCycleAdjustment(wmCu, FEINTING_DIRK, false).delta).toBe(8.0);
      expect(scoreAbilityCycleAdjustment(wmCu, BILL_HOOK_AND_CLEAVE, false).delta).toBe(-14.0);

      wmCu.abilityCycleIds = ['bill_hook_and_cleave', 'feinting_dirk'];
      const climax = scoreAbilityCycleAdjustment(wmCu, STRIKE, false);
      expect(climax.delta).toBe(16.0);
      expect(climax.reason).toContain('Tempo Surge');

      // Repeating at 2/3 incurs heavier penalty unless it secures a lethal finishing blow
      expect(scoreAbilityCycleAdjustment(wmCu, BILL_HOOK_AND_CLEAVE, false).delta).toBe(-24.0);
      expect(scoreAbilityCycleAdjustment(wmCu, BILL_HOOK_AND_CLEAVE, true).delta).toBe(0);
    });

    it('scores distance-gated CLEAVE at Range 1 and PULL at Range 2 on Bill-Hook & Cleave', () => {
      const arena = createRadialArena(4);
      const wm = createMockUnit('wm-1', 'Weapon Master', 'ENEMY', { activeClassId: 'weapon-master' });
      const foe1 = createMockUnit('foe-1', 'Hero A', 'PLAYER');
      const foe2 = createMockUnit('foe-2', 'Hero B', 'PLAYER');

      // Range 1 with adjacent frontal foe2 at (0, 1) -> CLEAVE scores, PULL does not
      arena.setUnitPosition(wm.id, { q: 0, r: 0 });
      arena.setUnitPosition(foe1.id, { q: 1, r: 0 });
      arena.setUnitPosition(foe2.id, { q: 0, r: 1 });

      const state = createCombatState(arena, [wm, foe1, foe2], wm.id);
      const wmCu = state.units.get(wm.id)!;
      const foe1Cu = state.units.get(foe1.id)!;

      const r1Util = scoreDebuffAndUtility(
        wmCu,
        foe1Cu,
        BILL_HOOK_AND_CLEAVE,
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        state,
        'BRAWLER'
      );
      expect(r1Util.score).toBeGreaterThan(0);
      expect(r1Util.reason).toContain('Cleave');
      expect(r1Util.reason).not.toContain('Pull');

      // Range 2 -> PULL scores, CLEAVE does not
      arena.setUnitPosition(foe2.id, { q: -3, r: 0 });
      arena.setUnitPosition(foe1.id, { q: 2, r: 0 });
      const r2Util = scoreDebuffAndUtility(
        wmCu,
        foe1Cu,
        BILL_HOOK_AND_CLEAVE,
        { q: 0, r: 0 },
        { q: 2, r: 0 },
        state,
        'BRAWLER'
      );
      expect(r2Util.score).toBeGreaterThan(0);
      expect(r2Util.reason).toContain('Pull');
      expect(r2Util.reason).not.toContain('Cleave');
    });

    it('scores Aether Temper positively against armored low-Ward foes and returns 0 against high-Ward low-Armor foes', () => {
      const arena = createRadialArena(4);
      const wm = createMockUnit('wm-1', 'Weapon Master', 'ENEMY', {
        activeClassId: 'weapon-master',
        abilities: ['bill_hook_and_cleave', 'feinting_dirk', 'aether_temper']
      });
      const ally = createMockUnit('ally-1', 'Warrior Ally', 'ENEMY', {
        activeClassId: 'warrior',
        abilities: ['strike']
      });
      const armoredFoe = createMockUnit('tank-1', 'Armored Knight', 'PLAYER', {
        armor: 4,
        ward: 0,
        evasion: 13,
        resolve: 10
      });
      const wardedFoe = createMockUnit('mage-1', 'Warded Mage', 'PLAYER', {
        armor: 0,
        ward: 4,
        evasion: 10,
        resolve: 14
      });

      arena.setUnitPosition(wm.id, { q: 0, r: 0 });
      arena.setUnitPosition(ally.id, { q: 0, r: 1 });
      arena.setUnitPosition(armoredFoe.id, { q: 1, r: 0 });
      arena.setUnitPosition(wardedFoe.id, { q: -2, r: 0 });

      const state = createCombatState(arena, [wm, ally, armoredFoe, wardedFoe], wm.id);
      const wmCu = state.units.get(wm.id)!;
      const allyCu = state.units.get(ally.id)!;
      const armoredCu = state.units.get(armoredFoe.id)!;
      const wardedCu = state.units.get(wardedFoe.id)!;
      (wmCu as { abilities: typeof wmCu.abilities }).abilities = [BILL_HOOK_AND_CLEAVE, FEINTING_DIRK, AETHER_TEMPER];
      (allyCu as { abilities: typeof allyCu.abilities }).abilities = [STRIKE];
      wmCu.currentAp = 2;

      const selfVsArmored = scoreBuffAbility(
        wmCu,
        wmCu,
        AETHER_TEMPER,
        { q: 0, r: 0 },
        { q: 0, r: 0 },
        [armoredCu],
        state,
        'BRAWLER'
      );
      expect(selfVsArmored.score).toBeGreaterThan(0);

      const allyVsArmored = scoreBuffAbility(
        wmCu,
        allyCu,
        AETHER_TEMPER,
        { q: 0, r: 0 },
        { q: 0, r: 1 },
        [armoredCu],
        state,
        'BRAWLER'
      );
      expect(allyVsArmored.score).toBeGreaterThan(0);

      const selfVsWarded = scoreBuffAbility(
        wmCu,
        wmCu,
        AETHER_TEMPER,
        { q: 0, r: 0 },
        { q: 0, r: 0 },
        [wardedCu],
        state,
        'BRAWLER'
      );
      expect(selfVsWarded.score).toBe(0);
    });
  });
});
