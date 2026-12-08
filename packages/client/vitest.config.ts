import { defaultClientConditions } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { conditions: ['@encore/source', ...defaultClientConditions] },
  test: {
    // REGULATION rule 5: a test without a single assertion cannot fail, so it is an error.
    expect: { requireAssertions: true },
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
});
