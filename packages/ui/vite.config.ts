/// <reference types="vitest/config" />
import vue from '@vitejs/plugin-vue';
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue()],
  // vue-i18n build flags: Composition API only, so the legacy API is tree-shaken (ADR-005).
  define: {
    __VUE_I18N_FULL_INSTALL__: true,
    __VUE_I18N_LEGACY_API__: false,
    __INTLIFY_PROD_DEVTOOLS__: false,
  },
  resolve: { conditions: ['@encore/source', ...defaultClientConditions] },
  test: {
    // REGULATION rule 5: a test without a single assertion cannot fail, so it is an error.
    expect: { requireAssertions: true },
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test-setup.ts'],
  },
});
