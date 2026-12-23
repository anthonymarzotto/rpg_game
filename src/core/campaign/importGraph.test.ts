import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const CAMPAIGN_DIR = path.resolve(__dirname);
const CORE_DIR = path.resolve(__dirname, '..');

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (
      entry.isFile() &&
      entry.name.endsWith('.ts') &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.d.ts')
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Extracts runtime (non-`import type`) relative import specifiers from a TS module.
 */
function parseRuntimeRelativeImports(filePath: string): string[] {
  const source = fs.readFileSync(filePath, 'utf8');
  const imports: string[] = [];
  // Strip block comments and line comments to avoid false positives in JSDoc
  const stripped = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  const importExportRe =
    /\b(?:import|export)\s+(?!type\b)(?:[^;'"]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;
  let match: RegExpExecArray | null;
  while ((match = importExportRe.exec(stripped)) !== null) {
    imports.push(match[1]);
  }
  return imports;
}

function resolveLocalModule(fromFile: string, specifier: string): string | null {
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function findCycles(files: readonly string[]): string[][] {
  const fileSet = new Set(files);
  const adjacency = new Map<string, string[]>();
  for (const file of files) {
    const targets: string[] = [];
    for (const spec of parseRuntimeRelativeImports(file)) {
      const resolved = resolveLocalModule(file, spec);
      if (resolved && fileSet.has(resolved)) {
        targets.push(resolved);
      }
    }
    adjacency.set(file, targets);
  }

  const visited = new Set<string>();
  const inStack = new Set<string>();
  const stack: string[] = [];
  const cycles: string[][] = [];

  function dfs(node: string): void {
    visited.add(node);
    inStack.add(node);
    stack.push(node);

    for (const next of adjacency.get(node) ?? []) {
      if (!visited.has(next)) {
        dfs(next);
      } else if (inStack.has(next)) {
        const startIdx = stack.indexOf(next);
        cycles.push(
          [...stack.slice(startIdx), next].map((p) => path.relative(CAMPAIGN_DIR, p))
        );
      }
    }

    stack.pop();
    inStack.delete(node);
  }

  for (const file of files) {
    if (!visited.has(file)) dfs(file);
  }
  return cycles;
}

describe('Core architectural boundaries', () => {
  it('has zero runtime circular dependencies in src/core/campaign/', () => {
    const files = collectTsFiles(CAMPAIGN_DIR);
    const cycles = findCycles(files);
    expect(cycles).toEqual([]);
  });

  it('has zero browser DOM, Vite import.meta.glob, or UI imports in src/core/', () => {
    const files = collectTsFiles(CORE_DIR);
    const violations: string[] = [];

    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      const stripped = source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      const rel = path.relative(CORE_DIR, file);

      if (/\b(window|document)\b/.test(stripped)) {
        violations.push(`${rel}: references window/document`);
      }
      if (/import\.meta\.glob/.test(stripped)) {
        violations.push(`${rel}: references import.meta.glob`);
      }
      if (/from\s+['"][^'"]*\/ui\//.test(stripped) || /from\s+['"]react['"]/.test(stripped)) {
        violations.push(`${rel}: imports React or src/ui/`);
      }
    }

    expect(violations).toEqual([]);
  });
});
