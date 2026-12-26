// Applies the pending migrations of a deployment. Run by `node scripts/database.mjs migrate`, which
// lets shifa_owner log in only while this runs and passes the address in the environment.
import { migrate } from '../src/migrate.ts';

const url = process.env['DATABASE_OWNER_URL'];
if (!url) throw new Error('run this through node scripts/database.mjs migrate');
try {
  await migrate(url);
  process.stdout.write('database: migrations applied\n');
} catch (err) {
  // The SQLSTATE only: a message can quote the statement or a value.
  const cause = err instanceof Error ? (err.cause ?? err) : err;
  const code = (cause as { code?: unknown } | undefined)?.code;
  const known = typeof code === 'string' ? ` (${code})` : '';
  const lock = code === '55P03' ? ': a lock was not free in time, run it again' : '';
  process.stdout.write(`database: migration failed${known}${lock}; nothing of it was kept\n`);
  process.exitCode = 1;
}
