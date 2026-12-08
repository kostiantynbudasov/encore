/** The languages the apps ship (ADR-005). English is the source language and the fallback. */
export const LOCALES = {
  en: { name: 'English', dir: 'ltr' },
  ar: { name: 'العربية', dir: 'rtl' },
} as const;

export type Locale = keyof typeof LOCALES;
export type TextDirection = (typeof LOCALES)[Locale]['dir'];

export const SOURCE_LOCALE: Locale = 'en';
export const LOCALE_CODES = Object.keys(LOCALES) as Locale[];

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && Object.hasOwn(LOCALES, value);

export const directionOf = (locale: Locale): TextDirection => LOCALES[locale].dir;

/**
 * The first supported language among the user's preferences: a saved choice first, then the
 * browser's list (`ar-EG` matches `ar`), then English.
 */
export function pickLocale(saved: string | null, preferred: readonly string[]): Locale {
  if (isLocale(saved)) return saved;
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLocale(base)) return base;
  }
  return SOURCE_LOCALE;
}
