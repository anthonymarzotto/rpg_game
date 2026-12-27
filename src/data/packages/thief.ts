import { Ability } from '../../core/types/ability';
import { PassiveTrait } from '../../core/types/passive';
import { ClassPackage } from '../../core/types/classPackage';
import { SKIRMISH } from './novice';

export const SNEAK_ATTACK: Ability = {
  id: 'sneak_attack',
  name: 'Sneak Attack',
  description: 'An opportunistic strike that punishes exposed flanks and rear guards.',
  archetypeTag: 'ROGUE',
  apCost: 1,
  range: 1,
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
      },
      condition: 'FLANK_OR_REAR',
      bonusDamage: {
        count: 1,
        sides: 6,
        modifierAttribute: 'force'
      }
    }
  ]
};

export const SHADOW_STEP: Ability = {
  id: 'shadow_step',
  name: 'Shadow Step',
  description: 'Phase through the shadows to an open perch on the same terrace, bypassing obstacles.',
  archetypeTag: 'ROGUE',
  apCost: 1,
  range: 2,
  sameElevationOnly: true,
  targetType: 'HEX',
  intent: 'SELF',
  defenseTarget: 'NONE',
  damageType: 'NONE',
  effects: [
    {
      type: 'TELEPORT',
      magnitude: 2,
      shout: 'TELEPORT!'
    }
  ]
};

export const QUICKSTEP: PassiveTrait = {
  id: 'quickstep',
  name: 'Quickstep',
  description: 'Incredible agility grants +2 Speed, drastically reducing the ticks required to generate actions in the Initiative turn clock.',
  hook: 'ALWAYS',
  statModifiers: {
    speed: 2
  }
};

export const THIEF_PACKAGE: ClassPackage = {
  classId: 'thief',
  className: 'Thief',
  signatureAbility: SNEAK_ATTACK,
  domainAbilities: [SHADOW_STEP, SKIRMISH],
  passive: QUICKSTEP,
  aiProfile: 'SKIRMISHER',
  badgePalette: { primary: '#059669', border: '#10b981' },
  shortCode: 'THF',
  defaultResonantLoadout: {
    wildcardAbilityIds: ['throw_dart', 'shield_bash'],
    wildcardPassiveIds: ['momentum']
  },
  hasPixelTokens: true
};
