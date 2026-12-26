// ADR-0030's start-up check against a real PgBouncer whose configuration is changed while it runs:
// the right settings pass, each wrong one is refused by name; and the role check of the wrappers
// holds after a reload that puts another role or another database behind the pool.
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assertPoolerSettings,
  createDb,
  PoolerSettingsError,
  type ShifaDb,
} from '../../src/index.ts';
import {
  ensureWorkerDatabase,
  fixtureId,
  forcedUser,
  holdPoolingDatabase,
  type OwnPooler,
  ownerDb,
  POOLING_DATABASE,
  startOwnPooler,
  superuserDb,
} from '../../test-harness/index.ts';
import { waitFor } from './probe.ts';

const RIGHT = { resetAlways: true } as const;
const CTX = { tenantId: fixtureId('reload tenant'), userId: fixtureId('reload user') };

let release: (() => Promise<void>) | undefined;
let pooler: OwnPooler;

const setIdleLimit = (on: boolean) =>
  ownerDb(POOLING_DATABASE).execute(
    on
      ? sql`alter database ${sql.identifier(POOLING_DATABASE)} set idle_in_transaction_session_timeout = '30s'`
      : sql`alter database ${sql.identifier(POOLING_DATABASE)} reset idle_in_transaction_session_timeout`,
  );

const check = (consoleUrl = pooler.consoleUrl) =>
  assertPoolerSettings({
    consoleUrl,
    databaseUrls: (['app', 'auth', 'platform', 'patient'] as const).map((role) => pooler.url(role)),
  });

/** The refusal's words, or null when the check passes. */
const refusal = () =>
  check().then(
    () => null,
    (err: unknown) => {
      expect(err).toBeInstanceOf(PoolerSettingsError);
      return (err as Error).message;
    },
  );

/** Reloads, then waits until PgBouncer answers as the new configuration says. */
async function reloaded(options: Parameters<OwnPooler['reload']>[0], says: RegExp | null) {
  await pooler.reload(options);
  await waitFor(async () => {
    const said = await refusal();
    return says === null ? said === null : says.test(said ?? '');
  });
}

beforeAll(async () => {
  release = await holdPoolingDatabase();
  await setIdleLimit(true);
  pooler = await startOwnPooler(RIGHT);
}, 60_000);

afterAll(async () => {
  try {
    await setIdleLimit(false);
  } finally {
    await release?.();
  }
});

describe('assertPoolerSettings()', () => {
  it('passes with the settings of ADR-0030', async () => {
    await expect(check()).resolves.toBeUndefined();
  });

  it.each([
    ['pool_mode', { pool_mode: 'session' }, /pool_mode must be transaction/],
    ['the reset query', { server_reset_query: 'RESET ALL' }, /server_reset_query must be DISCARD/],
    [
      'the reset after every transaction',
      { server_reset_query_always: '0' },
      /server_reset_query_always must be 1/,
    ],
    [
      'prepared statements',
      { max_prepared_statements: '0' },
      /max_prepared_statements must be above 0/,
    ],
  ])('refuses a wrong value of %s, and only that', async (_what, settings, says) => {
    await reloaded({ ...RIGHT, wrong: { settings } }, says);
    expect((await refusal())?.split(';')).toHaveLength(1);
    await reloaded(RIGHT, null);
  });

  it('refuses a database entry with a mode of its own', async () => {
    await reloaded({ ...RIGHT, wrong: { entry: ' pool_mode=session' } }, /pool_mode of its own/);
    await reloaded(RIGHT, null);
  });

  it('refuses a user with a mode of its own', async () => {
    const own = await startOwnPooler({
      ...RIGHT,
      wrong: { users: 'shifa_app = pool_mode=session' },
    });
    const checked = { consoleUrl: own.consoleUrl, databaseUrls: [own.url('app')] };
    await expect(assertPoolerSettings(checked)).rejects.toThrow(/pool_mode of its own/);
  });

  it('refuses an entry that forces a user', async () => {
    const own = await startOwnPooler({ ...RIGHT, wrong: { entry: forcedUser('auth') } });
    const checked = { consoleUrl: own.consoleUrl, databaseUrls: [own.url('app')] };
    await expect(assertPoolerSettings(checked)).rejects.toThrow(/may force a user/);
  });

  // PgBouncer lists nothing of a `*` entry until a client comes for a database by it.
  it('refuses what a `*` entry would give, the first time anybody asks', async () => {
    const other = await ensureWorkerDatabase();
    for (const [others, says] of [
      [' pool_mode=session', /pool_mode of its own/],
      [forcedUser('auth'), /may force a user/],
    ] as const) {
      const own = await startOwnPooler({ ...RIGHT, wrong: { others } });
      const checked = { consoleUrl: own.consoleUrl, databaseUrls: [own.url('app', other)] };
      await expect(assertPoolerSettings(checked)).rejects.toThrow(says);
    }
  });

  it('never says the address or a password', async () => {
    await reloaded({ ...RIGHT, wrong: { settings: { pool_mode: 'session' } } }, /pool_mode/);
    const said = await refusal();
    for (const url of [pooler.consoleUrl, pooler.url('app')]) {
      const { password, host } = new URL(url);
      expect(said).not.toContain(password);
      expect(said).not.toContain(host);
    }
    await reloaded(RIGHT, null);
  });

  it('refuses a console that does not answer', async () => {
    const wrong = new URL(pooler.consoleUrl);
    wrong.password = 'not-the-password';
    await expect(check(wrong.href)).rejects.toThrow();
  });
});

describe('the role check after a reload', () => {
  /** What the application's work saw, one entry for each time it was let run. */
  const open = (seen: string[], through = pooler) => {
    const db: ShifaDb = createDb(through.url('app'), { max: 1 });
    const work = () =>
      db.withTenant(CTX, async (tx) => {
        const { rows } = await tx.execute<{ at: string }>(
          sql`select current_user || '@' || current_database() as at`,
        );
        seen.push(rows[0]?.at ?? '');
      });
    return { db, work };
  };
  const isRefused = (work: () => Promise<void>) =>
    work().then(
      () => false,
      (err: unknown) => String(err).includes('application role'),
    );
  const RIGHT_PLACE = `shifa_app@${POOLING_DATABASE}`;

  it('refuses every connection PgBouncer logs in as another role', async () => {
    // Its own: PgBouncer keeps a forced user until it restarts, even when the entry is corrected.
    const forced = await startOwnPooler(RIGHT);
    const seen: string[] = [];
    const before = open(seen, forced);
    try {
      await before.work();
      await forced.reload({ ...RIGHT, wrong: { entry: forcedUser('auth') } });
      // A client that was there keeps the pool of its own login; a new one gets the forced user.
      await waitFor(async () => {
        const after = open(seen, forced);
        return isRefused(after.work).finally(() => after.db.close());
      });
      await before.work().catch(() => undefined);
      expect(new Set(seen)).toEqual(new Set([RIGHT_PLACE]));
    } finally {
      await before.db.close();
    }
  });

  it('asks again when a checked connection reaches another server connection', async () => {
    // Another database, in which the application's role owns a table and so escapes FORCE RLS.
    const elsewhere = await ensureWorkerDatabase('9990');
    await superuserDb(elsewhere).execute(sql`create table if not exists owned_by_app (id integer)`);
    await superuserDb(elsewhere).execute(sql`alter table owned_by_app owner to shifa_app`);
    const seen: string[] = [];
    const { db, work } = open(seen);
    try {
      await work();
      await pooler.reload({ ...RIGHT, wrong: { entry: ` dbname=${elsewhere}` } });
      await waitFor(() => isRefused(work));
      expect(new Set(seen)).toEqual(new Set([RIGHT_PLACE]));
      await pooler.reload(RIGHT);
      await waitFor(async () => !(await isRefused(work)));
      expect(new Set(seen)).toEqual(new Set([RIGHT_PLACE]));
    } finally {
      await db.close();
      await superuserDb(elsewhere).execute(sql`drop table owned_by_app`);
    }
  });
});

describe('idle_in_transaction_session_timeout', () => {
  // Last: the servers PgBouncer keeps open have read the limit already.
  it('must be set on the database', async () => {
    await setIdleLimit(false);
    const fresh = await startOwnPooler(RIGHT);
    await expect(
      assertPoolerSettings({ consoleUrl: fresh.consoleUrl, databaseUrls: [fresh.url('app')] }),
    ).rejects.toThrow(/idle_in_transaction_session_timeout must be set/);
  });
});
