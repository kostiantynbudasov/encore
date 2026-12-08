import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgresql://encore:encore@localhost:5432/encore_test';

// SWC keeps decorator metadata, which Nest dependency injection needs at runtime.
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    // REGULATION rule 5: a test without a single assertion cannot fail, so it is an error.
    expect: { requireAssertions: true },
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['test/global-setup.ts'],
    // Integration tests share one database, so files run one at a time.
    fileParallelism: false,
    env: {
      DATABASE_URL: testDatabaseUrl,
      JWT_SECRET: 'test-secret',
      MODERATOR_ACCESS_CODE: 'test-code',
      CORS_ORIGINS: 'http://localhost:8080',
    },
  },
});
