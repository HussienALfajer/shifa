// «لم يحضر» blames nobody who was seen (spec A-05 criteria 2, 4; audit SCH-04): by hand it is refused
// once the doctor has written in the visit, and leaves a visit in which nothing was as it is (a note
// may still wait on the doctor's device); the close of a finished day
// leaves whoever has a visit with anything in it, whose doctor or branch was away, and whose doctor
// called nobody after them, never finished somebody or was still working when the day ended.
import { AppointmentDetail } from '@shifa/contracts';
import { queueCall, queueEntry, scheduleException, visit } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { detail } from '../appointments/lifecycle-support.ts';
import {
  clinicalAudit,
  inRoom,
  noted,
  openOf,
  queueOf,
  saveOf,
  section,
  signDirectly,
  visited,
  visitsOf,
} from '../clinical/support.ts';
import { recordOf } from '../clinical/vitals-support.ts';
import { cmd, deviceOf, one } from '../offline/commands-support.ts';
import { backOf, callEntryOf, called, nextOf } from './call-support.ts';
import { back, callsAnother, sendsAway } from './left-support.ts';
import {
  arrived,
  at,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  moved,
  moveTo,
  noShowOf,
  slotAt,
  today,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
const others: Member[] = [];

beforeAll(async () => {
  w = await dayWorld(2028_02_08);
  doctor = await w.doctor();
  for (let i = 0; i < 11; i += 1) others.push(await w.doctor());
  await moveTo(w, '08:50');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const db = () => superuserDb(workerDatabaseName());
const left = (id: string) => noShowOf(w.world.app, w.desk.cookie, id, command(w.clock));
const statusOf = async (id: string) =>
  AppointmentDetail.parse(await detail(w.world.app, w.desk.cookie, id)).status;
const other = (n: number): Member => {
  const found = others[n];
  if (!found) throw new Error('no such doctor');
  return found;
};

/** Called in, then sent back to wait. */
async function sentBack(by: Member, time: string, inside?: (visitId: string) => Promise<unknown>) {
  const seen = await inRoom(w, by, time);
  await inside?.(seen.visitId);
  moved(await backOf(w, w.desk.cookie, seen.appointmentId));
  return seen;
}
const wrote = (by: Member) => async (visitId: string) =>
  noted(await saveOf(w, by.cookie, visitId, [section('chief_complaint', 'صداع منذ يومين')]));
const values = { pulse: '80' };
const callIn = async (by: Member, id: string) =>
  called(await callEntryOf(w, w.desk.cookie, id, (await queueOf(w, by)).version));

describe('«لم يحضر» by hand on a patient who was called', () => {
  it('is refused once the doctor wrote in the visit, online and offline', async () => {
    const seen = await sentBack(doctor, '09:00', wrote(doctor));
    const refusal = await left(seen.appointmentId);
    expect([refusal.statusCode, errorOf(refusal).code]).toEqual([409, 'visit_written']);
    const device = await deviceOf(w, w.desk.cookie, 'استقبال-1');
    const payload = { appointmentId: seen.appointmentId, arrived: true };
    expect(await one(w, w.desk.cookie, device, cmd(w, 'no_show', payload))).toMatchObject({
      outcome: 'conflict',
      conflict: { code: 'visit_written' },
    });
    expect(await statusOf(seen.appointmentId)).toBe('waiting');
    const [row] = await visitsOf(w.clinic.clinicId, seen.appointmentId);
    expect(row?.discardedAt).toBeNull();
    // What the refusal says to do.
    await callIn(doctor, seen.appointmentId);
    called(await nextOf(w, w.desk.cookie, (await queueOf(w, doctor)).queueId));
    expect(await statusOf(seen.appointmentId)).toBe('done');
  });

  it('leaves a visit in which nothing was written; a new call finds it again', async () => {
    const gone = await sentBack(doctor, '09:10');
    moved(await left(gone.appointmentId));
    // The wrong row was pressed.
    await arrived(w, gone.appointmentId);
    await callIn(doctor, gone.appointmentId);
    const visits = await visitsOf(w.clinic.clinicId, gone.appointmentId);
    expect(visits.map((v) => [v.id, v.discardedAt])).toEqual([[gone.visitId, null]]);
    called(await nextOf(w, w.desk.cookie, (await queueOf(w, doctor)).queueId));
  });

  it('loses no note that still waited on the doctor’s device', async () => {
    const gone = await sentBack(doctor, '09:30');
    moved(await left(gone.appointmentId));
    // The device is connected again.
    await wrote(doctor)(gone.visitId);
    const [row] = await visitsOf(w.clinic.clinicId, gone.appointmentId);
    expect(row).toMatchObject({ id: gone.visitId, state: 'draft', discardedAt: null });
    expect(await statusOf(gone.appointmentId)).toBe('no_show');
  });

  it('keeps a visit that holds the vitals alone: they were taken of the patient', async () => {
    const gone = await sentBack(doctor, '09:20', async (visitId) => {
      const [row] = await db().select().from(visit).where(eq(visit.id, visitId));
      const body = { visitId, patientId: row?.patientId, values };
      expect((await recordOf(w, doctor.cookie, body)).statusCode).toBe(200);
    });
    moved(await left(gone.appointmentId));
    const [row] = await visitsOf(w.clinic.clinicId, gone.appointmentId);
    expect(row?.discardedAt).toBeNull();
  });
});

describe('the close of a finished day', () => {
  it('closes only those nothing speaks for', async () => {
    const cases: Record<string, { id: string; closes: boolean }> = {};
    const book = async (by: Member, time: string) => (await slotAt(w, by.membershipId, time)).id;
    /** Checked in, and the queue called another after them unless `calls` is false. */
    const waits = async (by: Member, calls = true) => {
      const id = await book(by, '10:00');
      await arrived(w, id);
      if (!calls) return id;
      const next = await book(by, '10:20');
      await callsAnother(w, by, next);
      await sendsAway(w, next);
      return id;
    };
    const written = await sentBack(other(0), '10:00', wrote(other(0)));
    cases['the doctor wrote'] = { id: written.appointmentId, closes: false };
    const signed = await sentBack(other(1), '10:00', (id) => signDirectly(id));
    cases['the visit is signed'] = { id: signed.appointmentId, closes: false };
    const measured = await sentBack(other(2), '10:00', async (visitId) => {
      const [row] = await db().select().from(visit).where(eq(visit.id, visitId));
      const body = { visitId, patientId: row?.patientId, values };
      expect((await recordOf(w, other(2).cookie, body)).statusCode).toBe(200);
    });
    cases['their vitals were taken'] = { id: measured.appointmentId, closes: false };
    const absent = await sentBack(other(3), '10:00');
    cases['called and never came in'] = { id: absent.appointmentId, closes: true };

    // Checked in, and the doctor was called away.
    const away = await waits(other(4));
    cases['the doctor was away'] = { id: away, closes: false };

    // After midnight nobody can be called: a doctor who was still working then saw them uncalled.
    const uncalled = await waits(other(5));
    cases['the doctor worked past the day'] = { id: uncalled, closes: false };

    // Reception marks «حضر» and the doctor works on paper: nothing says who was seen.
    cases['the queue called nobody'] = { id: await waits(other(7), false), closes: false };

    // The doctor stopped pressing «التالي» with somebody in the room, long before midnight.
    const unpressed = await waits(other(8));
    cases['somebody is still in the room'] = { id: unpressed, closes: false };
    await callsAnother(w, other(8), await book(other(8), '10:30'));

    cases['the queue went on without them'] = { id: await waits(other(9)), closes: true };

    // And one written of on the chart, for want of a call.
    const chart = await waits(doctor);
    cases['a visit was opened on the chart'] = { id: chart, closes: false };
    const [entry] = await db().select().from(queueEntry).where(eq(queueEntry.appointmentId, chart));
    expect(entry?.arrivedAt).not.toBeNull();
    const patientId = AppointmentDetail.parse(await detail(w.world.app, w.owner, chart)).patient.id;
    const body = { patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId };
    const onChart = visited(await openOf(w, doctor.cookie, body));
    await wrote(doctor)(onChart.id);

    for (const { id } of Object.values(cases)) await back(id, 3);
    const day = addDays(DAY, -3);
    await db()
      .insert(scheduleException)
      .values({
        tenantId: w.clinic.clinicId,
        kind: 'leave',
        memberId: other(4).membershipId,
        dateFrom: day,
        dateTo: day,
        createdBy: w.desk.userId,
        updatedBy: w.desk.userId,
      });
    const [lateEntry] = await db()
      .select()
      .from(queueEntry)
      .where(eq(queueEntry.appointmentId, uncalled));
    await db()
      .update(queueCall)
      .set({ at: new Date(at(day, '23:20')) })
      .where(eq(queueCall.queueId, lateEntry?.queueId ?? ''));

    await today(w);
    const found: Record<string, string> = {};
    const wanted: Record<string, string> = {};
    for (const [name, { id, closes }] of Object.entries(cases)) {
      found[name] = await statusOf(id);
      wanted[name] = closes ? 'no_show' : 'waiting';
    }
    expect(found).toEqual(wanted);
    // The empty visit stays for its doctor: to write in, or to delete.
    const [empty] = await visitsOf(w.clinic.clinicId, absent.appointmentId);
    expect(empty).toMatchObject({ state: 'draft', discardedAt: null });
    expect(await clinicalAudit(w.clinic.clinicId, 'clinical.visit_discarded')).toEqual([]);
  }, 60_000);

  // Number 1 was called and sent back; the doctor then went on by a paper list.
  it('blames nobody when only the first of ten was called', async () => {
    const by = other(10);
    const ids: string[] = [];
    for (let i = 0; i < 10; i += 1) {
      const time = `${String(10 + Math.floor(i / 6))}:${String(i % 6)}0`;
      const { id } = await slotAt(w, by.membershipId, time);
      w.clock.advanceBy(1000);
      await arrived(w, id);
      ids.push(id);
    }
    const [first = '', ...rest] = ids;
    await callIn(by, first);
    moved(await backOf(w, w.desk.cookie, first));
    await back(first, 3, ...rest);
    await today(w);
    const found = await Promise.all(ids.map(statusOf));
    expect(found).toEqual(ids.map(() => 'waiting'));
  }, 60_000);

  // A device without internet sends what it did until midnight: 36 hours from there.
  it('waits from the end of the day, not of the shift', async () => {
    const by = other(6);
    const { id } = await slotAt(w, by.membershipId, '10:30');
    await arrived(w, id);
    const next = await slotAt(w, by.membershipId, '10:40');
    await callsAnother(w, by, next.id);
    await sendsAway(w, next.id);
    await back(id, 2);
    await moveTo(w, '11:50');
    // The shift ended 46 hours ago, its day 35.
    await today(w);
    expect(await statusOf(id)).toBe('waiting');
    await moveTo(w, '12:10');
    await today(w);
    expect(await statusOf(id)).toBe('no_show');
  });
});
