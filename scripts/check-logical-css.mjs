#!/usr/bin/env node
/**
 * ADR-005: styles use logical properties, so `dir="rtl"` mirrors the layout without a
 * second stylesheet. This fails on physical left/right properties in .vue and .css files.
 * A deliberate exception carries the comment `logical-css-ok` on the same line.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOTS = ['apps/web/src', 'apps/admin/src', 'packages/ui/src', 'packages/ui/.storybook'];
const PHYSICAL = [
  [/\b(margin|padding|border)-(left|right)\b/, 'use margin/padding/border-inline-start|end'],
  [/(^|[\s;{])(left|right)\s*:/, 'use inset-inline-start|end (or inset-inline)'],
  [/\btext-align\s*:\s*(left|right)\b/, 'use text-align: start|end'],
  [/\bfloat\s*:\s*(left|right)\b/, 'use float: inline-start|inline-end'],
  [/\bborder-(top|bottom)-(left|right)-radius\b/, 'use border-start-start-radius etc.'],
];

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (/\.(vue|css)$/.test(entry.name)) yield path;
  }
}

/** Only CSS is checked: the <style> blocks of a .vue file, or a whole .css file. */
function cssLines(path) {
  const lines = readFileSync(path, 'utf8').split('\n');
  if (path.endsWith('.css')) return lines.map((text, i) => [i + 1, text]);
  const out = [];
  let inStyle = false;
  lines.forEach((text, i) => {
    if (/^<style\b/.test(text)) inStyle = true;
    else if (/^<\/style>/.test(text)) inStyle = false;
    else if (inStyle) out.push([i + 1, text]);
  });
  return out;
}

const problems = [];
for (const root of ROOTS) {
  for (const path of files(root)) {
    for (const [line, text] of cssLines(path)) {
      if (text.includes('logical-css-ok')) continue;
      for (const [pattern, hint] of PHYSICAL) {
        if (pattern.test(text))
          problems.push(`${relative('.', path)}:${line}  ${text.trim()}  → ${hint}`);
      }
    }
  }
}

if (problems.length > 0) {
  console.error(
    `Physical CSS properties break right-to-left layouts (ADR-005):\n${problems.join('\n')}`,
  );
  process.exit(1);
}
console.log('Logical CSS: OK');
