import { createAppI18n, LOCALE_CODES, LOCALES } from '@encore/i18n';
import { type Preview, setup } from '@storybook/vue3-vite';
import { uiCatalog } from '../src/i18n';
import '../src/tokens.css';

const i18n = createAppI18n([uiCatalog]);
setup((app) => {
  app.use(i18n.plugin);
});

const preview: Preview = {
  parameters: {
    // NFR-A11Y-01: accessibility violations fail story checks instead of only warning.
    a11y: { test: 'error' },
    layout: 'padded',
  },
  // ADR-005: a toolbar switch shows every story in each language, Arabic right-to-left.
  globalTypes: {
    locale: {
      description: 'Language',
      toolbar: {
        icon: 'globe',
        dynamicTitle: true,
        items: LOCALE_CODES.map((code) => ({
          value: code,
          title: `${LOCALES[code].name} (${LOCALES[code].dir})`,
        })),
      },
    },
  },
  initialGlobals: { locale: 'en' },
  loaders: [
    async ({ globals }) => {
      await i18n.setLocale(globals.locale ?? 'en');
      return {};
    },
  ],
  tags: ['autodocs'],
};

export default preview;
