// A-04-03 contract rows (ADR-0047; review B2): every answer of the hours and exception routes
// parses with its contract schema, field by field, and the rows' remaining errors and list
// options answer as listed: PATCH with 409 `exception_past`, `stale`, `exception_overlap`,
// `shift_overlap`; the list's `kind` and `doctorId` filters, pages of 50 with `total`, `past`
// newest first, `createdByName`; 409 `branch_archived` on an add in an archived branch.
import {
  BookingDoctorList,
  ErrorEnvelope,
  ResolvedShiftList,
  Schedule,
  ScheduleDoctorList,
  ScheduleException,
  ScheduleExceptionList,
} from '@shifa/contracts';
import { branch, scheduleException } from '@shifa/db';
import { fixtureId, superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  addException,
  closure,
  extraShift,
  getShifts,
  leave,
  listExceptions,
  patchException,
  postException,
} from './exception-support.ts';
import { getWeek, putWeek, queue, setWeek, slot, today } from './schedule-support.ts';
import { addBranchViaApi, errorOf, get, openBranchLimit } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let second: string;
let sat: string;
const day = (n: number) => addDays(sat, n);

beforeAll(async () => {
  world = await teamWorld(clock, 2027_01_08, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
  second = (await addBranchViaApi(world.app, owner, 'فرع الشهباء')).id;
  sat = addDays(today(clock), 7);
  while (new Date(`${sat}T00:00:00Z`).getUTCDay() !== 6) sat = addDays(sat, 1);
});

afterAll(async () => {
  await world.app.app.close();
});

async function doctor(): Promise<string> {
  return (await activeMember(world, clinic, [{ role: 'doctor', branchId: null }])).membershipId;
}

const editBody = (body: Record<string, unknown>, expectedUpdatedAt: string) => {
  const fields = Object.fromEntries(
    Object.entries(body).filter(([key]) => !['branchId', 'kind', 'memberId'].includes(key)),
  );
  return { ...fields, expectedUpdatedAt };
};

describe('every answer parses with its contract schema', () => {
  it('the hours routes', async () => {
    const id = await doctor();
    const saved = await putWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '13:00'), queue(2, '17:00', '24:00', 30)],
    });
    expect(Schedule.safeParse(saved.json()).success, saved.body).toBe(true);
    const read = await getWeek(world.app, owner, id, clinic.branchId);
    expect(Schedule.safeParse(read.json()).success).toBe(true);
    const list = await get(world.app, `/scheduling/schedules?branchId=${clinic.branchId}`, owner);
    expect(ScheduleDoctorList.safeParse(list.json()).success, list.body).toBe(true);
    const doctors = await get(world.app, `/scheduling/doctors?branchId=${clinic.branchId}`, owner);
    expect(BookingDoctorList.safeParse(doctors.json()).success, doctors.body).toBe(true);
    const overlap = await putWeek(world.app, owner, id, {
      branchId: second,
      shifts: [slot(0, '10:00', '11:00')],
    });
    expect(overlap.statusCode).toBe(409);
    expect(ErrorEnvelope.safeParse(overlap.json()).success).toBe(true);
    const shifts = await getShifts(world.app, owner, {
      branchId: clinic.branchId,
      doctorId: id,
      from: sat,
      to: day(6),
    });
    expect(ResolvedShiftList.safeParse(shifts.json()).success, shifts.body).toBe(true);
  });

  it('the exception routes, with `createdByName`', async () => {
    const id = await doctor();
    const res = await postException(world.app, owner, leave(clinic.branchId, id, day(2)));
    expect(ScheduleException.safeParse(res.json()).success, res.body).toBe(true);
    const list = await get(world.app, `/scheduling/exceptions?branchId=${clinic.branchId}`, owner);
    expect(ScheduleExceptionList.safeParse(list.json()).success, list.body).toBe(true);
    expect(res.json<{ createdByName: string | null }>().createdByName).toEqual(
      expect.any(String) as unknown,
    );
  });
});

describe('PATCH errors', () => {
  it('answers exception_overlap, shift_overlap and stale', async () => {
    const id = await doctor();
    await addException(world.app, owner, leave(clinic.branchId, id, day(2), { to: day(3) }));
    const body = leave(clinic.branchId, id, day(5));
    const other = await addException(world.app, owner, body);
    const overlap = await patchException(
      world.app,
      owner,
      other.id,
      editBody({ ...body, from: day(3), to: day(4) }, other.updatedAt),
    );
    expect(errorOf(overlap).code).toBe('exception_overlap');
    const stale = await patchException(
      world.app,
      owner,
      other.id,
      editBody(body, '2020-01-01T00:00:00.000Z'),
    );
    expect(errorOf(stale).code).toBe('stale');
    await setWeek(world.app, owner, id, { branchId: second, shifts: [slot(0, '09:00', '13:00')] });
    const extraBody = extraShift(clinic.branchId, id, day(1), '14:00', '15:00');
    const extra = await addException(world.app, owner, extraBody);
    const moved = await patchException(
      world.app,
      owner,
      extra.id,
      editBody({ ...extraBody, from: sat, to: sat, startTime: '12:00' }, extra.updatedAt),
    );
    expect(errorOf(moved).code).toBe('shift_overlap');
  });

  it('answers exception_past for an ended exception', async () => {
    const id = await doctor();
    const [past] = await superuserDb(workerDatabaseName())
      .insert(scheduleException)
      .values({
        tenantId: clinic.clinicId,
        kind: 'leave',
        memberId: id,
        dateFrom: addDays(today(clock), -4),
        dateTo: addDays(today(clock), -2),
        reasonKey: 'sick',
        createdBy: fixtureId('ended'),
        updatedBy: fixtureId('ended'),
      })
      .returning();
    const res = await patchException(
      world.app,
      owner,
      past?.id ?? '',
      editBody(leave(clinic.branchId, id, day(1)), past?.updatedAt.toISOString() ?? ''),
    );
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('exception_past');
  });
});

describe('the list', () => {
  it('filters by kind and doctor, pages by 50 with the total, past newest first', async () => {
    const third = (await addBranchViaApi(world.app, owner, 'فرع الحمدانية')).id;
    const id = await doctor();
    for (let n = 0; n < 52; n += 1) {
      await addException(world.app, owner, closure(third, addDays(today(clock), n + 1)));
    }
    await addException(world.app, owner, leave(third, id, day(40)));
    const first = await listExceptions(world.app, owner, `branchId=${third}&kind=closure`);
    expect(first.items).toHaveLength(50);
    expect(first.total).toBe(52);
    const next = await listExceptions(world.app, owner, `branchId=${third}&kind=closure&page=2`);
    expect(next.items).toHaveLength(2);
    const mine = await listExceptions(world.app, owner, `branchId=${third}&doctorId=${id}`);
    expect(mine.items.map((i) => i.kind)).toEqual(['leave']);
    for (const n of [9, 3]) {
      await superuserDb(workerDatabaseName())
        .insert(scheduleException)
        .values({
          tenantId: clinic.clinicId,
          kind: 'closure',
          branchId: third,
          dateFrom: addDays(today(clock), -n),
          dateTo: addDays(today(clock), -n),
          reasonKey: 'holiday',
          createdBy: fixtureId('past closure'),
          updatedBy: fixtureId('past closure'),
        });
    }
    const past = await listExceptions(world.app, owner, `branchId=${third}&when=past&kind=closure`);
    expect(past.items.map((i) => i.from)).toEqual([
      addDays(today(clock), -3),
      addDays(today(clock), -9),
    ]);
  });

  it('answers branch_archived for an add in an archived branch', async () => {
    const gone = (await addBranchViaApi(world.app, owner, 'فرع مغلق')).id;
    await superuserDb(workerDatabaseName())
      .update(branch)
      .set({ archivedAt: new Date() })
      .where(eq(branch.id, gone));
    const res = await postException(world.app, owner, closure(gone, day(1)));
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('branch_archived');
  });
});
