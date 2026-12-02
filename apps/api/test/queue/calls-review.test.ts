// Review findings of slice A-05-04 (reviewer B1, B2, N1; security review B1, L2, L4):
// - B2: the calendar's day and the appointment's detail show a waiting patient's expected time as
//   the board does (the doctor's delay included), not the booking's.
// - N1: a delay recorded before anyone arrived (the queue not yet written in) is found whatever
//   the session's branch.
// - L4: a role held in another branch only answers 403 `branch_not_held` on a queue id.
// - B1 (reviewer): the automatic no-show and a manual one on the same due booking at once do not
//   deadlock (no 500).
// - B1 (security): «دوري» leaves out a chart the doctor no longer treats under "my patients only".
import { AppointmentDetail, CalendarDay } from '@shifa/contracts';
import { patientTreatingDoctor } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { addBranch } from '../team/support.ts';
import { delayed, delayOf, mine, mineOf, nextOf } from './call-support.ts';
import {
  activeMember,
  arrived,
  cardOf,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  get,
  type Member,
  moveTo,
  noShowOf,
  slotAt,
  today,
  todayOf,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let quiet: Member;
let late: Member;
let elsewhere = '';
const ids = { a: '', b: '' };

beforeAll(async () => {
  w = await dayWorld(2026_12_64);
  doctor = await w.doctor();
  quiet = await w.doctor();
  late = await w.doctor();
  const other = await addBranch(w.clinic.clinicId, 'فرع العزيزية');
  elsewhere = (await activeMember(w.world, w.clinic, [{ role: 'receptionist', branchId: other }]))
    .cookie;
  w.cookies.add(elsewhere);
  ids.a = (await slotAt(w, doctor.membershipId, '09:00')).id;
  ids.b = (await slotAt(w, doctor.membershipId, '09:10')).id;
  await moveTo(w, '08:40');
  await arrived(w, ids.a);
  await arrived(w, ids.b);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('expected times in the list view and the detail (B2)', () => {
  it('match the board, the delay included', async () => {
    const queueId = cardOf(await today(w), doctor.membershipId).queueId;
    delayed(await delayOf(w, w.desk.cookie, queueId, { minutes: 30, reason: 'late_start' }));
    const board = cardOf(await today(w), doctor.membershipId);
    const second = board.waiting.find((e) => e.appointmentId === ids.b);
    expect(second?.expectedAt).not.toBeNull();
    const detail = AppointmentDetail.parse(
      (await get(w.world.app, `/appointments/${ids.b}`, w.desk.cookie)).json(),
    );
    expect(detail.queue?.expectedAt).toBe(second?.expectedAt);
    const day = CalendarDay.parse(
      (
        await get(
          w.world.app,
          `/scheduling/calendar/day?branchId=${w.clinic.branchId}&date=${DAY}`,
          w.desk.cookie,
        )
      ).json(),
    );
    const card = day.doctors.flatMap((d) => d.appointments).find((c) => c.id === ids.b);
    expect(card?.queue?.expectedAt).toBe(second?.expectedAt);
  });
});

describe('a queue not yet written in (N1)', () => {
  it('takes a delay before anyone arrived', async () => {
    const queueId = cardOf(await today(w), quiet.membershipId).queueId;
    const res = delayed(await delayOf(w, w.owner, queueId, { minutes: 15 }));
    expect(res.card.delay?.minutes).toBe(15);
  });
});

describe('a role held in another branch only (L4)', () => {
  it('answers 403 branch_not_held', async () => {
    const queueId = cardOf(await today(w), doctor.membershipId).queueId;
    const res = await nextOf(w, elsewhere, queueId);
    expect(res.statusCode).toBe(403);
    expect(errorOf(res).code).toBe('branch_not_held');
  });
});

describe('the automatic no-show beside a manual one (reviewer B1)', () => {
  it('answers each without a server error', async () => {
    const due: string[] = [];
    for (const time of ['09:00', '09:10', '09:20', '09:30', '09:40', '09:50']) {
      due.push((await slotAt(w, late.membershipId, time)).id);
    }
    await moveTo(w, '14:05');
    const answers = await Promise.all(
      due.flatMap((id) => [
        todayOf(w.world.app, w.desk.cookie, w.clinic.branchId),
        noShowOf(w.world.app, w.desk.cookie, id, command(w.clock)),
      ]),
    );
    for (const res of answers) expect(res.statusCode).toBeLessThan(500);
  });
});

describe('«دوري» under "my patients only" (security B1)', () => {
  it('leaves out a chart the doctor no longer treats', async () => {
    const detail = AppointmentDetail.parse(
      (await get(w.world.app, `/appointments/${ids.b}`, w.desk.cookie)).json(),
    );
    await superuserDb(workerDatabaseName())
      .delete(patientTreatingDoctor)
      .where(
        and(
          eq(patientTreatingDoctor.tenantId, w.clinic.clinicId),
          eq(patientTreatingDoctor.patientId, detail.patient.id),
        ),
      );
    await setMyPatientsOnly(w.world, w.clinic, true);
    const body = mine(await mineOf(w, doctor.cookie, w.clinic.branchId));
    const shown = [
      ...(body.card?.waiting ?? []),
      ...(body.card?.inRoom ? [body.card.inRoom] : []),
      ...(body.card?.notArrived ?? []),
    ].map((e) => e.appointmentId);
    expect(shown).toContain(ids.a);
    expect(shown).not.toContain(ids.b);
  });
});
