// A-03 criteria 11, 22, 41 (A-03-07; OD-140): "my patients only". With `patients.my_patients_only`
// on (the A-02 cascade; the owner's, lockable), a member whose roles in the clinic grant doctor but
// not owner sees only the charts listing them as a treating doctor:
// - search, the count, family lists and family sizes leave the others out; `limitedToMyPatients`
//   tells the doctor so in the search and count answers;
// - a direct read, an edit, an archive, a restore or a replayed registration answers 404
//   `not_found` (one answer for "no such chart" and "hidden"), and 409 `stale` tells nothing;
// - duplicate candidates outside the list show the hidden shape (file number only), on the check
//   and on a create's 409; ticking «تحققت» (sending the visible ids) registers anyway;
// - the recent list leaves hidden charts out;
// - an owner who is also a doctor sees all; a doctor added to a chart sees it at once.
// Contract rows: the setting in `GET`/`PATCH /clinic/settings`, `GET /patients/my-patients/impact`.
import { randomUUID } from 'node:crypto';
import { MyPatientsImpact, type PatientCount, PatientSearchResults } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { setOrganizationValue } from '../settings/support.ts';
import {
  activeMember,
  type Clinic,
  get,
  patch,
  type TeamWorld,
  teamWorld,
} from '../team/support.ts';
import { recentOf, setMyPatientsOnly } from './reads-support.ts';
import { fieldOf } from './values-support.ts';
import {
  archive,
  type ChartBody,
  candidates,
  candidatesOf,
  chartInput,
  chartOf,
  codeOf,
  countOf,
  edit,
  familyOf,
  found,
  register,
  registered,
  restore,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
type Member = Awaited<ReturnType<typeof activeMember>>;
let doctor: Member;
let other: Member;
let ownerDoctor: string;
let reception: Member;
/** On the doctor's list; on someone else's; on nobody's (all on one phone, one family). */
let mine: ChartBody;
let theirs: ChartBody;
let nobodys: ChartBody;
let phone: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_21);
  clinic = await world.clinic();
  doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  other = await activeMember(world, clinic, [{ role: 'doctor', branchId: clinic.branchId }]);
  reception = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
  // The clinic's owner also works as a doctor.
  const roles = await patch(
    world.app,
    `/team/members/${clinic.ownerMembershipId}`,
    {
      roles: [
        { role: 'owner', branchId: null },
        { role: 'doctor', branchId: null },
      ],
    },
    clinic.owner.cookie,
  );
  if (roles.statusCode !== 200) throw new Error(`owner roles: ${roles.body}`);
  ownerDoctor = clinic.owner.cookie;
  phone = world.phone();
  const at = (extra: Record<string, unknown>) =>
    registered(world, reception.cookie, { ...chartInput(phone), ...extra, id: randomUUID() });
  nobodys = await at({ familyName: 'الحلبي' });
  mine = await at({
    familyName: 'الحلبي',
    relation: 'son',
    treatingDoctorIds: [doctor.membershipId],
  });
  theirs = await at({
    familyName: 'الحلبي',
    relation: 'daughter',
    treatingDoctorIds: [other.membershipId],
  });
});

afterAll(async () => {
  await world.app.app.close();
});

const idsOf = (list: readonly { id: string }[]) => list.map((c) => c.id).sort();
const sorted = (...ids: string[]) => [...ids].sort();

describe('the setting (contract rows «مرضاي فقط»)', () => {
  it('is off by default, from the default, not locked', async () => {
    const res = await get(world.app, '/clinic/settings', clinic.owner.cookie);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject({
      myPatientsOnly: { value: false, source: 'default', locked: false },
    });
  });

  it('the owner turns it on and off at the organization; only the owner', async () => {
    expect((await setMyPatientsOnly(world, clinic, true)).myPatientsOnly).toEqual({
      value: true,
      source: 'organization',
      locked: false,
    });
    const refused = await patch(
      world.app,
      '/clinic/settings',
      { myPatientsOnly: false },
      doctor.cookie,
    );
    expect(refused.statusCode).toBe(403);
    await setMyPatientsOnly(world, clinic, false);
  });
});

describe('off (the default): every doctor sees every chart', () => {
  it('search, count, summary and family hold all three', async () => {
    const count = (await countOf(world, doctor.cookie)).json<PatientCount>();
    expect(count).toMatchObject({ active: 3, limitedToMyPatients: false });
    const results = await found(world, doctor.cookie, phone);
    expect(idsOf(results.results)).toEqual(sorted(mine.id, theirs.id, nobodys.id));
    expect(PatientSearchResults.parse(results).limitedToMyPatients).toBe(false);
    expect((await chartOf(world, doctor.cookie, theirs.id)).statusCode).toBe(200);
  });
});

describe('on (criterion 11)', () => {
  beforeAll(async () => {
    await setMyPatientsOnly(world, clinic, true);
  });

  it('the count and search hold only the doctor’s charts, and say so', async () => {
    const count = (await countOf(world, doctor.cookie)).json<PatientCount>();
    expect(count).toEqual({ active: 1, archived: 0, limitedToMyPatients: true });
    const results = await found(world, doctor.cookie, phone);
    expect(idsOf(results.results)).toEqual([mine.id]);
    expect(results).toMatchObject({ truncated: false, limitedToMyPatients: true });
    // `familySize` counts the family this doctor may see.
    expect(results.results[0]?.familySize).toBe(1);
    const byNumber = await found(world, doctor.cookie, String(theirs.fileNumber));
    expect(byNumber.results).toEqual([]);
  });

  it('a searchable custom field value finds only the doctor’s charts too', async () => {
    const card = await fieldOf(world.app, clinic.owner.cookie, 'text', { searchable: true });
    const value = 'بطاقة مرضاي ٤٢';
    const at = (doctorId: string) =>
      registered(world, reception.cookie, {
        treatingDoctorIds: [doctorId],
        fields: { [card.key]: value },
      });
    const own = await at(doctor.membershipId);
    const hidden = await at(other.membershipId);
    const byField = (r: { results: readonly { id: string; matchedBy: string }[] }) =>
      r.results.filter((h) => h.matchedBy === 'custom_field').map((h) => h.id);
    expect(byField(await found(world, doctor.cookie, value))).toEqual([own.id]);
    expect(byField(await found(world, ownerDoctor, value)).sort()).toEqual(
      sorted(own.id, hidden.id),
    );
  });

  it('the summary of a hidden chart answers 404 not_found, like a chart that does not exist', async () => {
    const hidden = await chartOf(world, doctor.cookie, theirs.id);
    expect(hidden.statusCode).toBe(404);
    expect(codeOf(hidden)).toBe('not_found');
    const none = await chartOf(world, doctor.cookie, randomUUID());
    expect(hidden.body).toBe(none.body);
    const own = await chartOf(world, doctor.cookie, mine.id);
    expect(own.statusCode).toBe(200);
    expect(own.json<ChartBody>().family).toEqual([]);
  });

  it('an edit, even a stale one, answers 404 for a hidden chart', async () => {
    const stale = await edit(world, doctor.cookie, theirs.id, {
      motherName: 'سلمى',
      expectedUpdatedAt: '2020-01-01T00:00:00.000Z',
    });
    expect(stale.statusCode).toBe(404);
    expect(stale.body).not.toContain('updatedByName');
    const noOp = await edit(world, doctor.cookie, theirs.id, {
      expectedUpdatedAt: theirs.updatedAt,
    });
    expect(noOp.statusCode).toBe(404);
  });

  it('the family preview lists only visible charts', async () => {
    const res = await familyOf(world, doctor.cookie, { phone });
    expect(res.statusCode, res.body).toBe(200);
    const body = res.json<{ holder: { id: string } | null; members: { id: string }[] }>();
    expect([...(body.holder ? [body.holder.id] : []), ...idsOf(body.members)]).toEqual([mine.id]);
  });

  it('candidates outside the list show the hidden shape; ticking «تحققت» registers anyway', async () => {
    const twin = chartInput(phone, {
      givenName: theirs.givenName,
      fatherName: theirs.fatherName,
      familyName: theirs.familyName,
      birthDate: theirs.birthDate,
    });
    const list = await candidates(world, doctor.cookie, twin);
    const hidden = list.find((c) => c.fileNumber === theirs.fileNumber);
    expect(hidden).toEqual({
      visible: false,
      fileNumber: theirs.fileNumber,
      reason: 'same_phone_similar_name',
      card: null,
    });
    const refused = await register(world, doctor.cookie, twin);
    expect(refused.statusCode).toBe(409);
    expect(refused.body).not.toContain(theirs.id);
    expect(candidatesOf(refused).find((c) => c.fileNumber === theirs.fileNumber)?.card).toBeNull();
    const visibleIds = candidatesOf(refused).flatMap((c) => (c.card ? [c.card.id] : []));
    const anyway = await register(world, doctor.cookie, {
      ...twin,
      relation: 'other',
      acknowledgedCandidateIds: visibleIds,
    });
    expect(anyway.statusCode, anyway.body).toBe(201);
  });

  it('a replayed registration of a chart the doctor no longer sees answers 404', async () => {
    const input = { ...chartInput(world.phone()), treatingDoctorIds: [] };
    const first = await register(world, doctor.cookie, input);
    expect(first.statusCode, first.body).toBe(201);
    const chart = first.json<ChartBody>();
    expect(chart.treatingDoctors.map((d) => d.memberId)).toEqual([doctor.membershipId]);
    const removed = await edit(world, reception.cookie, chart.id, {
      treatingDoctorIds: [other.membershipId],
      expectedUpdatedAt: chart.updatedAt,
    });
    expect(removed.statusCode, removed.body).toBe(200);
    const replay = await register(world, doctor.cookie, input);
    expect(replay.statusCode).toBe(404);
  });

  it('a doctor added to a chart sees it at once (criterion 11)', async () => {
    const current = (await chartOf(world, reception.cookie, nobodys.id)).json<ChartBody>();
    const res = await edit(world, reception.cookie, nobodys.id, {
      treatingDoctorIds: [doctor.membershipId],
      expectedUpdatedAt: current.updatedAt,
    });
    expect(res.statusCode, res.body).toBe(200);
    expect((await chartOf(world, doctor.cookie, nobodys.id)).statusCode).toBe(200);
    const results = await found(world, doctor.cookie, phone);
    expect(idsOf(results.results)).toContain(nobodys.id);
  });

  it('the recent list leaves out a chart that became hidden', async () => {
    const chart = await registered(world, reception.cookie, {
      treatingDoctorIds: [doctor.membershipId],
    });
    expect((await chartOf(world, doctor.cookie, chart.id)).statusCode).toBe(200);
    expect((await recentOf(world, doctor.cookie)).map((r) => r.id)).toContain(chart.id);
    const res = await edit(world, reception.cookie, chart.id, {
      treatingDoctorIds: [],
      expectedUpdatedAt: chart.updatedAt,
    });
    expect(res.statusCode, res.body).toBe(200);
    expect((await recentOf(world, doctor.cookie)).map((r) => r.id)).not.toContain(chart.id);
  });

  it('an owner who is also a doctor, and every other role, see all', async () => {
    for (const cookie of [ownerDoctor, reception.cookie]) {
      const count = (await countOf(world, cookie)).json<PatientCount>();
      expect(count.limitedToMyPatients).toBe(false);
      expect((await chartOf(world, cookie, theirs.id)).statusCode).toBe(200);
      expect(idsOf((await found(world, cookie, phone)).results)).toContain(theirs.id);
    }
  });

  // A limited doctor holds no `patients.archive` (not sensitive, so no override grants it): the
  // guard answers 403 before the visibility rule; the rule in archive and restore is reached only
  // by a doctor-with-archive role, which Release 1 has none of (backlog).
  it('archive and restore: a doctor is refused, the owner who is a doctor sees all', async () => {
    const refused = await archive(world, doctor.cookie, theirs.id, theirs.updatedAt);
    expect(refused.statusCode, refused.body).toBe(403);
    const res = await archive(world, clinic.owner.cookie, theirs.id, theirs.updatedAt);
    expect(res.statusCode, res.body).toBe(200);
    const archived = res.json<ChartBody>();
    const back = await restore(world, clinic.owner.cookie, theirs.id, archived.updatedAt);
    expect(back.statusCode, back.body).toBe(200);
  });

  it('a value locked by the super admin answers 409 setting_locked to the owner', async () => {
    await setOrganizationValue(clinic.clinicId, 'patients.my_patients_only', true, true);
    const res = await patch(
      world.app,
      '/clinic/settings',
      { myPatientsOnly: false },
      clinic.owner.cookie,
    );
    expect(res.statusCode).toBe(409);
    expect(codeOf(res)).toBe('setting_locked');
    const read = await get(world.app, '/clinic/settings', clinic.owner.cookie);
    expect(read.json()).toMatchObject({ myPatientsOnly: { value: true, locked: true } });
    // The idle sign-out can still be changed on its own.
    const idle = await patch(
      world.app,
      '/clinic/settings',
      { idleMinutes: 60 },
      clinic.owner.cookie,
    );
    expect(idle.statusCode, idle.body).toBe(200);
    await setOrganizationValue(clinic.clinicId, 'patients.my_patients_only', true, false);
  });
});

describe('the impact (criterion 41; contract `GET /patients/my-patients/impact`)', () => {
  it('counts covered doctors, all doctors, owner-doctors and charts without a doctor', async () => {
    const res = await get(world.app, '/patients/my-patients/impact', clinic.owner.cookie);
    expect(res.statusCode, res.body).toBe(200);
    const impact = MyPatientsImpact.parse(res.json());
    const charts = (await countOf(world, clinic.owner.cookie)).json<PatientCount>();
    expect(impact.doctorsTotal).toBe(3);
    expect(impact.ownerDoctors).toBe(1);
    expect(impact.doctorsCovered).toBe(2);
    expect(impact.chartsWithoutDoctor).toBeGreaterThanOrEqual(0);
    expect(impact.chartsWithoutDoctor).toBeLessThan(charts.active);
    expect(Object.keys(impact).sort()).toEqual([
      'chartsWithoutDoctor',
      'doctorsCovered',
      'doctorsTotal',
      'ownerDoctors',
    ]);
    expect((await get(world.app, '/patients/my-patients/impact', doctor.cookie)).statusCode).toBe(
      403,
    );
  });

  it('a chart with no treating doctor is counted', async () => {
    const before = MyPatientsImpact.parse(
      (await get(world.app, '/patients/my-patients/impact', clinic.owner.cookie)).json(),
    );
    await registered(world, reception.cookie);
    const after = MyPatientsImpact.parse(
      (await get(world.app, '/patients/my-patients/impact', clinic.owner.cookie)).json(),
    );
    expect(after.chartsWithoutDoctor).toBe(before.chartsWithoutDoctor + 1);
  });
});
