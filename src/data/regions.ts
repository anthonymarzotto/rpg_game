/**
 * Static catalog of named Mortal Regions in The Firmament's world below.
 *
 * Regions are additive-only: new provinces can be appended without invalidating
 * existing saves or future World Chronicle entries.
 */

export type MortalRegionTag =
  | 'valley'
  | 'orchard'
  | 'agricultural'
  | 'river'
  | 'market'
  | 'crossing'
  | 'woodland'
  | 'scholar'
  | 'craft'
  | 'coastal'
  | 'harbor'
  | 'seafaring'
  | 'highland'
  | 'ridge'
  | 'watch'
  | 'herbal'
  | 'glade'
  | 'academy'
  | 'timber'
  | 'mountain'
  | 'forge'
  | 'artisan';

export interface MortalRegion {
  readonly id: string;
  readonly name: string;
  readonly baseSummary: string;
  readonly tags: readonly MortalRegionTag[];
}

export const MORTAL_REGIONS = Object.freeze([
  {
    id: 'millfield',
    name: 'Millfield',
    baseSummary:
      'Terraced apple orchards, clover pastures, and timber grain mills strung along gentle valley brooks.',
    tags: ['valley', 'orchard', 'agricultural']
  },
  {
    id: 'riverbend',
    name: 'Riverbend',
    baseSummary:
      'A lively stone-bridged market town where ferrymen, lantern-makers, and watch patrols share the broad river curve.',
    tags: ['river', 'market', 'crossing']
  },
  {
    id: 'oakhaven',
    name: 'Oakhaven',
    baseSummary:
      'Quiet timbered squares and old stone libraries sheltered beneath sprawling white oaks.',
    tags: ['woodland', 'scholar', 'craft']
  },
  {
    id: 'tidewater',
    name: 'Tidewater',
    baseSummary:
      'Salt-weathered jetties, cedar boatyards, and cliffside beacon towers watching over busy fishing coves.',
    tags: ['coastal', 'harbor', 'seafaring']
  },
  {
    id: 'suncrest',
    name: 'Suncrest',
    baseSummary:
      'Wind-swept highland terraces, bell-towers, and caravan lookouts warmed by the first dawn light.',
    tags: ['highland', 'ridge', 'watch']
  },
  {
    id: 'silverleaf',
    name: 'Silverleaf',
    baseSummary:
      'Misty woodland glades famed for wild medicinal herbs, mossy springs, and patient forest wardens.',
    tags: ['woodland', 'herbal', 'glade']
  },
  {
    id: 'cedar-crest',
    name: 'Cedar Crest',
    baseSummary:
      'Fragrant cedar hillsides crowned by terraced study halls, observatories, and carpenter workshops.',
    tags: ['highland', 'academy', 'timber']
  },
  {
    id: 'highland',
    name: 'Highland',
    baseSummary:
      'Slate-roofed mountain hamlets where smiths, stonecutters, and weavers keep warm hearths against crisp passes.',
    tags: ['mountain', 'forge', 'artisan']
  }
] as const satisfies readonly MortalRegion[]);

export type MortalRegionId = (typeof MORTAL_REGIONS)[number]['id'];

export const MORTAL_REGIONS_BY_ID: Readonly<Record<string, MortalRegion>> = Object.freeze(
  Object.fromEntries(MORTAL_REGIONS.map((region) => [region.id, region]))
);

/**
 * Looks up a canonical Mortal Region by its stable ID.
 */
export function getMortalRegionById(regionId: string): MortalRegion | undefined {
  return MORTAL_REGIONS_BY_ID[regionId];
}
