// How an export is made and how it ends (spec A-12 criteria 38–41; slice A-12-04): one at a time on
// the platform, stopped with its process and begun again by its starter, given up after three tries,
// ended with the starter's role, and deleted 72 hours after it was ready. The storage is real; it is
// held or made to fail at the one call the runner writes its parts with.
import { FileLink } from '@shifa/contracts';
import {
  clinicExport,
  DatabaseUnavailableError,
  permissionOverride,
  roleAssignment,
} from '@shifa/db';
import { ObjectMissingError, StorageUnavailableError } from '@shifa/storage';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { jobScope, TenantDb } from '../../src/access/index.ts';
import { ExportCleaner } from '../../src/modules/exports/export-cleaner.ts';
import { ExportJob } from '../../src/modules/exports/export-job.ts';
import { partsLeft } from '../../src/modules/exports/export-store.ts';
import { MadeFilesSweep } from '../../src/modules/exports/made-files-sweep.ts';
import { EXPORT_PIECE, ExportStorage } from '../../src/modules/files/index.ts';
import { objectCount } from '../files/support.ts';
import { PASSWORD } from '../identity/support.ts';
import { platformApp } from '../platform/support.ts';
import type { TestApp } from '../support.ts';
import {
  type Clinic,
  errorCode,
  type TeamWorld,
  teamWorld,
  tenantAuditRows,
} from '../team/support.ts';
import {
  ARCHIVE,
  bytesOf,
  dayClock,
  db,
  downloaded,
  ended,
  job,
  linkOf,
  made,
  nextDay,
  pageOf,
  partRows,
  quick,
  removeOf,
  restartOf,
  rowOf,
  startOf,
  statusOf,
} from './support.ts';
import { openZip } from './zip-reader.ts';

let garage: TestGarage;
let w: TeamWorld;
/** Of the last test: made before the clock passes the day. */
let next: Clinic;

beforeAll(async () => {
  garage = await startGarage();
  w = await teamWorld(dayClock(), 2028_01_13, { storage: garage.config });
  quick(w.app);
}, 300_000);

afterAll(async () => {
  await w.app.app.close();
  await garage.stop();
});

afterEach(async () => {
  vi.restoreAllMocks();
  quick(w.app);
  await ended(w.app);
});

/** Holds every write of a part until `release`; `reached` when the first is there. */
function held(app: TestApp = w.app) {
  const storage = app.app.get(ExportStorage);
  const write = storage.write.bind(storage);
  const gate = Promise.withResolvers<undefined>();
  const first = Promise.withResolvers<undefined>();
  vi.spyOn(storage, 'write').mockImplementation(async (...args) => {
    first.resolve(undefined);
    await gate.promise;
    return write(...args);
  });
  return {
    reached: first.promise,
    release: () => {
      gate.resolve(undefined);
    },
  };
}
const deletions = async (c: Clinic) =>
  (await tenantAuditRows(c.clinicId))
    .filter((r) => r.event === 'clinic.export_deleted')
    .map((r) => r.data);
const until = (check: () => Promise<boolean>) =>
  vi.waitFor(
    async () => {
      expect(await check()).toBe(true);
    },
    { timeout: 10_000, interval: 30 },
  );
const stateOf = async (c: Clinic, id: string) =>
  job(await statusOf(w, c.owner.cookie, id), 200).state;

// First: Nest's logger is the last application's, and a test below starts another.
it('the logs of one that failed hold its ids, neither password nor a phone', async () => {
  const c = await w.clinic();
  vi.spyOn(w.app.app.get(ExportStorage), 'write').mockRejectedValue(new ObjectMissingError('t'));
  const { id } = job(await startOf(w, c.owner));
  await ended(w.app);
  const about = w.app.logs.records().filter((r) => r['context'] === 'Exports');
  expect(JSON.stringify(about)).toContain('an export failed');
  expect(JSON.stringify(about)).toContain(id);
  const text = w.app.logs.text();
  for (const secret of [ARCHIVE, PASSWORD, c.ownerPhone]) expect(text).not.toContain(secret);
});

describe('the line', () => {
  it('one is made at a time; the next says its place, and a clinic has one', async () => {
    const [a, b] = [await w.clinic(), await w.clinic()];
    const gate = held();
    const first = job(await startOf(w, a.owner));
    await gate.reached;
    const second = job(await startOf(w, b.owner));
    expect(second).toMatchObject({ state: 'waiting', place: 1, step: null, allowed: ['cancel'] });
    const running = job(await statusOf(w, a.owner.cookie, first.id), 200);
    expect(running).toMatchObject({ state: 'running', place: null, allowed: ['cancel'] });
    expect(running.step).not.toBeNull();
    const more = await startOf(w, a.owner);
    expect([more.statusCode, errorCode(more)]).toEqual([409, 'export_running']);
    gate.release();
    await ended(w.app);
    expect([await stateOf(a, first.id), await stateOf(b, second.id)]).toEqual(['ready', 'ready']);
  });

  it('one that is cancelled ends at once, leaves nothing and does not count', async () => {
    const c = await w.clinic();
    const gate = held();
    const { id } = job(await startOf(w, c.owner));
    await gate.reached;
    expect(job(await removeOf(w, c.owner.cookie, id), 200).state).toBe('deleted');
    gate.release();
    await ended(w.app);
    expect(await partRows(id)).toEqual([]);
    expect((await rowOf(id)).purgeOwed).toBe(false);
    expect(await objectCount(garage, c.clinicId)).toBe(0);
    expect((await made(w, c.owner)).state).toBe('ready');
  });
});

describe('a process that ends', () => {
  it('killed: the export has stopped, and begins again with the password alone', async () => {
    const c = await w.clinic();
    // Nothing renews the lease any more, as when the process is gone.
    quick(w.app, { pulseMs: 60_000 });
    const gate = held();
    const { id } = job(await startOf(w, c.owner));
    await gate.reached;
    const early = await restartOf(w, c.owner, id);
    expect([early.statusCode, errorCode(early)]).toEqual([409, 'not_stopped']);
    w.clock.advanceBy(61_000);
    expect(job(await statusOf(w, c.owner.cookie, id), 200)).toMatchObject({
      state: 'stopped',
      place: null,
      step: null,
      allowed: ['restart', 'delete'],
    });
    const before = await rowOf(id);
    const { runId } = before;
    const common = await restartOf(w, c.owner, id, 'manchesterunited');
    expect(common.statusCode).toBe(400);
    expect(common.body).toContain('archive_password_easy');
    vi.restoreAllMocks();
    // Clinical content the starter may read no more; and a notice another owner put away.
    const where = eq(clinicExport.id, id);
    await db().update(clinicExport).set({ clinical: true }).where(where);
    expect((await restartOf(w, c.owner, id)).statusCode).toBe(403);
    await db()
      .update(clinicExport)
      .set({ clinical: false, dismissedBy: [id] })
      .where(where);
    const again = job(await restartOf(w, c.owner, id));
    expect(again).toMatchObject({ id, state: 'waiting', progressPct: 0 });
    expect((await rowOf(id)).dismissedBy).toEqual([]);
    gate.release();
    await ended(w.app);
    const ready = job(await statusOf(w, c.owner.cookie, id), 200);
    expect(ready.state).toBe('ready');
    expect((await rowOf(id)).runId).not.toBe(runId);
    expect(openZip(await downloaded(w, c.owner, ready), ARCHIVE).has('manifest.json')).toBe(true);
    const parts = await partRows(id);
    expect(parts.map((p) => p.n)).toEqual(ready.parts.map((p) => p.n));
    // A clean-up that read the row before it began again finds nothing of the new run.
    const scope = jobScope({ tenantId: c.clinicId });
    const stale = { ...before, state: 'stopped' as const };
    const left = await w.app.app.get(TenantDb).run(scope, (tx) => partsLeft(tx, stale));
    expect(left).toEqual([]);
    expect(await rowOf(id)).toMatchObject({ purgeOwed: false, state: 'ready' });
  });

  it('closed: it says so itself, and the next process removes what was written', async () => {
    const c = await w.clinic();
    const own = await platformApp(w.clock, { storage: garage.config });
    quick(own);
    const there: TeamWorld = { ...w, app: own };
    const gate = held(own);
    const { id } = job(await startOf(there, c.owner));
    await gate.reached;
    // What closing the application calls; its database pools are the other application's too.
    await own.app.get(ExportCleaner).beforeApplicationShutdown();
    const closing = own.app.get(ExportJob).beforeApplicationShutdown();
    gate.release();
    await closing;
    expect(await rowOf(id)).toMatchObject({ state: 'stopped', leaseUntil: null, purgeOwed: true });
    expect(await partRows(id)).not.toEqual([]);
    await w.app.app.get(MadeFilesSweep).run();
    expect(await partRows(id)).toEqual([]);
    expect((await rowOf(id)).purgeOwed).toBe(false);
    // Not counted: another one may start instead, and takes its place.
    const next = await made(w, c.owner);
    expect(next.state).toBe('ready');
    expect((await rowOf(id)).state).toBe('deleted');
    expect(await deletions(c)).toEqual([{ why: 'replaced' }]);
  });
});

it('an archive of several parts is one file again, and a range crosses its pieces', async () => {
  const { bytes, perPart } = EXPORT_PIECE;
  Object.assign(EXPORT_PIECE, { bytes: 9_000, perPart: 3 });
  try {
    const c = await w.clinic();
    const ready = await made(w, c.owner);
    expect(ready.parts.length).toBeGreaterThan(2);
    expect(ready.parts.slice(0, -1).every((p) => p.bytes === 27_000)).toBe(true);
    expect(ready.parts[1]?.name).toMatch(/\.zip\.002$/);
    const whole = await downloaded(w, c.owner, ready);
    expect(openZip(whole, ARCHIVE).has('manifest.json')).toBe(true);
    const { url } = FileLink.parse((await linkOf(w, c.owner.cookie, ready.id, 2)).json());
    const some = await bytesOf(w, c.owner.cookie, url, { range: 'bytes=8990-18010' });
    expect(some.statusCode).toBe(206);
    expect(some.rawPayload.equals(whole.subarray(27_000 + 8_990, 27_000 + 18_011))).toBe(true);
  } finally {
    Object.assign(EXPORT_PIECE, { bytes, perPart });
  }
});

it('clinical content is downloaded only while its starter may read it', async () => {
  const c = await w.clinic();
  const { id } = await made(w, c.owner);
  const where = eq(clinicExport.id, id);
  // The owner's right to read notes ended after the export was made (criterion 34).
  await db().update(clinicExport).set({ clinical: true }).where(where);
  const refused = await linkOf(w, c.owner.cookie, id);
  expect([refused.statusCode, errorCode(refused)]).toEqual([403, 'forbidden']);
  expect((await partRows(id)).every((p) => p.downloadedAt === null)).toBe(true);
  // A link taken before does not outlive the right.
  await db().update(clinicExport).set({ clinical: false }).where(where);
  const { url } = FileLink.parse((await linkOf(w, c.owner.cookie, id)).json());
  await db().update(clinicExport).set({ clinical: true }).where(where);
  expect((await bytesOf(w, c.owner.cookie, url)).statusCode).toBe(404);
  // Turned on again: the same export is there.
  await db().insert(permissionOverride).values({
    tenantId: c.clinicId,
    membershipId: c.ownerMembershipId,
    key: 'clinical.notes.view',
    granted: true,
  });
  expect((await bytesOf(w, c.owner.cookie, url)).statusCode).toBe(200);
  expect((await linkOf(w, c.owner.cookie, id)).statusCode).toBe(200);
});

describe('what goes wrong', () => {
  it('a database that does not answer for a moment ends nothing', async () => {
    const [a, b] = [await w.clinic(), await w.clinic()];
    const gate = held();
    const first = job(await startOf(w, a.owner));
    await gate.reached;
    const second = job(await startOf(w, b.owner));
    const tenants = w.app.app.get(TenantDb);
    const run = tenants.run.bind(tenants);
    const failures = new Map<string, number>();
    vi.spyOn(tenants, 'run').mockImplementation((scope, work) => {
      // Each of the runner's own steps, twice.
      const step = ['endPart', 'beginPart', '#ready', 'exportsAhead'].find((name) =>
        String(work).includes(name),
      );
      const failed = failures.get(step ?? '') ?? 0;
      if (step === undefined || failed === 2) return run(scope, work);
      failures.set(step, failed + 1);
      return Promise.reject(new DatabaseUnavailableError(new Error('test')));
    });
    await until(() => Promise.resolve(failures.get('exportsAhead') === 2));
    gate.release();
    await ended(w.app);
    expect([...failures.keys()].sort()).toEqual(['#ready', 'beginPart', 'endPart', 'exportsAhead']);
    expect([await stateOf(a, first.id), await stateOf(b, second.id)]).toEqual(['ready', 'ready']);
  });

  it.each([
    ['a storage that does not answer', () => new StorageUnavailableError('test')],
    ['a step that fails', () => new Error('test')],
  ])('%s is tried three times, then it failed and nothing stays', async (_, error) => {
    const c = await w.clinic();
    const write = vi
      .spyOn(w.app.app.get(ExportStorage), 'write')
      .mockImplementation(() => Promise.reject(error()));
    const { id } = job(await startOf(w, c.owner));
    await ended(w.app);
    expect(write).toHaveBeenCalledTimes(3);
    const failed = job(await statusOf(w, c.owner.cookie, id), 200);
    expect(failed).toMatchObject({ state: 'failed', parts: [], allowed: [] });
    expect(await partRows(id)).toEqual([]);
    vi.restoreAllMocks();
    // Not counted: today's is still to be made.
    expect((await pageOf(w, c.owner.cookie)).nextAllowedAt).toBeNull();
    expect((await made(w, c.owner)).state).toBe('ready');
  });

  it('a storage away before the start: nothing begins', async () => {
    const c = await w.clinic();
    vi.spyOn(w.app.app.get(ExportStorage), 'ready').mockRejectedValue(
      new StorageUnavailableError('test'),
    );
    const res = await startOf(w, c.owner, { password: 'not even looked at' });
    expect([res.statusCode, errorCode(res)]).toEqual([503, 'storage_unavailable']);
    expect((await pageOf(w, c.owner.cookie)).log).toEqual([]);
  });

  it('a starter who is no longer an owner: it stops and is deleted', async () => {
    const c = await w.clinic();
    const gate = held();
    const { id } = job(await startOf(w, c.owner));
    await gate.reached;
    await db()
      .delete(roleAssignment)
      .where(
        and(eq(roleAssignment.membershipId, c.ownerMembershipId), eq(roleAssignment.role, 'owner')),
      );
    await until(async () => (await rowOf(id)).leaseUntil !== null);
    await new Promise((done) => setTimeout(done, 300));
    gate.release();
    await w.app.app.get(ExportJob).settled();
    expect(await rowOf(id)).toMatchObject({ state: 'deleted', endedBy: null });
    expect(await deletions(c)).toEqual([{ why: 'role_lost' }]);
    expect(await partRows(id)).toEqual([]);
  });
});

// Last: the clock passes every session's limit.
describe('72 hours', () => {
  it('a day after its start a stopped one begins again no more', async () => {
    const c = await w.clinic();
    next = await w.clinic();
    quick(w.app, { pulseMs: 60_000 });
    const gate = held();
    const { id } = job(await startOf(w, c.owner));
    await gate.reached;
    w.clock.advanceBy(61_000);
    gate.release();
    await ended(w.app);
    const owner = await nextDay(w, c, c.owner);
    const late = job(await statusOf(w, owner.cookie, id), 200);
    expect([late.state, late.allowed]).toEqual(['stopped', ['delete']]);
    const refused = await restartOf(w, owner, id);
    expect([refused.statusCode, errorCode(refused)]).toEqual([410, 'expired']);
  });

  it('then its parts are deleted, whoever looks or not; its line stays', async () => {
    const c = { ...next, owner: { ...next.owner, ...(await nextDay(w, next, next.owner, 0)) } };
    const ready = await made(w, c.owner);
    expect(await objectCount(garage, c.clinicId)).toBeGreaterThan(0);
    const owner = await nextDay(w, c, c.owner, 71);
    expect(await stateOf({ ...c, owner: { ...c.owner, ...owner } }, ready.id)).toBe('ready');
    w.clock.advanceBy(3_600_000 - 30_000);
    // Over by the clock, before anything removed it.
    await w.app.app.get(MadeFilesSweep).run();
    const row = await rowOf(ready.id);
    expect(row).toMatchObject({ state: 'expired', endedBy: null, purgeOwed: false });
    expect((await partRows(ready.id)).map((p) => [p.wrappedKey, p.sha256])).toEqual(
      ready.parts.map((p) => [null, p.sha256]),
    );
    expect(await objectCount(garage, c.clinicId)).toBe(0);
    expect(await deletions(c)).toEqual([{ why: 'expired' }]);
    const back = await nextDay(w, c, owner, 0);
    const [line] = (await pageOf(w, back.cookie)).log;
    expect(line).toMatchObject({ state: 'expired', allowed: [] });
    expect(line?.parts.length).toBe(ready.parts.length);
    const link = await linkOf(w, back.cookie, ready.id);
    expect([link.statusCode, errorCode(link)]).toEqual([410, 'expired']);
  });
});
