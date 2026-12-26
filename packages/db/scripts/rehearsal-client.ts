// What the API does with the database of a deployment, for `node scripts/database.mjs rehearse`: its
// start-up check of PgBouncer and one transaction of each role, on the addresses `roles` wrote.
import { sql } from 'drizzle-orm';
import { assertPoolerSettings, createDb, createPatientDb } from '../src/index.ts';
import { withCatalog } from './backup-drill-checks.ts';

const at = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error('run this through node scripts/database.mjs rehearse');
  return value;
};
const urls = ['DATABASE_URL', 'DATABASE_URL_AUTH', 'DATABASE_URL_PLATFORM', 'DATABASE_URL_PATIENT'];

try {
  await assertPoolerSettings({ consoleUrl: at('PGBOUNCER_STATS_URL'), databaseUrls: urls.map(at) });
  const app = createDb(at('DATABASE_URL'));
  await app.ping();
  await app.close();
  const patient = createPatientDb(at('DATABASE_URL_PATIENT'));
  await patient.withAccount(crypto.randomUUID(), (tx) => tx.execute(sql`select 1`));
  await patient.close();
  for (const name of urls) {
    const refused = await withCatalog(at(name), (db) =>
      db.execute(sql`create temporary table not_allowed (id int)`).then(
        () => false,
        () => true,
      ),
    );
    if (!refused) throw new Error(`${name} may make a temporary table`);
  }
  process.stdout.write('rehearsal: PgBouncer and the roles are as the API needs them\n');
} catch (err) {
  process.stdout.write(`rehearsal: ${err instanceof Error ? err.message : 'failed'}\n`);
  process.exitCode = 1;
}
