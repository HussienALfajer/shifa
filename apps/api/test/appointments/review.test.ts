// A-04-04 security review fixes. M1: `appointments.overbook` is read in the booking's branch, not
// the active one, and a grant that comes only from the doctor role overbooks the member's own
// calendar (a member switch, or the owner role, reaches every calendar they book). L1: a replay
// re-checks the calendar and the chart ("my patients only"). L2: a note refuses control and bidi
// characters (400, not a database error). L4: a merge stamps the moved appointments. L5: a type
// whose rooms are all in other branches is never booked without a room here.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { merged } from '../patients/merge-support.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { chartOf, edit } from '../patients/support.ts';
import { addBranchViaApi, createRoom, openBranchLimit } from '../scheduling/support.ts';
import {
  activeMember,
  type Clinic,
  type TeamWorld,
  teamWorld,
  useMemberLink,
} from '../team/support.ts';
import {
  ahead,
  appointmentsOf,
  at,
  book,
  booked,
  bookingBody,
  chartId,
  errorOf,
  freeTimeOf,
  memberWith,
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

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_15, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
  await openPractitionerLimit(world, clinic.clinicId);
  branchB = (await addBranchViaApi(world.app, owner, 'فرع ب')).id;
  plain = await typeId(world, owner);
  day = ahead(clock);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

/** A clinic-wide doctor working every day in `branchId`, with a taken 09:00 there. */
async function busyDoctor(branchId = clinic.branchId) {
  const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, d.membershipId, branchId);
  await booked(world.app, owner, {
    patientId: await chartId(world, clinic),
    branchId,
    doctorId: d.membershipId,
    typeId: plain,
    start: at(day, '09:00'),
  });
  return d;
}

const overbookOf = async (doctorId: string, branchId = clinic.branchId) =>
  bookingBody({
    patientId: await chartId(world, clinic),
    branchId,
    doctorId,
    typeId: plain,
    start: at(day, '09:00'),
    overbook: true,
  });

async function switchTo(cookie: string, branchId: string): Promise<void> {
  const res = await post(world.app, '/me/switch', { tenantId: clinic.clinicId, branchId }, cookie);
  expect(res.statusCode, res.body).toBe(200);
}

describe('M1: the overbook key in the booking’s branch', () => {
  it('a doctor of A and receptionist of B overbooks nobody in B, and their own calendar in A', async () => {
    const other = await busyDoctor(branchB);
    const phone = world.phone();
    const added = await post(
      world.app,
      '/team/members',
      {
        name: 'موظف مزدوج',
        phone,
        roles: [
          { role: 'doctor', branchId: clinic.branchId },
          { role: 'receptionist', branchId: branchB },
        ],
      },
      owner,
    );
    expect(added.statusCode, added.body).toBe(201);
    const body = added.json<{ member: { id: string }; link: { url: string } }>();
    const cookie = await useMemberLink(world.app, body.link.url);
    await workEveryDay(world, owner, body.member.id, clinic.branchId);
    await switchTo(cookie, clinic.branchId);
    const inB = await book(world.app, cookie, await overbookOf(other.membershipId, branchB));
    expect([inB.statusCode, errorOf(inB).code]).toEqual([403, 'forbidden']);
    const taken = await freeTimeOf(world.app, cookie, {
      branchId: branchB,
      doctorId: other.membershipId,
      typeId: plain,
      from: day,
      includeTaken: true,
    });
    expect(taken.statusCode).toBe(403);
    // Own calendar in A, from branch B: the doctor role grants it there.
    await booked(world.app, owner, {
      patientId: await chartId(world, clinic),
      branchId: clinic.branchId,
      doctorId: body.member.id,
      typeId: plain,
      start: at(day, '10:00'),
    });
    await switchTo(cookie, branchB);
    const own = await book(world.app, cookie, {
      ...(await overbookOf(body.member.id)),
      start: at(day, '10:00'),
    });
    expect(own.statusCode, own.body).toBe(201);
  });

  it('a doctor who is also a receptionist overbooks only their own calendar', async () => {
    const other = await busyDoctor();
    const both = await activeMember(world, clinic, [
      { role: 'doctor', branchId: null },
      { role: 'receptionist', branchId: null },
    ]);
    const res = await book(world.app, both.cookie, await overbookOf(other.membershipId));
    expect([res.statusCode, errorOf(res).code]).toEqual([403, 'forbidden']);
    // A normal booking of that calendar is theirs to make.
    const normal = await book(world.app, both.cookie, {
      ...(await overbookOf(other.membershipId)),
      start: at(day, '11:00'),
      overbook: false,
    });
    expect(normal.statusCode, normal.body).toBe(201);
  });

  it('a receptionist with the switch on overbooks every calendar', async () => {
    const other = await busyDoctor();
    const desk = await memberWith(world, clinic, 'receptionist', [
      { key: 'appointments.overbook', granted: true },
    ]);
    const res = await book(world.app, desk.cookie, await overbookOf(other.membershipId));
    expect(res.statusCode, res.body).toBe(201);
  });
});

describe('L1: a replay re-checks access', () => {
  it('a doctor taken off the chart under "my patients only" gets 404 on a replay', async () => {
    const doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    await workEveryDay(world, owner, doctor.membershipId, clinic.branchId);
    const patientId = await chartId(world, clinic);
    const body = bookingBody({
      patientId,
      branchId: clinic.branchId,
      doctorId: doctor.membershipId,
      typeId: plain,
      start: at(day, '12:00'),
    });
    expect((await book(world.app, doctor.cookie, body)).statusCode).toBe(201);
    await setMyPatientsOnly(world, clinic, true);
    try {
      const chart = await chartOf(world, owner, patientId);
      const off = await edit(world, owner, patientId, {
        treatingDoctorIds: [],
        expectedUpdatedAt: chart.json<{ updatedAt: string }>().updatedAt,
      });
      expect(off.statusCode, off.body).toBe(200);
      expect((await book(world.app, doctor.cookie, body)).statusCode).toBe(404);
    } finally {
      await setMyPatientsOnly(world, clinic, false);
    }
  });
});

describe('L2, L4, L5', () => {
  it('a note with a control or bidi character answers 400 on body.note', async () => {
    const doctor = await busyDoctor();
    for (const note of ['قبل\u0000الموعد', 'قبل‮الموعد']) {
      const res = await book(
        world.app,
        owner,
        bookingBody({
          patientId: await chartId(world, clinic),
          branchId: clinic.branchId,
          doctorId: doctor.membershipId,
          typeId: plain,
          start: at(day, '12:30'),
          note,
        }),
      );
      expect(res.statusCode).toBe(400);
      expect(errorOf(res).details?.map((d) => d.path)).toEqual(['body.note']);
    }
  });

  it('a merge stamps the moved appointments', async () => {
    const doctor = await busyDoctor();
    const keep = await chartId(world, clinic);
    const other = await chartId(world, clinic);
    const card = await booked(world.app, owner, {
      patientId: other,
      branchId: clinic.branchId,
      doctorId: doctor.membershipId,
      typeId: plain,
      start: at(day, '11:30'),
    });
    await merged(world, owner, keep, other);
    const [row] = (await appointmentsOf(clinic.clinicId)).filter((r) => r.id === card.id);
    expect(row?.patientId).toBe(keep);
    expect(row?.updatedAt.getTime()).toBeGreaterThan(Date.parse(card.updatedAt));
  });

  it('a type whose rooms are in another branch is never booked here without a room', async () => {
    const doctor = await busyDoctor();
    const elsewhere = await createRoom(world.app, owner, { branchId: branchB, name: 'كرسي ب' });
    const chair = await typeId(world, owner, { roomIds: [elsewhere.id] });
    for (const overbook of [false, true]) {
      const res = await book(
        world.app,
        owner,
        bookingBody({
          patientId: await chartId(world, clinic),
          branchId: clinic.branchId,
          doctorId: doctor.membershipId,
          typeId: chair,
          start: at(day, '10:30'),
          overbook,
        }),
      );
      expect([res.statusCode, errorOf(res).code]).toEqual([409, 'slot_taken']);
    }
  });
});
