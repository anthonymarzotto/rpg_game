import { Ability } from '../../core/types/ability';
import { ClassBadgePalette } from '../../core/types/classPackage';
import { PassiveTrait } from '../../core/types/passive';

import { NOVICE_CLASS_ID } from '../../core/types/loadout';
export { NOVICE_CLASS_ID };
export const NOVICE_BADGE_PALETTE: ClassBadgePalette = {
  primary: '#64748b',
  border: '#94a3b8'
};
export const NOVICE_HAS_PIXEL_TOKENS = true;

// --- Fighter Starter Pool ---

export const STRIKE: Ability = {
  id: 'strike',
  name: 'Strike',
  description: 'A disciplined, direct melee blow dealing solid kinetic damage.',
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
        sides: 6,
        modifierAttribute: 'force'
      }
    }
  ]
};

export const SHIELD_BASH: Ability = {
  id: 'shield_bash',
  name: 'Shield Bash',
  description: 'A forceful slam that batters the target backward.',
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
      type: 'KNOCKBACK',
      magnitude: 1
    }
  ]
};

export const BRACE: Ability = {
  id: 'brace',
  name: 'Brace',
  description: 'A defensive guard strike that steels your armor.',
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
      durationTurns: 1,
      targetScope: 'SELF',
      statModifiers: {
        armor: 2
      },
      applyOn: 'ALWAYS'
    }
  ]
};

export const NOVICE_FIGHTER_ABILITIES: readonly Ability[] = [
  STRIKE,
  SHIELD_BASH,
  BRACE
];

// --- Rogue Starter Pool ---

export const QUICK_THRUST: Ability = {
  id: 'quick_thrust',
  name: 'Quick Thrust',
  description: 'A rapid piercing stab aimed at vital openings.',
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
      }
    },
    {
      type: 'CRIT_BOOST',
      magnitude: 1
    }
  ]
};

export const THROW_DART: Ability = {
  id: 'throw_dart',
  name: 'Throw Dart',
  description: 'Hurl a balanced throwing dart at a distant foe.',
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
    }
  ]
};

export const SKIRMISH: Ability = {
  id: 'skirmish',
  name: 'Skirmish',
  description: 'Strike a foe and dart backward out of immediate reach.',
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
      }
    },
    {
      type: 'RETREAT_STEP',
      magnitude: 1,
      targetScope: 'SELF',
      applyOn: 'ALWAYS'
    }
  ]
};

export const NOVICE_ROGUE_ABILITIES: readonly Ability[] = [
  QUICK_THRUST,
  THROW_DART,
  SKIRMISH
];

// --- Mage Starter Pool ---

export const SPARK: Ability = {
  id: 'spark',
  name: 'Spark',
  description: 'Project a crackling bolt of raw arcane energy from long range.',
  archetypeTag: 'MAGE',
  apCost: 1,
  range: 3,
  targetType: 'SINGLE_TARGET',
  defenseTarget: 'RESOLVE',
  attackModifierAttribute: 'focus',
  damageType: 'MAGICAL',
  effects: [
    {
      type: 'DAMAGE',
      damageProfile: {
        count: 1,
        sides: 6,
        modifierAttribute: 'focus'
      }
    }
  ]
};

export const FROSTBITE: Ability = {
  id: 'frostbite',
  name: 'Frostbite',
  description: 'A chilling frost cantrip that numbs the target’s stride.',
  archetypeTag: 'MAGE',
  apCost: 1,
  range: 2,
  targetType: 'SINGLE_TARGET',
  defenseTarget: 'RESOLVE',
  attackModifierAttribute: 'focus',
  damageType: 'MAGICAL',
  effects: [
    {
      type: 'DAMAGE',
      damageProfile: {
        count: 1,
        sides: 4,
        modifierAttribute: 'focus'
      }
    },
    {
      type: 'STAT_MODIFIER',
      durationTurns: 1,
      statModifiers: {
        move: -1
      }
    }
  ]
};

export const MINOR_WARD: Ability = {
  id: 'minor_ward',
  name: 'Minor Ward',
  description: 'Weave protective magic over an ally or yourself against arcane blows.',
  archetypeTag: 'MAGE',
  apCost: 1,
  range: 2,
  targetType: 'ALLY',
  defenseTarget: 'NONE',
  damageType: 'NONE',
  effects: [
    {
      type: 'STAT_MODIFIER',
      durationTurns: 1,
      statModifiers: {
        ward: 2
      }
    }
  ]
};

export const NOVICE_MAGE_ABILITIES: readonly Ability[] = [
  SPARK,
  FROSTBITE,
  MINOR_WARD
];

export const ALL_NOVICE_ABILITIES: readonly Ability[] = [
  ...NOVICE_FIGHTER_ABILITIES,
  ...NOVICE_ROGUE_ABILITIES,
  ...NOVICE_MAGE_ABILITIES
];

/**
 * Innate Novice passive trait: Momentum.
 * Moving 2 or more hexes grants Advantage on the first attack made after moving. Consumed upon attacking and dismissed at the end of the turn.
 */
export const MOMENTUM: PassiveTrait = {
  id: 'momentum',
  name: 'Momentum',
  description: 'Moving 2 or more hexes grants Advantage on the first attack made after moving. Consumed upon attacking and dismissed at the end of the turn.',
  hook: 'ALWAYS',
  rollModifier: {
    condition: { type: 'MOVED_MIN_DISTANCE', minHexes: 2 },
    effect: {
      grantsAdvantage: true,
      consumeOnTrigger: true
    }
  }
};

/**
 * Selects 1 Fighter, 1 Rogue, and 1 Mage ability from the 9-ability starter pool.
 * Accepts an optional deterministic PRNG function for seeded generation/testing.
 */
export function rollNoviceStarterKit(rng: () => number = Math.random): readonly [Ability, Ability, Ability] {
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];

  const fighter = pick(NOVICE_FIGHTER_ABILITIES);
  const rogue = pick(NOVICE_ROGUE_ABILITIES);
  const mage = pick(NOVICE_MAGE_ABILITIES);

  return [fighter, rogue, mage];
}
