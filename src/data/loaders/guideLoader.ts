import { parseCodexDocument } from '../../core/lore/codexParser';
import { isExcludedLorePath } from './codexLoader';
import { CodexEntry } from '../../core/lore/types';

const rawGuideModules = import.meta.glob('../../../docs/guide/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>;

export function sortGuideEntries(entries: readonly CodexEntry[]): CodexEntry[] {
  return [...entries].sort((a, b) => {
    const orderA = a.order ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.order ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return a.title.localeCompare(b.title);
  });
}

export function loadGuideEntriesFromMap(
  modules: Readonly<Record<string, string>>
): CodexEntry[] {
  const parsed: CodexEntry[] = [];

  for (const [sourcePath, rawMarkdown] of Object.entries(modules)) {
    if (isExcludedLorePath(sourcePath)) continue;
    const entry = parseCodexDocument(rawMarkdown, sourcePath);
    if (!entry) continue;
    if (entry.unlockCondition !== 'default') continue;
    parsed.push(entry);
  }

  return sortGuideEntries(parsed);
}

let cachedGuideEntries: readonly CodexEntry[] | null = null;

export function loadGuideEntries(): readonly CodexEntry[] {
  if (!cachedGuideEntries) {
    cachedGuideEntries = loadGuideEntriesFromMap(rawGuideModules);
  }
  return cachedGuideEntries;
}
