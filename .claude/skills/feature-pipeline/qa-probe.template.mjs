// User-tester fallback when no browser tools are available (docs/agents/REGULATION.md, rule 2).
// Copy to .runs/<run-id>/qa.mjs, write the scenario in `run`, then: node .runs/<run-id>/qa.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../e2e/package.json', import.meta.url));
const { chromium } = require('@playwright/test');

const RUN_DIR = new URL('.', import.meta.url).pathname;
/** Dev servers (FEATURE_MAP.md). */
export const WEB = 'http://localhost:5173';
export const ADMIN = 'http://localhost:5174';
const log = { console: [], pageErrors: [], failedRequests: [], steps: [] };

/** Watches what a person would not see but a tester must: console, crashes, failed calls. */
function watch(page, name) {
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()))
      log.console.push(`[${name}] ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => log.pageErrors.push(`[${name}] ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400) log.failedRequests.push(`[${name}] ${r.status()} ${r.url()}`);
  });
  return page;
}

async function step(page, description, action, readState) {
  const before = await readState();
  await action();
  await page.waitForTimeout(300);
  const after = await readState();
  const shot = `${RUN_DIR}screens/${log.steps.length + 1}.png`;
  await page.screenshot({ path: shot });
  log.steps.push({ description, before, after, screenshot: shot });
}

async function run(browser) {
  // Example: a viewer signs in and sends a gift; the balance must drop by its price.
  const viewer = watch(await (await browser.newContext()).newPage(), 'viewer');
  await viewer.goto(`${WEB}/login`);
  await viewer.getByLabel('Nickname').fill(`qa_${Date.now().toString(36)}`);
  await viewer.getByRole('button', { name: 'Sign in' }).click();
  await viewer.getByRole('link', { name: 'Late-night synthwave session' }).click();
  await step(
    viewer,
    'Send a Rose',
    () => viewer.getByRole('button', { name: 'Send Rose for 10 coins' }).click(),
    () => viewer.getByTestId('balance').innerText(),
  );
}

mkdirSync(`${RUN_DIR}screens`, { recursive: true });
const browser = await chromium.launch();
try {
  await run(browser);
} finally {
  await browser.close();
  writeFileSync(`${RUN_DIR}qa-log.json`, JSON.stringify(log, null, 2));
  console.log(JSON.stringify(log, null, 2));
}
