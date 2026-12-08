import { execSync } from 'node:child_process';
import pg from 'pg';

/**
 * Prepares the dedicated test database once per run: creates it if missing and
 * applies migrations (non-destructive). Tests truncate tables themselves.
 * Needs PostgreSQL: `docker compose up -d postgres` locally, a service container in CI.
 */
export default async function setup(): Promise<void> {
  const url = new URL(
    process.env.TEST_DATABASE_URL ?? 'postgresql://encore:encore@localhost:5432/encore_test',
  );
  const database = url.pathname.slice(1);
  if (!/^[a-z0-9_]*test[a-z0-9_]*$/.test(database)) {
    throw new Error(`Test database name must contain "test", got "${database}".`);
  }

  const admin = new pg.Client({
    connectionString: Object.assign(new URL(url), { pathname: '/postgres' }).toString(),
  });
  await admin.connect();
  try {
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
    if (exists.rowCount === 0) await admin.query(`CREATE DATABASE "${database}"`);
  } finally {
    await admin.end();
  }

  execSync('pnpm exec prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url.toString() },
    stdio: 'pipe',
  });
}
