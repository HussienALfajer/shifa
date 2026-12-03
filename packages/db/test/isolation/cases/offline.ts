// Isolation cases of the A-05-08 change counter: `offline_counter` holds a clinic's last change
// number (read, added and moved, never deleted) and `offline_change` the changes it numbers (ids,
// dates and numbers only; read, added and deleted after 36 h, never updated). The commit-time
// triggers of the day's tables write both as the writing member, under the tenant policy.
import { and, eq, gt } from 'drizzle-orm';
import { offlineChange, offlineCounter } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';

const BRANCH = fixtureId('isolation offline branch');
const APPOINTMENT = fixtureId('isolation offline appointment');
const DATE = '2026-12-05';

export const offlineCounterCase = defineIsolationCase({
  table: 'offline_counter',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(offlineCounter).values({ tenantId, value: 7, prunedThrough: 2 });
  },
  paths: {
    'the clinic’s counter (cursor, prune)': (tx) => tx.select().from(offlineCounter),
  },
});

export const offlineChangeCase = defineIsolationCase({
  table: 'offline_change',
  withoutPrivilege: ['update'],
  seed: async (tx, tenantId) => {
    await tx.insert(offlineChange).values({
      tenantId,
      seq: 7,
      entity: 'appointment',
      entityId: APPOINTMENT,
      branchId: BRANCH,
      changeDate: DATE,
    });
  },
  paths: {
    'a branch’s changes of a day after a cursor': (tx) =>
      tx
        .select()
        .from(offlineChange)
        .where(
          and(
            eq(offlineChange.branchId, BRANCH),
            eq(offlineChange.changeDate, DATE),
            gt(offlineChange.seq, 0),
          ),
        ),
    'changes older than the kept hours (prune)': (tx) =>
      tx.select().from(offlineChange).where(gt(offlineChange.seq, 0)),
  },
});
