import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate as drizzleMigrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { MIGRATION_LOCK_TIMEOUT_MS } from './limits.ts';

export const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations', import.meta.url));
export const ROLES_SQL = fileURLToPath(new URL('../sql/roles.sql', import.meta.url));

/**
 * Applies pending migrations as `shifa_owner` (the schema owner). Never call it with the
 * application role's URL: shifa_app has no right to change the schema. A migration that cannot
 * take a lock in time fails (55P03) and is rolled back, so it never holds up the clinics' queries
 * queued behind it: run it again at a quieter moment.
 */
export async function migrate(ownerUrl: string): Promise<void> {
  const pool = new Pool({
    connectionString: ownerUrl,
    max: 1,
    lock_timeout: MIGRATION_LOCK_TIMEOUT_MS,
  });
  try {
    await drizzleMigrate(drizzle({ client: pool }), { migrationsFolder: MIGRATIONS_DIR });
  } finally {
    await pool.end();
  }
}
