import { describe, it, expect } from 'vitest';
import { resolveCodexLink } from './codexLoader';
import { loadGuideEntries, loadGuideEntriesFromMap } from './guideLoader';
import { CodexInlineToken } from '../../core/lore/types';

describe('guideLoader', () => {
  it('loads all 7 journey-ordered Field Guide articles in exact order', () => {
    const entries = loadGuideEntries();
    expect(entries).toHaveLength(7);
    expect(entries.map((e) => e.id)).toEqual([
      'quick-start',
      'squad-and-dais',
      'living-pyramid-and-conjunction',
      'combat-and-ap',
      'positioning-and-tactics',
      'xp-and-ascension',
      'attributes-and-stats'
    ]);
    expect(entries.map((e) => e.order)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('resolves every related_entries reference and inline link across all 7 guide files', () => {
    const entries = loadGuideEntries();

    for (const entry of entries) {
      for (const relId of entry.relatedEntries) {
        const resolved = resolveCodexLink(relId, entries);
        expect(resolved, `Unresolved related_entry "${relId}" in ${entry.id}`).not.toBeNull();
      }

      const inspectTokens = (tokens: readonly CodexInlineToken[]) => {
        for (const token of tokens) {
          if (token.type === 'link') {
            const resolved = resolveCodexLink(token.target, entries);
            expect(
              resolved,
              `Unresolved inline link "${token.target}" in ${entry.id}`
            ).not.toBeNull();
          }
        }
      };

      for (const block of entry.blocks) {
        if (block.type === 'paragraph') {
          inspectTokens(block.tokens);
        } else if (block.type === 'list') {
          for (const item of block.items) {
            inspectTokens(item.tokens);
            if (item.children) {
              for (const child of item.children) {
                inspectTokens(child.tokens);
              }
            }
          }
        }
      }
    }
  });

  it('sorts by numeric order ascending and falls back to title when order is omitted', () => {
    const entries = loadGuideEntriesFromMap({
      '../../../docs/guide/z_second.md': `---
id: z-second
title: "Zebra Guide"
category: guide
order: 2
---
Body`,
      '../../../docs/guide/a_first.md': `---
id: a-first
title: "Alpha Guide"
category: guide
order: 1
---
Body`,
      '../../../docs/guide/unordered_b.md': `---
id: unordered-b
title: "Beta Unordered"
category: guide
---
Body`,
      '../../../docs/guide/unordered_a.md': `---
id: unordered-a
title: "Alpha Unordered"
category: guide
---
Body`
    });

    expect(entries.map((e) => e.id)).toEqual([
      'a-first',
      'z-second',
      'unordered-a',
      'unordered-b'
    ]);
  });
});
