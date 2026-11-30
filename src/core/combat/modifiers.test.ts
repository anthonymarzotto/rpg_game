import { describe, it, expect } from 'vitest';
import {
  upgradeDieSides,
  STANDARD_DICE_STEPS,
  isModifierApplicable,
  getEffectiveAbility,
  resolvePropertyTier
} from './modifiers';
import { Ability } from '../types/ability';
import { AbilityModifier } from '../types/modifier';

describe('Universal Ability Modifier Engine', () => {
  describe('upgradeDieSides() & STANDARD_DICE_STEPS', () => {
    it('has standard polyhedral progression ladder [4, 6, 8, 10, 12]', () => {
      expect(STANDARD_DICE_STEPS).toEqual([4, 6, 8, 10, 12]);
    });

    it('upgrades 1 step across canonical polyhedrals', () => {
      expect(upgradeDieSides(4, 1)).toBe(6);
      expect(upgradeDieSides(6, 1)).toBe(8);
      expect(upgradeDieSides(8, 1)).toBe(10);
      expect(upgradeDieSides(10, 1)).toBe(12);
    });

    it('clamps at maximum d12', () => {
      expect(upgradeDieSides(12, 1)).toBe(12);
      expect(upgradeDieSides(12, 3)).toBe(12);
    });

    it('clamps at minimum d4 when stepping down', () => {
      expect(upgradeDieSides(6, -1)).toBe(4);
      expect(upgradeDieSides(4, -1)).toBe(4);
      expect(upgradeDieSides(4, -3)).toBe(4);
    });

    it('handles multi-step upgrades', () => {
      expect(upgradeDieSides(4, 2)).toBe(8);
      expect(upgradeDieSides(4, 3)).toBe(10);
      expect(upgradeDieSides(4, 4)).toBe(12);
    });

    it('returns unmodified value if steps is 0', () => {
      expect(upgradeDieSides(6, 0)).toBe(6);
    });
  });

  describe('isModifierApplicable()', () => {
    const testAbility: Ability = {
      id: 'ignite',
      name: 'Ignite',
      description: 'Test fire spell',
      archetypeTag: 'MAGE',
      apCost: 2,
      range: 3,
      targetType: 'SINGLE_TARGET',
      defenseTarget: 'RESOLVE',
      damageType: 'MAGICAL',
      effects: [
        {
          type: 'DAMAGE',
          damageProfile: { count: 1, sides: 6, modifierAttribute: 'focus' }
        }
      ]
    };

    it('returns true when modifier specifies no filters', () => {
      const mod: AbilityModifier = {
        id: 'universal_boost',
        name: 'Universal Boost'
      };
      expect(isModifierApplicable(mod, testAbility)).toBe(true);
    });

    it('filters by targetAbilityIds', () => {
      const matchMod: AbilityModifier = {
        id: 'mod1',
        name: 'Mod 1',
        targetAbilityIds: ['ignite', 'fireball']
      };
      const mismatchMod: AbilityModifier = {
        id: 'mod2',
        name: 'Mod 2',
        targetAbilityIds: ['cleave']
      };
      expect(isModifierApplicable(matchMod, testAbility)).toBe(true);
      expect(isModifierApplicable(mismatchMod, testAbility)).toBe(false);
    });

    it('filters by targetArchetypes', () => {
      const mageMod: AbilityModifier = {
        id: 'mod_mage',
        name: 'Mage Mod',
        targetArchetypes: ['MAGE']
      };
      const fighterMod: AbilityModifier = {
        id: 'mod_fighter',
        name: 'Fighter Mod',
        targetArchetypes: ['FIGHTER']
      };
      expect(isModifierApplicable(mageMod, testAbility)).toBe(true);
      expect(isModifierApplicable(fighterMod, testAbility)).toBe(false);
    });

    it('filters by targetDamageTypes', () => {
      const magicMod: AbilityModifier = {
        id: 'mod_magic',
        name: 'Magic Mod',
        targetDamageTypes: ['MAGICAL']
      };
      const physMod: AbilityModifier = {
        id: 'mod_phys',
        name: 'Phys Mod',
        targetDamageTypes: ['PHYSICAL']
      };
      expect(isModifierApplicable(magicMod, testAbility)).toBe(true);
      expect(isModifierApplicable(physMod, testAbility)).toBe(false);
    });
  });

  describe('getEffectiveAbility()', () => {
    const baseAbility: Ability = {
      id: 'strike',
      name: 'Strike',
      description: 'Basic strike',
      archetypeTag: 'FIGHTER',
      apCost: 2,
      range: 1,
      targetType: 'SINGLE_TARGET',
      defenseTarget: 'EVASION',
      attackModifierAttribute: 'force',
      damageType: 'PHYSICAL',
      effects: [
        {
          type: 'DAMAGE',
          damageProfile: { count: 1, sides: 6, modifierAttribute: 'force' }
        }
      ]
    };

    it('returns unmodified ability when modifiers are undefined or empty', () => {
      const eff = getEffectiveAbility(baseAbility);
      expect(eff.apCost).toBe(2);
      expect(eff.range).toBe(1);
      expect(eff.attributions).toEqual([]);
      expect(eff.appliedModifierIds).toEqual([]);
    });

    it('applies numeric deltas and logs attributions', () => {
      const mod: AbilityModifier = {
        id: 'spell_sculpt',
        name: 'Spell Sculpt',
        deltas: {
          apCost: -1,
          range: 1,
          aoeRadius: 1
        }
      };

      const eff = getEffectiveAbility(baseAbility, [mod]);
      expect(eff.apCost).toBe(1);
      expect(eff.range).toBe(2);
      expect(eff.aoeRadius).toBe(1);
      expect(eff.appliedModifierIds).toContain('spell_sculpt');
      expect(eff.attributions).toHaveLength(3);
      expect(eff.attributions.find((a) => a.property === 'apCost')?.changeLabel).toBe('-1 AP');
      expect(eff.attributions.find((a) => a.property === 'range')?.changeLabel).toBe('+1 Range');
      expect(eff.attributions.find((a) => a.property === 'aoeRadius')?.changeLabel).toBe('+1 AoE Radius');
    });

    it('applies property overrides and logs attributions', () => {
      const mod: AbilityModifier = {
        id: 'mystic_stance',
        name: 'Mystic Stance',
        overrides: {
          attackModifierAttribute: 'focus',
          defenseTarget: 'RESOLVE'
        }
      };

      const eff = getEffectiveAbility(baseAbility, [mod]);
      expect(eff.attackModifierAttribute).toBe('focus');
      expect(eff.defenseTarget).toBe('RESOLVE');
      expect(eff.attributions).toHaveLength(2);
    });

    it('applies die step patches to damage effects (e.g. Bear Strength 1d6 -> 1d8)', () => {
      const mod: AbilityModifier = {
        id: 'bear_strength',
        name: 'Bear Strength',
        effectPatches: {
          diceStep: 1,
          flatDamage: 2
        }
      };

      const eff = getEffectiveAbility(baseAbility, [mod]);
      expect(eff.effects[0].damageProfile?.sides).toBe(8);
      expect(eff.effects[0].flatDamage).toBe(2);
      expect(eff.attributions.some((a) => a.property === 'damageProfile')).toBe(true);
    });

    it('appends injected effects and logs attributions', () => {
      const mod: AbilityModifier = {
        id: 'toxic_coating',
        name: 'Toxic Coating',
        appendEffects: [
          {
            type: 'CONDITION',
            conditionType: 'POISON',
            durationTurns: 2
          }
        ]
      };

      const eff = getEffectiveAbility(baseAbility, [mod]);
      expect(eff.effects).toHaveLength(2);
      expect(eff.effects[1].type).toBe('CONDITION');
      expect(eff.attributions.some((a) => a.property === 'effects')).toBe(true);
    });

    it('preserves pre-resolved shard attributions when evaluated with empty modifiers (B.10)', () => {
      const shardMod: AbilityModifier = {
        id: 'shard_momentum_shard',
        name: 'Momentum Shard',
        isPermanent: true,
        deltas: { attackRoll: 2 },
        effectPatches: { diceStep: 1, flatDamage: 1 }
      };

      const campResolved = getEffectiveAbility(baseAbility, [shardMod]);
      const trialResolved = getEffectiveAbility(campResolved, []);

      expect(trialResolved.attackRollBonus).toBe(2);
      expect(trialResolved.effects[0].damageProfile?.sides).toBe(8);
      expect(trialResolved.effects[0].flatDamage).toBe(1);
      expect(trialResolved.appliedModifierIds).toEqual(['shard_momentum_shard']);
      expect(trialResolved.attributions).toHaveLength(2);
      expect(trialResolved.attributions.every((a) => a.tier === 'SHARD')).toBe(true);
      expect(resolvePropertyTier(trialResolved.attributions, 'damageProfile')).toBe('SHARD');
      expect(resolvePropertyTier(trialResolved.attributions, 'range')).toBe('NORMAL');
    });

    it('layers in-trial modifiers on top of shard attributions with Normal -> Shard -> In-Trial precedence', () => {
      const shardMod: AbilityModifier = {
        id: 'shard_starlight_lens',
        name: 'Starlight Lens',
        isPermanent: true,
        effectPatches: { diceStep: 1 }
      };
      const trialMod: AbilityModifier = {
        id: 'blood_frenzy',
        name: 'Blood Frenzy',
        deltas: { attackRoll: 2 },
        effectPatches: { diceStep: 1 }
      };

      const withShard = getEffectiveAbility(baseAbility, [shardMod]);
      const withTrial = getEffectiveAbility(withShard, [trialMod]);

      expect(withTrial.effects[0].damageProfile?.sides).toBe(10);
      expect(withTrial.effects[0].sourceTier).toBe('TRIAL');
      expect(withTrial.attackRollBonus).toBe(2);
      expect(withTrial.appliedModifierIds).toEqual(['shard_starlight_lens', 'blood_frenzy']);
      expect(resolvePropertyTier(withTrial.attributions, 'damageProfile')).toBe('TRIAL');
      expect(resolvePropertyTier(withTrial.attributions, 'attackRoll')).toBe('TRIAL');
      expect(resolvePropertyTier(withTrial.attributions, 'range')).toBe('NORMAL');
    });

    it('tags appended effects with provenance tier and sourceName', () => {
      const shardMod: AbilityModifier = {
        id: 'shard_venom',
        name: 'Venom Shard',
        isPermanent: true,
        appendEffects: [
          { type: 'CONDITION', conditionType: 'POISON', durationTurns: 2 }
        ]
      };

      const eff = getEffectiveAbility(baseAbility, [shardMod]);
      expect(eff.effects[1].sourceTier).toBe('SHARD');
      expect(eff.effects[1].sourceName).toBe('Venom Shard');
    });

    it('patches DELAYED_BOMBARDMENT damageProfile and flatDamage with power shards', () => {
      const barrage: Ability = {
        id: 'siege_barrage',
        name: 'Siege Barrage',
        description: 'Delayed barrage',
        apCost: 2,
        minRange: 2,
        range: 4,
        aoeRadius: 1,
        targetType: 'HEX',
        defenseTarget: 'EVASION',
        attackModifierAttribute: 'finesse',
        damageType: 'PHYSICAL',
        effects: [
          {
            type: 'DELAYED_BOMBARDMENT',
            damageProfile: { count: 2, sides: 8, modifierAttribute: 'force' }
          }
        ]
      };
      const starlight: AbilityModifier = {
        id: 'shard_starlight_lens',
        name: 'Starlight Lens',
        isPermanent: true,
        effectPatches: { diceStep: 1 }
      };
      const forceShard: AbilityModifier = {
        id: 'shard_force_shard',
        name: 'Force Shard',
        isPermanent: true,
        effectPatches: { flatDamage: 2 }
      };

      const eff = getEffectiveAbility(barrage, [starlight, forceShard]);
      expect(eff.effects[0].damageProfile?.sides).toBe(10);
      expect(eff.effects[0].flatDamage).toBe(2);
      expect(eff.attributions.some((a) => a.property === 'damageProfile')).toBe(true);
    });

    it('applies cone conversion overrides and stripDamageModifierAttribute for Breath Shard', () => {
      const breathMod: AbilityModifier = {
        id: 'shard_breath_shard',
        name: 'Breath Shard',
        isPermanent: true,
        deltas: { apCost: 1 },
        overrides: { coneTemplate: true, targetType: 'HEX', range: 2 },
        effectPatches: { stripDamageModifierAttribute: true }
      };

      const eff = getEffectiveAbility(baseAbility, [breathMod]);
      expect(eff.apCost).toBe(3);
      expect(eff.coneTemplate).toBe(true);
      expect(eff.targetType).toBe('HEX');
      expect(eff.range).toBe(2);
      expect(eff.effects[0].damageProfile).toEqual({ count: 1, sides: 6 });
      expect(eff.effects[0].damageProfile?.modifierAttribute).toBeUndefined();
      expect(eff.effects[0].sourceTier).toBe('SHARD');
      expect(resolvePropertyTier(eff.attributions, 'coneTemplate')).toBe('SHARD');
      expect(resolvePropertyTier(eff.attributions, 'apCost')).toBe('SHARD');
      expect(resolvePropertyTier(eff.attributions, 'damageProfile')).toBe('SHARD');
    });

    it('applies Adaptive Shard LOWER_DEFENSE and Arcing Shard lowGroundMitigation overrides', () => {
      const adaptiveMod: AbilityModifier = {
        id: 'shard_adaptive_shard',
        name: 'Adaptive Shard',
        isPermanent: true,
        overrides: { defenseTarget: 'LOWER_DEFENSE' }
      };
      const arcingMod: AbilityModifier = {
        id: 'shard_arcing_shard',
        name: 'Arcing Shard',
        isPermanent: true,
        overrides: { lowGroundMitigation: 1 }
      };

      const eff = getEffectiveAbility(baseAbility, [adaptiveMod, arcingMod]);
      expect(eff.defenseTarget).toBe('LOWER_DEFENSE');
      expect(eff.lowGroundMitigation).toBe(1);
      expect(resolvePropertyTier(eff.attributions, 'defenseTarget')).toBe('SHARD');
      expect(resolvePropertyTier(eff.attributions, 'lowGroundMitigation')).toBe('SHARD');
    });
  });
});
