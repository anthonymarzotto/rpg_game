import { NOVICE_CLASS_ID } from '../../core/units/loadout';
import { CLASSES_BY_ID } from '../../data/classes';

/**
 * Returns the canonical player-facing display name for a class ID,
 * falling back cleanly to 'Novice' or Title Case if unrecognized.
 */
export function getClassDisplayName(classId?: string | null): string {
  if (!classId) return 'Novice';
  const normalized = classId.trim().toLowerCase();
  if (!normalized || normalized === NOVICE_CLASS_ID) return 'Novice';
  const classDef = CLASSES_BY_ID[normalized];
  if (classDef) return classDef.name;
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}
