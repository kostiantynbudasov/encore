import { expect, test } from '@playwright/test';
import { balance, nick, viewer } from './helpers';

test('[NFR-I18N-01][NFR-I18N-02] Arabic turns the app right-to-left, mirrors the layout and is remembered', async ({
  browser,
}) => {
  const page = await viewer(browser, nick('layla'));
  const html = page.locator('html');
  await expect(html).toHaveAttribute('dir', 'ltr');

  await page.getByLabel('Language').selectOption('ar');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(html).toHaveAttribute('lang', 'ar');
  await expect(page.getByRole('heading', { name: 'أرسل هدية' })).toBeVisible();
  // 1,000 is in the "other" plural category in Arabic.
  await expect(balance(page)).toContainText('عملة');

  // The same CSS, mirrored: on a wide screen the chat column moves to the left of the stage.
  const chatBox = await page.getByRole('region', { name: 'الدردشة' }).boundingBox();
  const stageBox = await page.locator('.stage').boundingBox();
  expect(chatBox!.x).toBeLessThan(stageBox!.x);

  await page.reload();
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(page.getByLabel('اللغة')).toHaveValue('ar');
});
