// A-04 criteria 18, 19, 38, the Permissions table and the screen contract's calendar and chart-card
// rows (slice A-04-05 part 3): who reads what. A doctor reads only their own column («مواعيدي»,
// `scope: "own"`; another doctor's id answers 404); a branch-scoped receptionist reads its branch
// only (another answers 404); the accountant reads every doctor's without a needs-moving count
// and without phones (403 for `includePhone`); a support session reads. The chart card: upcoming
// (≤ 5, nearest first), past and cancelled counts, the last past one, the patient's last type per
// doctor; a doctor sees a colleague's appointment by date and doctor only; a branch-scoped member
// sees another branch's read-only; the full history is paged with cancel reasons.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { addBranchViaApi, openBranchLimit } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  type ChartCardBody,
  cardOf,
  type DayBody,
  dayOf,
  type HistoryBody,
  historyPageOf,
  okJson,
  saturdayOf,
  weekOf,
} from './calendar-support.ts';
import { cancel, intoThePast, ok } from './lifecycle-support.ts';
import {
  ahead,
  at,
  booked,
  chartId,
  errorOf,
  openPractitionerLimit,
  post,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let plain: string;
let day: string;
let branchB: string;
let drA: { cookie: string; membershipId: string };
let drB: { cookie: string; membershipId: string };

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_27, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openPractitionerLimit(world, clinic.clinicId);
  await openBranchLimit(world, clinic.clinicId);
  branchB = (await addBranchViaApi(world.app, owner, 'فرع التقويم')).id;
  drA = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  drB = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, drA.membershipId, clinic.branchId);
  await workEveryDay(world, owner, drB.membershipId, branchB);
  plain = await typeId(world, owner);
  day = ahead(clock, 2);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

const bookFor = async (
  doctorId: string,
  branchId: string,
  time: string,
  patientId?: string,
  date = day,
) =>
  booked(world.app, owner, {
    patientId: patientId ?? (await chartId(world, clinic)),
    branchId,
    doctorId,
    typeId: plain,
    start: at(date, time),
  });

const dayFor = (cookie: string, branchId: string, extra: Record<string, unknown> = {}) =>
  dayOf(world.app, cookie, { branchId, date: day, ...extra });

describe('the calendar', () => {
  it('a doctor reads their own column only; another doctor’s id answers 404', async () => {
    await bookFor(drA.membershipId, clinic.branchId, '09:00');
    const own = okJson<DayBody>(await dayFor(drA.cookie, clinic.branchId));
    expect(own.scope).toBe('own');
    expect(own.doctors.map((d) => d.memberId)).toEqual([drA.membershipId]);
    expect((await dayFor(drA.cookie, branchB, { doctorId: drB.membershipId })).statusCode).toBe(
      404,
    );
    const week = await weekOf(world.app, drA.cookie, {
      branchId: branchB,
      doctorId: drB.membershipId,
      from: saturdayOf(day),
    });
    expect(week.statusCode).toBe(404);
  });

  it('the accountant reads every doctor’s, without a count and without phones', async () => {
    const accountant = await activeMember(world, clinic, [{ role: 'accountant', branchId: null }]);
    const body = okJson<DayBody>(await dayFor(accountant.cookie, clinic.branchId));
    expect(body.scope).toBe('all');
    expect(body.needsMovingCount).toBeNull();
    const phones = await dayFor(accountant.cookie, clinic.branchId, { includePhone: true });
    expect([phones.statusCode, errorOf(phones).code]).toEqual([403, 'forbidden']);
    const ownerDay = okJson<DayBody>(await dayFor(owner, clinic.branchId));
    expect(ownerDay.needsMovingCount).toEqual(expect.any(Number) as unknown);
  });

  it('a branch-scoped receptionist reads its branch only; a support session reads', async () => {
    const scoped = await activeMember(world, clinic, [
      { role: 'receptionist', branchId: clinic.branchId },
    ]);
    const sw = await post(
      world.app,
      '/me/switch',
      { tenantId: clinic.clinicId, branchId: clinic.branchId },
      scoped.cookie,
    );
    expect(sw.statusCode, sw.body).toBe(200);
    expect((await dayFor(scoped.cookie, clinic.branchId)).statusCode).toBe(200);
    expect((await dayFor(scoped.cookie, branchB)).statusCode).toBe(404);
    const { tab } = await supportTabOn(world, clinic);
    expect((await dayFor(tab, clinic.branchId)).statusCode).toBe(200);
  });
});

describe('the chart card', () => {
  it('upcoming, past and cancelled counts, the last past one and the last type per doctor', async () => {
    const patientId = await chartId(world, clinic);
    const empty = okJson<ChartCardBody>(await cardOf(world.app, owner, patientId));
    expect(empty).toEqual({
      upcoming: [],
      noShowCount: 0,
      pastCount: 0,
      cancelledCount: 0,
      lastPast: null,
      lastTypeIdByDoctor: {},
      allowed: { book: true },
    });
    const past = await bookFor(drA.membershipId, clinic.branchId, '10:00', patientId);
    await intoThePast(clinic.clinicId, past.id);
    const gone = await bookFor(drA.membershipId, clinic.branchId, '10:30', patientId);
    ok(
      await cancel(world.app, owner, gone.id, {
        reason: 'doctor_leave',
        expectedUpdatedAt: gone.updatedAt,
      }),
    );
    const next = await bookFor(drA.membershipId, clinic.branchId, '11:00', patientId);
    const later = await bookFor(
      drA.membershipId,
      clinic.branchId,
      '09:00',
      patientId,
      ahead(clock, 3),
    );
    const body = okJson<ChartCardBody>(await cardOf(world.app, owner, patientId));
    expect(body.upcoming.map((r) => r.appointment?.id)).toEqual([next.id, later.id]);
    expect(body.upcoming[0]).toMatchObject({ restricted: false, readOnly: false });
    expect(body).toMatchObject({
      pastCount: 1,
      cancelledCount: 1,
      lastPast: {
        start: new Date(Date.parse(past.start) - 3 * 86_400_000).toISOString(),
        doctorName: past.doctor.name,
      },
      lastTypeIdByDoctor: { [drA.membershipId]: plain },
    });
    const history = okJson<HistoryBody>(await historyPageOf(world.app, owner, patientId));
    expect(history.total).toBe(4);
    expect(history.items.map((r) => r.cancelReason)).toContain('doctor_leave');
    expect(history.items.find((r) => r.appointment?.id === past.id)?.past).toBe(true);
  });

  it('a doctor sees a colleague’s appointment by date and doctor only; another branch read-only', async () => {
    const patientId = await chartId(world, clinic);
    const mine = await bookFor(drA.membershipId, clinic.branchId, '12:00', patientId);
    const theirs = await bookFor(drB.membershipId, branchB, '12:00', patientId);
    const asDoctor = okJson<ChartCardBody>(await cardOf(world.app, drA.cookie, patientId));
    const own = asDoctor.upcoming.find((r) => r.appointment?.id === mine.id);
    expect(own?.restricted).toBe(false);
    const colleague = asDoctor.upcoming.find((r) => r.restricted);
    expect(colleague).toMatchObject({ start: theirs.start, appointment: null });
    expect(colleague?.doctorName).toBe(theirs.doctor.name);
    const scoped = await activeMember(world, clinic, [
      { role: 'receptionist', branchId: clinic.branchId },
    ]);
    const card = okJson<ChartCardBody>(await cardOf(world.app, scoped.cookie, patientId));
    const other = card.upcoming.find((r) => r.appointment?.id === theirs.id);
    expect(other).toMatchObject({ readOnly: true, restricted: false, branchName: 'فرع التقويم' });
  });

  it('answers 404 for a chart that does not exist', async () => {
    const res = await cardOf(world.app, owner, '7d3c0d0e-0000-4000-8000-000000000000');
    expect(res.statusCode).toBe(404);
  });
});
