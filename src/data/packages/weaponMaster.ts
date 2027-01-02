import { Ability } from '../../core/types/ability';
import { PassiveTrait } from '../../core/types/passive';
import { ClassPackage } from '../../core/types/classPackage';

export const BILL_HOOK_AND_CLEAVE: Ability = {
  id: 'bill_hook_and_cleave',
  name: 'Bill-Hook & Cleave',
  description:
    'Adapts a versatile steel halberd to the engagement distance, sweeping across nearby guards in close quarters or hooking distant foes into melee reach.',
  archetypeTag: 'FIGHTER',
  apCost: 1,
  range: 2,
  targetType: 'SINGLE_TARGET',
  defenseTarget: 'EVASION',
  attackModifierAttribute: 'force',
  damageType: 'PHYSICAL',
  effects: [
    {
      type: 'DAMAGE',
      damageProfile: {
        count: 1,
        sides: 6,
        modifierAttribute: 'force'
      }
    },
    {
      type: 'CLEAVE',
      magnitude: 1,
      damageProfile: {
        count: 1,
        sides: 4
      },
      unscaled: true,
      maxDistance: 1
    },
    {
      type: 'PULL',
      magnitude: 1,
      applyOn: 'HIT_OR_CRIT',
      minDistance: 2
    }
  ],
  aiHint: {
    role: 'FINISHER'
  }
};

export const FEINTING_DIRK: Ability = {
  id: 'feinting_dirk',
  name: 'Feinting Dirk',
  description:
    'Flicks a balanced side-dagger past an opponent’s guard, opening a clean seam for follow-up strikes from steel or allies.',
  archetypeTag: 'ROGUE',
  apCost: 1,
  range: 2,
  targetType: 'SINGLE_TARGET',
  defenseTarget: 'EVASION',
  attackModifierAttribute: 'finesse',
  damageType: 'PHYSICAL',
  effects: [
    {
      type: 'DAMAGE',
      damageProfile: {
        count: 1,
        sides: 4,
        modifierAttribute: 'force'
      }
    },
    {
      type: 'CONDITION',
      conditionType: 'EXPOSED',
      durationTurns: 1,
      applyOn: 'HIT_OR_CRIT'
    }
  ],
  aiHint: {
    role: 'PRIMER',
    primer: {
      requiresFollowUp: 'ANY_ATTACK',
      minTotalAp: 2,
      bonusScore: 9.0,
      scaleWithFollowUpDamage: true,
      reason: 'Open Exposed Advantage and advance Fluid Arsenal before follow-up strike',
      preferredProfiles: ['BRAWLER', 'SKIRMISHER']
    }
  }
};

export const AETHER_TEMPER: Ability = {
  id: 'aether_temper',
  name: 'Aether Temper',
  description:
    'Traces a focused astral rune along your own weapon or a nearby ally’s armament, tempering its next physical strike to shear through heavy armor as arcane force.',
  archetypeTag: 'MAGE',
  apCost: 1,
  range: 2,
  oncePerTurn: true,
  targetType: 'ALLY',
  defenseTarget: 'NONE',
  damageType: 'NONE',
  effects: [
    {
      type: 'PRIME_MODIFIER',
      targetScope: 'TARGET',
      applyOn: 'ALWAYS',
      primeNote: 'Next physical attack',
      primeModifier: {
        id: 'aether_temper',
        name: 'Aether Temper',
        targetDamageTypes: ['PHYSICAL'],
        overrides: {
          damageType: 'MAGICAL',
          defenseTarget: 'RESOLVE'
        },
        effectPatches: {
          diceStep: 1
        },
        consumesOnUse: true,
        expiresAtTurnEnd: true
      }
    }
  ],
  aiHint: {
    role: 'UTILITY'
  }
};

export const FLUID_ARSENAL: PassiveTrait = {
  id: 'fluid_arsenal',
  name: 'Fluid Arsenal',
  description:
    'Landing different attack abilities across turns (Graze, Solid Hit, or Critical Hit) builds a 3-weapon cycle: your 2nd distinct attack gains +1 Attack Roll and +1 damage; your 3rd gains +2 Attack Roll and +2 damage, then triggers Tempo Surge (+25 Initiative, +1 Armor, and +1 Ward for 1 turn) and resets. Repeating an attack already in the cycle breaks it; Misses and non-attacks preserve your progress.',
  hook: 'ALWAYS',
  abilityCycle: {
    cycleLength: 3,
    eligibleFilter: 'ATTACK',
    advanceOn: 'GRAZE_OR_BETTER',
    breakOnRepeat: true,
    attackRollByStep: [0, 1, 2],
    flatDamageByStep: [0, 1, 2],
    badgeLabel: 'Arsenal',
    climax: {
      name: 'Tempo Surge',
      initiativeBoost: 25,
      statModifiers: {
        armor: 1,
        ward: 1
      },
      durationTurns: 1,
      shout: 'TEMPO SURGE!'
    }
  }
};

export const WEAPON_MASTER_PACKAGE: ClassPackage = {
  classId: 'weapon-master',
  className: 'Weapon Master',
  signatureAbility: BILL_HOOK_AND_CLEAVE,
  domainAbilities: [FEINTING_DIRK, AETHER_TEMPER],
  passive: FLUID_ARSENAL,
  aiProfile: 'BRAWLER',
  badgePalette: { primary: '#7f1d1d', border: '#34d399' },
  shortCode: 'WPM',
  defaultResonantLoadout: {
    wildcardAbilityIds: ['shield_bash', 'throw_dart'],
    wildcardPassiveIds: ['momentum']
  },
  hasPixelTokens: false
};
