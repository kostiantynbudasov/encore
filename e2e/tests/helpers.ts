import { type Browser, expect, type Page } from '@playwright/test';
import { E2E, adminUrl, webUrl } from '../env';

export const streamTitle = (): string => process.env.E2E_STREAM_TITLE ?? 'missing';

/** Unique per run and per role, within the 20-character nickname rule. */
export const nick = (role: string): string => `${role}_${process.env.E2E_RUN ?? 'x'}`.slice(0, 20);

/** Each viewer gets their own browser context: separate storage, like two people. */
export async function viewer(browser: Browser, nickname: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${webUrl}/login`);
  await page.getByLabel('Nickname').fill(nickname);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Streams' })).toBeVisible();
  await page.getByRole('link', { name: streamTitle() }).click();
  await expect(page.getByRole('heading', { name: streamTitle() })).toBeVisible();
  return page;
}

export async function moderator(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${adminUrl}/login`);
  await page.getByLabel('Nickname').fill(E2E.moderator);
  await page.getByLabel('Access code').fill(E2E.accessCode);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Streams' })).toBeVisible();
  return page;
}

export async function say(page: Page, text: string): Promise<void> {
  await page.getByPlaceholder('Send a message').fill(text);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
}

export const chat = (page: Page) => page.getByRole('region', { name: 'Chat' });
export const balance = (page: Page) => page.getByTestId('balance');
