// Spec A-05 criteria 19, 20 (slice A-05-05; ADR-0015), with Centrifugo in Testcontainers: a signal
// written in a committed transaction reaches a subscribed client, nudged at once; a rolled-back one
// never does; one channel's signals arrive in write order; with Centrifugo unreachable the rows
// wait (back-off) and arrive once it is back; a row older than 10 minutes is dropped and counted;
// two relays share the work without publishing a row twice (SKIP LOCKED).
import { realtimeOutbox, type ShifaDb } from '@shifa/db';
import {
  createTestTenants,
  fixtureId,
  superuserDb,
  testDb,
  workerDatabaseName,
} from '@shifa/db/testing';
import { eq, sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  CentrifugoPublisher,
  queueChannel,
  RelayService,
  signal,
} from '../../src/modules/realtime/index.ts';
import {
  connectionToken,
  startCentrifugo,
  type TestCentrifugo,
  type TestClient,
  tcpGate,
  testClient,
} from './centrifugo.ts';

const TENANT = fixtureId('relay tenant');
const BRANCH = fixtureId('relay branch');
const OTHER_BRANCH = fixtureId('relay other branch');
const USER = fixtureId('relay user');
const QUEUE = fixtureId('relay queue');

let centrifugo: TestCentrifugo;
let db: ShifaDb;
const relays: RelayService[] = [];
const clients: TestClient[] = [];

const channel = queueChannel(TENANT, BRANCH);

function relayOn(apiUrl: string, intervalMs = 50): RelayService {
  const relay = new RelayService(
    db,
    new CentrifugoPublisher({ apiUrl, apiKey: centrifugo.apiKey }),
    { intervalMs },
  );
  relays.push(relay);
  return relay;
}

async function subscriber(channels = [channel]): Promise<TestClient> {
  const client = await testClient(
    centrifugo.wsUrl,
    connectionToken(centrifugo.tokenSecret, { sub: USER, channels }),
  );
  clients.push(client);
  return client;
}

async function write(versions: number[], branchId = BRANCH): Promise<void> {
  await db.withTenant({ tenantId: TENANT, userId: USER }, async (tx) => {
    for (const version of versions) {
      await signal(tx, TENANT, branchId, { kind: 'queue', queueId: QUEUE, version });
    }
  });
}

const versionsOf = (c: TestClient) =>
  c.received.map((r) => (r.data as { version: number }).version);

const pending = async () => {
  const { rows } = await superuserDb(workerDatabaseName()).execute<{ n: number }>(
    sql`select count(*)::int as n from realtime_outbox`,
  );
  return rows[0]?.n ?? 0;
};

/** The outbox once the relay settled its run (a client may see a row before it is deleted). */
const settled = async (ms = 3000) => {
  const until = Date.now() + ms;
  let n = await pending();
  while (n > 0 && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 50));
    n = await pending();
  }
  return n;
};

beforeAll(async () => {
  centrifugo = await startCentrifugo();
  db = testDb();
}, 120_000);

beforeEach(async () => {
  await createTestTenants(TENANT);
  await superuserDb(workerDatabaseName()).execute(sql`delete from realtime_outbox`);
});

afterEach(async () => {
  for (const r of relays.splice(0)) await r.stop();
  for (const c of clients.splice(0)) c.close();
});

afterAll(async () => {
  await centrifugo.container.stop();
});

describe('the relay', () => {
  it('publishes a committed signal to the subscribed client, nudged without the timer', async () => {
    const client = await subscriber();
    // A slow timer: only the nudge can deliver within the wait.
    const relay = relayOn(centrifugo.apiUrl, 60_000);
    relay.start();
    await write([1]);
    relay.nudge();
    await client.waitFor(1, 2000);
    expect(client.received).toEqual([
      expect.objectContaining({ channel, data: { kind: 'queue', queueId: QUEUE, version: 1 } }),
    ]);
    expect(await settled()).toBe(0);
    expect(relay.stats()).toMatchObject({ published: 1, failed: 0, dropped: 0 });
  });

  it('never publishes the signal of a rolled-back change', async () => {
    const client = await subscriber();
    relayOn(centrifugo.apiUrl).start();
    await expect(
      db.withTenant({ tenantId: TENANT, userId: USER }, async (tx) => {
        await signal(tx, TENANT, BRANCH, { kind: 'queue', queueId: QUEUE, version: 7 });
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    await write([8]);
    await client.waitFor(1);
    await new Promise((r) => setTimeout(r, 300));
    expect(versionsOf(client)).toEqual([8]);
  });

  it('keeps one channel in write order and another channel apart', async () => {
    const client = await subscriber();
    const other = await subscriber([queueChannel(TENANT, OTHER_BRANCH)]);
    await write([1, 2, 3]);
    await write([1], OTHER_BRANCH);
    await write([4, 5]);
    relayOn(centrifugo.apiUrl).start();
    await client.waitFor(5);
    await other.waitFor(1);
    expect(versionsOf(client)).toEqual([1, 2, 3, 4, 5]);
    const offsets = client.received.map((r) => r.offset ?? 0);
    expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
    expect(versionsOf(other)).toEqual([1]);
  });

  it('holds signals while Centrifugo is unreachable and delivers them when it is back', async () => {
    const client = await subscriber();
    const gate = await tcpGate(centrifugo.apiUrl);
    await gate.close();
    const relay = relayOn(gate.url);
    relay.start();
    await write([1, 2]);
    await new Promise((r) => setTimeout(r, 600));
    expect(client.received).toEqual([]);
    expect(relay.stats().failed).toBeGreaterThan(0);
    const { rows } = await superuserDb(workerDatabaseName()).execute<{ attempts: number }>(
      sql`select attempts from realtime_outbox order by id`,
    );
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.attempts >= 1)).toBe(true);
    await gate.open();
    // The first back-off is 1 s, then 2 s.
    await client.waitFor(2, 6000);
    expect(versionsOf(client)).toEqual([1, 2]);
    expect(await settled()).toBe(0);
    await gate.close();
  });

  it('drops a signal older than 10 minutes and counts it', async () => {
    const client = await subscriber();
    await write([1]);
    await superuserDb(workerDatabaseName())
      .update(realtimeOutbox)
      .set({ createdAt: new Date(Date.now() - 11 * 60_000) })
      .where(eq(realtimeOutbox.tenantId, TENANT));
    await write([2]);
    const relay = relayOn(centrifugo.apiUrl);
    relay.start();
    await client.waitFor(1);
    await new Promise((r) => setTimeout(r, 300));
    expect(versionsOf(client)).toEqual([2]);
    expect(relay.stats()).toMatchObject({ published: 1, dropped: 1 });
    expect(await settled()).toBe(0);
  });

  it('shares the work between two relays without publishing a row twice', async () => {
    const client = await subscriber();
    const versions = Array.from({ length: 30 }, (_, i) => i + 1);
    for (const v of versions) await write([v]);
    const a = relayOn(centrifugo.apiUrl, 10);
    const b = relayOn(centrifugo.apiUrl, 10);
    a.start();
    b.start();
    await client.waitFor(30);
    await new Promise((r) => setTimeout(r, 300));
    expect([...versionsOf(client)].sort((x, y) => x - y)).toEqual(versions);
    expect(a.stats().published + b.stats().published).toBe(30);
  });

  it('refuses a payload outside the strict signal schema', async () => {
    await expect(
      db.withTenant({ tenantId: TENANT, userId: USER }, (tx) =>
        signal(tx, TENANT, BRANCH, {
          kind: 'queue',
          queueId: QUEUE,
          version: 1,
          name: 'synthetic',
        } as never),
      ),
    ).rejects.toThrow();
    expect(await settled()).toBe(0);
  });
});
