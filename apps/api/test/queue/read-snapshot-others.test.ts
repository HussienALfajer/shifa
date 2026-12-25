// The other multi-statement queue reads run in one snapshot too (`TenantDb.read`, see
// read-snapshot.test.ts): «دوري», the TV screen and the offline snapshot and changes. Their
// writes (the TV's seen mark, the audit rows, the device's billing mark) run in transactions of
// their own, never in the snapshot, where an update meeting a concurrent one fails with 40001.
// The public QR read also uses `read`, but its token lookup needs a real pool, so no test here
// pins that (public-queue.test.ts checks what it answers, not its isolation level).
import type { ShifaDb } from '@shifa/db';
import { describe, expect, it } from 'vitest';
import type { TenantDb } from '../../src/access/tenant-db.ts';
import type { CheckInCodes, ScreenDevices } from '../../src/modules/identity/index.ts';
import type { Who } from '../../src/modules/queue/access.ts';
import { QueueDayService } from '../../src/modules/queue/day-queue.service.ts';
import type { QueueMovesService } from '../../src/modules/queue/moves.service.ts';
import { OfflineService } from '../../src/modules/queue/offline.service.ts';
import { formatCursor } from '../../src/modules/queue/offline-store.ts';
import { ScreenDeviceService } from '../../src/modules/queue/screen-device.service.ts';
import type { ScreenChannels } from '../../src/modules/realtime/index.ts';
import type { Clock } from '../../src/platform/clock.ts';

const TENANT = '3d6f0a2e-1b7c-4e59-8a10-5c2b9e7d0a01';
const BRANCH = '0b4c1c62-4c39-4d39-9a43-6f1b8d1a0a01';
const SCREEN = '9a1e3c55-2d4b-4f6a-8b7c-1e2d3f4a5b02';
const NOW = new Date('2026-12-14T08:00:00Z');
const STOP = new Error('stopped at the snapshot');
const noDb = {} as ShifaDb;
const clock: Clock = { now: () => NOW };

/** A TenantDb that records each transaction's kind; `run` answers in order, `read` as given. */
function tenantsOf(runs: unknown[], read: () => Promise<unknown>) {
  const calls: string[] = [];
  const tenants = {
    run: () => {
      calls.push('run');
      return Promise.resolve(runs.shift() ?? null);
    },
    read: () => {
      calls.push('read');
      return read();
    },
  } as unknown as TenantDb;
  return { calls, tenants };
}

describe('«دوري» reads in one snapshot', () => {
  it('mine', async () => {
    const { calls, tenants } = tenantsOf([], () => Promise.reject(STOP));
    const who = { scope: { branchId: BRANCH } } as unknown as Who;
    await expect(new QueueDayService(tenants, clock).mine(who, BRANCH)).rejects.toBe(STOP);
    expect(calls).toEqual(['read']);
  });
});

describe('the TV screen marks itself seen, then reads in one snapshot', () => {
  function screen(lastSeenAt: Date | null) {
    const row = { id: SCREEN, branchId: BRANCH, tokenHash: 'h', lastSeenAt, lastSeenLive: true };
    const { calls, tenants } = tenantsOf([row], () => Promise.reject(STOP));
    const devices = {
      verify: () => ({ tenantId: TENANT, screenId: SCREEN, secretHash: 'h' }),
    } as unknown as ScreenDevices;
    const channels = {} as ScreenChannels;
    const codes = {} as CheckInCodes;
    const service = new ScreenDeviceService(tenants, clock, devices, channels, noDb, codes);
    return { calls, service };
  }

  it('a stale mark is written in its own transaction before the snapshot', async () => {
    const { calls, service } = screen(null);
    await expect(service.state('t', true)).rejects.toBe(STOP);
    // The token's lookup, the seen mark, the numbers.
    expect(calls).toEqual(['run', 'run', 'read']);
  });

  it('a fresh mark writes nothing', async () => {
    const { calls, service } = screen(new Date(NOW.getTime() - 1_000));
    await expect(service.state('t', true)).rejects.toBe(STOP);
    expect(calls).toEqual(['run', 'read']);
  });
});

describe('the offline pull reads in one snapshot and writes after it', () => {
  const who = {
    scope: { tenantId: TENANT, userId: 'u-1', branchId: BRANCH },
    principal: { sessionId: 's-1' },
  } as unknown as Who;
  const moves = { sweep: () => Promise.resolve() } as unknown as QueueMovesService;
  const offline = (tenants: TenantDb) => new OfflineService(tenants, clock, moves, noDb);

  it('snapshot: the reach, the pruning, the snapshot, then the audit and billing mark', async () => {
    const answer = { appointments: [], patients: [], deviceId: null, cursor: 'c', voice: null };
    const { calls, tenants } = tenantsOf([null, null, null], () =>
      Promise.resolve({ answer, billing: null }),
    );
    const got = await offline(tenants).snapshot(who, BRANCH, 'r-1');
    expect(calls).toEqual(['run', 'run', 'read', 'run']);
    expect(got).toEqual({ ...answer, billing: null, playList: null });
  });

  const since = formatCursor({ date: '2026-12-14', branchId: BRANCH, seq: 1, billing: false });

  it('changes without a chart sent: nothing written after the snapshot', async () => {
    const sent = { cursor: since, now: NOW.toISOString(), changes: [], more: false };
    const { calls, tenants } = tenantsOf([], () => Promise.resolve({ ...sent, device: null }));
    const got = await offline(tenants).changes(who, BRANCH, since, 'r-1');
    expect(calls).toEqual(['run', 'run', 'read']);
    expect(got).toEqual(sent);
  });

  it('changes with a chart sent: its audit row after the snapshot', async () => {
    const changes = [{ entity: 'patient', id: 'p-1', op: 'upsert', data: {} }];
    const sent = { cursor: since, now: NOW.toISOString(), changes, more: false };
    const { calls, tenants } = tenantsOf([], () => Promise.resolve({ ...sent, device: null }));
    const got = await offline(tenants).changes(who, BRANCH, since, 'r-1');
    expect(calls).toEqual(['run', 'run', 'read', 'run']);
    expect(got).toEqual(sent);
  });
});
