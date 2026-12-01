// A-04 criteria 1, 18, 37 and the screen contract's «المواعيد» rows (slice A-04-05 part 3): one
// read per view. The day of the branch by doctor (each doctor's shifts, blocked bands, slot
// appointments not cancelled, queue shifts with their numbers in order) or by room (queue bookings
// left out); one doctor's week from Saturday; the month with its counts, leave, closures, days off
// and queue fill; a closed day; a doctor's leave; `includePhone`; all in the branch's zone, a
// daylight-saving day included.
import { CalendarDay, CalendarMonth, CalendarWeek } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { addException, closure, leave } from '../scheduling/exception-support.ts';
import { createRoom, patch } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  type DayBody,
  dayOf,
  type MonthBody,
  monthOf,
  okJson,
  saturdayOf,
  type WeekBody,
  weekOf,
} from './calendar-support.ts';
import { cancel, ok } from './lifecycle-support.ts';
import {
  ahead,
  at,
  booked,
  chartId,
  openPractitionerLimit,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let plain: string;
let day: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_26);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openPractitionerLimit(world, clinic.clinicId);
  plain = await typeId(world, owner);
  day = ahead(clock, 4);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

async function newDoctor() {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, clinic.branchId, { capacity: 4 });
  return d.membershipId;
}

const slotAt = async (doctorId: string, time: string, date = day, type = plain) =>
  booked(world.app, owner, {
    patientId: await chartId(world, clinic),
    branchId: clinic.branchId,
    doctorId,
    typeId: type,
    start: at(date, time),
  });

const queueOn = async (doctorId: string, date = day, overbook = false) =>
  booked(world.app, owner, {
    patientId: await chartId(world, clinic),
    branchId: clinic.branchId,
    doctorId,
    typeId: plain,
    queue: { date, shiftId: '17:00' },
    overbook,
  });

const dayView = async (q: Partial<Parameters<typeof dayOf>[2]> = {}) =>
  okJson<DayBody>(await dayOf(world.app, owner, { branchId: clinic.branchId, date: day, ...q }));

describe('the day by doctor', () => {
  it('gives each doctor’s shifts, slot appointments and queue numbers in order', async () => {
    const a = await newDoctor();
    const b = await newDoctor();
    const slot = await slotAt(a, '09:00');
    const gone = await slotAt(a, '10:00');
    ok(
      await cancel(world.app, owner, gone.id, {
        reason: 'clinic',
        expectedUpdatedAt: gone.updatedAt,
      }),
    );
    const one = await queueOn(b);
    const two = await queueOn(b);
    const body = await dayView();
    expect(CalendarDay.safeParse(body).success, JSON.stringify(body).slice(0, 400)).toBe(true);
    expect(body).toMatchObject({
      timeZone: 'Asia/Damascus',
      date: day,
      today: false,
      scope: 'all',
      closure: null,
      hasAnySchedule: true,
      rooms: [],
    });
    expect(body.needsMovingCount).toBeGreaterThanOrEqual(0);
    const colA = body.doctors.find((d) => d.memberId === a);
    const colB = body.doctors.find((d) => d.memberId === b);
    expect(colA?.shifts).toEqual([
      {
        start: '09:00',
        end: '13:00',
        mode: 'slot',
        stepMinutes: 15,
        capacity: null,
        source: 'week',
      },
      {
        start: '17:00',
        end: '21:00',
        mode: 'queue',
        stepMinutes: null,
        capacity: 4,
        source: 'week',
      },
    ]);
    expect(colA?.appointments.map((c) => c.id)).toEqual([slot.id]);
    expect(colA?.queues).toEqual([
      expect.objectContaining({ start: '17:00', end: '21:00', capacity: 4, taken: 0, numbers: [] }),
    ]);
    expect(colB?.appointments).toEqual([]);
    expect(colB?.queues[0]).toMatchObject({
      taken: 2,
      numbers: [
        { number: 1, appointmentId: one.id, overbooked: false, expectedAt: at(day, '17:00') },
        { number: 2, appointmentId: two.id, overbooked: false, expectedAt: at(day, '18:00') },
      ],
    });
    expect(colB?.queues[0]?.numbers[0]?.patientName).toBe(one.patient.displayName);
    // The filter keeps one column.
    const filtered = await dayView({ doctorId: a });
    expect(filtered.doctors.map((d) => d.memberId)).toEqual([a]);
  });

  it('a leave blocks the doctor’s day; a closure closes every column', async () => {
    const d = await newDoctor();
    const off = ahead(clock, 5);
    await addException(world.app, owner, leave(clinic.branchId, d, off));
    const leaveDay = await dayView({ date: off, doctorId: d });
    expect(leaveDay.doctors[0]).toMatchObject({
      shifts: [],
      blocked: [{ start: '00:00', end: '24:00', kind: 'leave', reason: null }],
    });
    const shut = ahead(clock, 6);
    await addException(world.app, owner, closure(clinic.branchId, shut));
    const closed = await dayView({ date: shut });
    expect(closed.closure).toEqual({ reason: 'holiday' });
    for (const column of closed.doctors) {
      expect(column.shifts).toEqual([]);
      expect(column.blocked).toEqual([
        { start: '00:00', end: '24:00', kind: 'closure', reason: 'holiday' },
      ]);
    }
  });

  it('with includePhone gives each card the chart’s phone', async () => {
    const d = await newDoctor();
    await slotAt(d, '11:00');
    const plainDay = await dayView({ doctorId: d });
    expect(plainDay.doctors[0]?.appointments[0]?.patient.contactPhone).toBeUndefined();
    const withPhone = await dayView({ doctorId: d, includePhone: true });
    expect(withPhone.doctors[0]?.appointments[0]?.patient.contactPhone).toMatch(/^\+\d+$/);
  });
});

describe('the day by room', () => {
  it('gives a column per active room with its slot appointments; queue bookings left out', async () => {
    const d = await newDoctor();
    const room = await createRoom(world.app, owner, {
      branchId: clinic.branchId,
      name: 'غرفة التقويم',
    });
    const withRoom = await typeId(world, owner, { name: 'نوع التقويم', roomIds: [room.id] });
    const inRoom = await slotAt(d, '12:00', day, withRoom);
    await queueOn(d);
    const body = await dayView({ groupBy: 'room' });
    const column = body.rooms.find((r) => r.id === room.id);
    expect(column).toMatchObject({ name: 'غرفة التقويم', kind: 'room' });
    expect(column?.appointments.map((c) => c.id)).toEqual([inRoom.id]);
  });
});

describe('the week and the month', () => {
  it('a doctor’s week from Saturday, each day with its appointments', async () => {
    const d = await newDoctor();
    const card = await slotAt(d, '09:30');
    const from = saturdayOf(day);
    const week = okJson<WeekBody>(
      await weekOf(world.app, owner, { branchId: clinic.branchId, doctorId: d, from }),
    );
    expect(CalendarWeek.safeParse(week).success).toBe(true);
    expect(week.days.map((x) => x.date)[0]).toBe(from);
    expect(week.days).toHaveLength(7);
    const theDay = week.days.find((x) => x.date === day);
    expect(theDay?.appointments.map((c) => c.id)).toEqual([card.id]);
    expect(theDay?.shifts).toHaveLength(2);
  });

  it('the month: counts, leave, closures, days off and queue fill, Saturday first', async () => {
    const d = await newDoctor();
    await slotAt(d, '09:00');
    await slotAt(d, '09:30');
    await queueOn(d);
    const month = day.slice(0, 7);
    const body = okJson<MonthBody>(
      await monthOf(world.app, owner, { branchId: clinic.branchId, month, doctorId: d }),
    );
    expect(CalendarMonth.safeParse(body).success).toBe(true);
    expect([35, 42]).toContain(body.days.length);
    expect(new Date(`${body.days[0]?.date ?? ''}T00:00:00Z`).getUTCDay()).toBe(6);
    const cell = body.days.find((x) => x.date === day);
    expect(cell).toMatchObject({
      inMonth: true,
      appointmentCount: 3,
      off: false,
      queueFill: { taken: 1, capacity: 4 },
    });
    const off = body.days.find((x) => x.date === ahead(clock, 5));
    if (off) expect(off.leave).toEqual([]);
  });
});

describe('the branch’s zone', () => {
  it('reads a daylight-saving day in the branch’s zone', async () => {
    const d = await newDoctor();
    const branch = await patch(
      world.app,
      `/branches/${clinic.branchId}`,
      { timeZone: 'Europe/Berlin' },
      owner,
    );
    expect(branch.statusCode, branch.body).toBe(200);
    // 2027-03-28: Berlin moves from UTC+1 to UTC+2 at 02:00; 09:00 there is 07:00 UTC.
    const card = await booked(world.app, owner, {
      patientId: await chartId(world, clinic),
      branchId: clinic.branchId,
      doctorId: d,
      typeId: plain,
      start: '2027-03-28T07:00:00.000Z',
    });
    const spring = await dayView({ date: '2027-03-28', doctorId: d });
    expect(spring.timeZone).toBe('Europe/Berlin');
    expect(spring.doctors[0]?.appointments.map((c) => c.id)).toEqual([card.id]);
    const before = await dayView({ date: '2027-03-27', doctorId: d });
    expect(before.doctors[0]?.appointments).toEqual([]);
  });
});
