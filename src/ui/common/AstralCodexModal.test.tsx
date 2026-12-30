// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import {
  AstralCodexModal,
  filterEntriesByCategory,
  getDefaultEntryId,
  resolveCrossLinkNavigation
} from './AstralCodexModal';
import { loadCodexEntries } from '../../data/loaders/codexLoader';
import { loadGuideEntries } from '../../data/loaders/guideLoader';

describe('AstralCodexModal', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders nothing when isOpen is false', () => {
    const { container } = render(
      <AstralCodexModal isOpen={false} onClose={vi.fn()} />
    );
    expect(container.innerHTML).toBe('');
  });

  it('defaults to the Field Guide shelf with Quick Start active, Reset Tips, and World Lore shelf toggle', () => {
    const { container } = render(
      <AstralCodexModal isOpen={true} onClose={vi.fn()} />
    );
    const html = container.innerHTML;

    expect(html).toContain('data-testid="astral-codex-overlay"');
    expect(html).toContain('Field Guide');
    expect(html).toContain('data-testid="codex-shelf-guide"');
    expect(html).toContain('data-testid="codex-shelf-lore"');
    expect(html).toContain('📖 Astral Codex');
    expect(html).toContain('data-testid="codex-reset-tips-btn"');
    expect(html).toContain('data-testid="codex-entry-btn-quick-start"');
    expect(html).toContain('data-testid="codex-entry-btn-squad-and-dais"');
    expect(html).toContain('data-testid="codex-entry-btn-living-pyramid-and-conjunction"');
    expect(html).toContain('data-testid="codex-entry-btn-combat-and-ap"');
    expect(html).toContain('data-testid="codex-entry-btn-positioning-and-tactics"');
    expect(html).toContain('data-testid="codex-entry-btn-xp-and-ascension"');
    expect(html).toContain('data-testid="codex-entry-btn-attributes-and-stats"');
    expect(html).toContain('Follow topics 1–7 in order');

    // Field Guide sidebar omits verbose summary subtext and renders attributed epigraph
    expect(html).not.toContain('codex-sidebar-item-cat');
    expect(html).toContain('Master Herald Alistair');

    // Quick Start active by default
    expect(html).toContain('The Round Loop');
    expect(html).toContain('data-testid="codex-related-chip-squad-and-dais"');
  });

  it('deep-links directly to a requested Field Guide article', () => {
    const guides = loadGuideEntries();
    expect(getDefaultEntryId(guides, 'combat-and-ap', 'all', 'guide')).toBe('combat-and-ap');
    expect(getDefaultEntryId(guides, 'attributes-and-stats', 'all', 'guide')).toBe('attributes-and-stats');

    const { container, rerender } = render(
      <AstralCodexModal
        isOpen={true}
        onClose={vi.fn()}
        initialShelf="guide"
        initialEntryId="combat-and-ap"
      />
    );
    const html = container.innerHTML;

    expect(html).toContain('The 3 AP Economy');
    expect(html).toContain('Move is a 1 AP action');
    expect(html).toContain('<code class="codex-inline-code font-mono">Esc</code>');
    expect(html).not.toContain('`Esc`');

    rerender(
      <AstralCodexModal
        isOpen={true}
        onClose={vi.fn()}
        initialShelf="guide"
        initialEntryId="xp-and-ascension"
      />
    );
    expect(container.innerHTML).toContain('<ol class="codex-list font-ui codex-list--ordered">');

    rerender(
      <AstralCodexModal
        isOpen={true}
        onClose={vi.fn()}
        initialShelf="guide"
        initialEntryId="attributes-and-stats"
      />
    );
    const statsHtml = container.innerHTML;
    expect(statsHtml).toContain('Attributes &amp; Combat Stats');
    expect(statsHtml).toContain('The Three Core Attributes');
    expect(statsHtml).toContain('What Each Combat Stat Does');
    expect(statsHtml).toContain('data-testid="codex-diagram"');
    expect(statsHtml).toContain('<ol class="codex-list font-ui codex-list--ordered">');
    expect(statsHtml).not.toContain('`');
  });

  it('renders World Lore shelf with World Overview default, category chips, and Related Entries', () => {
    const { container } = render(
      <AstralCodexModal isOpen={true} onClose={vi.fn()} initialShelf="lore" />
    );
    const html = container.innerHTML;

    expect(html).toContain('Astral Codex');
    expect(html).toContain('data-testid="codex-category-all"');
    expect(html).toContain('data-testid="codex-category-world"');
    expect(html).toContain('data-testid="codex-category-cosmology"');
    expect(html).toContain('data-testid="codex-category-factions"');
    expect(html).toContain('data-testid="codex-category-bestiary"');
    expect(html).toContain('Astral Tactics — World Overview: The Starlit Conjunction');
    expect(html).toContain('data-testid="codex-related-entries"');
    expect(html).toContain('data-testid="codex-related-chip-the-firmament"');
    expect(html).toContain('data-testid="codex-related-chip-the-nexus"');
  });

  it('renders epigraph, Triad ASCII diagram, inline cross-links, and omits duplicate See Also section in World Lore', () => {
    const { container } = render(
      <AstralCodexModal
        isOpen={true}
        onClose={vi.fn()}
        initialShelf="lore"
        initialEntryId="constellations"
      />
    );
    const html = container.innerHTML;

    expect(html).toContain('The Stellar Constellations');
    expect(html).toContain('data-testid="codex-epigraph"');
    expect(html).toContain('Master Astrologer Valen');
    expect(html).toContain('data-testid="codex-diagram"');
    expect(html).toContain('[The Crimson Star]');
    expect(html).toContain('[The Emerald Star]');
    expect(html).toContain('[The Violet Star]');
    expect(html).toContain('data-codex-target="the-firmament"');

    // Trailing ## See Also markdown heading is deduplicated in favor of Related Entries chips
    expect(html).not.toContain('>See Also<');
    expect(html).toContain('Related Entries');
    expect(html).toContain('data-testid="codex-related-chip-the-firmament"');
  });

  it('filters sidebar entries by category on the World Lore shelf and auto-selects first matching entry', () => {
    const entries = loadCodexEntries();
    const factionEntries = filterEntriesByCategory(entries, 'factions');
    expect(factionEntries.map((e) => e.id)).toEqual(['rival-companies', 'wayfarers']);
    expect(getDefaultEntryId(entries, 'world-overview', 'factions', 'lore')).toBe(
      'rival-companies'
    );

    const { container, getByTestId } = render(
      <AstralCodexModal
        isOpen={true}
        onClose={vi.fn()}
        initialShelf="lore"
      />
    );
    fireEvent.click(getByTestId('codex-category-factions'));
    const html = container.innerHTML;

    expect(html).toContain('data-testid="codex-entry-btn-rival-companies"');
    expect(html).toContain('data-testid="codex-entry-btn-wayfarers"');
    expect(html).not.toContain('data-testid="codex-entry-btn-the-firmament"');
    expect(html).toContain('Rival Companies &amp; Tournament Guilds');
  });

  it('resets category filter to all when navigating across categories via cross-link or related chip', () => {
    const entries = loadCodexEntries();
    const nexus = entries.find((e) => e.id === 'the-nexus')!;
    const wayfarers = entries.find((e) => e.id === 'wayfarers')!;

    expect(resolveCrossLinkNavigation(nexus, 'factions')).toEqual({
      nextCategory: 'all',
      nextEntryId: 'the-nexus'
    });

    expect(resolveCrossLinkNavigation(wayfarers, 'factions')).toEqual({
      nextCategory: 'factions',
      nextEntryId: 'wayfarers'
    });
  });
});
