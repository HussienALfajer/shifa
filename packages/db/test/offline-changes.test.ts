// A-05-08 (spec A-05 criterion 21): the commit-ordered change counter. A write to a table of the
// day notes its change at COMMIT under the clinic's counter row, so numbers follow commit order:
// a change committed after a later-started one gets the later number, and a reader polling "after
// my cursor" never sees a number before every smaller one is visible (no change is skipped, even
// under many concurrent writers). A rolled-back write leaves no change and no gap; each clinic
// counts on its own.
import { randomUUID } from 'node:crypto';
import { and, asc, eq, gt } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { offlineChange, offlineCounter, queueOccurrence } from '../src/index.ts';
import {
  createTestTenants,
  fixtureId,
  insertBranch,
  insertMembership,
  syntheticPhones,
  testDb,
} from '../test-harness/index.ts';

const A = fixtureId('offline tenant A');
const B = fixtureId('offline tenant B');
const USER = fixtureId('offline user');
const DATE = '2026-12-05';
const [PHONE] = syntheticPhones(7_508, 1);

const parents = (tenantId: string) => ({
  branch: fixtureId(`offline branch ${tenantId}`),
  member: fixtureId(`offline member ${tenantId}`),
});

class Rollback extends Error {}

const inTenant = <T>(
  tenantId: string,
  fn: Parameters<ReturnType<typeof testDb>['withTenant']>[1],
) => testDb().withTenant({ tenantId, userId: USER }, fn) as Promise<T>;

/** A new occurrence of the clinic's doctor (shift start `minute`); its id. */
function occurrence(tenantId: string, minute: number) {
  const p = parents(tenantId);
  return {
    tenantId,
    id: randomUUID(),
    memberId: p.member,
    branchId: p.branch,
    queueDate: DATE,
    shiftStart: minute,
    startsAt: new Date('2026-12-05T06:00:00Z'),
    endsAt: new Date('2026-12-05T10:00:00Z'),
  };
}

/** The clinic's changes after `cursor`, oldest first, as the app reads them. */
function changesAfter(tenantId: string, cursor: number) {
  return testDb().withTenant({ tenantId, userId: USER }, (tx) =>
    tx
      .select({ seq: offlineChange.seq, entity: offlineChange.entity, id: offlineChange.entityId })
      .from(offlineChange)
      .where(and(eq(offlineChange.tenantId, tenantId), gt(offlineChange.seq, cursor)))
      .orderBy(asc(offlineChange.seq)),
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(async () => {
  await createTestTenants(A, B);
  for (const tenantId of [A, B]) {
    const p = parents(tenantId);
    await testDb().withTenant({ tenantId, userId: USER }, async (tx) => {
      await insertBranch(tx, { id: p.branch, tenantId });
      await insertMembership(tx, { id: p.member, tenantId, phone: PHONE ?? '' });
    });
  }
});

describe('the change counter', () => {
  it('numbers a change by its commit: one started first and committed last is never skipped', async () => {
    const first = occurrence(A, 540);
    const second = occurrence(A, 600);
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let wrote: () => void = () => undefined;
    const written = new Promise<void>((resolve) => {
      wrote = resolve;
    });
    // The first transaction writes and stays open; the second writes and commits meanwhile.
    const slow = inTenant(A, async (tx) => {
      await tx.insert(queueOccurrence).values(first);
      wrote();
      await held;
    });
    await written;
    await inTenant(A, (tx) => tx.insert(queueOccurrence).values(second));
    const seen = await changesAfter(A, 0);
    expect(seen.map((c) => c.id)).toEqual([second.id]);
    const cursor = seen.at(-1)?.seq ?? 0;
    release();
    await slow;
    const after = await changesAfter(A, cursor);
    expect(after.map((c) => c.id)).toEqual([first.id]);
    expect(after[0]?.seq).toBeGreaterThan(cursor);
    expect(after[0]?.entity).toBe('queue');
  });

  it('shows readers a gap-free prefix while 40 writers commit at once', async () => {
    const ids: string[] = [];
    const writers = Array.from({ length: 40 }, async (_, i) => {
      const row = occurrence(A, 600 + i);
      ids.push(row.id);
      await inTenant(A, async (tx) => {
        await tx.insert(queueOccurrence).values(row);
        await sleep(Math.floor(Math.random() * 15));
      });
    });
    const seen: string[] = [];
    let cursor = 0;
    const state = { done: false };
    const all = Promise.all(writers).then(() => {
      state.done = true;
    });
    for (;;) {
      const finished = state.done;
      const page = await changesAfter(A, cursor);
      for (const change of page) {
        // The next number after the cursor, every time: nothing smaller can still appear.
        expect(change.seq).toBe(cursor + 1);
        cursor = change.seq;
        seen.push(change.id);
      }
      if (finished) break;
      await sleep(2);
    }
    await all;
    expect(new Set(seen)).toEqual(new Set(ids));
    expect(seen).toHaveLength(40);
  });

  it('leaves no change and no gap for a rolled-back write; each clinic counts on its own', async () => {
    await inTenant(A, (tx) => tx.insert(queueOccurrence).values(occurrence(A, 540)));
    await expect(
      inTenant(A, async (tx) => {
        await tx.insert(queueOccurrence).values(occurrence(A, 600));
        throw new Rollback();
      }),
    ).rejects.toBeInstanceOf(Rollback);
    await inTenant(A, (tx) => tx.insert(queueOccurrence).values(occurrence(A, 660)));
    expect((await changesAfter(A, 0)).map((c) => c.seq)).toEqual([1, 2]);
    await inTenant(B, (tx) => tx.insert(queueOccurrence).values(occurrence(B, 540)));
    expect((await changesAfter(B, 0)).map((c) => c.seq)).toEqual([1]);
    const counters = await inTenant<{ value: number }[]>(A, (tx) =>
      tx.select({ value: offlineCounter.value }).from(offlineCounter),
    );
    expect(counters).toEqual([{ value: 2 }]);
  });

  it('notes an occurrence’s branch and date with each change', async () => {
    const row = occurrence(A, 540);
    await inTenant(A, (tx) => tx.insert(queueOccurrence).values(row));
    await inTenant(A, (tx) =>
      tx.update(queueOccurrence).set({ version: 2 }).where(eq(queueOccurrence.id, row.id)),
    );
    const rows = await inTenant<(typeof offlineChange.$inferSelect)[]>(A, (tx) =>
      tx.select().from(offlineChange).orderBy(asc(offlineChange.seq)),
    );
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      expect(r).toMatchObject({
        entity: 'queue',
        entityId: row.id,
        branchId: parents(A).branch,
        changeDate: DATE,
      });
    }
  });
});
