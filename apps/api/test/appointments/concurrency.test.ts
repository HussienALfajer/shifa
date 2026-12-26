// A-04 criteria 12–14, 26 (slice A-04-04): the database refuses a double booking under concurrent
// saves. As many bookings of one slot as the pool holds, in one instant → exactly 1 created, every
// other 409 `slot_taken`, none by a deadlock; 50 at once → 1 created and 49 refused; one room
// across two doctors; one doctor across two branches (an appointment in another branch blocks the
// time). Two receptionists × 30 bookings of one queue occurrence → numbers 1–30 without duplicates
// or gaps, then 409 `shift_full`. Parallel overbookings of one shift stop at the doctor's cap (409
// `overbook_limit`).
import { randomUUID } from 'node:crypto';
import { appointment } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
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
const codeOf = (r: LightMyRequestResponse) =>
  r.statusCode === 201 ? '201' : `${String(r.statusCode)} ${String(errorOf(r).code)}`;
/** How many of each answer: a failure prints them all. */
function tally(all: LightMyRequestResponse[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const code of all.map(codeOf)) counts[code] = (counts[code] ?? 0) + 1;
  return counts;
}

/** The connections of the API's pool (`packages/db/src/pool.ts`): as many bookings run at once. */
const POOL = 10;
const db = () => superuserDb(workerDatabaseName());
const numberOf = async (query: ReturnType<typeof sql>): Promise<number> =>
  Number((await db().execute(query)).rows[0]?.['n']);

/**
 * Starts `send` with every write of an appointment held back, and lets them go together when all
 * `count` wait, or after a second: a slow machine then has most of the lock's 3 s left to answer.
 */
async function atOnce(
  count: number,
  send: () => Promise<LightMyRequestResponse[]>,
): Promise<LightMyRequestResponse[]> {
  const sent = await db().transaction(async (tx) => {
    await tx.execute(sql`lock table appointment in share row exclusive mode`);
    const answers = send();
    for (const until = performance.now() + 1_000; performance.now() < until; ) {
      const held = await numberOf(sql`
        select count(distinct l.pid)::int as n from pg_locks l
        join pg_database d on d.oid = l.database
        where not l.granted and d.datname = current_database()`);
      if (held === count) break;
    }
    return { answers };
  });
  return sent.answers;
}

describe('one slot, many hands', () => {
  const bookings = (count: number, doctorId: string, start: string) =>
    Array.from({ length: count }, (_, i) => ({
      desk: i % 2 === 0 ? deskA : deskB,
      body: bookingBody({
        patientId: chart(i),
        branchId: clinic.branchId,
        doctorId,
        typeId: plain,
        start,
      }),
    }));
  const sendAll = (all: ReturnType<typeof bookings>) =>
    Promise.all(all.map(({ desk, body }) => book(world.app, desk, body)));
  const storedOf = async (doctorId: string) =>
    (await appointmentsOf(clinic.clinicId)).filter((r) => r.memberId === doctorId);
  /** A deadlock lasts a second, after which its connection reports it as the transaction ends. */
  const deadlocks = () =>
    numberOf(
      sql`select deadlocks::int as n from pg_stat_database where datname = current_database()`,
    );

  it('as many as the pool holds, in one instant: 1 created, every other 409 slot_taken', async () => {
    const doctorId = await newDoctor();
    const before = await deadlocks();
    // Again and again, a slot of its own each time: how the writes meet is chance.
    const slots = [2, 3, 4, 5].flatMap((days) =>
      ['09:00', '10:00', '11:00', '12:00'].map((time) => at(ahead(clock, days), time)),
    );
    for (const [i, start] of slots.entries()) {
      const count = [3, 5, POOL][i % 3] ?? POOL;
      const all = await atOnce(count, () => sendAll(bookings(count, doctorId, start)));
      expect(tally(all), start).toEqual({ '201': 1, '409 slot_taken': count - 1 });
    }
    const stored = (await storedOf(doctorId)).map((r) => r.startsAt.toISOString());
    expect(stored.sort()).toEqual(slots);
    // Refused in turn, at once: never by waiting for each other until the database ends one.
    expect((await deadlocks()) - before).toBe(0);
  });

  it('50 parallel bookings of one slot: 1 created, no other success, and each refusal is a known one', async () => {
    const doctorId = await newDoctor();
    const sent = bookings(50, doctorId, at(day, '10:15'));
    const all = await sendAll(sent);
    const { '201': created, '409 slot_taken': taken = 0, ...others } = tally(all);
    // Five times what the pool holds: on a slow machine some wait past its limit for a connection
    // and hear that the server is busy (OD-243), which says nothing of the slot.
    const { '503 service_unavailable': busy = 0, ...unknown } = others;
    expect({ created, refused: taken + busy, unknown }).toEqual({
      created: 1,
      refused: 49,
      unknown: {},
    });
    expect(await storedOf(doctorId)).toHaveLength(1);
    // Who heard «busy» tries again, as the desk does, and hears of the slot.
    const again = sent.filter((_, i) => all[i]?.statusCode === 503);
    for (let i = 0; i < again.length; i += POOL) {
      const group = again.slice(i, i + POOL);
      expect(tally(await sendAll(group))).toEqual({ '409 slot_taken': group.length });
    }
    expect(await storedOf(doctorId)).toHaveLength(1);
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
    expect(tally(all)).toEqual({ '201': 1, '409 slot_taken': 9 });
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
    expect(tally(all)).toEqual({ '201': 2, '409 overbook_limit': 4 });
  });
});
