/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MessageTree } from './create';

/**
 * Catalog checks for tests (ADR-005). The types already make every translation complete;
 * these catch what types cannot: a key used in code but missing from the catalog, and a
 * plural message translated with the wrong number of forms.
 */

export function flatten(tree: MessageTree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.set(path, value);
    else for (const [k, v] of flatten(value, path)) out.set(k, v);
  }
  return out;
}

const KEY_PATTERNS = [
  /\b(?:t|plural)\(\s*'([a-z][\w.]*)'/g,
  /keypath="([a-z][\w.]*)"/g,
  /\bkey:\s*'([a-z][\w.]*)'/g,
];

function* sourceFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(path);
    else if (/\.(ts|vue)$/.test(entry.name) && !/\.(test|stories)\.ts$/.test(entry.name)) {
      yield path;
    }
  }
}

/** Literal message keys used in `t('…')`, `plural('…')`, `keypath="…"` and `{ key: '…' }`. */
export function usedKeys(dirs: string[]): Map<string, string> {
  const keys = new Map<string, string>();
  for (const dir of dirs) {
    for (const file of sourceFiles(dir)) {
      const text = readFileSync(file, 'utf8');
      for (const pattern of KEY_PATTERNS) {
        for (const match of text.matchAll(pattern)) keys.set(match[1]!, file);
      }
    }
  }
  return keys;
}

/** Keys used in code that the catalog does not define. */
export function missingKeys(catalog: MessageTree, dirs: string[]): string[] {
  const defined = flatten(catalog);
  return [...usedKeys(dirs)]
    .filter(([key]) => !defined.has(key))
    .map(([key, file]) => `${key} (${file})`);
}

/**
 * Plural messages (`a | b` in English) whose translation does not have one form per plural
 * category of its language, e.g. Arabic needs 6.
 */
export function pluralFormIssues(
  en: MessageTree,
  translated: MessageTree,
  locale: string,
): string[] {
  const forms = new Intl.PluralRules(locale).resolvedOptions().pluralCategories.length;
  const target = flatten(translated);
  return [...flatten(en)]
    .filter(([, text]) => text.includes(' | '))
    .filter(([key]) => (target.get(key)?.split(' | ').length ?? 0) !== forms)
    .map(([key]) => `${key}: expected ${forms} forms`);
}
