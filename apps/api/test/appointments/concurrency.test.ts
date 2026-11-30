// A-04 criteria 12–14, 26 (slice A-04-04): the database refuses a double booking under concurrent
// saves. 50 parallel bookings of one slot → exactly 1 created and 49 × 409 `slot_taken`; one room
// across two doctors; one doctor across two branches (an appointment in another branch blocks the
// time). Two receptionists × 30 bookings of one queue occurrence → numbers 1–30 without duplicates
// or gaps, then 409 `shift_full`. Parallel overbookings of one shift stop at the doctor's cap (409
// `overbook_limit`).
import { randomUUID } from 'node:crypto';
import { appointment } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { addBranchViaApi, createRoom, openBranchLimit } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  ahead,
  appointmentsOf,
  at,
  book,
  booked,
  bookingBody,
  chartId,
  errorOf,
  typeId,
  workEveryDay,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let deskA: string;
let deskB: string;
let plain: string;
let charts: string[];
let day: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_11, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  deskA = (await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }])).cookie;
  deskB = (await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }])).cookie;
  plain = await typeId(world, owner);
  charts = [];
  for (let i = 0; i < 4; i += 1) charts.push(await chartId(world, clinic));
  day = ahead(clock);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

async function newDoctor(capacity = 30, overbookLimit = 2): Promise<string> {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, clinic.branchId, { capacity, overbookLimit });
  return d.membershipId;
}

const chart = (i: number) => charts[i % charts.length] ?? '';
const statusCodes = (all: LightMyRequestResponse[]) =>
  all.map((r) =>
    r.statusCode === 201 ? 201 : `${String(r.statusCode)} ${String(errorOf(r).code)}`,
  );

describe('one slot, many hands', () => {
  it('50 parallel bookings of one slot: 1 created, 49 × 409 slot_taken', async () => {
    const doctorId = await newDoctor();
    const all = await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        book(
          world.app,
          i % 2 === 0 ? deskA : deskB,
          bookingBody({
            patientId: chart(i),
            branchId: clinic.branchId,
            doctorId,
            typeId: plain,
            start: at(day, '10:15'),
          }),
        ),
      ),
    );
    const codes = statusCodes(all);
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === '409 slot_taken')).toHaveLength(49);
    const rows = (await appointmentsOf(clinic.clinicId)).filter((r) => r.memberId === doctorId);
    expect(rows).toHaveLength(1);
  });

  it('one room across two doctors: the second booking of the room is refused', async () => {
    const room = await createRoom(world.app, owner, {
      branchId: clinic.branchId,
      name: 'كرسي الأشعة',
    });
    const xray = await typeId(world, owner, { roomIds: [room.id] });
    const doctors = [await newDoctor(), await newDoctor()];
    const all = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        book(
          world.app,
          deskA,
          bookingBody({
            patientId: chart(i),
            branchId: clinic.branchId,
            doctorId: doctors[i % 2] ?? '',
            typeId: xray,
            start: at(day, '11:00'),
            roomId: i % 3 === 0 ? room.id : null,
          }),
        ),
      ),
    );
    const codes = statusCodes(all);
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === '409 slot_taken')).toHaveLength(9);
  });

  it('one doctor across two branches: an appointment elsewhere blocks the time', async () => {
    await openBranchLimit(world, clinic.clinicId);
    const other = (await addBranchViaApi(world.app, owner, 'فرع آخر')).id;
    const doctorId = await newDoctor();
    // The doctor works in the other branch only on paper here: the row is written directly, as a
    // booking there would be, to show the constraint does not look at the branch.
    await superuserDb(workerDatabaseName())
      .insert(appointment)
      .values({
        tenantId: clinic.clinicId,
        id: randomUUID(),
        patientId: chart(0),
        memberId: doctorId,
        branchId: other,
        typeId: plain,
        startsAt: new Date(at(day, '12:00')),
        endsAt: new Date(at(day, '12:20')),
        bufferUntil: new Date(at(day, '12:25')),
        source: 'phone',
        createHash: 'c'.repeat(64),
        createdBy: randomUUID(),
        updatedBy: randomUUID(),
      });
    const res = await book(
      world.app,
      deskA,
      bookingBody({
        patientId: chart(1),
        branchId: clinic.branchId,
        doctorId,
        typeId: plain,
        start: at(day, '12:15'),
      }),
    );
    expect(res.statusCode, res.body).toBe(409);
    expect(errorOf(res).code).toBe('slot_taken');
  });
});

describe('one queue occurrence, two desks', () => {
  it('2 × 15 parallel bookings take 1–30 without duplicates or gaps; the 31st is shift_full', async () => {
    const doctorId = await newDoctor(30);
    const queue = { date: day, shiftId: '17:00' };
    const all = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        booked(world.app, i % 2 === 0 ? deskA : deskB, {
          patientId: chart(i),
          branchId: clinic.branchId,
          doctorId,
          typeId: plain,
          queue,
        }),
      ),
    );
    const numbers = all.map((c) => c.queue?.number ?? 0).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    const full = await book(
      world.app,
      deskA,
      bookingBody({
        patientId: chart(0),
        branchId: clinic.branchId,
        doctorId,
        typeId: plain,
        queue,
      }),
    );
    expect(full.statusCode, full.body).toBe(409);
    expect(errorOf(full).code).toBe('shift_full');
  });
});

describe('the overbooking cap', () => {
  it('parallel overbookings of one shift stop at the cap: 409 overbook_limit', async () => {
    const doctorId = await newDoctor(30, 2);
    const input = { branchId: clinic.branchId, doctorId, typeId: plain, start: at(day, '09:00') };
    await booked(world.app, owner, { ...input, patientId: chart(0) });
    const all = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        book(world.app, owner, bookingBody({ ...input, patientId: chart(i + 1), overbook: true })),
      ),
    );
    const codes = statusCodes(all);
    expect(codes.filter((c) => c === 201)).toHaveLength(2);
    expect(codes.filter((c) => c === '409 overbook_limit')).toHaveLength(4);
  });
});
