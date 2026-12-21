export const STORAGE_KEY_DISMISSED_HINTS = 'astral_tactics_dismissed_hints_v1';
export const ONBOARDING_HINTS_UPDATED_EVENT = 'astral-onboarding-hints-updated';

export const ONBOARDING_HINT_IDS = [
  'nexus-intro',
  'pyramid-intro',
  'combat-ap-move',
  'harvest-xp',
  'hero-stats'
] as const;

export type OnboardingHintId = (typeof ONBOARDING_HINT_IDS)[number];

const VALID_HINT_ID_SET: ReadonlySet<string> = new Set(ONBOARDING_HINT_IDS);

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function notifyHintsUpdated(): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new Event(ONBOARDING_HINTS_UPDATED_EVENT));
    }
  } catch {
    // Ignore dispatch errors in restricted environments
  }
}

export function readDismissedHints(): OnboardingHintId[] {
  const storage = getSafeLocalStorage();
  if (!storage) return [];

  try {
    const raw = storage.getItem(STORAGE_KEY_DISMISSED_HINTS);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique: OnboardingHintId[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && VALID_HINT_ID_SET.has(item)) {
        const hintId = item as OnboardingHintId;
        if (!unique.includes(hintId)) {
          unique.push(hintId);
        }
      }
    }
    return unique;
  } catch {
    return [];
  }
}

export function isHintDismissed(hintId: OnboardingHintId): boolean {
  return readDismissedHints().includes(hintId);
}

export function dismissHint(hintId: OnboardingHintId): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;

  const existing = readDismissedHints();
  if (existing.includes(hintId)) return;

  try {
    storage.setItem(STORAGE_KEY_DISMISSED_HINTS, JSON.stringify([...existing, hintId]));
    notifyHintsUpdated();
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function resetAllHints(): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;

  try {
    storage.removeItem(STORAGE_KEY_DISMISSED_HINTS);
    notifyHintsUpdated();
  } catch {
    // Ignore storage errors
  }
}
