// Spec A-05 criteria 22–24, 27, 30 (slice A-05-09 part 1; contract rows "Sync" and the offline
// command table): a reception device uploads the queue changes it made offline to
// `POST /offline/commands`. Each is applied by its online twin's code (the same state, history and
// audit rows, the command's device time kept); a repeat of one command or of a whole upload answers
// the same results (`replayed`), a conflict stays a conflict; an id an online write kept first
// answers `replayed`. Over 200 commands: 413; another device: 403 `device_mismatch`, nothing
// applied; a doctor, the accountant and a support session: 403. Conflicts carry who and when.
// One audit row per upload, counts only.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cancel, detail, ok } from '../appointments/lifecycle-support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { callsOf } from '../queue/call-support.ts';
import {
  arriveOf,
  cardOf,
  command,
  type DayWorld,
  dayWorld,
  errorOf,
  eventsOf,
  type Member,
  moved,
  moveTo,
  queueAudit,
  slotAt,
  today,
} from '../queue/support.ts';
import {
  type Cmd,
  cmd,
  deviceOf,
  one,
  sameAs,
  storedOf,
  sync,
  syncAudit,
  uploadOf,
} from './commands-support.ts';

let w: DayWorld;
let doctor: Member;
let samer: Member;
let accountant: Member;
let device = '';
let queueId = '';
let support = { status: 0, code: '' };
const ids: Record<string, string> = {};
const id = (key: string) => ids[key] ?? '';

beforeAll(async () => {
  w = await dayWorld(2026_12_91);
  doctor = await w.doctor();
  samer = await w.doctor();
  accountant = await w.member('accountant');
  const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  for (const [i, key] of keys.entries()) {
    const minutes = 9 * 60 + i * 10;
    const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    ids[key] = (await slotAt(w, doctor.membershipId, time)).id;
  }
  // A support tab is opened before the clock moves (its grant is checked against the database).
  // A support tab lives 60 minutes: it uploads before the clock moves.
  const { tab } = await supportTabOn(w.world, w.clinic);
  const res = await uploadOf(w, tab, randomUUID(), [
    cmd(w, 'no_show', { appointmentId: ids['g'] ?? '' }),
  ]);
  support = { status: res.statusCode, code: errorOf(res).code };
  device = await deviceOf(w, w.desk.cookie, 'استقبال-1');
  await moveTo(w, '08:40');
  queueId = cardOf(await today(w), doctor.membershipId).queueId;
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const card = async () => cardOf(await today(w), doctor.membershipId);
const waitingIds = async () => (await card()).waiting.map((e) => e.appointmentId);
const send = (c: Cmd) => one(w, w.desk.cookie, device, c);

describe('each queue type, applied as its online twin', () => {
  it('arrives as online does, keeping the device and its time on the history', async () => {
    const earlier = new Date(w.clock.now().getTime() - 3 * 60_000).toISOString();
    const result = await send(cmd(w, 'arrive', { appointmentId: id('a') }, earlier));
    expect(result).toMatchObject({ outcome: 'applied', conflict: null, rejected: null });
    moved(await arriveOf(w.world.app, w.desk.cookie, id('b'), command(w.clock)));
    const offline = await eventsOf(w.clinic.clinicId, id('a'));
    const online = await eventsOf(w.clinic.clinicId, id('b'));
    expect(offline.map((e) => e.kind)).toEqual(online.map((e) => e.kind));
    const last = offline.at(-1);
    expect(last?.deviceId).toBe(device);
    expect(last?.deviceTime?.toISOString()).toBe(earlier);
    expect(await waitingIds()).toEqual([id('a'), id('b')]);
    const events = (await queueAudit(w.clinic.clinicId)).map((r) => r.event);
    expect(events.filter((e) => e === 'queue.arrived')).toHaveLength(2);
  });

  it('marks a no-show and undoes it', async () => {
    expect((await send(cmd(w, 'no_show', { appointmentId: id('c') }))).outcome).toBe('applied');
    expect((await detail(w.world.app, w.owner, id('c'))).status).toBe('no_show');
    const undo = await send(cmd(w, 'undo_no_show', { appointmentId: id('c') }));
    expect(undo.outcome).toBe('applied');
    expect((await detail(w.world.app, w.owner, id('c'))).status).toBe('waiting');
  });

  it('marks a patient it showed waiting as gone, never one who arrived unknown to it', async () => {
    const before = await waitingIds();
    const unknown = await send(cmd(w, 'no_show', { appointmentId: id('c') }));
    expect(unknown).toMatchObject({
      outcome: 'conflict',
      conflict: { code: 'invalid_transition' },
    });
    expect(await waitingIds()).toEqual(before);
    const gone = cmd(w, 'no_show', { appointmentId: id('c'), arrived: true });
    expect((await send(gone)).outcome).toBe('applied');
    expect((await detail(w.world.app, w.owner, id('c'))).status).toBe('no_show');
    expect((await send(cmd(w, 'undo_no_show', { appointmentId: id('c') }))).outcome).toBe(
      'applied',
    );
    expect(await waitingIds()).toEqual(before);
  });

  it('puts an emergency first and moves a patient by hand against the server’s order', async () => {
    const emergency = cmd(w, 'emergency', { appointmentId: id('b'), reason: 'pain' });
    expect((await send(emergency)).outcome).toBe('applied');
    expect(await waitingIds()).toEqual([id('b'), id('a'), id('c')]);
    expect((await send(cmd(w, 'move', { appointmentId: id('a'), to: 'down' }))).outcome).toBe(
      'applied',
    );
    expect(await waitingIds()).toEqual([id('b'), id('c'), id('a')]);
  });

  it('calls the patient «التالي» named, then recalls, sends back and calls by hand', async () => {
    const next = cmd(w, 'next', { queueId, appointmentId: id('b'), doneAppointmentId: null });
    expect((await send(next)).outcome).toBe('applied');
    expect((await card()).inRoom?.appointmentId).toBe(id('b'));
    expect((await callsOf(queueId)).map((c) => c.id)).toContain(next.commandId);
    w.clock.advanceBy(15_000);
    expect((await send(cmd(w, 'recall', { queueId }))).outcome).toBe('applied');
    expect((await send(cmd(w, 'back_to_waiting', { appointmentId: id('b') }))).outcome).toBe(
      'applied',
    );
    expect((await card()).inRoom).toBeNull();
    expect((await send(cmd(w, 'call', { appointmentId: id('c') }))).outcome).toBe('applied');
    expect((await card()).inRoom?.appointmentId).toBe(id('c'));
  });

  it('finishes the visit with «التالي» and reopens it', async () => {
    const next = cmd(w, 'next', { queueId, appointmentId: id('a'), doneAppointmentId: id('c') });
    expect((await send(next)).outcome).toBe('applied');
    expect((await detail(w.world.app, w.owner, id('c'))).status).toBe('done');
    expect((await send(cmd(w, 'reopen', { appointmentId: id('c') }))).outcome).toBe('applied');
    expect((await card()).inRoom?.appointmentId).toBe(id('c'));
    // Back to waiting at the top, after the emergency (b) that still waits first.
    expect((await waitingIds()).slice(0, 2)).toEqual([id('b'), id('a')]);
  });

  it('sets and clears the delay and the room for the day (last write wins)', async () => {
    const delay = cmd(w, 'delay', { queueId, minutes: 15, reason: 'emergency_case' });
    expect((await send(delay)).outcome).toBe('applied');
    expect((await card()).delay?.minutes).toBe(15);
    expect((await send(cmd(w, 'clear_delay', { queueId }))).outcome).toBe('applied');
    expect((await card()).delay).toBeNull();
    expect((await send(cmd(w, 'room', { queueId, roomId: null }))).outcome).toBe('applied');
  });
});

describe('a repeat', () => {
  it('answers one command and a whole upload the same, applying them once', async () => {
    const batch = [
      cmd(w, 'no_show', { appointmentId: id('d') }),
      cmd(w, 'no_show', { appointmentId: id('e') }),
    ];
    const first = await sync(w, w.desk.cookie, device, batch);
    expect(first.map((r) => r.outcome)).toEqual(['applied', 'applied']);
    const again = await sync(w, w.desk.cookie, device, batch);
    expect(again.map((r) => r.outcome)).toEqual(['replayed', 'replayed']);
    expect(again.map(sameAs)).toEqual(first.map(sameAs));
    const [head] = batch;
    if (!head) throw new Error('no command');
    const single = await send(head);
    expect(sameAs(single)).toEqual(sameAs(first[0] as never));
    const noShows = (await eventsOf(w.clinic.clinicId, id('d'))).filter(
      (e) => e.kind === 'no_show',
    );
    expect(noShows).toHaveLength(1);
  });

  it('keeps a conflict a conflict, with who made the change and when', async () => {
    const c = cmd(w, 'no_show', { appointmentId: id('a') });
    const first = await send(c);
    expect(first.outcome).toBe('conflict');
    expect(first.conflict?.code).toBe('invalid_transition');
    expect(first.conflict?.detail.at).not.toBeNull();
    expect(first.conflict?.detail.deviceLabel).toBe('استقبال-1');
    const again = await send(c);
    expect(again).toEqual(first);
  });

  it('answers an id an online write kept first as replayed, acting once', async () => {
    const online = command(w.clock);
    moved(await arriveOf(w.world.app, w.desk.cookie, id('f'), online));
    const offline = {
      ...cmd(w, 'arrive', { appointmentId: id('f') }),
      commandId: online.commandId,
    };
    expect((await send(offline)).outcome).toBe('replayed');
    const arrivals = (await eventsOf(w.clinic.clinicId, id('f'))).filter(
      (e) => e.kind === 'arrived',
    );
    expect(arrivals).toHaveLength(1);
  });
});

describe('conflicts of the queue types', () => {
  it('answers a move after a patient no longer waiting as stale', async () => {
    const c = cmd(w, 'move', { appointmentId: id('a'), to: 'after', afterAppointmentId: id('d') });
    expect((await send(c)).conflict?.code).toBe('stale');
  });

  it('answers «التالي» with nobody there as nobody_waiting', async () => {
    const empty = cardOf(await today(w), samer.membershipId).queueId;
    const c = cmd(w, 'next', { queueId: empty, appointmentId: null, doneAppointmentId: null });
    expect((await send(c)).conflict?.code).toBe('nobody_waiting');
  });

  it('answers an arrival cancelled online as cancelled_online, naming who', async () => {
    const before = await detail(w.world.app, w.owner, id('h'));
    ok(
      await cancel(w.world.app, w.owner, id('h'), {
        reason: 'other',
        expectedUpdatedAt: before.updatedAt,
      }),
    );
    const result = await send(cmd(w, 'arrive', { appointmentId: id('h') }));
    expect(result.outcome).toBe('conflict');
    expect(result.conflict?.code).toBe('cancelled_online');
    expect(result.conflict?.detail.byName).toEqual(expect.any(String));
    expect(result.conflict?.detail.at).not.toBeNull();
  });

  it('rejects a payload the core refuses (a move after the patient itself)', async () => {
    const c = cmd(w, 'move', { appointmentId: id('a'), to: 'after', afterAppointmentId: id('a') });
    expect((await send(c)).rejected?.code).toBe('validation_failed');
  });
});

describe('refusals', () => {
  it('answers over 200 commands with 413 batch_too_large', async () => {
    const many = Array.from({ length: 201 }, () => cmd(w, 'no_show', { appointmentId: id('g') }));
    const res = await uploadOf(w, w.desk.cookie, device, many);
    expect(res.statusCode).toBe(413);
    expect(errorOf(res).code).toBe('batch_too_large');
  });

  it('answers another device with 403 device_mismatch and applies nothing', async () => {
    const res = await uploadOf(w, w.desk.cookie, randomUUID(), [
      cmd(w, 'no_show', { appointmentId: id('g') }),
    ]);
    expect(res.statusCode).toBe(403);
    expect(errorOf(res).code).toBe('device_mismatch');
    expect((await detail(w.world.app, w.owner, id('g'))).status).toBe('booked');
  });

  it('refuses a doctor, the accountant and a support session (403)', async () => {
    const body = [cmd(w, 'no_show', { appointmentId: id('g') })];
    expect(support.status).toBe(403);
    for (const cookie of [doctor.cookie, accountant.cookie]) {
      const res = await uploadOf(w, cookie, device, body);
      expect(res.statusCode).toBe(403);
    }
    expect((await detail(w.world.app, w.owner, id('g'))).status).toBe('booked');
  });
});

describe('the record', () => {
  it('stores ids and keys only, and audits each upload with counts only', async () => {
    const stored = await storedOf(w.clinic.clinicId);
    expect(stored.length).toBeGreaterThan(10);
    const rows = await syncAudit(w.clinic.clinicId);
    expect(rows.length).toBeGreaterThan(10);
    for (const row of rows) {
      expect(row.targetId).toBe(device);
      expect(Object.keys(row.data).sort()).toEqual([
        'applied',
        'commands',
        'conflicts',
        'rejected',
        'remaps',
        'replayed',
      ]);
      expect(Object.values(row.data).every((v) => typeof v === 'number')).toBe(true);
    }
    const replay = rows.find((r) => r.data['replayed'] === 2);
    expect(replay?.data).toMatchObject({ commands: 2, applied: 0, replayed: 2 });
  });
});
