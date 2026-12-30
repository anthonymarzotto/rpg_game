import { Ability } from '../../core/types/ability';
import { PassiveTrait } from '../../core/types/passive';
import { ClassPackage } from '../../core/types/classPackage';

export const FLURRY_OF_BLOWS: Ability = {
  id: 'flurry_of_blows',
  name: 'Flurry of Blows',
  description: 'Unleash a rapid three-strike bare-knuckle combination that builds relentless infighting cadence with every clean hit.',
  archetypeTag: 'FIGHTER',
  apCost: 2,
  range: 1,
  strikeCount: 3,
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
    }
  ],
  aiHint: {
    role: 'FINISHER'
  }
};

export const BODY_BLOW: Ability = {
  id: 'body_blow',
  name: 'Body Blow',
  description: 'Drive a heavy hook into the opponent’s ribs, cracking their guard to expose them to follow-up combinations.',
  archetypeTag: 'FIGHTER',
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
      }
    },
    {
      type: 'STAT_MODIFIER',
      durationTurns: 2,
      statModifiers: {
        armor: -2
      },
      applyOn: 'HIT_OR_CRIT'
    }
  ],
  aiHint: {
    role: 'PRIMER',
    primer: {
      requiresFollowUp: 'PHYSICAL_ATTACK',
      minTotalAp: 3,
      bonusScore: 10.0,
      scaleWithFollowUpDamage: true,
      reason: "Prime Armor shred and Infighter's Cadence before Flurry of Blows",
      preferredProfiles: ['BRAWLER', 'SKIRMISHER']
    }
  }
};

export const BOB_AND_WEAVE: Ability = {
  id: 'bob_and_weave',
  name: 'Bob & Weave',
  description: 'Slip cleanly across the ring with tight footwork, closing distance or circling a foe while raising a compact guard.',
  archetypeTag: 'ROGUE',
  apCost: 1,
  range: 2,
  oncePerTurn: true,
  targetType: 'HEX',
  intent: 'SELF',
  defenseTarget: 'NONE',
  damageType: 'NONE',
  effects: [
    {
      type: 'WALKABLE_STEP',
      magnitude: 2,
      applyOn: 'ALWAYS',
      shout: 'WEAVE!'
    },
    {
      type: 'STAT_MODIFIER',
      durationTurns: 1,
      targetScope: 'SELF',
      statModifiers: {
        armor: 2,
        evasion: 1
      },
      applyOn: 'ALWAYS'
    }
  ],
  aiHint: {
    role: 'DEFENSIVE'
  }
};

export const INFIGHTERS_CADENCE: PassiveTrait = {
  id: 'infighters_cadence',
  name: "Infighter's Cadence",
  description: 'Consecutive melee physical Solid or Critical hits against the same target this turn build Cadence (+2 Attack Roll per stack, max 2 stacks). Landing a 2nd Solid or Critical melee hit on the same target this turn inflicts Staggered (-1 AP on their next turn).',
  hook: 'ALWAYS',
  consecutiveHitCombo: {
    meleeOnly: true,
    damageTypeFilter: 'PHYSICAL',
    requireSolidHitOrCrit: true,
    maxStacks: 2,
    attackRollPerStack: 2,
    thresholdCondition: {
      atHits: 2,
      conditionType: 'STAGGERED',
      durationTurns: 1
    }
  }
};

export const PUGILIST_PACKAGE: ClassPackage = {
  classId: 'pugilist',
  className: 'Pugilist',
  signatureAbility: FLURRY_OF_BLOWS,
  domainAbilities: [BODY_BLOW, BOB_AND_WEAVE],
  passive: INFIGHTERS_CADENCE,
  aiProfile: 'BRAWLER',
  badgePalette: { primary: '#9a3412', border: '#fb923c' },
  shortCode: 'PUG',
  defaultResonantLoadout: {
    wildcardAbilityIds: ['shield_bash', 'skirmish'],
    wildcardPassiveIds: ['momentum']
  },
  hasPixelTokens: false
};
