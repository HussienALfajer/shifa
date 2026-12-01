// A-04 criteria 18, 34 and the Permissions table for the lifecycle (slice A-04-05 part 1): who reads
// a detail and what it allows. Reception and the owner read and change every doctor's; a doctor
// only their own (another doctor's answers 404, OD-155); the accountant reads with every action
// off and changes nothing (403); a support session reads with every action off and changes
// nothing (403 `support_read_only`); a branch-scoped receptionist reads another branch's
// appointment read-only and changes it not (403 `branch_not_held`). A booked appointment whose time has passed may only be
// cancelled (409 `appointment_past` on confirm and reschedule; `allowed` says so). A merge writes
// a `moved_chart` history line on the moved appointments.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { merged } from '../patients/merge-support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { addBranchViaApi, openBranchLimit } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  cancel,
  confirm,
  detail,
  detailOf,
  intoThePast,
  ok,
  reschedule,
} from './lifecycle-support.ts';
import {
  ahead,
  at,
  booked,
  chartId,
  errorOf,
  historyOf,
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
  world = await teamWorld(clock, 2026_12_21, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
  branchB = (await addBranchViaApi(world.app, owner, 'فرع ب')).id;
  drSamer = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  drHala = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  await workEveryDay(world, owner, drSamer.membershipId, clinic.branchId);
  await workEveryDay(world, owner, drHala.membershipId, branchB);
  plain = await typeId(world, owner);
  day = ahead(clock);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

let minute = 0;
/** A fresh 09:00–12:40 slot of the doctor in the branch they work in. */
async function bookFor(doctor: { membershipId: string }, branchId = clinic.branchId) {
  const time = `${String(9 + Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
  minute += 30;
  return booked(world.app, owner, {
    patientId: await chartId(world, clinic),
    branchId,
    doctorId: doctor.membershipId,
    typeId: plain,
    start: at(day, time),
  });
}

// A-05-02: «حضر» and «لم يحضر» are closed on these appointments of another day (`not_today`).
const NONE = { confirm: false, reschedule: false, cancel: false, arrive: false, noShow: false };
const ALL = { confirm: true, reschedule: true, cancel: true, arrive: false, noShow: false };

describe('who reads a detail', () => {
  it('a doctor reads and changes their own, never another doctor’s (404)', async () => {
    const own = await bookFor(drSamer);
    const other = await bookFor(drHala, branchB);
    expect((await detail(world.app, drSamer.cookie, own.id)).allowed).toEqual(ALL);
    expect((await detailOf(world.app, drSamer.cookie, other.id)).statusCode).toBe(404);
    const res = await confirm(world.app, drSamer.cookie, other.id, {
      channel: 'phone',
      expectedUpdatedAt: other.updatedAt,
    });
    expect(res.statusCode).toBe(404);
    const mine = await confirm(world.app, drSamer.cookie, own.id, {
      channel: 'phone',
      expectedUpdatedAt: own.updatedAt,
    });
    expect(mine.statusCode, mine.body).toBe(200);
  });

  it('the accountant reads every doctor’s with every action off and changes nothing', async () => {
    const card = await bookFor(drSamer);
    const accountant = await activeMember(world, clinic, [{ role: 'accountant', branchId: null }]);
    expect((await detail(world.app, accountant.cookie, card.id)).allowed).toEqual(NONE);
    const res = await cancel(world.app, accountant.cookie, card.id, {
      reason: 'clinic',
      expectedUpdatedAt: card.updatedAt,
    });
    expect(res.statusCode).toBe(403);
  });

  it('a support session reads with every action off and changes nothing', async () => {
    const card = await bookFor(drSamer);
    const { tab } = await supportTabOn(world, clinic);
    expect((await detail(world.app, tab, card.id)).allowed).toEqual(NONE);
    const res = await confirm(world.app, tab, card.id, {
      channel: 'phone',
      expectedUpdatedAt: card.updatedAt,
    });
    expect([res.statusCode, errorOf(res).code]).toEqual([403, 'support_read_only']);
  });

  it('a branch-scoped receptionist reads another branch’s appointment read-only', async () => {
    const here = await bookFor(drSamer);
    const there = await bookFor(drHala, branchB);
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
    expect((await detail(world.app, scoped.cookie, here.id)).allowed).toEqual(ALL);
    expect((await detail(world.app, scoped.cookie, there.id)).allowed).toEqual(NONE);
    const res = await cancel(world.app, scoped.cookie, there.id, {
      reason: 'clinic',
      expectedUpdatedAt: there.updatedAt,
    });
    expect([res.statusCode, errorOf(res).code]).toEqual([403, 'branch_not_held']);
  });
});

describe('a merge (A-03 criterion 8)', () => {
  it('writes a moved_chart line on each moved appointment', async () => {
    const keep = await chartId(world, clinic);
    const other = await chartId(world, clinic);
    const card = await booked(world.app, owner, {
      patientId: other,
      branchId: clinic.branchId,
      doctorId: drSamer.membershipId,
      typeId: plain,
      start: at(day, '12:30'),
    });
    await merged(world, owner, keep, other);
    const rows = await historyOf(clinic.clinicId, card.id);
    expect(rows.map((r) => r.kind)).toEqual(['created', 'moved_chart']);
    const d = await detail(world.app, owner, card.id);
    expect(d.patient.id).toBe(keep);
    expect(d.history[0]).toMatchObject({
      action: 'moved_chart',
      actorName: expect.any(String) as unknown,
    });
  });
});

describe('a passed booked appointment (criterion 34)', () => {
  it('may only be cancelled', async () => {
    const card = await bookFor(drSamer);
    // Its time passes: moved a day back as the superuser (moving the clock would end the sessions).
    await intoThePast(clinic.clinicId, card.id);
    const d = await detail(world.app, owner, card.id);
    expect(d.allowed).toEqual({ ...NONE, cancel: true });
    const expectedUpdatedAt = card.updatedAt;
    const confirmRes = await confirm(world.app, owner, card.id, {
      channel: 'phone',
      expectedUpdatedAt,
    });
    expect([confirmRes.statusCode, errorOf(confirmRes).code]).toEqual([409, 'appointment_past']);
    const moved = await reschedule(world.app, owner, card.id, {
      doctorId: drSamer.membershipId,
      typeId: plain,
      start: at(ahead(clock), '09:00'),
      expectedUpdatedAt,
    });
    expect([moved.statusCode, errorOf(moved).code]).toEqual([409, 'appointment_past']);
    const gone = ok(
      await cancel(world.app, owner, card.id, { reason: 'other', expectedUpdatedAt }),
    );
    expect(gone.status).toBe('cancelled');
  });
});
