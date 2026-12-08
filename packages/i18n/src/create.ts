import { createI18n, type I18n } from 'vue-i18n';
import { datetimeFormats } from './formats';
import { directionOf, LOCALE_CODES, type Locale, pickLocale, SOURCE_LOCALE } from './locales';
import { intlPluralRule } from './plural';

/** A nested catalog of messages. */
export interface MessageTree {
  [key: string]: string | MessageTree;
}

/**
 * The shape a translation must have: the same keys as the English catalog, strings as leaves.
 * `const ar: Translation<typeof en> = { … }` fails to compile on a missing or extra key.
 */
export type Translation<T> = { [K in keyof T]: T[K] extends string ? string : Translation<T[K]> };

/**
 * One layer's messages (the UI kit, shared client code, an app). English ships in the main
 * bundle; every other language is a lazy chunk, loaded the first time it is chosen.
 */
export interface Catalog<T extends MessageTree = MessageTree> {
  en: T;
  load: Record<Exclude<Locale, 'en'>, () => Promise<{ default: Translation<T> }>>;
}

/** Text with its parameters, translated where it is shown, so it follows a language switch. */
export interface UserMessage {
  key: string;
  params?: Record<string, unknown>;
  /**
   * Text in the source language (English) that is more precise than `key`, such as a
   * server validation message with no known rule. Shown to English users instead of `key`.
   */
  source?: string;
}

const STORAGE_KEY = 'encore.locale';

function readSaved(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function save(locale: Locale): void {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Storage can be blocked; the choice then lasts until reload.
  }
}

/** The document follows the language: `lang` for screen readers and fonts, `dir` for layout. */
function applyToDocument(locale: Locale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.documentElement.dir = directionOf(locale);
}

export type EncoreI18n = I18n<
  Record<string, MessageTree>,
  typeof datetimeFormats,
  Record<string, never>,
  Locale,
  false
>;

export interface AppI18n {
  /** The Vue plugin. */
  plugin: EncoreI18n;
  /** Loads the language if needed, switches to it, updates `<html lang dir>` and remembers it. */
  setLocale(locale: Locale): Promise<void>;
  /** The saved choice, else the browser's languages, else English. */
  detectLocale(): Locale;
}

/** Builds the i18n setup of one app from the catalogs of every layer it uses (ADR-005). */
export function createAppI18n(catalogs: Catalog[]): AppI18n {
  const en = Object.assign({}, ...catalogs.map((c) => c.en)) as MessageTree;
  const plugin = createI18n({
    legacy: false,
    locale: SOURCE_LOCALE,
    fallbackLocale: SOURCE_LOCALE,
    messages: { en },
    datetimeFormats,
    pluralRules: Object.fromEntries(LOCALE_CODES.map((l) => [l, intlPluralRule(l)])),
    // Arabic strings are complete by type; a missing key is a bug the tests catch, not noise.
    missingWarn: false,
    fallbackWarn: false,
  }) as unknown as EncoreI18n;

  const loaded = new Set<Locale>([SOURCE_LOCALE]);

  async function setLocale(locale: Locale): Promise<void> {
    if (!loaded.has(locale)) {
      const lazy = locale as Exclude<Locale, 'en'>;
      const parts = await Promise.all(catalogs.map((c) => c.load[lazy]()));
      plugin.global.setLocaleMessage(locale, Object.assign({}, ...parts.map((p) => p.default)));
      loaded.add(locale);
    }
    plugin.global.locale.value = locale;
    applyToDocument(locale);
    save(locale);
  }

  function detectLocale(): Locale {
    const preferred = typeof navigator === 'undefined' ? [] : navigator.languages;
    return pickLocale(readSaved(), preferred);
  }

  return { plugin, setLocale, detectLocale };
}
