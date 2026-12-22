import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatCategoryLabel,
  getCodexCategories,
  loadCodexEntries,
  resolveCodexLink
} from '../../core/lore/codexLoader';
import { loadGuideEntries } from '../../core/lore/guideLoader';
import {
  CodexBlock,
  CodexCategory,
  CodexEntry,
  CodexInlineToken
} from '../../core/lore/types';
import { resetAllHints } from '../../core/storage/onboardingHints';
import './AstralCodexModal.css';

export type CodexCategoryFilter = 'all' | CodexCategory;
export type CodexShelf = 'guide' | 'lore';

export interface AstralCodexModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly initialShelf?: CodexShelf;
  readonly entries?: readonly CodexEntry[];
  readonly guideEntries?: readonly CodexEntry[];
  readonly initialEntryId?: string;
  readonly initialCategory?: CodexCategoryFilter;
  readonly onResetTips?: () => void;
}

export function filterEntriesByCategory(
  entries: readonly CodexEntry[],
  category: CodexCategoryFilter
): CodexEntry[] {
  if (category === 'all') return [...entries];
  return entries.filter((entry) => entry.category === category);
}

export function getDefaultEntryId(
  entries: readonly CodexEntry[],
  initialEntryId?: string,
  category: CodexCategoryFilter = 'all',
  shelf: CodexShelf = 'lore'
): string | null {
  const pool = shelf === 'lore' ? filterEntriesByCategory(entries, category) : [...entries];
  if (pool.length === 0) return null;

  if (initialEntryId && pool.some((e) => e.id === initialEntryId)) {
    return initialEntryId;
  }

  if (shelf === 'guide') {
    const quickStart = pool.find((e) => e.id === 'quick-start');
    return quickStart ? quickStart.id : pool[0].id;
  }

  const overview = pool.find((e) => e.id === 'world-overview');
  return overview ? overview.id : pool[0].id;
}

export function resolveCrossLinkNavigation(
  targetEntry: CodexEntry,
  currentCategory: CodexCategoryFilter
): { nextCategory: CodexCategoryFilter; nextEntryId: string } {
  const nextCategory =
    currentCategory !== 'all' && targetEntry.category !== currentCategory
      ? 'all'
      : currentCategory;
  return { nextCategory, nextEntryId: targetEntry.id };
}

export function AstralCodexModal({
  isOpen,
  onClose,
  initialShelf = 'guide',
  entries,
  guideEntries,
  initialEntryId,
  initialCategory = 'all',
  onResetTips
}: AstralCodexModalProps) {
  const allLoreEntries = useMemo(() => entries ?? loadCodexEntries(), [entries]);
  const allGuideEntries = useMemo(() => guideEntries ?? loadGuideEntries(), [guideEntries]);
  const loreCategories = useMemo(() => getCodexCategories(allLoreEntries), [allLoreEntries]);

  const [activeShelf, setActiveShelf] = useState<CodexShelf>(initialShelf);
  const [activeCategory, setActiveCategory] = useState<CodexCategoryFilter>(initialCategory);
  const [activeEntryId, setActiveEntryId] = useState<string | null>(() => {
    const initialPool = initialShelf === 'guide' ? allGuideEntries : allLoreEntries;
    return getDefaultEntryId(initialPool, initialEntryId, initialCategory, initialShelf);
  });
  const [tipsResetFeedback, setTipsResetFeedback] = useState(false);

  const readerRef = useRef<HTMLDivElement | null>(null);

  const scrollReaderToTop = useCallback(() => {
    if (readerRef.current) {
      readerRef.current.scrollTop = 0;
    }
  }, []);

  // Reset view when modal opens or target props change
  useEffect(() => {
    if (!isOpen) return;
    const pool = initialShelf === 'guide' ? allGuideEntries : allLoreEntries;
    setActiveShelf(initialShelf);
    setActiveCategory(initialShelf === 'lore' ? initialCategory : 'all');
    setActiveEntryId(getDefaultEntryId(pool, initialEntryId, initialCategory, initialShelf));
    setTipsResetFeedback(false);
    scrollReaderToTop();
  }, [
    isOpen,
    initialShelf,
    allGuideEntries,
    allLoreEntries,
    initialEntryId,
    initialCategory,
    scrollReaderToTop
  ]);

  // Dismiss on Escape key in capture phase so underlying modals/arena stay unaffected
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  const activeShelfEntries = activeShelf === 'guide' ? allGuideEntries : allLoreEntries;

  const filteredEntries = useMemo(
    () =>
      activeShelf === 'lore'
        ? filterEntriesByCategory(activeShelfEntries, activeCategory)
        : [...activeShelfEntries],
    [activeShelf, activeShelfEntries, activeCategory]
  );

  const activeEntry = useMemo(() => {
    if (activeEntryId) {
      const exact = filteredEntries.find((e) => e.id === activeEntryId);
      if (exact) return exact;
      const fromShelf = activeShelfEntries.find((e) => e.id === activeEntryId);
      if (fromShelf && (activeShelf === 'guide' || activeCategory === 'all')) return fromShelf;
    }
    return filteredEntries[0] ?? null;
  }, [activeEntryId, filteredEntries, activeShelfEntries, activeShelf, activeCategory]);

  const relatedEntries = useMemo(() => {
    if (!activeEntry) return [];
    const seen = new Set<string>([activeEntry.id]);
    const resolved: CodexEntry[] = [];
    for (const relTarget of activeEntry.relatedEntries) {
      const target = resolveCodexLink(relTarget, activeShelfEntries);
      if (target && !seen.has(target.id)) {
        seen.add(target.id);
        resolved.push(target);
      }
    }
    return resolved;
  }, [activeEntry, activeShelfEntries]);

  const handleSelectShelf = useCallback(
    (shelf: CodexShelf) => {
      if (shelf === activeShelf) return;
      const nextPool = shelf === 'guide' ? allGuideEntries : allLoreEntries;
      setActiveShelf(shelf);
      setActiveCategory('all');
      setActiveEntryId(getDefaultEntryId(nextPool, undefined, 'all', shelf));
      scrollReaderToTop();
    },
    [activeShelf, allGuideEntries, allLoreEntries, scrollReaderToTop]
  );

  const handleSelectCategory = useCallback(
    (category: CodexCategoryFilter) => {
      setActiveCategory(category);
      const nextFiltered = filterEntriesByCategory(allLoreEntries, category);
      if (
        nextFiltered.length > 0 &&
        (!activeEntryId || !nextFiltered.some((e) => e.id === activeEntryId))
      ) {
        setActiveEntryId(nextFiltered[0].id);
        scrollReaderToTop();
      }
    },
    [allLoreEntries, activeEntryId, scrollReaderToTop]
  );

  const handleSelectEntry = useCallback(
    (entryId: string) => {
      setActiveEntryId(entryId);
      scrollReaderToTop();
    },
    [scrollReaderToTop]
  );

  const handleNavigateToEntry = useCallback(
    (targetEntry: CodexEntry) => {
      if (activeShelf === 'lore') {
        const { nextCategory, nextEntryId } = resolveCrossLinkNavigation(
          targetEntry,
          activeCategory
        );
        setActiveCategory(nextCategory);
        setActiveEntryId(nextEntryId);
      } else {
        setActiveEntryId(targetEntry.id);
      }
      scrollReaderToTop();
    },
    [activeShelf, activeCategory, scrollReaderToTop]
  );

  const handleResetTips = useCallback(() => {
    resetAllHints();
    onResetTips?.();
    setTipsResetFeedback(true);
  }, [onResetTips]);

  const renderInlineTokens = useCallback(
    (tokens: readonly CodexInlineToken[]) =>
      tokens.map((token, idx) => {
        if (token.type === 'bold') {
          return (
            <strong key={idx} className="codex-strong">
              {token.text}
            </strong>
          );
        }
        if (token.type === 'italic') {
          return (
            <em key={idx} className="codex-em">
              {token.text}
            </em>
          );
        }
        if (token.type === 'code') {
          return (
            <code key={idx} className="codex-inline-code font-mono">
              {token.text}
            </code>
          );
        }
        if (token.type === 'link') {
          const targetEntry = resolveCodexLink(token.target, activeShelfEntries);
          if (targetEntry) {
            return (
              <button
                key={idx}
                type="button"
                className="codex-inline-link font-ui"
                onClick={() => handleNavigateToEntry(targetEntry)}
                data-codex-target={targetEntry.id}
              >
                {token.label}
              </button>
            );
          }
          return (
            <span key={idx} className="codex-unresolved-link">
              {token.label}
            </span>
          );
        }
        return <span key={idx}>{token.text}</span>;
      }),
    [activeShelfEntries, handleNavigateToEntry]
  );

  const renderBlock = useCallback(
    (block: CodexBlock, idx: number) => {
      switch (block.type) {
        case 'epigraph':
          return (
            <blockquote key={idx} className="codex-epigraph" data-testid="codex-epigraph">
              <p className="codex-epigraph-quote">{block.quote}</p>
              {block.attribution && (
                <footer className="codex-epigraph-attribution font-ui">
                  — {block.attribution}
                </footer>
              )}
            </blockquote>
          );
        case 'heading':
          return block.level === 2 ? (
            <h3 key={idx} className="codex-heading-h2 font-display">
              {block.text}
            </h3>
          ) : (
            <h4 key={idx} className="codex-heading-h3 font-ui">
              {block.text}
            </h4>
          );
        case 'paragraph':
          return (
            <p key={idx} className="codex-paragraph font-ui">
              {renderInlineTokens(block.tokens)}
            </p>
          );
        case 'list': {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={idx}
              className={`codex-list font-ui ${block.ordered ? 'codex-list--ordered' : ''}`.trim()}
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="codex-list-item">
                  <span>{renderInlineTokens(item.tokens)}</span>
                  {item.children && item.children.length > 0 && (
                    <ul className="codex-sublist">
                      {item.children.map((child, childIdx) => (
                        <li key={childIdx} className="codex-sublist-item">
                          {renderInlineTokens(child.tokens)}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ListTag>
          );
        }
        case 'code':
          return (
            <pre key={idx} className="codex-diagram font-mono" data-testid="codex-diagram">
              <code>{block.content}</code>
            </pre>
          );
        case 'divider':
          return <hr key={idx} className="codex-divider" />;
      }
    },
    [renderInlineTokens]
  );

  if (!isOpen) return null;

  const isGuideShelf = activeShelf === 'guide';

  return (
    <div
      className="codex-modal-overlay"
      onClick={onClose}
      data-testid="astral-codex-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={isGuideShelf ? 'Field Guide' : 'Astral Codex'}
    >
      <div
        className="codex-modal-panel"
        onClick={(e) => e.stopPropagation()}
        data-testid="astral-codex-panel"
      >
        <header className="codex-modal-header">
          <div className="codex-header-title-group">
            <span className="codex-header-emblem" aria-hidden="true">
              {isGuideShelf ? '🧭' : '📖'}
            </span>
            <div className="codex-header-text">
              <h2 className="codex-modal-title font-display">
                {isGuideShelf ? 'Field Guide' : 'Astral Codex'}
              </h2>
              <span className="codex-modal-subtitle font-mono">
                {isGuideShelf
                  ? 'Wayfarer Rules & Tactical Reference'
                  : 'Lore & Chronicles of The Firmament'}
              </span>
            </div>
          </div>

          <div className="codex-header-controls">
            <div
              className="codex-shelf-toggle"
              role="tablist"
              aria-label="Codex shelves"
              data-testid="codex-shelf-toggle"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isGuideShelf}
                className={`codex-shelf-btn font-ui ${isGuideShelf ? 'active' : ''}`}
                onClick={() => handleSelectShelf('guide')}
                data-testid="codex-shelf-guide"
              >
                🧭 Field Guide
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isGuideShelf}
                className={`codex-shelf-btn font-ui ${!isGuideShelf ? 'active' : ''}`}
                onClick={() => handleSelectShelf('lore')}
                data-testid="codex-shelf-lore"
              >
                📖 Astral Codex
              </button>
            </div>

            <button
              type="button"
              className="codex-close-btn font-ui"
              onClick={onClose}
              aria-label="Close Field Guide"
              data-testid="codex-close-btn"
            >
              ✖
            </button>
          </div>
        </header>

        {isGuideShelf ? (
          <div className="codex-guide-subbar" data-testid="codex-guide-subbar">
            <span className="codex-guide-subbar-note font-ui">
              Follow topics 1–{allGuideEntries.length} in order for a complete Round 1 walkthrough, or jump straight to any system.
            </span>
            <button
              type="button"
              className={`codex-reset-tips-btn font-ui ${tipsResetFeedback ? 'is-reset' : ''}`}
              onClick={handleResetTips}
              data-testid="codex-reset-tips-btn"
            >
              {tipsResetFeedback ? '✓ Tips Reset' : '↺ Reset Tips'}
            </button>
          </div>
        ) : (
          <nav className="codex-category-bar" aria-label="Lore categories">
            <button
              type="button"
              className={`codex-category-chip font-ui ${activeCategory === 'all' ? 'active' : ''}`}
              onClick={() => handleSelectCategory('all')}
              aria-pressed={activeCategory === 'all'}
              data-testid="codex-category-all"
            >
              All
            </button>
            {loreCategories.map((category) => (
              <button
                key={category}
                type="button"
                className={`codex-category-chip font-ui ${activeCategory === category ? 'active' : ''}`}
                onClick={() => handleSelectCategory(category)}
                aria-pressed={activeCategory === category}
                data-testid={`codex-category-${category}`}
              >
                {formatCategoryLabel(category)}
              </button>
            ))}
          </nav>
        )}

        <div className="codex-modal-body">
          <aside
            className="codex-sidebar"
            aria-label={isGuideShelf ? 'Field Guide topics' : 'Codex entries'}
            data-testid="codex-sidebar"
          >
            {filteredEntries.map((entry) => {
              const isSelected = activeEntry?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`codex-sidebar-item font-ui ${isSelected ? 'active' : ''}`}
                  onClick={() => handleSelectEntry(entry.id)}
                  aria-current={isSelected ? 'page' : undefined}
                  data-testid={`codex-entry-btn-${entry.id}`}
                >
                  <span className="codex-sidebar-item-title">
                    {isGuideShelf && entry.order !== undefined ? (
                      <span className="codex-guide-order-badge font-mono">{entry.order}</span>
                    ) : null}
                    <span>{entry.title}</span>
                  </span>
                  {!isGuideShelf && (
                    <span className="codex-sidebar-item-cat font-mono">
                      {formatCategoryLabel(entry.category)}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          <article className="codex-reader" ref={readerRef} data-testid="codex-reader">
            {activeEntry ? (
              <>
                <header className="codex-article-header">
                  <span className="codex-article-category font-mono">
                    {isGuideShelf
                      ? `Field Guide${activeEntry.order !== undefined ? ` · Part ${activeEntry.order}` : ''}`
                      : formatCategoryLabel(activeEntry.category)}
                  </span>
                  <h2
                    className="codex-article-title font-display"
                    data-testid="codex-article-title"
                  >
                    {activeEntry.title}
                  </h2>
                </header>

                <div className="codex-article-blocks">
                  {activeEntry.blocks.map((block, idx) => renderBlock(block, idx))}
                </div>

                {relatedEntries.length > 0 && (
                  <section
                    className="codex-related-section"
                    aria-label="Related Entries"
                    data-testid="codex-related-entries"
                  >
                    <h3 className="codex-related-title font-mono">
                      {isGuideShelf ? 'Related Topics' : 'Related Entries'}
                    </h3>
                    <div className="codex-related-chips">
                      {relatedEntries.map((related) => (
                        <button
                          key={related.id}
                          type="button"
                          className="codex-related-chip font-ui"
                          onClick={() => handleNavigateToEntry(related)}
                          data-testid={`codex-related-chip-${related.id}`}
                        >
                          <span className="codex-related-chip-icon" aria-hidden="true">
                            ✦
                          </span>
                          <span>{related.title}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              <p className="codex-empty-message font-ui">
                {isGuideShelf ? 'No field guide topics available.' : 'No lore entries available.'}
              </p>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
