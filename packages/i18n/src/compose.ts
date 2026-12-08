import type { Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { UserMessage } from './create';
import type { DateFormat } from './formats';
import { type Locale, SOURCE_LOCALE } from './locales';

export interface LocaleText {
  t: (key: string, params?: Record<string, unknown>) => string;
  n: (value: number) => string;
  locale: Ref<Locale>;
  message: (m: UserMessage) => string;
  plural: (key: string, count: number) => string;
  date: (value: string | number | Date, format: DateFormat) => string;
}

/**
 * What components need from i18n beyond `t` (ADR-005):
 * - `message` translates a `UserMessage` kept in state;
 * - `plural` picks the plural form and formats the number for the current language;
 * - `date` formats with a named format (`time`, `dateTime`).
 */
export function useLocaleText(): LocaleText {
  const { t, n, d, locale } = useI18n();

  const isMessage = (value: unknown): value is UserMessage =>
    typeof value === 'object' && value !== null && 'key' in value;

  /** A parameter may itself be a message, e.g. a gift's name inside "Not enough coins for …". */
  const message = (m: UserMessage): string => {
    if (m.source && locale.value === SOURCE_LOCALE) return m.source;
    const params = Object.fromEntries(
      Object.entries(m.params ?? {}).map(([k, v]) => [k, isMessage(v) ? message(v) : v]),
    );
    return t(m.key, params);
  };

  const plural = (key: string, count: number): string => t(key, { count: n(count) }, count);

  const date = (value: string | number | Date, format: DateFormat): string =>
    d(new Date(value), format);

  return {
    t: (key, params) => t(key, params ?? {}),
    n: (value) => n(value),
    locale: locale as Ref<Locale>,
    message,
    plural,
    date,
  };
}
