// The time limits of every transaction, the driver and a migration (OD-243): one locked table or a
// database that stops answering must fail a request in seconds and give its connection back, never
// hold the pool for every clinic.
import { connect, createServer, type Server, type Socket } from 'node:net';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, DatabaseUnavailableError, migrate, type Tx } from '../src/index.ts';
import { IDLE_IN_TRANSACTION_MS, LOCK_TIMEOUT_MS, STATEMENT_TIMEOUT_MS } from '../src/limits.ts';
import {
  harnessUrl,
  ownerDb,
  pooledTestDb,
  rawPooledAppDb,
  testAuthDb,
  testDb,
} from '../test-harness/index.ts';

const CTX = {
  tenantId: '0b4c1c62-4c39-4d39-9a43-6f1b8d1a0a01',
  userId: '5a6b7c8d-1e2f-4a3b-8c4d-5e6f7a8b9c03',
};

interface Limits extends Record<string, unknown> {
  lock: number;
  statement: number;
  idle: number;
}

const readLimits = async (tx: Pick<Tx, 'execute'>): Promise<Limits | undefined> => {
  const { rows } = await tx.execute<Limits>(
    sql`select (select setting::int from pg_settings where name = 'lock_timeout') as lock,
               (select setting::int from pg_settings where name = 'statement_timeout') as statement,
               (select setting::int from pg_settings
                 where name = 'idle_in_transaction_session_timeout') as idle`,
  );
  return rows[0];
};

const EXPECTED = {
  lock: LOCK_TIMEOUT_MS,
  statement: STATEMENT_TIMEOUT_MS,
  idle: IDLE_IN_TRANSACTION_MS,
};

/** Runs `work` while another transaction holds `table` locked against everyone. */
async function whileLocked(table: string, work: () => Promise<void>): Promise<void> {
  await ownerDb().transaction(async (tx) => {
    await tx.execute(sql`lock table ${sql.raw(table)} in access exclusive mode`);
    await work();
  });
}

describe('every transaction', () => {
  it('carries the limits, directly and through PgBouncer, as each role', async () => {
    expect(await testDb().withTenant(CTX, readLimits)).toEqual(EXPECTED);
    expect(await pooledTestDb().withTenant(CTX, readLimits)).toEqual(EXPECTED);
    expect(await testAuthDb().withAuth(readLimits)).toEqual(EXPECTED);
  });

  it('leaves none of them on the pooled connection', async () => {
    await pooledTestDb().withTenant(CTX, readLimits);
    expect(await readLimits(rawPooledAppDb())).toEqual({ lock: 0, statement: 0, idle: 0 });
  });

  it('gives up on a locked table with 55P03, and the one connection works again', async () => {
    const db = createDb(harnessUrl('app'), { max: 1 });
    try {
      await whileLocked('branch', async () => {
        const began = Date.now();
        await expect(
          db.withTenant(CTX, (tx) => tx.execute(sql`select 1 from branch`)),
        ).rejects.toMatchObject({ code: '55P03' });
        expect(Date.now() - began).toBeLessThan(LOCK_TIMEOUT_MS + 2_000);
        // Another table is served while the lock is still held.
        await db.withTenant(CTX, (tx) => tx.execute(sql`select 1 from patient`));
      });
      await db.withTenant(CTX, (tx) => tx.execute(sql`select 1 from branch`));
    } finally {
      await db.close();
    }
  });
});

describe('a migration', () => {
  it('that cannot take its lock fails with 55P03 instead of waiting', async () => {
    await whileLocked('drizzle.__drizzle_migrations', async () => {
      const error: unknown = await migrate(harnessUrl('owner')).catch((err: unknown) => err);
      const cause = (error as { cause?: unknown }).cause ?? error;
      expect(cause).toMatchObject({ code: '55P03' });
    });
  }, 20_000);
});

describe('a database that stops answering', () => {
  let stalled = false;
  let proxy: Server;
  let url = '';
  const sockets = new Set<Socket>();

  beforeAll(async () => {
    const target = new URL(harnessUrl('app'));
    const [host, port] = [target.hostname, Number(target.port)];
    proxy = createServer((client) => {
      const server = connect(port, host);
      for (const socket of [client, server]) {
        sockets.add(socket);
        socket.on('error', () => undefined);
      }
      client.on('data', (chunk) => {
        if (!stalled) server.write(chunk);
      });
      server.pipe(client);
      client.on('close', () => server.destroy());
    });
    await new Promise<void>((resolve) => {
      proxy.listen(0, '127.0.0.1', resolve);
    });
    const address = proxy.address();
    if (address === null || typeof address === 'string') throw new Error('no port');
    target.hostname = '127.0.0.1';
    target.port = String(address.port);
    url = target.toString();
  });

  afterAll(() => {
    for (const socket of sockets) socket.destroy();
    proxy.close();
  });

  it('fails the request once, by name, and a new connection serves the next', async () => {
    const db = createDb(url, { max: 1, queryTimeoutMs: 1_000, connectTimeoutMs: 1_000 });
    const probe = () => db.withTenant(CTX, (tx) => tx.execute(sql`select 1`));
    try {
      await probe();
      stalled = true;
      const began = Date.now();
      await expect(probe()).rejects.toBeInstanceOf(DatabaseUnavailableError);
      // One limit, not one more for each rollback.
      expect(Date.now() - began).toBeLessThan(1_900);
      // Nor can a new connection be opened.
      await expect(probe()).rejects.toBeInstanceOf(DatabaseUnavailableError);
      stalled = false;
      await probe();
    } finally {
      await db.close();
    }
  });
});
