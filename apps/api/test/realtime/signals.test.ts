// Spec A-05 criteria 19, 20 (slice A-05-05; screen contract rows «الدور اليوم» and «دوري» Live
// updates, Staff signal): every write that moves an occurrence's version writes exactly one signal
// `{ kind: "queue", queueId, version }` on the branch's staff channel in the same transaction, with
// the new version; A-04's writes on an appointment of today (book, confirm, cancel, reschedule out
// of or into today) move the version too; a booking of another day and a refused write leave none.
// Leak (criterion "no personal data in any signal"): every payload the file wrote parses against the
// strict contract schema and holds no name, phone or file number of the clinic's synthetic charts.
import { type QueueCard, RealtimeSignal } from '@shifa/contracts';
import { patient } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cancel, confirm, ok, reschedule } from '../appointments/lifecycle-support.ts';
import { called, delayOf, nextOf, undoOf } from '../queue/call-support.ts';
import { emergencyOf } from '../queue/order-support.ts';
import {
  arrived,
  arriveOf,
  at,
  cardOf,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  type Member,
  moved,
  moveTo,
  NEXT_DAY,
  slotAt,
  today,
} from '../queue/support.ts';
import { added, walkInBody, walkInOf } from '../queue/walk-in-support.ts';
import { outboxCursor, outboxOf, staffChannel } from './support.ts';

let w: DayWorld;
let doctor: Member;
let cursor: ReturnType<typeof outboxCursor>;

const card = async (): Promise<QueueCard> => cardOf(await today(w), doctor.membershipId);

/**
 * Runs `write` and checks the invariant: one signal on the branch's channel when the doctor's
 * card version moved (its queue id and new version), none when it did not. `moves` says which.
 */
async function expectSignal<T>(moves: boolean, write: () => Promise<T>): Promise<T> {
  const before = await card();
  await cursor.fresh();
  const result = await write();
  const fresh = await cursor.fresh();
  const after = await card();
  // The read itself wrote nothing (no no-show is due in these tests).
  expect(await cursor.fresh()).toEqual([]);
  if (!moves) {
    expect(after.version).toBe(before.version);
    expect(fresh).toEqual([]);
    return result;
  }
  expect(after.version).toBeGreaterThan(before.version);
  expect(fresh).toHaveLength(1);
  expect(fresh[0]?.channel).toBe(staffChannel(w.clinic.clinicId, w.clinic.branchId));
  expect(RealtimeSignal.parse(fresh[0]?.payload)).toEqual({
    kind: 'queue',
    queueId: after.queueId,
    version: after.version,
  });
  return result;
}

beforeAll(async () => {
  w = await dayWorld(2026_12_05_05);
  doctor = await w.doctor();
  cursor = outboxCursor(w.clinic.clinicId);
}, 120_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('A-04 writes on today’s appointments', () => {
  it('a booking of today signals; one of another day does not', async () => {
    await expectSignal(true, () => slotAt(w, doctor.membershipId, '09:00'));
    await expectSignal(false, () => slotAt(w, doctor.membershipId, '09:00', NEXT_DAY));
  });

  it('confirm, reschedule within, out of and into today, and cancel each signal once', async () => {
    const b = await expectSignal(true, () => slotAt(w, doctor.membershipId, '09:30'));
    const confirmed = await expectSignal(true, async () =>
      ok(
        await confirm(w.world.app, w.owner, b.id, {
          channel: 'phone',
          expectedUpdatedAt: b.updatedAt,
        }),
      ),
    );
    const within = await expectSignal(true, async () =>
      ok(
        await reschedule(w.world.app, w.owner, b.id, {
          doctorId: doctor.membershipId,
          typeId: w.typeId,
          start: at(DAY, '10:00'),
          expectedUpdatedAt: confirmed.updatedAt,
        }),
      ),
    );
    await expectSignal(true, async () =>
      ok(
        await reschedule(w.world.app, w.owner, b.id, {
          doctorId: doctor.membershipId,
          typeId: w.typeId,
          start: at(NEXT_DAY, '10:00'),
          expectedUpdatedAt: within.updatedAt,
        }),
      ),
    );
    const c = await expectSignal(false, () => slotAt(w, doctor.membershipId, '10:30', NEXT_DAY));
    const into = await expectSignal(true, async () =>
      ok(
        await reschedule(w.world.app, w.owner, c.id, {
          doctorId: doctor.membershipId,
          typeId: w.typeId,
          start: at(DAY, '10:30'),
          expectedUpdatedAt: c.updatedAt,
        }),
      ),
    );
    await expectSignal(true, async () =>
      ok(
        await cancel(w.world.app, w.owner, c.id, {
          reason: 'clinic',
          expectedUpdatedAt: into.updatedAt,
        }),
      ),
    );
  });
});

describe('queue writes', () => {
  it('arrival signals with the card’s version; a refused second arrival does not', async () => {
    const a = await slotAt(w, doctor.membershipId, '11:00');
    await moveTo(w, '08:40');
    const res = await expectSignal(true, () => arrived(w, a.id));
    const rows = await outboxOf(w.clinic.clinicId);
    expect(rows.at(-1)?.payload).toEqual({
      kind: 'queue',
      queueId: res.card.queueId,
      version: res.card.version,
    });
    await expectSignal(false, async () => {
      const again = await arriveOf(w.world.app, w.desk.cookie, a.id, command(w.clock));
      expect(again.statusCode).toBe(409);
    });
  });

  it('a walk-in, «طارئ», «التالي», its undo and a delay each signal once', async () => {
    await moveTo(w, '09:05');
    const walkIn = await expectSignal(true, async () =>
      added(await walkInOf(w, w.desk.cookie, walkInBody(w, doctor.membershipId))),
    );
    await expectSignal(true, async () =>
      moved(await emergencyOf(w, w.desk.cookie, walkIn.entry.appointmentId, 'pain')),
    );
    const queueId = (await card()).queueId;
    const call = await expectSignal(true, async () =>
      called(await nextOf(w, w.desk.cookie, queueId)),
    );
    await expectSignal(true, async () => {
      const res = await undoOf(w, w.desk.cookie, call.call?.callId ?? '');
      expect(res.statusCode).toBe(200);
    });
    await expectSignal(true, async () => {
      const res = await delayOf(w, w.desk.cookie, queueId, { minutes: 15, reason: 'late_start' });
      expect(res.statusCode).toBe(200);
    });
  });
});

describe('the leak test', () => {
  it('every signal parses strictly and holds no name, phone or file number', async () => {
    const rows = await outboxOf(w.clinic.clinicId);
    expect(rows.length).toBeGreaterThan(10);
    const charts = await superuserDb(workerDatabaseName())
      .select({
        givenName: patient.givenName,
        familyName: patient.familyName,
        fatherName: patient.fatherName,
        contactPhone: patient.contactPhone,
        secondPhone: patient.secondPhone,
        fileNumber: patient.fileNumber,
      })
      .from(patient)
      .where(eq(patient.tenantId, w.clinic.clinicId));
    expect(charts.length).toBeGreaterThan(3);
    const values = charts
      .flatMap((c) => [c.givenName, c.familyName, c.fatherName, c.contactPhone, c.secondPhone])
      .filter((v): v is string => typeof v === 'string' && v.length > 0);
    for (const row of rows) {
      expect(RealtimeSignal.safeParse(row.payload).success, JSON.stringify(row.payload)).toBe(true);
      const text = JSON.stringify(row.payload);
      for (const value of values) expect(text).not.toContain(value);
      // File numbers are small integers: a payload's numbers are versions only.
      const numbers = Object.entries(row.payload).filter(([, v]) => typeof v === 'number');
      expect(numbers.map(([k]) => k)).toEqual(['version']);
      expect(text).not.toMatch(/"(name|phone|fileNumber|appointmentId|patientId|note)"/);
    }
    expect(charts.every((c) => c.fileNumber > 0)).toBe(true);
  });
});
