import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  STORAGE_KEY_DISMISSED_HINTS,
  ONBOARDING_HINTS_UPDATED_EVENT,
  readDismissedHints,
  isHintDismissed,
  dismissHint,
  resetAllHints
} from './onboardingHints';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    }
  };
}

describe('onboardingHints', () => {
  const originalLocalStorage = globalThis.localStorage;
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', {
      localStorage: storage,
      dispatchEvent: vi.fn()
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalLocalStorage === undefined) {
      // keep clean node state
    }
    if (originalWindow === undefined) {
      // keep clean node state
    }
  });

  it('starts with no dismissed hints and persists dismissals cleanly', () => {
    expect(readDismissedHints()).toEqual([]);
    expect(isHintDismissed('nexus-intro')).toBe(false);

    dismissHint('nexus-intro');
    expect(isHintDismissed('nexus-intro')).toBe(true);
    expect(isHintDismissed('combat-ap-move')).toBe(false);
    expect(readDismissedHints()).toEqual(['nexus-intro']);

    // Deduplicates repeated dismissals
    dismissHint('nexus-intro');
    dismissHint('combat-ap-move');
    expect(readDismissedHints()).toEqual(['nexus-intro', 'combat-ap-move']);
  });

  it('clears all dismissed hints on resetAllHints and dispatches update event', () => {
    dismissHint('pyramid-intro');
    dismissHint('harvest-xp');
    dismissHint('hero-stats');
    expect(readDismissedHints()).toEqual(['pyramid-intro', 'harvest-xp', 'hero-stats']);
    expect(isHintDismissed('hero-stats')).toBe(true);

    resetAllHints();
    expect(readDismissedHints()).toEqual([]);
    expect(isHintDismissed('pyramid-intro')).toBe(false);
    expect(isHintDismissed('hero-stats')).toBe(false);

    const dispatchMock = window.dispatchEvent as unknown as ReturnType<typeof vi.fn>;
    expect(dispatchMock).toHaveBeenCalledTimes(4);
    expect(dispatchMock.mock.calls[0][0].type).toBe(ONBOARDING_HINTS_UPDATED_EVENT);
  });

  it('ignores malformed or unknown entries in localStorage safely', () => {
    localStorage.setItem(STORAGE_KEY_DISMISSED_HINTS, 'not-valid-json');
    expect(readDismissedHints()).toEqual([]);

    localStorage.setItem(
      STORAGE_KEY_DISMISSED_HINTS,
      JSON.stringify(['nexus-intro', 'unknown-id', 42, 'nexus-intro'])
    );
    expect(readDismissedHints()).toEqual(['nexus-intro']);
  });

  it('falls back safely when localStorage is unavailable or throws', () => {
    vi.unstubAllGlobals();
    expect(readDismissedHints()).toEqual([]);
    expect(isHintDismissed('nexus-intro')).toBe(false);
    expect(() => dismissHint('nexus-intro')).not.toThrow();
    expect(() => resetAllHints()).not.toThrow();

    const throwingStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      }
    };
    vi.stubGlobal('localStorage', throwingStorage);
    vi.stubGlobal('window', { localStorage: throwingStorage });

    expect(readDismissedHints()).toEqual([]);
    expect(() => dismissHint('nexus-intro')).not.toThrow();
    expect(() => resetAllHints()).not.toThrow();
  });
});
