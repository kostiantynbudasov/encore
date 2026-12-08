import { expect, test } from '@playwright/test';
import { chat, nick, say, viewer } from './helpers';

test('[FR-STREAM-03][FR-CHAT-02] two viewers see each other and chat in real time', async ({
  browser,
}) => {
  const alice = await viewer(browser, nick('alice'));
  const bob = await viewer(browser, nick('bob'));

  await expect(alice.getByTestId('viewer-count')).toHaveText('2 watching');
  await expect(bob.getByTestId('viewer-count')).toHaveText('2 watching');

  await say(alice, 'hello from alice');
  await expect(chat(bob).getByText('hello from alice')).toBeVisible();
  await say(bob, 'hi alice');
  await expect(chat(alice).getByText('hi alice')).toBeVisible();

  await bob.close();
  await expect(alice.getByTestId('viewer-count')).toHaveText('1 watching');
});

test('[FR-AUTH-02][FR-AUTH-04] a session survives reload and ends on sign-out', async ({
  browser,
}) => {
  const page = await viewer(browser, nick('carol'));
  await page.reload();
  await expect(page.getByTestId('balance')).toHaveText('1,000 coins');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});
