#!/usr/bin/env node
/**
 * REGULATION rule 5: a check is never weakened silently.
 *
 * Counts escape hatches (skipped or focused tests, disabled lint, suppressed types,
 * CSS exceptions, switched-off budgets) per file and compares with the reviewed baseline
 * in escape-hatches.json. Any new one fails `pnpm lint` until a human accepts it with
 * `node scripts/check-escape-hatches.mjs --update` (a guarded one-way door for agents).
 * Fewer is always fine: the baseline then tightens on the next update.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const BASELINE = 'escape-hatches.json';
const ROOTS = ['apps', 'packages', 'e2e', 'scripts'];
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'generated',
  'storybook-static',
  'test-results',
  'playwright-report',
  'coverage',
]);
const SELF = 'scripts/check-escape-hatches.mjs';

const HATCHES = {
  'skipped or focused test': /\b(it|test|describe)\.(skip|only|todo|fixme)\b|\bx(it|describe)\(/g,
  'disabled lint rule': /eslint-disable/g,
  'suppressed type error': /@ts-(ignore|expect-error|nocheck)/g,
  'CSS direction exception': /logical-css-ok/g,
  'switched-off budget': /PERF_BUDGETS\s*[=:]\s*['"]?off/g,
};

function* sources(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* sources(path);
    else if (/\.(ts|tsx|vue|js|mjs|cjs|css)$/.test(entry.name)) yield path;
  }
}

function count() {
  const found = {};
  for (const root of ROOTS) {
    for (const path of sources(root)) {
      const file = relative('.', path);
      if (file === SELF) continue;
      const text = readFileSync(path, 'utf8');
      for (const [kind, pattern] of Object.entries(HATCHES)) {
        const n = text.match(pattern)?.length ?? 0;
        if (n > 0) (found[kind] ??= {})[file] = n;
      }
    }
  }
  return found;
}

const current = count();

if (process.argv.includes('--update')) {
  writeFileSync(BASELINE, `${JSON.stringify(current, null, 2)}\n`);
  console.log(`Escape-hatch baseline written to ${BASELINE}. Commit it with a reason.`);
  process.exit(0);
}

let baseline = {};
try {
  baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
} catch {
  console.error(
    `${BASELINE} is missing: run with --update once, as a human, to accept the current state.`,
  );
  process.exit(1);
}

const added = [];
for (const [kind, files] of Object.entries(current)) {
  for (const [file, n] of Object.entries(files)) {
    const allowed = baseline[kind]?.[file] ?? 0;
    if (n > allowed) added.push(`${file}: ${n - allowed} new ${kind}`);
  }
}

if (added.length > 0) {
  console.error(
    `New escape hatches (REGULATION rule 5):\n  ${added.join('\n  ')}\n` +
      'Fix the cause instead. If a human agrees it is right, they accept it with --update.',
  );
  process.exit(1);
}
console.log('Escape hatches: none added');
