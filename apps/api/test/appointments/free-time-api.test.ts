// A-04 criteria 8, 9, 26, 32 and the screen contract's free-time rows of `A04Book` (slice
// A-04-04): `GET /scheduling/free-time`. Every answer parses with the `FreeTime` contract; each
// date of the range has its shifts (with `overbookUsed` and `overbookLimit`), its free starts with
// the type's free rooms in order, and its queue occurrences; a taken start is left out (listed with
// `taken` only with `includeTaken`); a past start never. `nextFreeDate` names the first later date
// with a free start when the range has none; `earliest` the first free start from now. A range
// over 31 dates or reversed answers 400 `range`; a type the doctor does not offer 400
// `not_offered`. Free time carries no patient data.
import { FreeTime } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { testClock } from '../identity/support.ts';
import { createRoom, post } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  ahead,
  at,
  booked,
  chartId,
  errorOf,
  type FreeTimeInput,
  freeTime,
  freeTimeOf,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let doctorId: string;
let plain: string;
let day: string;
let patient: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_13);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  doctorId = (await activeMember(world, clinic, [{ role: 'doctor', branchId: null }])).membershipId;
  await workEveryDay(world, owner, doctorId, clinic.branchId, { overbookLimit: 3 });
  plain = await typeId(world, owner);
  day = ahead(clock);
  patient = await chartId(world, clinic);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

const query = (extra: Partial<FreeTimeInput> = {}): FreeTimeInput => ({
  branchId: clinic.branchId,
  doctorId,
  typeId: plain,
  from: day,
  ...extra,
});

describe('the answer', () => {
  it('parses with the contract and gives each date its shifts, slots and queues', async () => {
    const res = await freeTimeOf(world.app, owner, query({ to: addDays(day, 1) }));
    expect(res.statusCode, res.body).toBe(200);
    const body = FreeTime.parse(res.json());
    expect(body.timeZone).toBe('Asia/Damascus');
    expect(body.days.map((d) => d.date)).toEqual([day, addDays(day, 1)]);
    const [first] = body.days;
    expect(first?.shifts).toEqual([
      {
        shiftId: '09:00',
        start: '09:00',
        end: '13:00',
        mode: 'slot',
        overbookUsed: 0,
        overbookLimit: 3,
      },
      {
        shiftId: '17:00',
        start: '17:00',
        end: '21:00',
        mode: 'queue',
        overbookUsed: 0,
        overbookLimit: 3,
      },
    ]);
    // 09:00 … 12:30 every 15 minutes (20 + 5 minutes fit by 13:00).
    expect(first?.slots).toHaveLength(15);
    expect(first?.slots[0]).toEqual({ start: at(day, '09:00'), shiftId: '09:00', freeRoomIds: [] });
    expect(first?.slots.at(-1)?.start).toBe(at(day, '12:30'));
    expect(first?.queues).toHaveLength(1);
    expect(body.nextFreeDate).toBeNull();
    expect(body.days.flatMap((d) => d.slots).some((s) => 'taken' in s)).toBe(false);
  });

  it('leaves a taken start out, and lists it as taken only with includeTaken', async () => {
    await booked(world.app, owner, {
      patientId: patient,
      branchId: clinic.branchId,
      doctorId,
      typeId: plain,
      start: at(day, '10:00'),
    });
    const free = await freeTime(world.app, owner, query());
    const starts = free.days[0]?.slots.map((s) => s.start) ?? [];
    // 10:00–10:25 busy: 09:45 (ends 10:10) and 10:00, 10:15 meet it.
    expect(starts).not.toContain(at(day, '09:45'));
    expect(starts).not.toContain(at(day, '10:00'));
    expect(starts).not.toContain(at(day, '10:15'));
    expect(starts).toContain(at(day, '10:30'));
    const all = await freeTime(world.app, owner, query({ includeTaken: true }));
    const marked = all.days[0]?.slots.filter((s) => s.taken).map((s) => s.start);
    expect(marked).toEqual([at(day, '09:45'), at(day, '10:00'), at(day, '10:15')]);
    expect(all.days[0]?.slots.every((s) => typeof s.taken === 'boolean')).toBe(true);
  });

  it('gives the type’s free rooms in the rooms’ order', async () => {
    const r1 = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'كرسي 1' });
    const r2 = await createRoom(world.app, owner, { branchId: clinic.branchId, name: 'كرسي 2' });
    const dental = await typeId(world, owner, { roomIds: [r2.id, r1.id] });
    const free = await freeTime(world.app, owner, query({ typeId: dental, from: addDays(day, 2) }));
    expect(free.days[0]?.slots[0]?.freeRoomIds).toEqual([r1.id, r2.id]);
  });

  it('names the next free date when the range has none, and the earliest start from now', async () => {
    const closed = addDays(day, 4);
    const leave = await post(
      world.app,
      '/scheduling/exceptions',
      {
        kind: 'leave',
        branchId: clinic.branchId,
        memberId: doctorId,
        from: closed,
        to: closed,
        startTime: null,
        endTime: null,
        mode: null,
        stepMinutes: null,
        capacity: null,
        reasonKey: 'sick',
        reasonText: null,
      },
      owner,
    );
    expect(leave.statusCode, leave.body).toBe(201);
    const free = await freeTime(world.app, owner, query({ from: closed }));
    expect(free.days).toEqual([{ date: closed, shifts: [], slots: [], queues: [] }]);
    expect(free.nextFreeDate).toBe(addDays(closed, 1));
    // The earliest free start is from now, whatever the range asked: today or tomorrow.
    expect(free.earliest).not.toBeNull();
    expect(Date.parse(free.earliest ?? '')).toBeGreaterThan(clock.now().getTime());
    expect(Date.parse(free.earliest ?? '')).toBeLessThan(Date.parse(at(addDays(day, 1), '00:00')));
  });

  it('a doctor without hours has empty days and nothing next', async () => {
    const idle = (await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]))
      .membershipId;
    const free = await freeTime(world.app, owner, query({ doctorId: idle }));
    expect(free).toEqual({
      timeZone: 'Asia/Damascus',
      days: [{ date: day, shifts: [], slots: [], queues: [] }],
      nextFreeDate: null,
      earliest: null,
      holds: [],
    });
  });
});

describe('refused queries', () => {
  it('answers 400 range over 31 dates or reversed', async () => {
    for (const to of [addDays(day, 31), addDays(day, -1)]) {
      const res = await freeTimeOf(world.app, owner, query({ to }));
      expect(res.statusCode).toBe(400);
      expect(errorOf(res).details).toContainEqual({
        path: 'query.to',
        code: 'custom',
        reason: 'range',
      });
    }
    expect((await freeTimeOf(world.app, owner, query({ to: addDays(day, 30) }))).statusCode).toBe(
      200,
    );
  });

  it('answers 400 not_offered for a type the doctor does not offer', async () => {
    const other = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    const notHis = await typeId(world, owner, { doctorIds: [other.membershipId] });
    const res = await freeTimeOf(world.app, owner, query({ typeId: notHis }));
    expect(res.statusCode).toBe(400);
    expect(errorOf(res).details).toContainEqual({
      path: 'query.typeId',
      code: 'custom',
      reason: 'not_offered',
    });
  });
});
