import { Unit, Faction, UnitGender } from '../types/unit';
import { createRecruit } from '../units/unitFactory';
import {
  generateWayfarerBackground,
  GenerateWayfarerBackgroundOptions
} from './wishes';
import { generateProceduralRecruitName } from '../../data/names';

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
