import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // REGULATION rule 5: a test without a single assertion cannot fail, so it is an error.
    expect: { requireAssertions: true },
  },
});
