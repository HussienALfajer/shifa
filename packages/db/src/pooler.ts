// The start-up check of PgBouncer (ADR-0030, OD-28). Session state is wiped between two clinics'
// transactions only while PgBouncer runs in transaction mode and resets every server connection
// after each one: with a wrong value a cursor or a lock of one clinic reaches the next. The API
// refuses to start on anything else. A change of PgBouncer's configuration is followed by a restart
// of the API, which asks again.
import { Client } from 'pg';
import { QUERY_TIMEOUT_MS } from './limits.ts';

/** PgBouncer is not set up as ADR-0030 requires. Names the settings, never an address or a login. */
export class PoolerSettingsError extends Error {
  override name = 'PoolerSettingsError';
}

export interface PoolerCheck {
  /** PgBouncer's console (database `pgbouncer`) as its read-only `stats_users` login. */
  consoleUrl: string;
  /** Every address the application connects with, each through this PgBouncer. */
  databaseUrls: readonly string[];
}

type Row = Record<string, unknown>;

/** Runs `fn` on a connection of its own; the console speaks the simple protocol only. */
async function ask<T>(url: string, fn: (show: (text: string) => Promise<Row[]>) => Promise<T>) {
  const client = new Client({
    connectionString: url,
    connectionTimeoutMillis: 5000,
    query_timeout: QUERY_TIMEOUT_MS,
  });
  // A connection lost between two queries fails the next one; without a listener it would crash.
  client.on('error', () => undefined);
  try {
    await client.connect();
    return await fn(async (text) => (await client.query<Row>(text)).rows);
  } finally {
    await client.end().catch(() => undefined);
  }
}

/** The values ADR-0030 requires, and how each is told to whoever reads the log. */
const REQUIRED: readonly { key: string; must: string; ok: (value: string) => boolean }[] = [
  { key: 'pool_mode', must: 'transaction', ok: (v) => v === 'transaction' },
  { key: 'server_reset_query', must: 'DISCARD ALL', ok: (v) => v === 'DISCARD ALL' },
  { key: 'server_reset_query_always', must: '1', ok: (v) => v === '1' },
  { key: 'max_prepared_statements', must: 'above 0', ok: (v) => Number(v) > 0 },
];

/** The console's own entry: a database of PgBouncer's, not one behind it. */
const CONSOLE = 'pgbouncer';

function wrongSettings(config: Row[], databases: Row[], users: Row[]): string[] {
  const values = new Map(config.map((row) => [String(row['key']), String(row['value'])]));
  const wrong = REQUIRED.filter(({ key, ok }) => !ok(values.get(key) ?? '')).map(
    ({ key, must }) => `${key} must be ${must}`,
  );
  const behind = databases.filter((row) => row['name'] !== CONSOLE);
  // An entry's or a user's own mode wins over the general one.
  const moded = [...behind, ...users.filter((row) => row['name'] !== CONSOLE)];
  if (moded.some((row) => (row['pool_mode'] ?? 'transaction') !== 'transaction')) {
    wrong.push('no database or user may have a pool_mode of its own');
  }
  if (behind.some((row) => (row['force_user'] ?? null) !== null)) {
    wrong.push('no database entry may force a user');
  }
  return wrong;
}

/** An idle transaction ends by itself before the wrappers set their own limit, for every login. */
const IDLE_LIMIT = `select setting::bigint > 0 as set from pg_settings
                    where name = 'idle_in_transaction_session_timeout'`;

/** Throws a PoolerSettingsError naming every setting that is not as ADR-0030 requires. */
export async function assertPoolerSettings({ consoleUrl, databaseUrls }: PoolerCheck) {
  // Before the console: it lists what a `*` entry gives a database only once a client came for it.
  const limited = await Promise.all(
    databaseUrls.map((url) => ask(url, async (query) => (await query(IDLE_LIMIT))[0]?.['set'])),
  );
  const wrong = await ask(consoleUrl, async (show) =>
    wrongSettings(
      await show('SHOW CONFIG'),
      await show('SHOW DATABASES'),
      await show('SHOW USERS'),
    ),
  );
  if (limited.some((set) => set !== true)) {
    wrong.push('idle_in_transaction_session_timeout must be set on the database');
  }
  if (wrong.length > 0) {
    throw new PoolerSettingsError(`PgBouncer is not set up as ADR-0030 says: ${wrong.join('; ')}`);
  }
}
