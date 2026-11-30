// A-04 criteria 6, 20, 30 (slice A-04-03 part 2; contract rows of `A04Exceptions`): leave (whole
// days, or hours of one day), extra shifts (one date, times, slot or queue) and branch closures
// (whole days, a reason key, a short text for «أخرى»). Two leaves, or two extra shifts, of one
// doctor may not overlap (409 `exception_overlap`); an extra shift over the doctor's shift in
// another branch is 409 `shift_overlap`; one inside a leave or closure is saved but `inactive`.
// Edits and removals send the stamp they read (409 `stale`); an ended exception is read only
// (409 `exception_past`); removal is soft. `GET /scheduling/shifts` gives the resolved shifts:
// leave and closures win over the week and over extra shifts. Audit rows carry kinds, ids and
// dates, never a typed reason.
import { scheduleException } from '@shifa/db';
import { fixtureId, superuserDb, workerDatabaseName } from '@shifa/db/testing';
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
  readShifts,
  removeException,
} from './exception-support.ts';
import { queue, scheduleAudit, setWeek, slot, today } from './schedule-support.ts';
import { addBranchViaApi, errorOf, openBranchLimit } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let second: string;
/** The first Saturday at least a week ahead (weekday 0, OD-61). */
let sat: string;
const day = (n: number) => addDays(sat, n);

beforeAll(async () => {
  world = await teamWorld(clock, 2027_01_04, { clinicType: 'multi_branch' });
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

describe('each kind', () => {
  it('adds a leave, an extra shift and a closure; the list gives them by date', async () => {
    const id = await doctor();
    const l = await addException(
      world.app,
      owner,
      leave(clinic.branchId, id, day(2), { to: day(4) }),
    );
    expect(l).toMatchObject({
      kind: 'leave',
      memberId: id,
      branchId: null,
      from: day(2),
      to: day(4),
      startTime: null,
      reasonKey: 'travel',
      inactive: false,
      removedAt: null,
    });
    expect(l.doctorName).toEqual(expect.any(String) as unknown);
    const part = await addException(
      world.app,
      owner,
      leave(clinic.branchId, id, day(6), {
        startTime: '10:00',
        endTime: '12:00',
        reasonKey: 'sick',
      }),
    );
    expect(part).toMatchObject({ startTime: '10:00', endTime: '12:00' });
    const e = await addException(
      world.app,
      owner,
      extraShift(clinic.branchId, id, day(1), '17:00', '20:00', { mode: 'queue', capacity: 20 }),
    );
    expect(e).toMatchObject({ kind: 'extra', branchId: clinic.branchId, capacity: 20 });
    const c = await addException(
      world.app,
      owner,
      closure(clinic.branchId, day(5), { reasonKey: 'other', reasonText: 'انقطاع الشبكة' }),
    );
    expect(c).toMatchObject({
      kind: 'closure',
      memberId: null,
      doctorName: null,
      reasonText: 'انقطاع الشبكة',
    });
    const list = await listExceptions(world.app, owner, `branchId=${clinic.branchId}`);
    expect(list.timeZone).toBe('Asia/Damascus');
    const mine = list.items.filter((i) => [l.id, part.id, e.id, c.id].includes(i.id));
    expect(mine.map((i) => i.id)).toEqual([e.id, l.id, c.id, part.id]);
    expect(list.total).toBeGreaterThanOrEqual(4);
  });

  it('an extra shift inside a leave or closure is saved but inactive', async () => {
    const id = await doctor();
    await addException(world.app, owner, leave(clinic.branchId, id, day(9)));
    const inside = await addException(
      world.app,
      owner,
      extraShift(clinic.branchId, id, day(9), '18:00', '20:00'),
    );
    expect(inside.inactive).toBe(true);
  });

  it('refuses each malformed exception with its reason', async () => {
    const id = await doctor();
    const reasonOf = async (body: Record<string, unknown>) => {
      const res = await postException(world.app, owner, body);
      expect(res.statusCode, res.body).toBe(400);
      return errorOf(res).details?.map((d) => d.reason);
    };
    expect(await reasonOf(leave(clinic.branchId, id, day(3), { to: day(2) }))).toContain('range');
    expect(
      await reasonOf(
        leave(clinic.branchId, id, day(3), { to: day(4), startTime: '09:00', endTime: '10:00' }),
      ),
    ).toContain('range');
    expect(await reasonOf(extraShift(clinic.branchId, id, day(3), '12:00', '11:00'))).toContain(
      'range',
    );
    expect(
      await reasonOf(extraShift(clinic.branchId, id, day(3), '09:00', '10:00', { to: day(4) })),
    ).toContain('range');
    expect(
      await reasonOf(extraShift(clinic.branchId, id, day(3), '09:00', '10:00', { mode: 'queue' })),
    ).toContain('capacity_range');
    expect(await reasonOf(leave(clinic.branchId, id, addDays(today(clock), -2)))).toContain(
      'effective_date',
    );
    for (const bad of [
      closure(clinic.branchId, day(3), { reasonKey: 'other' }),
      closure(clinic.branchId, day(3), { reasonKey: 'travel' }),
      leave(clinic.branchId, id, day(3), { reasonKey: 'holiday' }),
      closure(clinic.branchId, day(3), { memberId: id }),
    ]) {
      const res = await postException(world.app, owner, bad);
      expect(res.statusCode, JSON.stringify(bad)).toBe(400);
    }
  });
});

describe('overlaps', () => {
  it('two leaves, or two extra shifts, of one doctor may not overlap', async () => {
    const id = await doctor();
    await addException(world.app, owner, leave(clinic.branchId, id, day(2), { to: day(4) }));
    const twice = await postException(
      world.app,
      owner,
      leave(clinic.branchId, id, day(4), { startTime: '09:00', endTime: '10:00' }),
    );
    expect(twice.statusCode).toBe(409);
    expect(errorOf(twice).code).toBe('exception_overlap');
    await addException(world.app, owner, extraShift(clinic.branchId, id, day(1), '17:00', '20:00'));
    const elsewhere = await postException(
      world.app,
      owner,
      extraShift(second, id, day(1), '19:00', '21:00'),
    );
    expect(errorOf(elsewhere).code).toBe('exception_overlap');
    const after = await postException(
      world.app,
      owner,
      extraShift(second, id, day(1), '20:00', '21:00'),
    );
    expect(after.statusCode, after.body).toBe(201);
  });

  it('an extra shift over the doctor’s shift in another branch is shift_overlap', async () => {
    const id = await doctor();
    await setWeek(world.app, owner, id, { branchId: second, shifts: [slot(0, '09:00', '13:00')] });
    const res = await postException(
      world.app,
      owner,
      extraShift(clinic.branchId, id, sat, '12:00', '14:00'),
    );
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe('shift_overlap');
  });
});

describe('edit and remove', () => {
  it('edits with the stamp it read, removes softly, refuses an ended one', async () => {
    const id = await doctor();
    const l = await addException(world.app, owner, leave(clinic.branchId, id, day(3)));
    const edited = await patchException(world.app, owner, l.id, {
      from: day(3),
      to: day(5),
      startTime: null,
      endTime: null,
      mode: null,
      stepMinutes: null,
      capacity: null,
      reasonKey: 'conference',
      reasonText: null,
      expectedUpdatedAt: l.updatedAt,
    });
    expect(edited.statusCode, edited.body).toBe(200);
    const body = edited.json<{ to: string; reasonKey: string; updatedAt: string }>();
    expect(body).toMatchObject({ to: day(5), reasonKey: 'conference' });
    const stale = await removeException(world.app, owner, l.id, l.updatedAt);
    expect(errorOf(stale).code).toBe('stale');
    const removed = await removeException(world.app, owner, l.id, body.updatedAt);
    expect(removed.statusCode, removed.body).toBe(200);
    expect(removed.json<{ removedAt: string | null }>().removedAt).not.toBeNull();
    const list = await listExceptions(world.app, owner, `branchId=${clinic.branchId}`);
    expect(list.items.map((i) => i.id)).not.toContain(l.id);
    const [past] = await superuserDb(workerDatabaseName())
      .insert(scheduleException)
      .values({
        tenantId: clinic.clinicId,
        kind: 'leave',
        memberId: id,
        dateFrom: addDays(today(clock), -5),
        dateTo: addDays(today(clock), -3),
        reasonKey: 'sick',
        createdBy: fixtureId('an ended leave'),
        updatedBy: fixtureId('an ended leave'),
      })
      .returning();
    const ended = await removeException(
      world.app,
      owner,
      past?.id ?? '',
      past?.updatedAt.toISOString() ?? '',
    );
    expect(ended.statusCode).toBe(409);
    expect(errorOf(ended).code).toBe('exception_past');
    const history = await listExceptions(world.app, owner, `branchId=${clinic.branchId}&when=past`);
    expect(history.items.map((i) => i.id)).toContain(past?.id);
  });

  it('audits each change with kinds and dates, never the typed reason', async () => {
    const c = await addException(
      world.app,
      owner,
      closure(second, day(8), { reasonKey: 'other', reasonText: 'صيانة المولدة' }),
    );
    await removeException(world.app, owner, c.id, c.updatedAt);
    const rows = (await scheduleAudit(clinic.clinicId)).filter((r) => r.targetId === c.id);
    expect(rows.map((r) => r.event)).toEqual([
      'schedule.exception_created',
      'schedule.exception_removed',
    ]);
    expect(rows[0]?.data).toEqual({
      kind: 'closure',
      from: day(8),
      to: day(8),
      memberId: null,
      branchId: second,
    });
    expect(JSON.stringify(rows)).not.toContain('صيانة');
  });
});

describe('the resolved shifts', () => {
  it('leave and closures win over the week and over extra shifts', async () => {
    const id = await doctor();
    await setWeek(world.app, owner, id, {
      branchId: clinic.branchId,
      shifts: [slot(0, '09:00', '13:00'), queue(2, '17:00', '21:00', 30)],
      stepMinutes: 20,
      effectiveFrom: today(clock),
    });
    await addException(
      world.app,
      owner,
      leave(clinic.branchId, id, sat, { startTime: '10:00', endTime: '11:00' }),
    );
    await addException(world.app, owner, extraShift(clinic.branchId, id, day(1), '08:00', '10:00'));
    await addException(world.app, owner, closure(clinic.branchId, day(2)));
    const shifts = await readShifts(world.app, owner, {
      branchId: clinic.branchId,
      doctorId: id,
      from: sat,
      to: day(6),
    });
    expect(shifts.map((s) => [s.date, s.startTime, s.endTime, s.mode, s.source])).toEqual([
      [sat, '09:00', '10:00', 'slot', 'week'],
      [sat, '11:00', '13:00', 'slot', 'week'],
      [day(1), '08:00', '10:00', 'slot', 'extra'],
    ]);
    expect(shifts[0]).toMatchObject({ stepMinutes: 20, start: expect.any(String) as unknown });
    const tooLong = await getShifts(world.app, owner, {
      branchId: clinic.branchId,
      doctorId: id,
      from: sat,
      to: addDays(sat, 31),
    });
    expect(tooLong.statusCode).toBe(400);
    expect(errorOf(tooLong).details?.[0]?.reason).toBe('range');
  });
});
