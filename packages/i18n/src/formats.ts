import type { Locale } from './locales';

/** Named date formats, so components ask for `time` and each language decides how it looks. */
const formats = {
  time: { hour: '2-digit', minute: '2-digit' },
  dateTime: { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

export type DateFormat = keyof typeof formats;

export const datetimeFormats: Record<Locale, typeof formats> = { en: formats, ar: formats };
