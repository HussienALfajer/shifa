// Backlog A-05-09 N5 (slice A-05-13): one command whose apply fails with an unexpected error (not a
// conflict, not a refusal, not a transient database error) is stored as `rejected` `server_error`
// and the upload goes on, so one bad command never blocks the device's outbox for ever; a repeat
// of it answers the same. A transient failure (a serialization failure, a lost connection) still
// stops the upload with 503 so the device retries the rest with the same ids; the upload's audit
// row is written in either case, for the commands applied before the stop.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { OfflineApply } from '../../src/modules/queue/offline-apply.ts';
import { TRIES } from '../../src/modules/queue/offline-slow.ts';
import {
  arrived,
  cardOf,
  type DayWorld,
  dayWorld,
  type Member,
  moveTo,
  slotAt,
  today,
} from '../queue/support.ts';
import { type Cmd, cmd, deviceOf, sync, syncAudit, uploadOf } from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let device = '';
let queueId = '';
const ids: string[] = [];
const id = (i: number) => ids[i] ?? '';

beforeAll(async () => {
  w = await dayWorld(2026_12_133);
  doctor = await w.doctor();
  for (const time of ['09:00', '09:10', '09:20', '09:30', '09:40', '09:50', '10:00', '10:10']) {
    ids.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  device = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  await moveTo(w, '09:00');
  await arrived(w, id(0));
  queueId = cardOf(await today(w), doctor.membershipId).queueId;
}, 240_000);

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await w.world.app.app.close();
});

/** Makes the apply of `bad` throw `error`; every other command applies as usual. */
function failing(bad: Cmd, error: Error) {
  const apply = w.world.app.app.get(OfflineApply);
  const real = apply.apply.bind(apply);
  vi.spyOn(apply, 'apply').mockImplementation((ctx, c) =>
    c.commandId === bad.commandId ? Promise.reject(error) : real(ctx, c),
  );
}

const arrive = (i: number) => cmd(w, 'arrive', { appointmentId: id(i) });

describe('a command that fails unexpectedly', () => {
  it('is rejected server_error and the commands after it still apply', async () => {
    const [first, bad, last] = [arrive(1), arrive(2), arrive(3)];
    failing(bad, new TypeError('broken'));
    const results = await sync(w, w.desk.cookie, device, [first, bad, last]);
    expect(results.map((r) => r.outcome)).toEqual(['applied', 'rejected', 'applied']);
    expect(results[1]?.rejected?.code).toBe('server_error');
    const waiting = cardOf(await today(w), doctor.membershipId).waiting.map((e) => e.appointmentId);
    expect(waiting).toEqual(expect.arrayContaining([id(1), id(3)]));
    expect(waiting).not.toContain(id(2));

    // A repeat answers the stored rejection (a rejection stays one), never applies it later.
    vi.restoreAllMocks();
    const [again] = await sync(w, w.desk.cookie, device, [bad]);
    expect(again?.outcome).toBe('rejected');
    expect(again?.rejected?.code).toBe('server_error');
  });
});

describe('a statement timeout (OD-243)', () => {
  const timeout = () =>
    Object.assign(new Error('canceling statement due to statement timeout'), {
      code: '57014',
      severity: 'ERROR',
    });

  it('is kept for another try, and applies once the database is quick again', async () => {
    const slow = arrive(6);
    failing(slow, timeout());
    expect((await uploadOf(w, w.desk.cookie, device, [slow])).statusCode).toBe(503);
    vi.restoreAllMocks();
    const [again] = await sync(w, w.desk.cookie, device, [slow]);
    expect(again?.outcome).toBe('applied');
  });

  it('is refused after its tries, so it never holds the outbox for ever', async () => {
    const slow = arrive(7);
    failing(slow, timeout());
    for (let i = 1; i < TRIES; i += 1) {
      expect((await uploadOf(w, w.desk.cookie, device, [slow])).statusCode).toBe(503);
    }
    const [last] = await sync(w, w.desk.cookie, device, [slow]);
    expect(last?.rejected?.code).toBe('server_error');
  });
});

describe('a transient failure', () => {
  it('stops the upload with 503, audits what applied, and the retry applies the rest', async () => {
    const audits = (await syncAudit(w.clinic.clinicId)).length;
    const [first, bad, last] = [arrive(4), arrive(5), cmd(w, 'recall', { queueId })];
    const serialization = Object.assign(new Error('could not serialize'), {
      code: '40001',
      severity: 'ERROR',
    });
    failing(bad, serialization);
    const res = await uploadOf(w, w.desk.cookie, device, [first, bad, last]);
    expect(res.statusCode).toBe(503);
    const rows = await syncAudit(w.clinic.clinicId);
    expect(rows.length).toBe(audits + 1);
    expect(rows.at(-1)?.data).toMatchObject({ commands: 1, applied: 1 });

    vi.restoreAllMocks();
    const results = await sync(w, w.desk.cookie, device, [first, bad]);
    expect(results.map((r) => r.outcome)).toEqual(['replayed', 'applied']);
  });
});
