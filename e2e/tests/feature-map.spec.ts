import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { E2E, adminUrl, webUrl } from '../env';
import { nick, say, streamTitle, viewer } from './helpers';

/**
 * REGULATION rule 5, from run 20261208-1716-unread-counter: docs/agents/FEATURE_MAP.md must
 * describe the real UI. Agents build locators from it; a stale one (the button "N new
 * messages ↓" whose accessible name became "New messages") breaks their tests and checks.
 *
 * The tour reads every literal locator from the map — `role "Name"` and `data-testid=…` —
 * walks both apps through the states where they appear, and fails on any it never found.
 */
type MapLocator = { kind: 'role'; role: string; name: string } | { kind: 'testid'; id: string };

/** Placeholders such as "Ban X" or "N new messages" stand for any text: they must match, not be skipped. */
function accessibleName(name: string): string | RegExp {
  if (!/\b[XN]\b/.test(name)) return name;
  const pattern = name
    .split(/\b[XN]\b/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('.+');
  return new RegExp(`^${pattern}$`);
}

const ROLES = 'button|link|heading|textbox|combobox|region|searchbox|status|table|list';

function readMap(): Map<string, MapLocator> {
  const text = readFileSync(new URL('../../docs/agents/FEATURE_MAP.md', import.meta.url), 'utf8');
  const found = new Map<string, MapLocator>();
  for (const [, role, name] of text.matchAll(new RegExp(`\\b(${ROLES})(?:e?s)? "([^"]+)"`, 'g'))) {
    found.set(`${role} "${name}"`, { kind: 'role', role: role!, name: name! });
  }
  for (const [raw, id] of text.matchAll(/data-testid=([\w-]+)/g)) {
    found.set(raw, { kind: 'testid', id: id! });
  }
  return found;
}

type AriaRole = Parameters<Page['getByRole']>[0];

/** Live regions get no accessible name from their content (ARIA), so the map's "name" is their text. */
const NAMED_BY_TEXT = new Set(['status']);

const map = readMap();
const unseen = new Set(map.keys());

/** Marks every map locator that the page shows right now. */
async function checkpoint(page: Page): Promise<void> {
  for (const key of [...unseen]) {
    const loc = map.get(key)!;
    const target =
      loc.kind === 'testid'
        ? page.getByTestId(loc.id)
        : NAMED_BY_TEXT.has(loc.role)
          ? page.getByRole(loc.role as AriaRole).filter({ hasText: accessibleName(loc.name) })
          : page.getByRole(loc.role as AriaRole, { name: accessibleName(loc.name), exact: true });
    if ((await target.count()) > 0) unseen.delete(key);
  }
}

test('[NFR-DOC-02] every locator in the feature map exists in the running apps', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  expect(map.size, 'locators parsed from FEATURE_MAP.md').toBeGreaterThan(15);

  // Web: sign in, stream list, stream page.
  const context = await browser.newContext();
  const a = await context.newPage();
  // Proxy the socket, so the tour can cut it (setOffline does not close a live WebSocket).
  const live: Array<{ close(): Promise<void> }> = [];
  let refuse = false;
  await a.routeWebSocket(/\/socket\.io\//, (ws) => {
    if (refuse) return void ws.close();
    ws.connectToServer();
    live.push(ws);
  });
  await a.goto(`${webUrl}/login`);
  await checkpoint(a);
  await a.getByLabel('Nickname').fill(nick('mapa'));
  await a.getByRole('button', { name: 'Sign in' }).click();
  await expect(a.getByRole('heading', { name: 'Streams' })).toBeVisible();
  await checkpoint(a);
  await a.getByRole('link', { name: streamTitle() }).click();
  await expect(a.getByRole('heading', { name: streamTitle() })).toBeVisible();

  // Fill the chat (perf tools, ADR-006), scroll up, and let a second viewer write.
  await a.goto(`${a.url()}?perf`);
  await a.waitForFunction(() => '__encorePerf' in window);
  await a.evaluate(() =>
    (window as unknown as { __encorePerf: { run(o: object): Promise<unknown> } }).__encorePerf.run({
      rate: 200,
      durationMs: 1_000,
    }),
  );
  await a.getByTestId('chat-list').evaluate((el) => {
    el.scrollTop = 0;
    el.dispatchEvent(new Event('scroll'));
  });
  const b = await viewer(browser, nick('mapb'));
  await say(b, 'hello from the map tour');
  await expect(a.getByRole('button', { name: 'New messages', exact: true })).toBeVisible();
  await checkpoint(a);

  // A toast: the second gift within a second is rate limited.
  const rose = a.getByRole('button', { name: 'Send Rose for 10 coins' });
  await rose.click();
  await rose.click();
  await expect(a.getByRole('button', { name: 'Dismiss notification' }).first()).toBeVisible();
  await checkpoint(a);

  // Connection lost: the reconnect banner.
  refuse = true;
  await Promise.all(live.splice(0).map((ws) => ws.close()));
  await expect(a.getByRole('status').filter({ hasText: 'Reconnecting…' }).first()).toBeVisible();
  await checkpoint(a);
  refuse = false;

  // Admin: sign in, streams, moderation with the ban form open, transactions.
  const mod = await (await browser.newContext()).newPage();
  await mod.goto(`${adminUrl}/login`);
  await checkpoint(mod);
  await mod.getByLabel('Nickname').fill(E2E.moderator);
  await mod.getByLabel('Access code').fill(E2E.accessCode);
  await mod.getByRole('button', { name: 'Sign in' }).click();
  await mod.getByRole('link', { name: streamTitle() }).click();
  await mod
    .getByRole('button', { name: `Ban ${nick('mapb')}` })
    .first()
    .click();
  await expect(mod.getByLabel('Ban duration')).toBeVisible();
  await checkpoint(mod);
  await mod.getByRole('link', { name: 'Transactions' }).click();
  await expect(mod.getByTestId('feed-scroller')).toBeVisible();
  await checkpoint(mod);

  expect([...unseen], 'FEATURE_MAP.md locators not found in the apps').toEqual([]);
});
