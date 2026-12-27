import { WayfarerAttunementId } from '../core/types/class';
import { WayfarerAttunement } from '../core/types/harmonization';

export const WAYFARER_ATTUNEMENTS: Record<WayfarerAttunementId, WayfarerAttunement> = {
  wayfarer_bastion: {
    id: 'wayfarer_bastion',
    name: "Wayfarer's Bastion",
    archetype: 'FIGHTER',
    description: '+6 Max HP, +1 Armor',
    icon: '🛡️',
    statDeltas: { maxHp: 6, armor: 1 }
  },
  wayfarer_stride: {
    id: 'wayfarer_stride',
    name: "Wayfarer's Stride",
    archetype: 'ROGUE',
    description: '+2 Evasion, +2 Speed',
    icon: '🗡️',
    statDeltas: { evasion: 2, speed: 2 }
  },
  wayfarer_ward: {
    id: 'wayfarer_ward',
    name: "Wayfarer's Ward",
    archetype: 'MAGE',
    description: '+2 Resolve, +1 Ward',
    icon: '🔮',
    statDeltas: { resolve: 2, ward: 1 }
  },
  wayfarer_zenith: {
    id: 'wayfarer_zenith',
    name: "Wayfarer's Zenith",
    archetype: 'TRI_HYBRID',
    description: '+4 Max HP, +1 Armor, +1 Ward, +1 Speed, +1 Evasion, +1 Resolve',
    icon: '✦',
    statDeltas: { maxHp: 4, armor: 1, ward: 1, speed: 1, evasion: 1, resolve: 1 }
  }
};
