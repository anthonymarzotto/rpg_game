import { describe, it, expect } from 'vitest';
import {
  isOffNodeCoordinate,
  isTriCentroidCoordinate,
  getAvailableAttunements,
  applyWayfarerAttunement,
  ASTRAL_AUGMENT_SHARDS,
  ALL_ASTRAL_SHARDS,
  evaluateShardCompatibility,
  getShardById,
  getEligibleDomainUnlocks,
  AstralShardId
} from './harmonization';
import { getEffectiveAbility } from '../combat/modifiers';
import {
  STRIKE,
  SNEAK_ATTACK,
  SHADOW_STEP,
  MINOR_WARD,
  ARCANE_BLAST,
  SMOKE_VEIL,
  EXPOSE_WEAKNESS,
  LEAD_THE_CHARGE,
  WYRMFLAME_BREATH,
  SIEGE_BARRAGE,
  SHRAPNEL_CANISTER,
  SIGHTING_BOLT,
  FLASH_POWDER,
  FLURRY_OF_BLOWS,
  BOB_AND_WEAVE
} from '../../data/packages';
import { RECRUIT_BASE_VITALS } from '../config/balance';
import { DerivedCombatVitals } from '../types/stats';
import { Unit } from '../types/unit';

describe('harmonization domain engine', () => {
  const dummyVitals: DerivedCombatVitals = {
    maxHp: RECRUIT_BASE_VITALS.hp,
    maxAp: 3,
    speed: RECRUIT_BASE_VITALS.speed,
    move: RECRUIT_BASE_VITALS.move,
    evasion: RECRUIT_BASE_VITALS.evasion,
    resolve: RECRUIT_BASE_VITALS.resolve,
    armor: 0,
    ward: 0
  };

  describe('isOffNodeCoordinate', () => {
    it('returns false for Level 0 Novice', () => {
      expect(isOffNodeCoordinate({ fighter: 0, rogue: 0, mage: 0 })).toBe(false);
    });

    it('returns false for canonical Tier 1 and Tier 2 class coordinates', () => {
      expect(isOffNodeCoordinate({ fighter: 1, rogue: 0, mage: 0 })).toBe(false); // Warrior
      expect(isOffNodeCoordinate({ fighter: 0, rogue: 1, mage: 0 })).toBe(false); // Thief
      expect(isOffNodeCoordinate({ fighter: 0, rogue: 0, mage: 1 })).toBe(false); // Wizard
      expect(isOffNodeCoordinate({ fighter: 2, rogue: 0, mage: 0 })).toBe(false); // Knight
      expect(isOffNodeCoordinate({ fighter: 0, rogue: 2, mage: 0 })).toBe(false); // Infiltrator
      expect(isOffNodeCoordinate({ fighter: 0, rogue: 0, mage: 2 })).toBe(false); // Sorcerer
    });

    it('returns true for off-node coordinates without catalog classes', () => {
      expect(isOffNodeCoordinate({ fighter: 1, rogue: 1, mage: 0 })).toBe(true);
      expect(isOffNodeCoordinate({ fighter: 1, rogue: 0, mage: 1 })).toBe(true);
      expect(isOffNodeCoordinate({ fighter: 0, rogue: 1, mage: 1 })).toBe(true);
      expect(isOffNodeCoordinate({ fighter: 1, rogue: 1, mage: 1 })).toBe(true);
    });
  });

  describe('isTriCentroidCoordinate', () => {
    it('returns false when any archetype is 0', () => {
      expect(isTriCentroidCoordinate({ fighter: 1, rogue: 1, mage: 0 })).toBe(false);
      expect(isTriCentroidCoordinate({ fighter: 2, rogue: 0, mage: 1 })).toBe(false);
    });

    it('returns true when all three archetypes are positive', () => {
      expect(isTriCentroidCoordinate({ fighter: 1, rogue: 1, mage: 1 })).toBe(true);
      expect(isTriCentroidCoordinate({ fighter: 2, rogue: 2, mage: 2 })).toBe(true);
    });
  });

  describe('getAvailableAttunements', () => {
    it('returns 3 standard triad attunements for standard hybrid off-nodes', () => {
      const attunements = getAvailableAttunements({ fighter: 1, rogue: 1, mage: 0 });
      expect(attunements).toHaveLength(3);
      expect(attunements.map((a) => a.id)).toEqual([
        'wayfarer_bastion',
        'wayfarer_stride',
        'wayfarer_ward'
      ]);
    });

    it('includes Wayfarer Zenith for tri-centroid off-nodes', () => {
      const attunements = getAvailableAttunements({ fighter: 1, rogue: 1, mage: 1 });
      expect(attunements).toHaveLength(4);
      expect(attunements.map((a) => a.id)).toContain('wayfarer_zenith');
    });
  });

  describe('applyWayfarerAttunement', () => {
    it('applies Wayfarer Bastion (+6 Max HP, +1 Armor)', () => {
      const updated = applyWayfarerAttunement(dummyVitals, 'wayfarer_bastion');
      expect(updated.maxHp).toBe(dummyVitals.maxHp + 6);
      expect(updated.armor).toBe(dummyVitals.armor + 1);
      expect(updated.evasion).toBe(dummyVitals.evasion);
      expect(updated.speed).toBe(dummyVitals.speed);
    });

    it('applies Wayfarer Stride (+2 Evasion, +2 Speed)', () => {
      const updated = applyWayfarerAttunement(dummyVitals, 'wayfarer_stride');
      expect(updated.evasion).toBe(dummyVitals.evasion + 2);
      expect(updated.speed).toBe(dummyVitals.speed + 2);
      expect(updated.armor).toBe(dummyVitals.armor);
      expect(updated.maxHp).toBe(dummyVitals.maxHp);
    });

    it('applies Wayfarer Ward (+2 Resolve, +1 Ward)', () => {
      const updated = applyWayfarerAttunement(dummyVitals, 'wayfarer_ward');
      expect(updated.resolve).toBe(dummyVitals.resolve + 2);
      expect(updated.ward).toBe(dummyVitals.ward + 1);
      expect(updated.armor).toBe(dummyVitals.armor);
      expect(updated.speed).toBe(dummyVitals.speed);
    });

    it('applies Wayfarer Zenith (+4 Max HP, +1 to all secondary defenses)', () => {
      const updated = applyWayfarerAttunement(dummyVitals, 'wayfarer_zenith');
      expect(updated.maxHp).toBe(dummyVitals.maxHp + 4);
      expect(updated.armor).toBe(dummyVitals.armor + 1);
      expect(updated.ward).toBe(dummyVitals.ward + 1);
      expect(updated.speed).toBe(dummyVitals.speed + 1);
      expect(updated.evasion).toBe(dummyVitals.evasion + 1);
      expect(updated.resolve).toBe(dummyVitals.resolve + 1);
    });
  });

  describe('ASTRAL_AUGMENT_SHARDS', () => {
    it('registers all 38 canonical shards sorted A-Z across 4 balanced categories with 1-turn duration cap', () => {
      const shardIds: AstralShardId[] = [
        // POWER (9)
        'adaptive_shard',
        'aether_shard',
        'arcing_shard',
        'force_shard',
        'fractal_shard',
        'fury_shard',
        'keen_shard',
        'momentum_shard',
        'starlight_lens',
        // GEOMETRY (10)
        'astral_reach',
        'beckoning_shard',
        'breath_shard',
        'cleave_shard',
        'impact_shard',
        'interchange_shard',
        'recoil_shard',
        'skewer_shard',
        'supernova_flare',
        'trample_shard',
        // AFFLICTION (13)
        'concussion_shard',
        'confrontation_shard',
        'disorient_shard',
        'glare_shard',
        'hex_shard',
        'knockout_shard',
        'marking_shard',
        'mire_shard',
        'pyre_shard',
        'static_shard',
        'toll_shard',
        'vanguard_shard',
        'venom_shard',
        // SUPPORT (6)
        'aegis_shard',
        'flourish_shard',
        'purifying_shard',
        'shadow_shard',
        'tempo_shard',
        'warding_shard'
      ];
      expect(shardIds).toHaveLength(38);
      expect(ALL_ASTRAL_SHARDS).toHaveLength(38);

      // Verify alphabetical ordering in ALL_ASTRAL_SHARDS
      const names = ALL_ASTRAL_SHARDS.map((s) => s.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));

      // Verify category balance: 9 / 10 / 13 / 6
      expect(ALL_ASTRAL_SHARDS.filter((s) => s.category === 'POWER')).toHaveLength(9);
      expect(ALL_ASTRAL_SHARDS.filter((s) => s.category === 'GEOMETRY')).toHaveLength(10);
      expect(ALL_ASTRAL_SHARDS.filter((s) => s.category === 'AFFLICTION')).toHaveLength(13);
      expect(ALL_ASTRAL_SHARDS.filter((s) => s.category === 'SUPPORT')).toHaveLength(6);

      // Verify permanent flag and strict 1-turn duration cap on all timed effects
      for (const id of shardIds) {
        const shard = getShardById(id);
        expect(shard).toBeDefined();
        expect(shard?.modifier.isPermanent).toBe(true);
        for (const eff of shard?.modifier.appendEffects ?? []) {
          if (eff.durationTurns !== undefined) {
            expect(eff.durationTurns).toBe(1);
          }
        }
      }

      // Verify removed signature/passive/strict-dominance shards are excluded
      for (const removedId of [
        'bastion_shard',
        'bloodbound_shard',
        'carapace_shard',
        'anchorite_shard',
        'repelling_shard',
        'buckshot_shard',
        'holdup_shard'
      ]) {
        expect(getShardById(removedId)).toBeUndefined();
      }
    });

    it('verifies Starlight Lens, Force Shard, Keen Shard, and Momentum Shard power modifiers', () => {
      expect(ASTRAL_AUGMENT_SHARDS.starlight_lens.modifier.effectPatches?.diceStep).toBe(1);
      expect(ASTRAL_AUGMENT_SHARDS.force_shard.modifier.effectPatches?.flatDamage).toBe(2);
      expect(ASTRAL_AUGMENT_SHARDS.keen_shard.modifier.appendEffects?.[0].type).toBe('CRIT_BOOST');
      expect(ASTRAL_AUGMENT_SHARDS.momentum_shard.modifier.deltas?.attackRoll).toBe(2);
      expect(ASTRAL_AUGMENT_SHARDS.momentum_shard.modifier.effectPatches?.flatDamage).toBe(1);
    });

    it('verifies Tier 4 power shards: Adaptive, Arcing, and Fractal', () => {
      expect(ASTRAL_AUGMENT_SHARDS.adaptive_shard.modifier.overrides?.defenseTarget).toBe('LOWER_DEFENSE');
      expect(ASTRAL_AUGMENT_SHARDS.arcing_shard.modifier.overrides?.lowGroundMitigation).toBe(1);
      const fractalEff = ASTRAL_AUGMENT_SHARDS.fractal_shard.modifier.appendEffects?.[0];
      expect(fractalEff?.type).toBe('DISTRIBUTIVE_PROOF');
      expect(fractalEff?.isolatedFlatDamage).toBe(2);
      expect(fractalEff?.clusteredFlatDamage).toBe(1);
      expect(fractalEff?.conditionType).toBeUndefined();
    });

    it('verifies Geometry shards including Breath (+1 AP cone), unscaled Cleave/Skewer, Beckoning, and Impact', () => {
      expect(ASTRAL_AUGMENT_SHARDS.astral_reach.modifier.deltas?.range).toBe(1);
      expect(ASTRAL_AUGMENT_SHARDS.impact_shard.category).toBe('GEOMETRY');
      expect(ASTRAL_AUGMENT_SHARDS.impact_shard.modifier.appendEffects?.[0].type).toBe('KNOCKBACK');
      expect(ASTRAL_AUGMENT_SHARDS.beckoning_shard.modifier.appendEffects?.[0].type).toBe('PULL');

      const breath = ASTRAL_AUGMENT_SHARDS.breath_shard;
      expect(breath.category).toBe('GEOMETRY');
      expect(breath.modifier.deltas?.apCost).toBe(1);
      expect(breath.modifier.overrides?.coneTemplate).toBe(true);
      expect(breath.modifier.overrides?.targetType).toBe('HEX');
      expect(breath.modifier.overrides?.range).toBe(2);
      expect(breath.modifier.effectPatches?.stripDamageModifierAttribute).toBe(true);

      expect(ASTRAL_AUGMENT_SHARDS.cleave_shard.modifier.appendEffects?.[0].unscaled).toBe(true);
      const skewerEff = ASTRAL_AUGMENT_SHARDS.skewer_shard.modifier.appendEffects?.[0];
      expect(skewerEff?.type).toBe('LINE_PIERCE');
      expect(skewerEff?.unscaled).toBe(true);
      expect(skewerEff?.damageProfile).toEqual({ count: 1, sides: 4 });
    });

    it('verifies Affliction shards use 1-turn durations and include Disorient, Glare, Marking, and Speed-only Concussion', () => {
      expect(ASTRAL_AUGMENT_SHARDS.pyre_shard.modifier.appendEffects?.[0].durationTurns).toBe(1);
      expect(ASTRAL_AUGMENT_SHARDS.venom_shard.modifier.appendEffects?.[0].durationTurns).toBe(1);
      expect(ASTRAL_AUGMENT_SHARDS.hex_shard.modifier.appendEffects?.[0].durationTurns).toBe(1);
      expect(ASTRAL_AUGMENT_SHARDS.toll_shard.modifier.appendEffects?.[0].durationTurns).toBe(1);
      expect(ASTRAL_AUGMENT_SHARDS.concussion_shard.modifier.appendEffects?.[0].durationTurns).toBe(1);
      expect(ASTRAL_AUGMENT_SHARDS.concussion_shard.modifier.appendEffects?.[0].statModifiers).toEqual({ speed: -2 });
      expect(ASTRAL_AUGMENT_SHARDS.disorient_shard.modifier.appendEffects?.[0].type).toBe('FORCE_FACING_AWAY');
      expect(ASTRAL_AUGMENT_SHARDS.glare_shard.modifier.appendEffects?.[0].statModifiers).toEqual({ attackRoll: -2 });
      expect(ASTRAL_AUGMENT_SHARDS.marking_shard.modifier.appendEffects?.[0].statModifiers).toEqual({ evasion: -2 });
    });

    it('verifies Support shards: Purifying (CLEANSE), Tempo (+15 Init), and Shadow (POST_ACTION Stealth)', () => {
      expect(ASTRAL_AUGMENT_SHARDS.purifying_shard.category).toBe('SUPPORT');
      expect(ASTRAL_AUGMENT_SHARDS.purifying_shard.modifier.appendEffects?.[0].type).toBe('CLEANSE');
      expect(ASTRAL_AUGMENT_SHARDS.tempo_shard.category).toBe('SUPPORT');
      expect(ASTRAL_AUGMENT_SHARDS.tempo_shard.modifier.appendEffects?.[0].type).toBe('INITIATIVE_BOOST');
      expect(ASTRAL_AUGMENT_SHARDS.tempo_shard.modifier.appendEffects?.[0].magnitude).toBe(15);

      const shadow = ASTRAL_AUGMENT_SHARDS.shadow_shard;
      expect(shadow.category).toBe('SUPPORT');
      expect(shadow.compatibility).toBe('ANY');
      expect(shadow.modifier.appendEffects?.[0].conditionType).toBe('STEALTH');
      expect(shadow.modifier.appendEffects?.[0].targetScope).toBe('SELF');
      expect(shadow.modifier.appendEffects?.[0].timing).toBe('POST_ACTION');
    });

    it('verifies socketing Starlight Lens and Momentum Shard modifies ability vitals correctly', () => {
      const effective = getEffectiveAbility(STRIKE, [
        ASTRAL_AUGMENT_SHARDS.starlight_lens.modifier,
        ASTRAL_AUGMENT_SHARDS.momentum_shard.modifier
      ]);
      expect(effective.attackRollBonus).toBe(2);
      const dmgEffect = effective.effects.find((e) => e.type === 'DAMAGE');
      expect(dmgEffect).toBeDefined();
      expect(dmgEffect?.damageProfile?.sides).toBe(8);
      expect(dmgEffect?.flatDamage).toBe(1);
    });

    it('evaluates compatibility accurately across all 38 shards and representative ability families', () => {
      expect(ALL_ASTRAL_SHARDS).toHaveLength(38);
      for (const shard of ALL_ASTRAL_SHARDS) {
        expect(shard.compatibility).toBeDefined();
      }

      // 1. Damage scaling & hit self-buffs require damaging attacks
      for (const id of [
        'starlight_lens',
        'force_shard',
        'keen_shard',
        'momentum_shard',
        'fury_shard',
        'aegis_shard',
        'warding_shard',
        'flourish_shard'
      ] as const) {
        const shard = ASTRAL_AUGMENT_SHARDS[id];
        expect(evaluateShardCompatibility(shard, SNEAK_ATTACK).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, ARCANE_BLAST).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, SIEGE_BARRAGE).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, WYRMFLAME_BREATH).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, MINOR_WARD).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, SMOKE_VEIL).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, SHADOW_STEP).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, EXPOSE_WEAKNESS).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, SHRAPNEL_CANISTER).compatible).toBe(false);
      }

      // 2. Contested attack (Adaptive) & Ranged contested attack (Arcing)
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.adaptive_shard, SNEAK_ATTACK).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.adaptive_shard, SIGHTING_BOLT).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.adaptive_shard, MINOR_WARD).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.arcing_shard, SIGHTING_BOLT).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.arcing_shard, ARCANE_BLAST).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.arcing_shard, SNEAK_ATTACK).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.arcing_shard, WYRMFLAME_BREATH).compatible).toBe(false);

      // 3. Aether Shard requires physical damaging attack
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.aether_shard, SNEAK_ATTACK).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.aether_shard, SIEGE_BARRAGE).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.aether_shard, ARCANE_BLAST).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.aether_shard, MINOR_WARD).compatible).toBe(false);

      // 4. Astral Reach requires range >= 1 and non-cone
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.astral_reach, SNEAK_ATTACK).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.astral_reach, SHADOW_STEP).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.astral_reach, MINOR_WARD).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.astral_reach, SMOKE_VEIL).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.astral_reach, WYRMFLAME_BREATH).compatible).toBe(false);

      // 5. Supernova Flare requires hostile AoE
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.supernova_flare, ARCANE_BLAST).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.supernova_flare, SIEGE_BARRAGE).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.supernova_flare, FLASH_POWDER).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.supernova_flare, SHRAPNEL_CANISTER).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.supernova_flare, SNEAK_ATTACK).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.supernova_flare, SHADOW_STEP).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.supernova_flare, WYRMFLAME_BREATH).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.supernova_flare, LEAD_THE_CHARGE).compatible).toBe(false);

      // 6. Hostile infusions require hostile target ability
      for (const id of [
        'impact_shard',
        'venom_shard',
        'pyre_shard',
        'static_shard',
        'mire_shard',
        'vanguard_shard',
        'confrontation_shard',
        'disorient_shard',
        'glare_shard',
        'marking_shard',
        'hex_shard',
        'toll_shard',
        'concussion_shard'
      ] as const) {
        const shard = ASTRAL_AUGMENT_SHARDS[id];
        expect(evaluateShardCompatibility(shard, SNEAK_ATTACK).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, ARCANE_BLAST).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, WYRMFLAME_BREATH).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, SIEGE_BARRAGE).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, EXPOSE_WEAKNESS).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, FLASH_POWDER).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, SMOKE_VEIL).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, MINOR_WARD).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, SHADOW_STEP).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, SHRAPNEL_CANISTER).compatible).toBe(false);
      }

      // 7. Beckoning Shard requires hostile ranged target (range 2+)
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.beckoning_shard, SIGHTING_BOLT).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.beckoning_shard, EXPOSE_WEAKNESS).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.beckoning_shard, SNEAK_ATTACK).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.beckoning_shard, MINOR_WARD).compatible).toBe(false);

      // 8. Melee single-target shards (Cleave, Trample, Knockout) strictly melee single-target damaging attacks
      for (const id of ['cleave_shard', 'trample_shard', 'knockout_shard'] as const) {
        const shard = ASTRAL_AUGMENT_SHARDS[id];
        expect(evaluateShardCompatibility(shard, SNEAK_ATTACK).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, FLURRY_OF_BLOWS).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, SIGHTING_BOLT).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, ARCANE_BLAST).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, EXPOSE_WEAKNESS).compatible).toBe(false);
      }

      // 8b. Knockout Shard specifically applies STAGGERED (1 turn) on CRIT_ONLY
      const knockoutEff = ASTRAL_AUGMENT_SHARDS.knockout_shard.modifier.appendEffects?.[0];
      expect(knockoutEff?.type).toBe('CONDITION');
      expect(knockoutEff?.conditionType).toBe('STAGGERED');
      expect(knockoutEff?.durationTurns).toBe(1);
      expect(knockoutEff?.applyOn).toBe('CRIT_ONLY');

      // 9. Single-target damaging attacks (Recoil, Skewer, Breath, Fractal)
      for (const id of ['recoil_shard', 'skewer_shard', 'breath_shard', 'fractal_shard'] as const) {
        const shard = ASTRAL_AUGMENT_SHARDS[id];
        expect(evaluateShardCompatibility(shard, SNEAK_ATTACK).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, SIGHTING_BOLT).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, ARCANE_BLAST).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, MINOR_WARD).compatible).toBe(false);
      }

      // 9b. Breath Shard rejects multi-strike abilities (e.g. Flurry of Blows) and Bob & Weave rejects hostile infusions
      const breathOnFlurry = evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.breath_shard, FLURRY_OF_BLOWS);
      expect(breathOnFlurry.compatible).toBe(false);
      expect(breathOnFlurry.reason).toContain('multi-strike');
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.impact_shard, BOB_AND_WEAVE).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.astral_reach, BOB_AND_WEAVE).compatible).toBe(true);

      // 10. Interchange requires single-unit ability
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.interchange_shard, SNEAK_ATTACK).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.interchange_shard, MINOR_WARD).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.interchange_shard, EXPOSE_WEAKNESS).compatible).toBe(true);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.interchange_shard, SMOKE_VEIL).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.interchange_shard, ARCANE_BLAST).compatible).toBe(false);
      expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.interchange_shard, SHADOW_STEP).compatible).toBe(false);

      // 11. Friendly or Self support shards (Purifying, Tempo)
      for (const id of ['purifying_shard', 'tempo_shard'] as const) {
        const shard = ASTRAL_AUGMENT_SHARDS[id];
        expect(evaluateShardCompatibility(shard, MINOR_WARD).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, SMOKE_VEIL).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, LEAD_THE_CHARGE).compatible).toBe(true);
        expect(evaluateShardCompatibility(shard, SNEAK_ATTACK).compatible).toBe(false);
        expect(evaluateShardCompatibility(shard, ARCANE_BLAST).compatible).toBe(false);
      }

      // 12. Universal self-buff (Shadow) works on every ability family
      for (const ab of [SNEAK_ATTACK, SMOKE_VEIL, MINOR_WARD, SHADOW_STEP, ARCANE_BLAST, SIEGE_BARRAGE, SHRAPNEL_CANISTER]) {
        expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.shadow_shard, ab).compatible).toBe(true);
      }
    });

    it('rejects hostile infusions and Supernova Flare on friendly or unannotated ground-targeted HEX AoEs', () => {
      const friendlyGroundAoe = {
        id: 'sanctuary_circle',
        name: 'Sanctuary Circle',
        description: 'Blesses allies in a target area.',
        apCost: 1,
        range: 3,
        aoeRadius: 1,
        targetType: 'HEX' as const,
        intent: 'FRIENDLY' as const,
        defenseTarget: 'NONE' as const,
        damageType: 'NONE' as const,
        effects: [{ type: 'STAT_MODIFIER' as const, statModifiers: { armor: 2 }, durationTurns: 1 }]
      };
      const unannotatedGroundAoe = {
        ...friendlyGroundAoe,
        id: 'unannotated_circle',
        intent: undefined
      };

      for (const ab of [friendlyGroundAoe, unannotatedGroundAoe]) {
        expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.venom_shard, ab).compatible).toBe(false);
        expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.supernova_flare, ab).compatible).toBe(false);
        expect(evaluateShardCompatibility(ASTRAL_AUGMENT_SHARDS.shadow_shard, ab).compatible).toBe(true);
      }
    });
  });

  describe('getEligibleDomainUnlocks', () => {
    const mockWarrior: Unit = {
      id: 'warrior-1',
      name: 'Test Warrior',
      gender: 'male',
      race: 'human',
      faction: 'PLAYER',
      baseAttributes: { force: 10, finesse: 10, focus: 10 },
      effectiveVitals: dummyVitals,
      starterAbilityIds: ['strike', 'defend'],
      progression: {
        unitId: 'warrior-1',
        currentLevel: 2,
        archetypePoints: { fighter: 1, rogue: 1, mage: 0 },
        constellation: ['warrior'],
        milestoneSelections: {}
      },
      loadout: {
        activeClassId: 'warrior',
        wildcardAbilityIds: [],
        wildcardPassiveIds: []
      }
    };

    it('returns unlearned Rogue domain abilities of Tier <= currentLevel (Tier 1 & Tier 2)', () => {
      const unlocks = getEligibleDomainUnlocks(mockWarrior, 'ROGUE');
      const unlockIds = unlocks.map((a) => a.id);

      // Thief (Tier 1): shadow_step, skirmish
      expect(unlockIds).toContain('shadow_step');
      expect(unlockIds).toContain('skirmish');

      // Infiltrator (Tier 2): smoke_veil, toxic_shiv
      expect(unlockIds).toContain('smoke_veil');
      expect(unlockIds).toContain('toxic_shiv');

      // Should NOT include signature abilities
      expect(unlockIds).not.toContain('pickpocket');
      expect(unlockIds).not.toContain('shadow_strike');
    });

    it('filters out domain abilities higher than specified targetLevel', () => {
      // At level 1, only Tier 1 abilities are available, not Tier 2 (smoke_veil, toxic_shiv)
      const unlocks = getEligibleDomainUnlocks(mockWarrior, 'ROGUE', 1);
      const unlockIds = unlocks.map((a) => a.id);

      expect(unlockIds).toContain('shadow_step');
      expect(unlockIds).toContain('skirmish');
      expect(unlockIds).not.toContain('smoke_veil');
      expect(unlockIds).not.toContain('toxic_shiv');
    });

    it('excludes abilities already unlocked in progression.unlockedAbilityIds', () => {
      const heroWithUnlock: Unit = {
        ...mockWarrior,
        progression: {
          ...mockWarrior.progression,
          unlockedAbilityIds: ['toxic_shiv']
        }
      };

      const unlocks = getEligibleDomainUnlocks(heroWithUnlock, 'ROGUE');
      const unlockIds = unlocks.map((a) => a.id);

      expect(unlockIds).toContain('smoke_veil');
      expect(unlockIds).not.toContain('toxic_shiv');
    });

    it('excludes domain abilities of classes already in constellation', () => {
      // For Fighter, Warrior is in constellation (cleave, brace already known). Knight is Tier 2.
      const unlocks = getEligibleDomainUnlocks(mockWarrior, 'FIGHTER');
      const unlockIds = unlocks.map((a) => a.id);

      expect(unlockIds).not.toContain('cleave');
      expect(unlockIds).not.toContain('brace');
      expect(unlockIds).toContain('challenging_shout');
      expect(unlockIds).toContain('pommel_strike');
    });
  });
});

