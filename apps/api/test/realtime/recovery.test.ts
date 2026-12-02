// Spec A-05 criterion 19 (slice A-05-05; screen contract "reconnect → history recovery, else a
// full refetch"), with Centrifugo in Testcontainers: a client that was away while three signals
// were published gets them on reconnect, in order, with `recovered` true; when more were published
// than the history keeps (100), it reconnects with `recovered` false and refetches everything.
import { createTestTenants, fixtureId, testDb } from '@shifa/db/testing';
import type { ServerSubscribedContext } from 'centrifuge';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
  testClient,
} from './centrifugo.ts';

const TENANT = fixtureId('recovery tenant');
const BRANCH = fixtureId('recovery branch');
const USER = fixtureId('recovery user');
const QUEUE = fixtureId('recovery queue');
const channel = queueChannel(TENANT, BRANCH);

let centrifugo: TestCentrifugo;
let relay: RelayService;
let published = 0;

async function publish(versions: number[]): Promise<void> {
  await testDb().withTenant({ tenantId: TENANT, userId: USER }, async (tx) => {
    for (const version of versions) {
      await signal(tx, TENANT, BRANCH, { kind: 'queue', queueId: QUEUE, version });
    }
  });
  published += versions.length;
  relay.nudge();
}

/** Until the relay published everything written so far. */
async function drained(): Promise<void> {
  for (let i = 0; i < 200 && relay.stats().published < published; i++) {
    await new Promise((r) => setTimeout(r, 50));
  }
  expect(relay.stats().published).toBe(published);
}

const nextSubscribed = (client: TestClient) =>
  new Promise<ServerSubscribedContext>((resolve) => {
    client.client.once('subscribed', resolve);
  });

const versionsOf = (c: TestClient) =>
  c.received.map((r) => (r.data as { version: number }).version);

const subscriber = () =>
  testClient(
    centrifugo.wsUrl,
    connectionToken(centrifugo.tokenSecret, { sub: USER, channels: [channel] }),
  );

beforeAll(async () => {
  centrifugo = await startCentrifugo();
  await createTestTenants(TENANT);
  relay = new RelayService(
    testDb(),
    new CentrifugoPublisher({ apiUrl: centrifugo.apiUrl, apiKey: centrifugo.apiKey }),
    { intervalMs: 50, batch: 200 },
  );
  relay.start();
}, 120_000);

afterAll(async () => {
  await relay.stop();
  await centrifugo.container.stop();
});

describe('recovery after a reconnect', () => {
  it('recovers the signals missed while away, in order', async () => {
    const client = await subscriber();
    try {
      await publish([1]);
      await client.waitFor(1);
      client.client.disconnect();
      await publish([2, 3, 4]);
      await drained();
      const subscribed = nextSubscribed(client);
      client.client.connect();
      const ctx = await subscribed;
      expect(ctx.channel).toBe(channel);
      expect(ctx.wasRecovering).toBe(true);
      expect(ctx.recovered).toBe(true);
      await client.waitFor(4);
      expect(versionsOf(client)).toEqual([1, 2, 3, 4]);
    } finally {
      client.close();
    }
  });

  it('reports `recovered` false when the history no longer holds what was missed', async () => {
    const client = await subscriber();
    try {
      await publish([10]);
      await client.waitFor(1);
      client.client.disconnect();
      await publish(Array.from({ length: 110 }, (_, i) => 11 + i));
      await drained();
      const subscribed = nextSubscribed(client);
      client.client.connect();
      const ctx = await subscribed;
      expect(ctx.wasRecovering).toBe(true);
      expect(ctx.recovered).toBe(false);
    } finally {
      client.close();
    }
  });
});
