// A-05-05 security review 1: the relay's functions act only outside a tenant context. Called
// inside a clinic's transaction (a mistaken caller, or an injection on a tenant path), the claim
// leases nothing, done and retry change nothing, and the backlog counts nothing; the relay's own
// path (no context) still works.
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { claimSignals, realtimeOutbox } from '../src/index.ts';
import {
  createTestTenants,
  fixtureId,
  superuserDb,
  testDb,
  workerDatabaseName,
} from '../test-harness/index.ts';

const A = fixtureId('outbox gate tenant A');
const B = fixtureId('outbox gate tenant B');
const USER = fixtureId('outbox gate user');
const BRANCH = fixtureId('outbox gate branch');
const QUEUE = fixtureId('outbox gate queue');

beforeEach(async () => {
  await createTestTenants(A, B);
  await superuserDb(workerDatabaseName()).execute(sql`delete from realtime_outbox`);
  for (const tenantId of [A, B]) {
    await testDb().withTenant({ tenantId, userId: USER }, (tx) =>
      tx.insert(realtimeOutbox).values({
        tenantId,
        channel: `queue:${tenantId}:${BRANCH}`,
        payload: { kind: 'queue', queueId: QUEUE, version: 1 },
      }),
    );
  }
});

describe('the relay functions inside a tenant context', () => {
  it('see and change nothing', async () => {
    const ids = (
      await superuserDb(workerDatabaseName()).execute<{ id: string }>(
        sql`select id::text as id from realtime_outbox`,
      )
    ).rows.map((r) => r.id);
    const inA = await testDb().withTenant({ tenantId: A, userId: USER }, async (tx) => ({
      claimed: (await tx.execute(sql`select * from realtime_outbox_claim(10, 5000)`)).rows,
      done: (
        await tx.execute<{ n: number }>(
          sql`select realtime_outbox_done(${`{${ids.join(',')}}`}::uuid[]) as n`,
        )
      ).rows[0]?.n,
      retried: (
        await tx.execute<{ n: number }>(
          sql`select realtime_outbox_retry(${`{${ids.join(',')}}`}::uuid[]) as n`,
        )
      ).rows[0]?.n,
      backlog: (
        await tx.execute<{ pending: number }>(sql`select pending from realtime_outbox_backlog()`)
      ).rows[0]?.pending,
    }));
    expect(inA).toEqual({ claimed: [], done: 0, retried: 0, backlog: 0 });
    const { rows } = await superuserDb(workerDatabaseName()).execute<{ attempts: number }>(
      sql`select attempts from realtime_outbox`,
    );
    expect(rows.map((r) => r.attempts)).toEqual([0, 0]);
    // The relay's path, without a context, still leases both clinics' rows.
    expect(await claimSignals(testDb(), 10, 5000)).toHaveLength(2);
  });
});
