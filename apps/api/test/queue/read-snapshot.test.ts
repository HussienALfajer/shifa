// The queue's staff reads run in one snapshot (`TenantDb.read`): a card's version and its entries
// from the same moment. Under READ COMMITTED a write committing between `loadDay` and the versions
// gave a version newer than the entries, and the board ignored that write's signal (the
// clinic-web-a05-board (2) flake). The database side is pinned in packages/db with-tenant.test.ts;
// this pins that the reads ask for it.
import type { Tx } from '@shifa/db';
import { describe, expect, it } from 'vitest';
import type { RequestScope } from '../../src/access/index.ts';
import type { TenantDb } from '../../src/access/tenant-db.ts';
import type { Clock } from '../../src/platform/clock.ts';
import type { Who } from '../../src/modules/queue/access.ts';
import type { QueueMovesService } from '../../src/modules/queue/moves.service.ts';
import { QueueReadsService } from '../../src/modules/queue/reads.service.ts';

const BRANCH = '0b4c1c62-4c39-4d39-9a43-6f1b8d1a0a01';
const QUEUE = '7e2f5d10-93a4-4b8e-8f6c-2c4f1d9b0b02';
const STOP = new Error('stopped at the transaction');

function service() {
  const calls: string[] = [];
  const tenants = {
    // `list` resolves the occurrence's branch first (null: the session's branch).
    run: (_scope: RequestScope, _fn: (tx: Tx) => Promise<unknown>) => {
      calls.push('run');
      return Promise.resolve(null);
    },
    read: (_scope: RequestScope, _fn: (tx: Tx) => Promise<unknown>) => {
      calls.push('read');
      return Promise.reject(STOP);
    },
  } as unknown as TenantDb;
  const moves = { sweep: () => Promise.resolve() } as unknown as QueueMovesService;
  const clock: Clock = { now: () => new Date('2026-12-14T08:00:00Z') } as Clock;
  return { calls, reads: new QueueReadsService(tenants, clock, moves) };
}

const who = { scope: { branchId: BRANCH } } as unknown as Who;

describe('the queue reads take one snapshot', () => {
  it('today', async () => {
    const { calls, reads } = service();
    await expect(reads.today(who, BRANCH, 'r-1')).rejects.toBe(STOP);
    expect(calls).toEqual(['read']);
  });

  it('search', async () => {
    const { calls, reads } = service();
    await expect(reads.search(who, { branchId: BRANCH, text: 'أحمد' }, 'r-1')).rejects.toBe(STOP);
    expect(calls).toEqual(['read']);
  });

  it('list (after the branch lookup)', async () => {
    const { calls, reads } = service();
    await expect(reads.list(who, QUEUE, 'r-1')).rejects.toBe(STOP);
    expect(calls).toEqual(['run', 'read']);
  });
});
