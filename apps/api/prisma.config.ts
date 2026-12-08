import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// The single .env lives at the monorepo root; real environment variables win.
const rootEnv = resolve(import.meta.dirname, '../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // Containers run the compiled seed; development runs the TypeScript source.
    seed: process.env.NODE_ENV === 'production' ? 'node dist/seed.js' : 'tsx src/seed.ts',
  },
  datasource: {
    // Placeholder keeps `prisma generate` working without a database.
    url: process.env.DATABASE_URL ?? 'postgresql://encore:encore@localhost:5432/encore',
  },
});
