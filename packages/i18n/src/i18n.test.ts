import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Catalog, createAppI18n } from './create';
import { pickLocale } from './locales';
import { intlPluralRule } from './plural';

const en = { coins: '{count} coin | {count} coins', hello: 'Hello' };
const ar = {
  coins: 'لا عملات | عملة واحدة | عملتان | {count} عملات | {count} عملة | {count} عملة',
  hello: 'مرحبًا',
};

function catalog(load = vi.fn(async () => ({ default: ar }))): Catalog {
  return { en, load: { ar: load } };
}

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('dir');
});

describe('intlPluralRule', () => {
  it('[NFR-I18N-02] maps English to one | other', () => {
    const rule = intlPluralRule('en');
    expect([0, 1, 2, 5].map((n) => rule(n, 2))).toEqual([1, 0, 1, 1]);
  });

  it('[NFR-I18N-02] maps Arabic to all six CLDR categories', () => {
    const rule = intlPluralRule('ar');
    // zero, one, two, few (3–10), many (11–99), other (100)
    expect([0, 1, 2, 3, 10, 11, 99, 100].map((n) => rule(n, 6))).toEqual([0, 1, 2, 3, 3, 4, 4, 5]);
  });

  it('[NFR-I18N-02] falls back to the last form when a message has fewer forms', () => {
    expect(intlPluralRule('ar')(11, 2)).toBe(1);
  });
});

describe('pickLocale', () => {
  it('[NFR-I18N-01] prefers the saved choice, then the browser languages, then English', () => {
    expect(pickLocale('ar', ['en-US'])).toBe('ar');
    expect(pickLocale(null, ['fr-FR', 'ar-EG'])).toBe('ar');
    expect(pickLocale('xx', ['fr'])).toBe('en');
  });
});

describe('createAppI18n', () => {
  it('[NFR-I18N-01] loads a language once, switches the document to RTL and remembers it', async () => {
    const load = vi.fn(async () => ({ default: ar }));
    const { plugin, setLocale } = createAppI18n([catalog(load)]);
    expect(plugin.global.t('hello')).toBe('Hello');

    await setLocale('ar');
    await setLocale('en');
    await setLocale('ar');
    expect(load).toHaveBeenCalledTimes(1);
    expect(plugin.global.t('hello')).toBe('مرحبًا');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(localStorage.getItem('encore.locale')).toBe('ar');
  });

  it('[NFR-I18N-02] picks the Arabic plural form through vue-i18n', async () => {
    const { plugin, setLocale } = createAppI18n([catalog()]);
    await setLocale('ar');
    const coins = (n: number) => plugin.global.t('coins', { count: n }, n);
    expect([0, 1, 2, 3, 11, 100].map(coins)).toEqual([
      'لا عملات',
      'عملة واحدة',
      'عملتان',
      '3 عملات',
      '11 عملة',
      '100 عملة',
    ]);
  });

  it('[NFR-I18N-01] merges the catalogs of every layer', async () => {
    const other: Catalog = {
      en: { bye: 'Bye' },
      load: { ar: async () => ({ default: { bye: 'وداعًا' } }) },
    };
    const { plugin, setLocale } = createAppI18n([catalog(), other]);
    await setLocale('ar');
    expect([plugin.global.t('hello'), plugin.global.t('bye')]).toEqual(['مرحبًا', 'وداعًا']);
  });
});
