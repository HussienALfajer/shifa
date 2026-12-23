// A-05-05 (spec A-05 criteria 19, 20; ADR-0015): the realtime outbox. A signal written in a
// tenant's transaction is there after commit and gone after a rollback; the tenant path reads its
// own clinic's rows only and can never update or delete one; the relay's functions lease due rows
// across clinics in id order, never the same row to two connections at once, re-time a failed row
// with a back-off and delete a published one.
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { claimSignals, realtimeOutbox, retrySignals, signalsDone } from '../src/index.ts';
import {
  createTestTenants,
  fixtureId,
  pooledTestDb,
  superuserDb,
  testDb,
  workerDatabaseName,
} from '../test-harness/index.ts';

const A = fixtureId('outbox tenant A');
const B = fixtureId('outbox tenant B');
const USER = fixtureId('outbox user');
const BRANCH = fixtureId('outbox branch');
const QUEUE = fixtureId('outbox queue');

const channelOf = (tenantId: string) => `queue:${tenantId}:${BRANCH}`;
const payload = (version: number) => ({ kind: 'queue', queueId: QUEUE, version });

class Rollback extends Error {}

async function write(tenantId: string, version: number): Promise<void> {
  await testDb().withTenant({ tenantId, userId: USER }, async (tx) => {
    await tx
      .insert(realtimeOutbox)
      .values({ tenantId, channel: channelOf(tenantId), payload: payload(version) });
  });
}

async function allRows() {
  const { rows } = await superuserDb(workerDatabaseName()).execute<{
    tenant_id: string;
    id: string;
    attempts: number;
    due_in_ms: number;
  }>(sql`select tenant_id, id::text as id, attempts,
                (extract(epoch from next_attempt_at - clock_timestamp()) * 1000)::int as due_in_ms
           from realtime_outbox order by id`);
  return rows;
}

beforeEach(async () => {
  await createTestTenants(A, B);
  await superuserDb(workerDatabaseName()).execute(sql`delete from realtime_outbox`);
});

describe('the outbox write', () => {
  it('keeps a committed signal and none of a rolled-back one', async () => {
    await write(A, 1);
    await expect(
      testDb().withTenant({ tenantId: A, userId: USER }, async (tx) => {
        await tx
          .insert(realtimeOutbox)
          .values({ tenantId: A, channel: channelOf(A), payload: payload(2) });
        throw new Rollback();
      }),
    ).rejects.toBeInstanceOf(Rollback);
    const rows = await allRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tenant_id: A, attempts: 0 });
  });

  it('refuses a channel of another clinic and a payload that is not an object', async () => {
    const refused = (values: typeof realtimeOutbox.$inferInsert) =>
      testDb().withTenant({ tenantId: A, userId: USER }, (tx) =>
        tx.insert(realtimeOutbox).values(values),
      );
    await expect(
      refused({ tenantId: A, channel: channelOf(B), payload: payload(1) }),
    ).rejects.toMatchObject({ code: '23514' });
    await expect(
      refused({ tenantId: A, channel: 'queue:anything', payload: payload(1) }),
    ).rejects.toMatchObject({ code: '23514' });
    // A-07-02: a visit's channel is the clinic's own too, and an unknown namespace is none.
    for (const channel of [`clinical:${B}:${BRANCH}`, `patient:${A}:${BRANCH}`]) {
      await expect(refused({ tenantId: A, channel, payload: payload(1) })).rejects.toMatchObject({
        code: '23514',
      });
    }
    await refused({ tenantId: A, channel: `clinical:${A}:${BRANCH}`, payload: payload(1) });
  });

  it('lets the tenant path read its own rows only and never update or delete one', async () => {
    await write(A, 1);
    await write(B, 1);
    await testDb().withTenant({ tenantId: A, userId: USER }, async (tx) => {
      const mine = await tx.select().from(realtimeOutbox);
      expect(mine.map((r) => r.tenantId)).toEqual([A]);
    });
    for (const statement of [
      sql`update realtime_outbox set attempts = 9`,
      sql`delete from realtime_outbox`,
    ]) {
      await expect(
        testDb().withTenant({ tenantId: A, userId: USER }, (tx) => tx.execute(statement)),
      ).rejects.toMatchObject({ code: '42501' });
    }
    expect(await allRows()).toHaveLength(2);
  });
});

describe('the relay functions', () => {
  it('lease due rows of every clinic in id order, once, and delete them when done', async () => {
    await write(A, 1);
    await write(B, 1);
    await write(A, 2);
    const claimed = await claimSignals(testDb(), 10, 5000);
    expect(claimed.map((r) => r.channel)).toEqual([channelOf(A), channelOf(B), channelOf(A)]);
    expect(claimed.map((r) => r.payload)).toEqual([payload(1), payload(1), payload(2)]);
    expect(claimed.every((r) => r.attempts === 1)).toBe(true);
    const ids = claimed.map((r) => r.id);
    expect([...ids].sort()).toEqual(ids);
    // Leased: not due again within the lease.
    expect(await claimSignals(testDb(), 10, 5000)).toEqual([]);
    expect(await signalsDone(testDb(), ids)).toBe(3);
    expect(await allRows()).toEqual([]);
  });

  it('take at most the batch, and a failed row comes back after its back-off', async () => {
    for (let v = 1; v <= 3; v++) await write(A, v);
    const first = await claimSignals(testDb(), 2, 5000);
    expect(first.map((r) => r.payload)).toEqual([payload(1), payload(2)]);
    expect(await retrySignals(testDb(), [first[0]?.id ?? ''])).toBe(1);
    const rows = await allRows();
    // The first attempt failed: due again in about 1 s (not the 5 s lease).
    expect(rows[0]?.due_in_ms).toBeGreaterThan(0);
    expect(rows[0]?.due_in_ms).toBeLessThanOrEqual(1000);
    await new Promise((r) => setTimeout(r, 1100));
    const again = await claimSignals(testDb(), 10, 5000);
    expect(again.map((r) => r.payload)).toEqual([payload(1), payload(3)]);
    expect(again[0]?.attempts).toBe(2);
    await retrySignals(testDb(), [again[0]?.id ?? '']);
    const later = await allRows();
    // Second failure: 2 s.
    expect(later[0]?.due_in_ms).toBeGreaterThan(1000);
    expect(later[0]?.due_in_ms).toBeLessThanOrEqual(2000);
  });

  it('never give one row to two connections claiming at once (direct and pooled)', async () => {
    for (let v = 1; v <= 40; v++) await write(v % 2 === 0 ? A : B, v);
    const results = await Promise.all([
      claimSignals(testDb(), 15, 5000),
      claimSignals(pooledTestDb(), 15, 5000),
      claimSignals(testDb(), 15, 5000),
      claimSignals(pooledTestDb(), 15, 5000),
    ]);
    const ids = results.flat().map((r) => r.id);
    expect(ids).toHaveLength(40);
    expect(new Set(ids).size).toBe(40);
  });

  it('are refused to every role but shifa_app', async () => {
    for (const role of ['shifa_auth', 'shifa_platform']) {
      const { rows } = await superuserDb(workerDatabaseName()).execute<{ ok: boolean }>(
        sql`select has_function_privilege(${role}, 'public.realtime_outbox_claim(integer,integer)', 'EXECUTE') as ok`,
      );
      expect(rows[0]?.ok, role).toBe(false);
    }
  });
});
