// Spec A-05 criteria 8, 30 (slice A-05-03; contract rows Emergency and Order): «طارئ» puts a
// waiting patient first with a reason key; a move takes a waiting patient up, down, after the next
// one or after a chosen patient, marked `manual_order` and kept as the order changes; a move
// decided on an older card answers 409 `stale` with the fresh card; a patient not waiting 409
// `invalid_transition` with the status; `after` a patient who is not waiting in the same queue 400;
// a replayed `commandId` answers the state without acting twice; a doctor reaches their own queue
// only, a role held in another branch only 403 `branch_not_held`, a support session 403; each
// write leaves one history row and one audit row with ids and keys, never a name. Backlog A-05-02
// N2: an arrived appointment keeps its queue when the day's shifts change.
import { QueueCard } from '@shifa/contracts';
import { scheduleException } from '@shifa/db';
import { fixtureId, superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { supportTabOn } from '../patients/reads-support.ts';
import { emergencyOf, moveOf, order, staleCard } from './order-support.ts';
import {
  activeMember,
  arrived,
  cardOf,
  command,
  DAY,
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
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let samer: Member;
let elsewhere: string;
const ids: Record<string, string> = {};
const names: string[] = [];
let supportCodes: number[] = [];

beforeAll(async () => {
  w = await dayWorld(2026_12_51);
  doctor = await w.doctor();
  samer = await w.doctor();
  const { addBranch } = await import('../team/support.ts');
  const other = await addBranch(w.clinic.clinicId, 'فرع الفرقان');
  elsewhere = (await activeMember(w.world, w.clinic, [{ role: 'receptionist', branchId: other }]))
    .cookie;
  w.cookies.add(elsewhere);
  for (const [key, time] of [
    ['a', '09:00'],
    ['b', '09:10'],
    ['c', '09:20'],
    ['d', '09:30'],
    ['e', '09:40'],
  ] as const) {
    const appt = await slotAt(w, doctor.membershipId, time);
    ids[key] = appt.id;
  }
  // A support grant is opened by the database's time and checked by the clock's: open it and try
  // the writes before the clock moves hours ahead.
  const support = await supportTabOn(w.world, w.clinic);
  supportCodes = [
    (await emergencyOf(w, support.tab, id('a'), 'pain')).statusCode,
    (await moveOf(w, support.tab, id('a'), { to: 'up', expectVersion: 0 })).statusCode,
  ];
  await moveTo(w, '08:40');
  for (const key of ['a', 'b', 'c', 'd']) {
    const res = await arrived(w, ids[key] ?? '');
    names.push(res.entry.patient.displayName);
  }
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const id = (key: string) => ids[key] ?? '';

async function card() {
  return cardOf(await today(w), doctor.membershipId);
}

describe('«طارئ»', () => {
  it('puts the patient first with the reason key, in history and audit without names', async () => {
    const res = moved(await emergencyOf(w, w.desk.cookie, id('c'), 'bleeding'));
    expect(order(res.card)).toEqual([id('c'), id('a'), id('b'), id('d')]);
    expect(res.entry.marks).toContain('emergency');
    expect(res.entry.emergencyReason).toBe('bleeding');
    expect(res.entry.ahead).toBe(0);
    const history = (await eventsOf(w.clinic.clinicId, id('c'))).filter(
      (e) => e.kind === 'emergency',
    );
    expect(history).toHaveLength(1);
    expect(history[0]?.data).toEqual({ reason: 'bleeding' });
    const audit = (await queueAudit(w.clinic.clinicId)).filter(
      (r) => r.event === 'queue.emergency',
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]?.targetId).toBe(id('c'));
    expect(audit[0]?.data).toMatchObject({ reason: 'bleeding' });
    const text = JSON.stringify([history, audit]);
    for (const name of names) expect(text).not.toContain(name);
  });

  it('refuses a patient who is not waiting with the status', async () => {
    const res = await emergencyOf(w, w.desk.cookie, id('e'), 'pain');
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({ code: 'invalid_transition', status: 'booked' });
  });
});

describe('moves', () => {
  it('moves up one place, marked manual_order', async () => {
    const before = await card();
    const res = moved(
      await moveOf(w, w.desk.cookie, id('d'), { to: 'up', expectVersion: before.version }),
    );
    expect(order(res.card)).toEqual([id('c'), id('a'), id('d'), id('b')]);
    expect(res.entry.marks).toContain('manual_order');
    expect(res.card.version).toBeGreaterThan(before.version);
  });

  it('answers 409 stale with the fresh card when the order changed since', async () => {
    const fresh = await card();
    const res = await moveOf(w, w.desk.cookie, id('b'), {
      to: 'up',
      expectVersion: fresh.version - 1,
    });
    expect(res.statusCode).toBe(409);
    const stale = staleCard(res);
    expect(stale.code).toBe('stale');
    expect(stale.card.version).toBe(fresh.version);
    expect(order(stale.card)).toEqual(order(fresh));
    expect(order(await card())).toEqual(order(fresh));
  });

  it('skips after the next patient, then after a chosen one, then down', async () => {
    let v = (await card()).version;
    const skip = moved(await moveOf(w, w.desk.cookie, id('a'), { to: 'skip', expectVersion: v }));
    expect(order(skip.card)).toEqual([id('c'), id('d'), id('a'), id('b')]);
    v = skip.card.version;
    const after = moved(
      await moveOf(w, w.desk.cookie, id('a'), {
        to: 'after',
        appointmentId: id('b'),
        expectVersion: v,
      }),
    );
    expect(order(after.card)).toEqual([id('c'), id('d'), id('b'), id('a')]);
    v = after.card.version;
    const down = moved(await moveOf(w, w.desk.cookie, id('b'), { to: 'down', expectVersion: v }));
    expect(order(down.card)).toEqual([id('c'), id('d'), id('a'), id('b')]);
    const audit = (await queueAudit(w.clinic.clinicId)).filter((r) => r.event === 'queue.moved');
    expect(audit.map((r) => (r.data as { to: string }).to)).toEqual([
      'up',
      'skip',
      'after',
      'down',
    ]);
    const history = (await eventsOf(w.clinic.clinicId, id('a'))).filter(
      (e) => e.kind === 'moved_in_queue',
    );
    expect(history.map((e) => (e.data as { to: string }).to)).toEqual(['skip', 'after']);
    expect(JSON.stringify(audit)).not.toContain(names[0] ?? '-');
  });

  it('keeps the places by hand when a new patient arrives', async () => {
    const before = order(await card());
    const res = await arrived(w, id('e'));
    expect(order(res.card)).toEqual([...before, id('e')]);
  });

  it('refuses `after` a patient not waiting, or the patient itself, with 400', async () => {
    const v = (await card()).version;
    const missing = await moveOf(w, w.desk.cookie, id('a'), { to: 'after', expectVersion: v });
    expect(missing.statusCode).toBe(400);
    const self = await moveOf(w, w.desk.cookie, id('a'), {
      to: 'after',
      appointmentId: id('a'),
      expectVersion: v,
    });
    expect(self.statusCode).toBe(400);
    const other = await slotAt(w, doctor.membershipId, '12:00');
    // A-05-05: a booking of today moves the occurrence's version, so read it again.
    const booked = await moveOf(w, w.desk.cookie, id('a'), {
      to: 'after',
      appointmentId: other.id,
      expectVersion: (await card()).version,
    });
    expect(booked.statusCode).toBe(400);
    expect(booked.json<{ error: { details: { reason?: string }[] } }>().error.details).toEqual([
      expect.objectContaining({ reason: 'move_target' }),
    ]);
  });

  it('refuses a patient who is not waiting with 409 invalid_transition', async () => {
    const other = await slotAt(w, doctor.membershipId, '12:10');
    const res = await moveOf(w, w.desk.cookie, other.id, {
      to: 'up',
      expectVersion: (await card()).version,
    });
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({ code: 'invalid_transition', status: 'booked' });
  });

  it('answers a replayed commandId with the state, acting once', async () => {
    const v = (await card()).version;
    const body = command(w.clock, { to: 'up', expectVersion: v });
    const first = moved(await moveOf(w, w.desk.cookie, id('b'), {}, body));
    const again = moved(await moveOf(w, w.desk.cookie, id('b'), {}, body));
    expect(order(again.card)).toEqual(order(first.card));
    expect(again.card.version).toBe(first.card.version);
    const history = (await eventsOf(w.clinic.clinicId, id('b'))).filter(
      (e) => e.kind === 'moved_in_queue',
    );
    expect(history).toHaveLength(2);
  });
});

describe('who moves', () => {
  it('lets a doctor move in their own queue and answers 404 in another’s', async () => {
    const v = (await card()).version;
    const own = await moveOf(w, doctor.cookie, id('a'), { to: 'up', expectVersion: v });
    expect(own.statusCode).toBe(200);
    const theirs = await moveOf(w, samer.cookie, id('a'), {
      to: 'up',
      expectVersion: QueueCard.parse(own.json<{ card: unknown }>().card).version,
    });
    expect(theirs.statusCode).toBe(404);
    const urgent = await emergencyOf(w, samer.cookie, id('a'), 'pain');
    expect(urgent.statusCode).toBe(404);
  });

  it('answers 403 branch_not_held to a role held in another branch only', async () => {
    const res = await moveOf(w, elsewhere, id('a'), {
      to: 'up',
      expectVersion: (await card()).version,
    });
    expect(res.statusCode).toBe(403);
    expect(errorOf(res).code).toBe('branch_not_held');
  });

  it('answers 403 to a support session', () => {
    expect(supportCodes).toEqual([403, 403]);
  });
});

describe('an arrived patient’s queue when the shifts change (A-05-02 N2)', () => {
  it('stays the occurrence it arrived in, with its number and version', async () => {
    const appt = await slotAt(w, samer.membershipId, '09:10');
    const res = await arrived(w, appt.id);
    // The doctor comes late: a leave 09:00–10:00 recorded after the arrival moves the shift's
    // start, so the slot is no longer in any of the day's shifts.
    await superuserDb(workerDatabaseName())
      .insert(scheduleException)
      .values({
        tenantId: w.clinic.clinicId,
        kind: 'leave',
        memberId: samer.membershipId,
        dateFrom: DAY,
        dateTo: DAY,
        startMinute: 540,
        endMinute: 600,
        createdBy: fixtureId('n2 leave'),
        updatedBy: fixtureId('n2 leave'),
      });
    const now = cardOf(await today(w), samer.membershipId);
    expect(now.queueId).toBe(res.card.queueId);
    expect(now.version).toBe(res.card.version);
    expect(now.waiting.map((e) => [e.appointmentId, e.ticketNumber])).toEqual([
      [appt.id, res.entry.ticketNumber],
    ]);
  });
});
