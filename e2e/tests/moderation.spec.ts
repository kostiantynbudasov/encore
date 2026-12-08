import { expect, test } from '@playwright/test';
import { chat, moderator, nick, say, streamTitle, viewer } from './helpers';

test('[FR-MOD-01][FR-MOD-02][FR-MOD-03] a moderator deletes a message and bans its author', async ({
  browser,
}) => {
  const alice = await viewer(browser, nick('jane'));
  const troll = await viewer(browser, nick('troll'));
  const mod = await moderator(browser);
  await mod.getByRole('link', { name: streamTitle() }).click();

  await say(troll, 'buy cheap coins here');
  await expect(chat(alice).getByText('buy cheap coins here')).toBeVisible();

  await mod.getByRole('button', { name: `Delete message from ${nick('troll')}` }).click();
  await expect(chat(alice).getByText('buy cheap coins here')).toHaveCount(0);
  await expect(chat(troll).getByText('buy cheap coins here')).toHaveCount(0);

  await say(troll, 'still here');
  await mod
    .getByRole('button', { name: `Ban ${nick('troll')}` })
    .first()
    .click();
  await mod.getByLabel('Ban duration').selectOption('5');
  await mod.getByRole('button', { name: 'Ban', exact: true }).click();

  await expect(troll.getByPlaceholder('Send a message')).toBeDisabled();
  await expect(troll.getByText(/You are banned from chat until/).first()).toBeVisible();
  for (const gift of await troll.locator('[data-gift]').all()) await expect(gift).toBeDisabled();
  await expect(alice.getByPlaceholder('Send a message')).toBeEnabled();
});

test('[FR-MOD-04][NFR-PERF-01] the transaction feed scrolls 10,000+ rows with a small DOM', async ({
  browser,
}) => {
  const mod = await moderator(browser);
  await mod.getByRole('link', { name: 'Transactions' }).click();
  await expect(mod.getByRole('status').filter({ hasText: 'transactions' })).toHaveText(
    /\d{2},\d{3} transactions/,
  );

  const scroller = mod.getByTestId('feed-scroller');
  await scroller.hover();
  for (let i = 0; i < 12; i++) await mod.mouse.wheel(0, 2_000);

  const rows = scroller.getByRole('row');
  await expect
    .poll(async () => Number(await rows.last().getAttribute('aria-rowindex')))
    .toBeGreaterThan(300);
  expect(await rows.count()).toBeLessThan(100);
});
