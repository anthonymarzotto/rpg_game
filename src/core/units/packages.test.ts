import { describe, it, expect } from 'vitest';
import {
  WARRIOR_PACKAGE,
  THIEF_PACKAGE,
  WIZARD_PACKAGE,
  KNIGHT_PACKAGE,
  INFILTRATOR_PACKAGE,
  SORCERER_PACKAGE,
  CAVALIER_PACKAGE,
  BERSERKER_PACKAGE,
  HIGHWAYMAN_PACKAGE,
  WARLOCK_PACKAGE,
  WITCH_PACKAGE,
  CAT_BURGLAR_PACKAGE,
  SHIELD_BEARER_PACKAGE,
  DRAGOON_PACKAGE,
  BALLISTICIAN_PACKAGE,
  PHILANDERER_PACKAGE,
  THEURGE_PACKAGE,
  CLASS_PACKAGES,
  MOMENTUM,
  getClassPackage,
  getAbilityById,
  getPassiveById,
  ALL_NOVICE_ABILITIES
} from '../../data/packages';

describe('Class Packages & Catalog Verification', () => {
  it('defines complete 3-active + 1-passive packages for foundational tier 1 classes', () => {
    const packages = [WARRIOR_PACKAGE, THIEF_PACKAGE, WIZARD_PACKAGE];

    for (const pkg of packages) {
      expect(pkg.signatureAbility).toBeDefined();
      expect(pkg.domainAbilities).toHaveLength(2);
      expect(pkg.passive).toBeDefined();
      expect(pkg.passive.hook).toBe('ALWAYS');
    }
  });

  it('defines complete 3-active + 1-passive packages for Tier 2 classes', () => {
    const packages = [KNIGHT_PACKAGE, INFILTRATOR_PACKAGE, SORCERER_PACKAGE];

    for (const pkg of packages) {
      expect(pkg.signatureAbility).toBeDefined();
      expect(pkg.domainAbilities).toHaveLength(2);
      expect(pkg.passive).toBeDefined();
    }
  });

  it('correctly maps Knight abilities and passive', () => {
    expect(KNIGHT_PACKAGE.classId).toBe('knight');
    expect(KNIGHT_PACKAGE.signatureAbility.id).toBe('lead_the_charge');
    expect(KNIGHT_PACKAGE.signatureAbility.effects?.[0].statModifiers?.attackRoll).toBe(2);
    expect(KNIGHT_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['challenging_shout', 'pommel_strike']);
    const pommelStrike = KNIGHT_PACKAGE.domainAbilities.find((a) => a.id === 'pommel_strike');
    const challengeEffect = pommelStrike?.effects?.find((e) => e.condition === 'TARGET_CHALLENGED');
    expect(challengeEffect).toBeDefined();
    expect(challengeEffect?.bonusDamage).toEqual({ count: 1, sides: 4 });
    expect(challengeEffect?.attackRollBonus).toBe(2);
    expect(KNIGHT_PACKAGE.passive.id).toBe('tactical_vanguard');
    expect(KNIGHT_PACKAGE.passive.hook).toBe('BATTLE_START');
  });

  it('correctly maps Infiltrator abilities and passive', () => {
    expect(INFILTRATOR_PACKAGE.classId).toBe('infiltrator');
    expect(INFILTRATOR_PACKAGE.signatureAbility.id).toBe('expose_weakness');
    expect(INFILTRATOR_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['smoke_veil', 'toxic_shiv']);
    expect(INFILTRATOR_PACKAGE.passive.id).toBe('elusive_stride');
    expect(INFILTRATOR_PACKAGE.passive.hook).toBe('ON_MOVE');
  });

  it('correctly maps Sorcerer abilities and passive', () => {
    expect(SORCERER_PACKAGE.classId).toBe('sorcerer');
    expect(SORCERER_PACKAGE.signatureAbility.id).toBe('spell_sculpt');
    expect(SORCERER_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['ignite', 'gust']);
    expect(SORCERER_PACKAGE.passive.id).toBe('wild_surge');
    expect(SORCERER_PACKAGE.passive.hook).toBe('ON_CRIT');
  });

  it('correctly maps Warrior abilities and passive', () => {
    expect(WARRIOR_PACKAGE.classId).toBe('warrior');
    expect(WARRIOR_PACKAGE.signatureAbility.id).toBe('power_strike');
    expect(WARRIOR_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['cleave', 'brace']);
    expect(WARRIOR_PACKAGE.passive.id).toBe('unyielding');
    expect(WARRIOR_PACKAGE.passive.statModifiers?.armor).toBe(1);
  });

  it('correctly maps Thief abilities and passive', () => {
    expect(THIEF_PACKAGE.classId).toBe('thief');
    expect(THIEF_PACKAGE.signatureAbility.id).toBe('sneak_attack');
    expect(THIEF_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['shadow_step', 'skirmish']);
    expect(THIEF_PACKAGE.passive.id).toBe('quickstep');
    expect(THIEF_PACKAGE.passive.statModifiers?.speed).toBe(2);
  });

  it('correctly maps Wizard abilities and passive', () => {
    expect(WIZARD_PACKAGE.classId).toBe('wizard');
    expect(WIZARD_PACKAGE.signatureAbility.id).toBe('arcane_blast');
    expect(WIZARD_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['spark', 'frostbite']);
    expect(WIZARD_PACKAGE.passive.id).toBe('arcane_aegis');
    expect(WIZARD_PACKAGE.passive.statModifiers?.ward).toBe(1);
  });

  it('correctly defines Novice Momentum passive', () => {
    expect(MOMENTUM.id).toBe('momentum');
    expect(MOMENTUM.rollModifier?.condition.type).toBe('MOVED_MIN_DISTANCE');
    expect(MOMENTUM.rollModifier?.condition.minHexes).toBe(2);
    expect(MOMENTUM.rollModifier?.effect.grantsAdvantage).toBe(true);
    expect(MOMENTUM.rollModifier?.effect.consumeOnTrigger).toBe(true);
  });

  it('resolves all abilities and passives by ID through global lookup', () => {
    // Novice abilities
    for (const ability of ALL_NOVICE_ABILITIES) {
      expect(getAbilityById(ability.id)).toBeDefined();
    }

    // Class package abilities
    expect(getAbilityById('power_strike')).toBeDefined();
    expect(getAbilityById('cleave')).toBeDefined();
    expect(getAbilityById('shadow_step')).toBeDefined();
    expect(getAbilityById('arcane_blast')).toBeDefined();
    expect(getAbilityById('lead_the_charge')).toBeDefined();
    expect(getAbilityById('challenging_shout')).toBeDefined();
    expect(getAbilityById('pommel_strike')).toBeDefined();
    expect(getAbilityById('expose_weakness')).toBeDefined();
    expect(getAbilityById('smoke_veil')).toBeDefined();
    expect(getAbilityById('toxic_shiv')).toBeDefined();
    expect(getAbilityById('spell_sculpt')).toBeDefined();
    expect(getAbilityById('ignite')).toBeDefined();
    expect(getAbilityById('gust')).toBeDefined();

    // Passives
    expect(getPassiveById('momentum')).toBeDefined();
    expect(getPassiveById('unyielding')).toBeDefined();
    expect(getPassiveById('quickstep')).toBeDefined();
    expect(getPassiveById('arcane_aegis')).toBeDefined();
    expect(getPassiveById('tactical_vanguard')).toBeDefined();
    expect(getPassiveById('elusive_stride')).toBeDefined();
    expect(getPassiveById('wild_surge')).toBeDefined();

    // Package lookup
    expect(getClassPackage('warrior')).toBe(WARRIOR_PACKAGE);
    expect(getClassPackage('thief')).toBe(THIEF_PACKAGE);
    expect(getClassPackage('wizard')).toBe(WIZARD_PACKAGE);
    expect(getClassPackage('knight')).toBe(KNIGHT_PACKAGE);
    expect(getClassPackage('infiltrator')).toBe(INFILTRATOR_PACKAGE);
    expect(getClassPackage('sorcerer')).toBe(SORCERER_PACKAGE);
    expect(getClassPackage('cavalier')).toBe(CAVALIER_PACKAGE);
    expect(getClassPackage('berserker')).toBe(BERSERKER_PACKAGE);
    expect(getClassPackage('highwayman')).toBe(HIGHWAYMAN_PACKAGE);
    expect(getClassPackage('witch')).toBe(WITCH_PACKAGE);
    expect(getClassPackage('cat-burglar')).toBe(CAT_BURGLAR_PACKAGE);
    expect(getClassPackage('catburglar')).toBeUndefined();
    expect(getClassPackage('unknown')).toBeUndefined();
  });

  it('correctly maps Cat Burglar abilities, passive, and profile', () => {
    expect(CAT_BURGLAR_PACKAGE.classId).toBe('cat-burglar');
    expect(CAT_BURGLAR_PACKAGE.className).toBe('Cat Burglar');
    expect(CAT_BURGLAR_PACKAGE.signatureAbility.id).toBe('rooftop_vault');
    expect(CAT_BURGLAR_PACKAGE.signatureAbility.apCost).toBe(1);
    expect(CAT_BURGLAR_PACKAGE.signatureAbility.range).toBe(3);
    expect(CAT_BURGLAR_PACKAGE.signatureAbility.targetType).toBe('HEX');
    expect(CAT_BURGLAR_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['pilfer', 'flash_powder']);
    expect(CAT_BURGLAR_PACKAGE.passive.id).toBe('feline_grace');
    expect(CAT_BURGLAR_PACKAGE.passive.immuneToFallDamage).toBe(true);
    expect(CAT_BURGLAR_PACKAGE.passive.immuneToCollisionDamage).toBe(true);
    expect(CAT_BURGLAR_PACKAGE.passive.canVaultOnKnockback).toBe(true);
    expect(CAT_BURGLAR_PACKAGE.passive.canVaultOnRetreat).toBe(true);
    expect(CAT_BURGLAR_PACKAGE.passive.statModifiers?.evasion).toBe(2);
    expect(CAT_BURGLAR_PACKAGE.aiProfile).toBe('SKIRMISHER');

    expect(getAbilityById('rooftop_vault')).toBeDefined();
    expect(getAbilityById('pilfer')).toBeDefined();
    expect(getAbilityById('flash_powder')).toBeDefined();
    expect(getPassiveById('feline_grace')).toBeDefined();
  });

  it('correctly maps Berserker abilities, passive, and profile', () => {
    expect(BERSERKER_PACKAGE.classId).toBe('berserker');
    expect(BERSERKER_PACKAGE.signatureAbility.id).toBe('blood_frenzy');
    expect(BERSERKER_PACKAGE.signatureAbility.hpCost).toBe(3);
    expect(BERSERKER_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['reckless_cleave', 'ignite_rage']);
    expect(BERSERKER_PACKAGE.passive.id).toBe('deathbound_fury');
    expect(BERSERKER_PACKAGE.passive.healthThreshold?.maxPercent).toBe(0.5);
    expect(BERSERKER_PACKAGE.passive.healthThreshold?.flatDamageBonus).toBe(2);
    expect(BERSERKER_PACKAGE.passive.healthThreshold?.critThreshold).toBe(19);
    expect(BERSERKER_PACKAGE.aiProfile).toBe('BRAWLER');

    expect(getAbilityById('blood_frenzy')).toBeDefined();
    expect(getAbilityById('reckless_cleave')).toBeDefined();
    expect(getAbilityById('ignite_rage')).toBeDefined();
    expect(getPassiveById('deathbound_fury')).toBeDefined();
  });

  it('correctly maps Highwayman abilities, passive, and profile', () => {
    expect(HIGHWAYMAN_PACKAGE.classId).toBe('highwayman');
    expect(HIGHWAYMAN_PACKAGE.signatureAbility.id).toBe('point_blank_buckshot');
    expect(HIGHWAYMAN_PACKAGE.signatureAbility.apCost).toBe(2);
    expect(HIGHWAYMAN_PACKAGE.signatureAbility.range).toBe(2);
    expect(HIGHWAYMAN_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['stand_and_deliver', 'gallant_flourish']);
    expect(HIGHWAYMAN_PACKAGE.passive.id).toBe('highway_toll');
    expect(HIGHWAYMAN_PACKAGE.passive.targetForceBonus?.requireTargetForceExceedsActor).toBe(true);
    expect(HIGHWAYMAN_PACKAGE.passive.targetForceBonus?.flatDamageBonus).toBe(2);
    expect(HIGHWAYMAN_PACKAGE.aiProfile).toBe('SKIRMISHER');

    expect(getAbilityById('point_blank_buckshot')).toBeDefined();
    expect(getAbilityById('stand_and_deliver')).toBeDefined();
    expect(getAbilityById('gallant_flourish')).toBeDefined();
    expect(getPassiveById('highway_toll')).toBeDefined();
  });

  it('correctly maps Warlock abilities, passive, and profile', () => {
    expect(WARLOCK_PACKAGE.classId).toBe('warlock');
    expect(WARLOCK_PACKAGE.signatureAbility.id).toBe('eldritch_blast');
    expect(WARLOCK_PACKAGE.signatureAbility.apCost).toBe(2);
    expect(WARLOCK_PACKAGE.signatureAbility.range).toBe(3);
    expect(WARLOCK_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['pact_blade', 'hellfire_brand']);
    expect(WARLOCK_PACKAGE.passive.id).toBe('soul_carapace');
    expect(WARLOCK_PACKAGE.passive.hook).toBe('ON_HIT');
    expect(WARLOCK_PACKAGE.passive.triggerFilter?.damageType).toBe('MAGICAL');
    expect(WARLOCK_PACKAGE.passive.effect?.type).toBe('STAT_MODIFIER');
    expect(WARLOCK_PACKAGE.passive.effect?.targetScope).toBe('SELF');
    expect(WARLOCK_PACKAGE.passive.effect?.statModifiers).toEqual({ armor: 1, ward: 1 });
    expect(WARLOCK_PACKAGE.aiProfile).toBe('SNIPER');

    expect(getAbilityById('eldritch_blast')).toBeDefined();
    expect(getAbilityById('pact_blade')).toBeDefined();
    expect(getAbilityById('hellfire_brand')).toBeDefined();
    expect(getPassiveById('soul_carapace')).toBeDefined();
  });

  it('correctly maps Shieldbearer abilities, passive, and profile', () => {
    expect(SHIELD_BEARER_PACKAGE.classId).toBe('shield-bearer');
    expect(SHIELD_BEARER_PACKAGE.className).toBe('Shieldbearer');
    expect(SHIELD_BEARER_PACKAGE.signatureAbility.id).toBe('bastion_plant');
    expect(SHIELD_BEARER_PACKAGE.signatureAbility.apCost).toBe(2);
    expect(
      SHIELD_BEARER_PACKAGE.signatureAbility.effects?.some(
        (e) => e.type === 'STAT_MODIFIER' && e.statModifiers?.armor === 3 && e.locksMovement === true
      )
    ).toBe(true);
    expect(SHIELD_BEARER_PACKAGE.signatureAbility.effects?.some((e) => e.type === 'BASTION_STANCE')).toBe(true);

    expect(SHIELD_BEARER_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['intercept_step', 'concussive_slam']);
    const interceptStep = SHIELD_BEARER_PACKAGE.domainAbilities.find((a) => a.id === 'intercept_step')!;
    expect(interceptStep.archetypeTag).toBe('ROGUE');
    expect(interceptStep.range).toBe(3);
    expect(interceptStep.targetType).toBe('ALLY');

    const concussiveSlam = SHIELD_BEARER_PACKAGE.domainAbilities.find((a) => a.id === 'concussive_slam')!;
    expect(concussiveSlam.archetypeTag).toBe('FIGHTER');
    expect(concussiveSlam.range).toBe(1);
    expect(
      concussiveSlam.effects?.some(
        (e) => e.type === 'STAT_MODIFIER' && e.statModifiers?.move === -2
      )
    ).toBe(true);

    expect(SHIELD_BEARER_PACKAGE.passive.id).toBe('unyielding_stance');
    expect(SHIELD_BEARER_PACKAGE.passive.immuneToDisplacement).toBe(true);
    expect(SHIELD_BEARER_PACKAGE.passive.aura?.attackRollPenalty).toBe(2);
    expect(SHIELD_BEARER_PACKAGE.passive.aura?.targetScope).toBe('ALLIES');
    expect(SHIELD_BEARER_PACKAGE.aiProfile).toBe('BRAWLER');

    expect(getAbilityById('bastion_plant')).toBeDefined();
    expect(getAbilityById('intercept_step')).toBeDefined();
    expect(getAbilityById('concussive_slam')).toBeDefined();
    expect(getPassiveById('unyielding_stance')).toBeDefined();
    expect(getClassPackage('shield-bearer')).toBe(SHIELD_BEARER_PACKAGE);
    expect(getClassPackage('shieldbearer')).toBeUndefined();
  });

  it('correctly maps Dragoon abilities, passive, and profile', () => {
    expect(DRAGOON_PACKAGE.classId).toBe('dragoon');
    expect(DRAGOON_PACKAGE.className).toBe('Dragoon');
    expect(DRAGOON_PACKAGE.signatureAbility.id).toBe('dragon_dive');
    expect(DRAGOON_PACKAGE.signatureAbility.apCost).toBe(2);
    expect(DRAGOON_PACKAGE.signatureAbility.range).toBe(3);
    expect(DRAGOON_PACKAGE.signatureAbility.effects?.some((e) => e.type === 'AERIAL_VAULT')).toBe(true);
    expect(DRAGOON_PACKAGE.signatureAbility.splashDamageProfile).toEqual({ count: 1, sides: 4 });

    expect(DRAGOON_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['piercing_thrust', 'wyrmflame_breath']);
    const piercingThrust = DRAGOON_PACKAGE.domainAbilities.find((a) => a.id === 'piercing_thrust')!;
    expect(piercingThrust.archetypeTag).toBe('FIGHTER');
    expect(piercingThrust.range).toBe(2);
    expect(piercingThrust.effects?.some((e) => e.type === 'LINE_PIERCE')).toBe(true);

    const wyrmflameBreath = DRAGOON_PACKAGE.domainAbilities.find((a) => a.id === 'wyrmflame_breath')!;
    expect(wyrmflameBreath.archetypeTag).toBe('MAGE');
    expect(wyrmflameBreath.range).toBe(2);
    expect(wyrmflameBreath.coneTemplate).toBe(true);
    expect(wyrmflameBreath.effects?.some((e) => e.type === 'CONDITION' && e.conditionType === 'BURN')).toBe(true);

    expect(DRAGOON_PACKAGE.passive.id).toBe('coiled_apex');
    expect(DRAGOON_PACKAGE.passive.unspentApVirtualHeight).toBe(true);
    expect(DRAGOON_PACKAGE.passive.lowerElevationDamageBonus).toBe(2);
    expect(DRAGOON_PACKAGE.aiProfile).toBe('BRAWLER');

    expect(getAbilityById('dragon_dive')).toBeDefined();
    expect(getAbilityById('piercing_thrust')).toBeDefined();
    expect(getAbilityById('wyrmflame_breath')).toBeDefined();
    expect(getPassiveById('coiled_apex')).toBeDefined();
    expect(getClassPackage('dragoon')).toBe(DRAGOON_PACKAGE);
  });

  it('correctly maps Ballistician abilities, passive, and profile', () => {
    expect(BALLISTICIAN_PACKAGE.classId).toBe('ballistician');
    expect(BALLISTICIAN_PACKAGE.className).toBe('Ballistician');
    expect(BALLISTICIAN_PACKAGE.signatureAbility.id).toBe('siege_barrage');
    expect(BALLISTICIAN_PACKAGE.signatureAbility.apCost).toBe(2);
    expect(BALLISTICIAN_PACKAGE.signatureAbility.minRange).toBe(2);
    expect(BALLISTICIAN_PACKAGE.signatureAbility.range).toBe(4);
    expect(BALLISTICIAN_PACKAGE.signatureAbility.aoeRadius).toBe(1);
    expect(BALLISTICIAN_PACKAGE.signatureAbility.oncePerTurn).toBe(true);
    expect(BALLISTICIAN_PACKAGE.signatureAbility.effects?.some((e) => e.type === 'DELAYED_BOMBARDMENT')).toBe(true);

    expect(BALLISTICIAN_PACKAGE.domainAbilities.map((a) => a.id)).toEqual(['shrapnel_canister', 'sighting_bolt']);
    const shrapnel = BALLISTICIAN_PACKAGE.domainAbilities.find((a) => a.id === 'shrapnel_canister')!;
    expect(shrapnel.minRange).toBe(2);
    expect(shrapnel.range).toBe(4);
    expect(shrapnel.damageType).toBe('NONE');
    expect(shrapnel.effects?.some((e) => e.type === 'SHRAPNEL_RUBBLE')).toBe(true);

    const sighting = BALLISTICIAN_PACKAGE.domainAbilities.find((a) => a.id === 'sighting_bolt')!;
    expect(sighting.minRange).toBe(2);
    expect(sighting.range).toBe(4);
    expect(sighting.effects?.some((e) => e.type === 'CONDITION' && e.conditionType === 'EXPOSED' && e.applyOn === 'HIT_OR_CRIT')).toBe(true);
    expect(sighting.effects?.some((e) => e.type === 'CONDITION' && e.conditionType === 'TELEMETRY' && e.applyOn === 'HIT_OR_CRIT')).toBe(true);

    expect(BALLISTICIAN_PACKAGE.passive.id).toBe('zeroed_in');
    expect(BALLISTICIAN_PACKAGE.passive.stationaryCalibration).toBe(true);
    expect(BALLISTICIAN_PACKAGE.aiProfile).toBe('SNIPER');

    expect(getAbilityById('siege_barrage')).toBeDefined();
    expect(getAbilityById('shrapnel_canister')).toBeDefined();
    expect(getAbilityById('sighting_bolt')).toBeDefined();
    expect(getPassiveById('zeroed_in')).toBeDefined();
    expect(getClassPackage('ballistician')).toBe(BALLISTICIAN_PACKAGE);
  });

  it('correctly maps Philanderer abilities, passive, and profile', () => {
    expect(PHILANDERER_PACKAGE.classId).toBe('philanderer');
    expect(PHILANDERER_PACKAGE.className).toBe('Philanderer');
    expect(PHILANDERER_PACKAGE.signatureAbility.id).toBe('billet_doux');
    expect(PHILANDERER_PACKAGE.signatureAbility.apCost).toBe(2);
    expect(PHILANDERER_PACKAGE.signatureAbility.range).toBe(3);
    expect(PHILANDERER_PACKAGE.signatureAbility.defenseTarget).toBe('RESOLVE');
    expect(PHILANDERER_PACKAGE.signatureAbility.attackModifierAttribute).toBe('finesse');
    expect(PHILANDERER_PACKAGE.signatureAbility.damageType).toBe('NONE');

    expect(PHILANDERER_PACKAGE.domainAbilities.map((a) => a.id)).toEqual([
      'beckoning_glance',
      'looking_glass_glare'
    ]);
    const beckoning = PHILANDERER_PACKAGE.domainAbilities.find((a) => a.id === 'beckoning_glance')!;
    expect(beckoning.range).toBe(3);
    expect(beckoning.effects.some((e) => e.type === 'PULL' && e.magnitude === 1)).toBe(true);
    expect(beckoning.effects.some((e) => e.type === 'FORCE_FACING')).toBe(true);
    expect(beckoning.effects.some((e) => e.type === 'CONDITION' && e.conditionType === 'EXPOSED')).toBe(true);

    const glare = PHILANDERER_PACKAGE.domainAbilities.find((a) => a.id === 'looking_glass_glare')!;
    expect(glare.range).toBe(3);
    expect(glare.damageType).toBe('MAGICAL');
    expect(glare.effects.some((e) => e.type === 'CONDITION' && e.conditionType === 'BLINDED')).toBe(true);

    expect(PHILANDERER_PACKAGE.passive.id).toBe('captivating_presence');
    expect(PHILANDERER_PACKAGE.passive.aura).toEqual({
      radius: 3,
      targetScope: 'ENEMIES',
      arc: 'FRONT',
      attackRollPenalty: 2
    });
    expect(PHILANDERER_PACKAGE.aiProfile).toBe('SUPPORT');

    expect(getAbilityById('billet_doux')).toBeDefined();
    expect(getAbilityById('beckoning_glance')).toBeDefined();
    expect(getAbilityById('looking_glass_glare')).toBeDefined();
    expect(getPassiveById('captivating_presence')).toBeDefined();
    expect(getClassPackage('philanderer')).toBe(PHILANDERER_PACKAGE);
  });

  it('correctly maps Theurge abilities, passive, and profile', () => {
    expect(THEURGE_PACKAGE.classId).toBe('theurge');
    expect(THEURGE_PACKAGE.className).toBe('Theurge');
    expect(THEURGE_PACKAGE.signatureAbility.id).toBe('henosis');
    expect(THEURGE_PACKAGE.signatureAbility.apCost).toBe(2);
    expect(THEURGE_PACKAGE.signatureAbility.range).toBe(3);
    expect(THEURGE_PACKAGE.signatureAbility.targetType).toBe('ALLY');
    expect(THEURGE_PACKAGE.signatureAbility.damageType).toBe('NONE');

    expect(THEURGE_PACKAGE.domainAbilities.map((a) => a.id)).toEqual([
      'absolution',
      'empyrean_pillar'
    ]);
    const absolution = THEURGE_PACKAGE.domainAbilities.find((a) => a.id === 'absolution')!;
    expect(absolution.range).toBe(3);
    expect(absolution.targetType).toBe('ALLY');
    expect(absolution.effects.some((e) => e.type === 'CLEANSE')).toBe(true);
    expect(absolution.effects.some((e) => e.type === 'INITIATIVE_BOOST' && e.magnitude === 20)).toBe(true);

    const pillar = THEURGE_PACKAGE.domainAbilities.find((a) => a.id === 'empyrean_pillar')!;
    expect(pillar.range).toBe(3);
    expect(pillar.ignoresElevationPenalty).toBe(true);
    expect(pillar.damageType).toBe('MAGICAL');
    expect(pillar.effects.some((e) => e.type === 'CTB_DELAY' && e.magnitude === 20)).toBe(true);

    expect(THEURGE_PACKAGE.passive.id).toBe('theurgic_synergy');
    expect(THEURGE_PACKAGE.passive.hook).toBe('ON_HIT');
    expect(THEURGE_PACKAGE.passive.triggerFilter).toEqual({
      damageType: 'MAGICAL',
      requireSolidHitOrCrit: true
    });
    expect(THEURGE_PACKAGE.passive.conduitPulse).toEqual({
      linkedCondition: 'HENOSIS',
      fallbackToSelf: true,
      radius: 1,
      damage: 1,
      damageType: 'MAGICAL',
      label: 'SYNERGY'
    });
    expect(THEURGE_PACKAGE.aiProfile).toBe('SUPPORT');

    expect(getAbilityById('henosis')).toBeDefined();
    expect(getAbilityById('absolution')).toBeDefined();
    expect(getAbilityById('empyrean_pillar')).toBeDefined();
    expect(getPassiveById('theurgic_synergy')).toBeDefined();
    expect(getClassPackage('theurge')).toBe(THEURGE_PACKAGE);
  });

  it('requires explicit shout configuration on customizable displacement and tempo effects across all registered abilities', () => {
    const guardedEffectTypes = new Set([
      'POSITION_SWAP',
      'PENETRATE_STEP',
      'AERIAL_VAULT',
      'RUSH_CHARGE',
      'TELEPORT',
      'CTB_DELAY'
    ]);

    const allAbilities = [
      ...ALL_NOVICE_ABILITIES,
      ...Object.values(CLASS_PACKAGES).flatMap((pkg) => [
        pkg.signatureAbility,
        ...pkg.domainAbilities
      ])
    ];

    const missing: string[] = [];
    for (const ability of allAbilities) {
      for (const effect of ability.effects) {
        if (guardedEffectTypes.has(effect.type) && effect.shout === undefined) {
          missing.push(`${ability.id} (${ability.name}) -> ${effect.type}`);
        }
      }
    }

    expect(
      missing,
      `Every ability using ${Array.from(guardedEffectTypes).join(', ')} must declare an explicit \`shout\` (custom string, { actor, target }, or \`null\` for silent)`
    ).toEqual([]);
  });
});
