import { Unit, Faction, UnitGender } from '../types/unit';
import { createRecruit } from '../units/unitFactory';
import { CampaignState, CreateCampaignOptions } from './types';
import { createRng } from '../prng';
import { createInitialPyramidBoard } from './pyramidBoard';
import { draftRivalCompanies } from './rivalCompany';
import { planRivalRoundIntents } from './rivalIntent';
import { createEmptyHeadToHeadLedger } from './leagueScoring';
import { createDefaultConjunctionDecree } from './conjunction';
import {
  generateWayfarerBackground,
  GenerateWayfarerBackgroundOptions
} from './wishes';

import { generateProceduralRecruitName, generateCompanyName, MALE_FIRST_NAMES } from '../../data/names';

export const FANTASY_MALE_NAMES: readonly string[] = MALE_FIRST_NAMES;

/**
 * Procedurally generates a fresh Level-0 recruit with a deterministic gender,
 * gender-matched compound name, and rolled starter abilities.
 */
export function generateProceduralRecruit(
  id: string,
  rng: () => number,
  usedNames: Set<string>,
  genderOverride?: UnitGender,
  factionOverride: Faction | null = 'PLAYER',
  backgroundOptions?: GenerateWayfarerBackgroundOptions
): Unit {
  const gender: UnitGender = genderOverride ?? (rng() < 0.5 ? 'male' : 'female');
  const chosenName = generateProceduralRecruitName(rng, usedNames, gender);
  usedNames.add(chosenName);

  const background =
    factionOverride === 'PLAYER'
      ? generateWayfarerBackground(rng, backgroundOptions)
      : undefined;

  return createRecruit(id, chosenName, {
    faction: factionOverride ?? undefined,
    gender,
    rng,
    background
  });
}

/**
 * Creates a brand new campaign run with 4 randomly generated Level-0 Novices,
 * initialized at Stage 1 with empty history.
 */
export function createCampaign(options?: CreateCampaignOptions): CampaignState {
  const seed = options?.seed ?? (options?.rng ? Math.floor(options.rng() * 1_000_000) : Date.now());
  const rng = options?.rng ?? createRng(seed);
  const campaignId = options?.id ?? `campaign-${seed}`;
  const campaignName = options?.name ?? generateCompanyName(rng);
  const squadSize = options?.initialSquadSize ?? 4;

  const squadGenders: UnitGender[] = [];
  for (let i = 0; i < squadSize; i++) {
    squadGenders.push(rng() < 0.5 ? 'male' : 'female');
  }
  if (squadSize >= 2 && new Set(squadGenders).size === 1) {
    const flipIndex = Math.floor(rng() * squadSize);
    squadGenders[flipIndex] = squadGenders[flipIndex] === 'male' ? 'female' : 'male';
  }

  const usedNames = new Set<string>();
  const usedWishIds = new Set<string>();
  const usedRegionIds = new Set<string>();
  const roster: Unit[] = [];
  const activeSquadIds: string[] = [];

  for (let i = 1; i <= squadSize; i++) {
    const unitId = `${campaignId}-unit-${i}`;
    const recruit = generateProceduralRecruit(
      unitId,
      rng,
      usedNames,
      squadGenders[i - 1],
      'PLAYER',
      { usedWishIds, usedRegionIds }
    );
    if (recruit.background) {
      usedWishIds.add(recruit.background.wish.id);
      usedRegionIds.add(recruit.background.wish.regionId);
    }
    roster.push(recruit);
    activeSquadIds.push(recruit.id);
  }

  const rivalCompanies = draftRivalCompanies(seed, {
    playerCompanyName: campaignName,
    existingUnitNames: Array.from(usedNames),
    rng
  });

  const initialBoard = createInitialPyramidBoard();
  const rivalIntents = planRivalRoundIntents(initialBoard, rivalCompanies, 1, seed);
  const pyramidBoard = {
    ...initialBoard,
    rivalIntents
  };

  const now = Date.now();

  return {
    id: campaignId,
    name: campaignName,
    createdAt: now,
    updatedAt: now,
    stage: 1,
    roster,
    activeSquadIds,
    history: {
      victories: 0,
      defeats: 0,
      records: []
    },
    currentEncounter: undefined,
    currentSeed: seed,
    pyramidBoard,
    rivalCompanies,
    leaguePoints: 0,
    h2hLedger: createEmptyHeadToHeadLedger(),
    previousRankByCompanyId: undefined,
    conjunctionDecree: options?.conjunctionDecree ?? createDefaultConjunctionDecree(),
    conjunctionResult: undefined
  };
}
