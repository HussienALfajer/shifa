// A-04 criteria 10, 18 (OD-155), A-03 criteria 8, 11 and the Permissions table (slice A-04-04):
// who books where. A doctor reads free time and books on their own calendar only (another
// doctor's answers 404); a doctor who also holds a non-doctor booking role books for everyone;
// the accountant neither (403); a branch-scoped receptionist in its branches only (403
// `branch_not_held`); a support session reads free time and books nothing (403
// `support_read_only`). With "my patients only", a doctor books only charts they see (404). A
// merge of two charts moves the other chart's appointments to the kept one.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { merged } from '../patients/merge-support.ts';
import { setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { addBranchViaApi, openBranchLimit } from '../scheduling/support.ts';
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
  freeTimeOf,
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
let drSamer: { cookie: string; membershipId: string };
let drHala: { cookie: string; membershipId: string };
let branchB: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_14, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
  branchB = (await addBranchViaApi(world.app, owner, 'فرع ب')).id;
  drSamer = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  drHala = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, drSamer.membershipId, clinic.branchId);
  await workEveryDay(world, owner, drHala.membershipId, clinic.branchId);
  plain = await typeId(world, owner);
  day = ahead(clock);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

const slotFor = async (doctorId: string, time: string, branchId = clinic.branchId) =>
  bookingBody({
    patientId: await chartId(world, clinic),
    branchId,
    doctorId,
    typeId: plain,
    start: at(day, time),
  });

const freeFor = (cookie: string, doctorId: string, branchId = clinic.branchId) =>
  freeTimeOf(world.app, cookie, { branchId, doctorId, typeId: plain, from: day });

describe('own calendar (OD-155)', () => {
  it('a doctor reads and books their own calendar, never another doctor’s', async () => {
    expect((await freeFor(drSamer.cookie, drSamer.membershipId)).statusCode).toBe(200);
    expect((await freeFor(drSamer.cookie, drHala.membershipId)).statusCode).toBe(404);
    const own = await book(world.app, drSamer.cookie, await slotFor(drSamer.membershipId, '09:00'));
    expect(own.statusCode, own.body).toBe(201);
    const other = await book(
      world.app,
      drSamer.cookie,
      await slotFor(drHala.membershipId, '09:00'),
    );
    expect(other.statusCode).toBe(404);
  });

  it('reception and the assistant book every doctor; the accountant nobody', async () => {
    for (const role of ['receptionist', 'assistant'] as const) {
      const member = await activeMember(world, clinic, [{ role, branchId: null }]);
      const time = role === 'receptionist' ? '09:30' : '10:00';
      const res = await book(world.app, member.cookie, await slotFor(drHala.membershipId, time));
      expect(res.statusCode, role).toBe(201);
    }
    const accountant = await activeMember(world, clinic, [{ role: 'accountant', branchId: null }]);
    expect((await freeFor(accountant.cookie, drHala.membershipId)).statusCode).toBe(403);
    const res = await book(
      world.app,
      accountant.cookie,
      await slotFor(drHala.membershipId, '10:30'),
    );
    expect(res.statusCode).toBe(403);
  });

  it('a receptionist of the main branch books there only', async () => {
    const scoped = await activeMember(world, clinic, [
      { role: 'receptionist', branchId: clinic.branchId },
    ]);
    const res = await post(
      world.app,
      '/me/switch',
      { tenantId: clinic.clinicId, branchId: clinic.branchId },
      scoped.cookie,
    );
    expect(res.statusCode, res.body).toBe(200);
    expect((await freeFor(scoped.cookie, drHala.membershipId)).statusCode).toBe(200);
    const elsewhere = await freeFor(scoped.cookie, drHala.membershipId, branchB);
    expect([elsewhere.statusCode, errorOf(elsewhere).code]).toEqual([403, 'branch_not_held']);
    const booking = await book(
      world.app,
      scoped.cookie,
      await slotFor(drHala.membershipId, '11:00', branchB),
    );
    expect([booking.statusCode, errorOf(booking).code]).toEqual([403, 'branch_not_held']);
  });

  it('a support session reads free time and books nothing', async () => {
    const { tab } = await supportTabOn(world, clinic);
    expect((await freeFor(tab, drHala.membershipId)).statusCode).toBe(200);
    const res = await book(world.app, tab, await slotFor(drHala.membershipId, '11:30'));
    expect([res.statusCode, errorOf(res).code]).toEqual([403, 'support_read_only']);
  });
});

describe('charts', () => {
  it('with "my patients only", a doctor books only the charts they see', async () => {
    await setMyPatientsOnly(world, clinic, true);
    try {
      const res = await book(
        world.app,
        drSamer.cookie,
        await slotFor(drSamer.membershipId, '12:00'),
      );
      expect(res.statusCode).toBe(404);
    } finally {
      await setMyPatientsOnly(world, clinic, false);
    }
  });

  it('a merge moves the other chart’s appointments to the kept chart', async () => {
    const keep = await chartId(world, clinic);
    const other = await chartId(world, clinic);
    const input = { branchId: clinic.branchId, doctorId: drHala.membershipId, typeId: plain };
    const kept = await booked(world.app, owner, {
      ...input,
      patientId: keep,
      start: at(day, '12:00'),
    });
    const moved = await booked(world.app, owner, {
      ...input,
      patientId: other,
      start: at(day, '12:30'),
    });
    await merged(world, owner, keep, other);
    const rows = (await appointmentsOf(clinic.clinicId)).filter((r) =>
      [kept.id, moved.id].includes(r.id),
    );
    expect(rows.map((r) => r.patientId)).toEqual([keep, keep]);
  });
});
