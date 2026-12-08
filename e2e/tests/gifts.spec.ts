import { expect, test } from '@playwright/test';
import { balance, chat, nick, viewer } from './helpers';

test('[FR-GIFT-02][FR-GIFT-03][FR-GIFT-07] gifts reach everyone, debit the sender and update the leaderboard', async ({
  browser,
}) => {
  const alice = await viewer(browser, nick('gina'));
  const bob = await viewer(browser, nick('hank'));
  const crown = alice.getByRole('button', { name: 'Send Crown for 500 coins' });

  await crown.click();
  await expect(balance(alice)).toHaveText('500 coins');
  await expect(chat(bob).getByText('sent Crown · 500 coins')).toHaveCount(1);

  await alice.waitForTimeout(1_100); // Gift rate limit: 1 per second.
  await crown.click();
  await expect(balance(alice)).toHaveText('0 coins');

  // FR-GIFT-01: nothing is affordable any more.
  for (const gift of await alice.locator('[data-gift]').all()) await expect(gift).toBeDisabled();

  const board = bob.getByRole('region', { name: 'Top supporters' });
  await expect(board.getByRole('listitem').first()).toContainText(nick('gina'));
  await expect(board.getByRole('listitem').first()).toContainText('1,000');
});

test('[FR-GIFT-04][FR-GIFT-06] a rejected gift rolls back with a readable reason', async ({
  browser,
}) => {
  const page = await viewer(browser, nick('ivy'));
  const rose = page.getByRole('button', { name: 'Send Rose for 10 coins' });
  // Two clicks inside one second: the server accepts one and rejects the other.
  await rose.click();
  await rose.click();
  await expect(
    page.getByRole('status').getByText('Slow down: you are sending too fast.'),
  ).toBeVisible();
  await expect(balance(page)).toHaveText('990 coins');
});
