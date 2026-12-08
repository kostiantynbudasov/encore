import { writeFileSync, mkdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { nick, viewer } from './helpers';

/** Installed by the Web app on a stream page opened with `?perf` (apps/web/src/perf). */
declare global {
  interface Window {
    __encorePerf?: { run(options: { rate: number; durationMs: number }): Promise<unknown> };
  }
}

/**
 * NFR-PERF-03, ADR-006: the stream page under a chat storm, on the production build, with
 * the CPU slowed 4× to stand in for a mid-range phone. Budgets fail the run; the numbers
 * are written to `test-results/chat-load.json` for the before/after table in ADR-006.
 */
const RATES = (process.env.PERF_RATES ?? '200,400,800').split(',').map(Number);
const DURATION_MS = 5_000;
const CPU_SLOWDOWN = Number(process.env.PERF_CPU ?? 6);

/**
 * What a user feels at 800 events/s: smooth enough, and a keypress is not stuck behind chat
 * updates. Before batching the page did 10 fps with a 1.7–2.3 s input delay here (ADR-006).
 */
const BUDGET = { p95FrameMs: 50, queueDelayP95Ms: 50, maxLongTaskMs: 200 };

test('[NFR-PERF-03] the chat stays smooth and responsive under a chat storm', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const page = await viewer(browser, nick('perf'));
  await page.goto(`${page.url()}?perf`);
  await expect(page.getByTestId('chat-list')).toBeVisible();
  await page.waitForFunction(() => window.__encorePerf !== undefined);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });

  const results: Record<number, Record<string, number>> = {};
  for (const rate of RATES) {
    const report = await page.evaluate((options) => window.__encorePerf!.run(options), {
      rate,
      durationMs: DURATION_MS,
    });
    results[rate] = report as Record<string, number>;
    console.log(`${rate} events/s`, JSON.stringify(report));
  }
  // The storm really rendered: the list is full and ends with a storm line.
  const lines = page.getByTestId('chat-list').locator('li');
  await expect(lines).toHaveCount(200);
  await expect(lines.last()).toContainText('bot_');

  mkdirSync('test-results', { recursive: true });
  writeFileSync(
    'test-results/chat-load.json',
    JSON.stringify({ cpuSlowdown: CPU_SLOWDOWN, durationMs: DURATION_MS, results }, null, 2),
  );

  const at800 = results[800] as typeof BUDGET;
  expect(at800, 'the run at 800 events/s').toBeDefined();
  if (process.env.PERF_BUDGETS !== 'off') {
    expect.soft(at800.p95FrameMs, 'p95 frame time at 800 events/s').toBeLessThan(BUDGET.p95FrameMs);
    expect
      .soft(at800.queueDelayP95Ms, 'p95 input queue delay at 800 events/s')
      .toBeLessThan(BUDGET.queueDelayP95Ms);
    expect
      .soft(at800.maxLongTaskMs, 'longest task at 800 events/s')
      .toBeLessThan(BUDGET.maxLongTaskMs);
  }
});
