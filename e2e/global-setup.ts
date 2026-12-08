import { execSync } from 'node:child_process';
import pg from 'pg';
import { E2E } from './env';

/**
 * Prepares `encore_e2e`: create if missing, migrate, seed (idempotent), and add a
 * fresh stream for this run so its leaderboard starts empty.
 */
export default async function globalSetup(): Promise<void> {
  const url = new URL(E2E.databaseUrl);
  const database = url.pathname.slice(1);
  if (!database.includes('e2e'))
    throw new Error(`E2E database name must contain "e2e": ${database}`);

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

  const env = { ...process.env, DATABASE_URL: url.toString() };
  execSync('pnpm --filter @encore/api exec prisma migrate deploy', { env, stdio: 'pipe' });
  execSync('pnpm --filter @encore/api exec prisma db seed', { env, stdio: 'pipe' });

  const run = Date.now().toString(36);
  const title = `E2E stage ${run}`;
  const db = new pg.Client({ connectionString: url.toString() });
  await db.connect();
  try {
    await db.query(
      `INSERT INTO streams (id, title, streamer_name, is_live) VALUES (gen_random_uuid(), $1, 'e2e_streamer', true)`,
      [title],
    );
  } finally {
    await db.end();
  }
  // Workers inherit the environment of the main process.
  process.env.E2E_STREAM_TITLE = title;
  process.env.E2E_RUN = run;
}
