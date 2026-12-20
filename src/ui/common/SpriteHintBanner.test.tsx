import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SpriteHintBanner } from './SpriteHintBanner';
import { dismissHint, resetAllHints } from '../../core/storage/onboardingHints';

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

describe('SpriteHintBanner', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', {
      localStorage: storage,
      dispatchEvent: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the Cosmic Sprite hint banner with message, Read Guide action, and dismiss button when undismissed', () => {
    const html = renderToStaticMarkup(
      <SpriteHintBanner
        hintId="combat-ap-move"
        message="Each Wayfarer has 3 AP per turn. Click Move (1 AP) or pick an Ability."
        guideEntryId="combat-and-ap"
        onOpenGuide={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="sprite-hint-combat-ap-move"');
    expect(html).toContain('data-testid="sprite-hint-icon-combat-ap-move"');
    expect(html).toContain('Each Wayfarer has 3 AP per turn.');
    expect(html).toContain('data-testid="sprite-hint-guide-combat-ap-move"');
    expect(html).toContain('Read Guide');
    expect(html).toContain('data-testid="sprite-hint-dismiss-combat-ap-move"');
  });

  it('renders nothing once dismissed and reappears after resetAllHints', () => {
    dismissHint('nexus-intro');
    const dismissedHtml = renderToStaticMarkup(
      <SpriteHintBanner
        hintId="nexus-intro"
        message="Welcome to The Nexus!"
        guideEntryId="quick-start"
        onOpenGuide={vi.fn()}
      />
    );
    expect(dismissedHtml).toBe('');

    resetAllHints();
    const restoredHtml = renderToStaticMarkup(
      <SpriteHintBanner
        hintId="nexus-intro"
        message="Welcome to The Nexus!"
        guideEntryId="quick-start"
        onOpenGuide={vi.fn()}
      />
    );
    expect(restoredHtml).toContain('data-testid="sprite-hint-nexus-intro"');
  });
});
