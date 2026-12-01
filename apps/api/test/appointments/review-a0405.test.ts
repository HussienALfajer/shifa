// A-04-05 security review (M1, L2, L4): a member who is a doctor and a receptionist, with "my
// patients only" on, reads their own calendar and «مواعيد تحتاج نقلاً» only (A-03 criterion 11
// limits a doctor who is not an owner, whatever other roles); a member who reads an appointment
// without managing it gets no phone; a calendar date that is not a real date answers 400, not 500.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { addException, closure } from '../scheduling/exception-support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { type DayBody, dayOf, okJson } from './calendar-support.ts';
import { detail } from './lifecycle-support.ts';
import { needsMoving } from './moving-support.ts';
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
  world = await teamWorld(clock, 2026_12_30);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openPractitionerLimit(world, clinic.clinicId);
  plain = await typeId(world, owner);
  day = ahead(clock, 2);
}, 120_000);

afterAll(async () => {
  await world.app.app.close();
});

describe('"my patients only" on the bulk reads (M1)', () => {
  it('a doctor who is also a receptionist reads their own calendar and list only', async () => {
    const both = await activeMember(world, clinic, [
      { role: 'doctor', branchId: null },
      { role: 'receptionist', branchId: null },
    ]);
    const other = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    await workEveryDay(world, owner, both.membershipId, clinic.branchId);
    await workEveryDay(world, owner, other.membershipId, clinic.branchId);
    const hidden = await booked(world.app, owner, {
      patientId: await chartId(world, clinic),
      branchId: clinic.branchId,
      doctorId: other.membershipId,
      typeId: plain,
      start: at(day, '09:00'),
    });
    await addException(world.app, owner, closure(clinic.branchId, day));
    await setMyPatientsOnly(world, clinic, true);
    try {
      const body = okJson<DayBody>(
        await dayOf(world.app, both.cookie, { branchId: clinic.branchId, date: day }),
      );
      expect(body.scope).toBe('own');
      expect(body.doctors.map((d) => d.memberId)).toEqual([both.membershipId]);
      const list = await needsMoving(world.app, both.cookie, { branchId: clinic.branchId });
      expect(list.items.map((i) => i.id)).not.toContain(hidden.id);
      expect(JSON.stringify(list)).not.toContain(hidden.patient.displayName);
    } finally {
      await setMyPatientsOnly(world, clinic, false);
    }
  });
});

describe('phones and dates (L2, L4)', () => {
  it('the accountant reads a detail without the phone; reception with it', async () => {
    const d = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    await workEveryDay(world, owner, d.membershipId, clinic.branchId);
    const card = await booked(world.app, owner, {
      patientId: await chartId(world, clinic),
      branchId: clinic.branchId,
      doctorId: d.membershipId,
      typeId: plain,
      start: at(ahead(clock, 3), '10:00'),
    });
    const accountant = await activeMember(world, clinic, [{ role: 'accountant', branchId: null }]);
    expect((await detail(world.app, accountant.cookie, card.id)).patient.contactPhone).toBeNull();
    expect((await detail(world.app, owner, card.id)).patient.contactPhone).toMatch(/^\+\d+$/);
  });

  it('a date that is not a real date answers 400', async () => {
    const res = await dayOf(world.app, owner, { branchId: clinic.branchId, date: '2026-02-31' });
    expect(res.statusCode).toBe(400);
  });
});
