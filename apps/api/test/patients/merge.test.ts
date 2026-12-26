// A-03 criteria 4, 8, 20, 34 (A-03-08): the owner merges two charts of the same person. Contract
// rows of `A03Merge`: `GET /patients/:id/merge-preview` (older chart kept by default, differences
// only, filled fields, joined doctors, the family phone) and `POST /patients/:keepId/merge`
// (`choices`, the kept summary with `mergedFileNumbers`); `A03Chart` "Merged" (`mergedInto`, every
// `allowed` false); `A03Search` "Merged number" (`mergedFileNumber`).
// - Each identity field keeps the kept chart's value unless `other` is chosen.
// - Empty custom fields are filled from the other chart; treating doctors are joined once.
// - The other chart becomes merged, read-only, never deleted, and its number leads to the kept one.
// - A kept chart without a second phone takes the other contact phone as its second phone.
// - Audit `patient.merged`: both ids and the chosen field keys, no values.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, get, type TeamWorld, teamWorld } from '../team/support.ts';
import { archiveField, editField } from './fields-support.ts';
import { merged, previewed } from './merge-support.ts';
import {
  archive,
  chartOf,
  codeOf,
  doctorsOf,
  edit,
  found,
  patientAudit,
  registered,
} from './support.ts';
import { chartIn, fieldOf, storedValues, valueOf } from './values-support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let reception: string;
type Member = Awaited<ReturnType<typeof activeMember>>;
let firstDoctor: Member;
let secondDoctor: Member;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_08);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  reception = (await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]))
    .cookie;
  firstDoctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  secondDoctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
});

afterAll(async () => {
  await world.app.app.close();
});

/** Two charts of one person: the same given and father name, other details apart. */
async function pair(older: Record<string, unknown> = {}, newer: Record<string, unknown> = {}) {
  const keep = await registered(world, reception, {
    givenName: 'سلمى',
    fatherName: 'خالد',
    familyName: 'الحلبي',
    sex: 'female',
    birthDate: '1990-03-04',
    ...older,
  });
  clock.advanceBy(1000);
  const other = await registered(world, reception, {
    givenName: 'سلمى',
    fatherName: 'خالد',
    familyName: 'الحلبية',
    sex: 'female',
    birthDate: '1990-04-03',
    ...newer,
  });
  return { keep, other };
}

describe('the preview (criteria 8, 34)', () => {
  it('keeps the older chart by default, from either chart, and offers only the differences', async () => {
    const { keep, other } = await pair();
    const preview = await previewed(world, owner, other.id, keep.id);
    expect(preview.keep.id).toBe(keep.id);
    expect(preview.other.id).toBe(other.id);
    expect(preview.keep).toMatchObject({ fileNumber: keep.fileNumber, createdAt: keep.createdAt });
    expect(preview.keep.readCount).toBeGreaterThanOrEqual(0);
    const fields = preview.differences.map((d) => d.field).sort();
    expect(fields).toEqual(['birthDate', 'contactPhone', 'familyName']);
    expect(preview.differences.find((d) => d.field === 'familyName')).toEqual({
      field: 'familyName',
      keepValue: 'الحلبي',
      otherValue: 'الحلبية',
    });
    // givenName, fatherName, motherName, secondPhone, sex, previousFileNumber.
    expect(preview.sameCount).toBe(6);
    expect(preview.familyPhone).toBe(keep.contactPhone);
    expect(preview.expectedUpdatedAt).toEqual({ keep: keep.updatedAt, other: other.updatedAt });
  });

  it('the owner can swap: `keep` names the newer chart', async () => {
    const { keep, other } = await pair();
    const preview = await previewed(world, owner, keep.id, other.id, other.id);
    expect(preview.keep.id).toBe(other.id);
    expect(preview.familyPhone).toBe(other.contactPhone);
  });
});

describe('the merge (criteria 4, 8, 34)', () => {
  it('keeps the kept values by default; the other chart is merged, read-only, and leads to it', async () => {
    const { keep, other } = await pair();
    const result = await merged(world, owner, keep.id, other.id);
    expect(result).toMatchObject({
      id: keep.id,
      familyName: 'الحلبي',
      birthDate: '1990-03-04',
      state: 'active',
      mergedFileNumbers: [other.fileNumber],
    });
    const gone = chartIn(await chartOf(world, owner, other.id));
    expect(gone.state).toBe('merged');
    expect(gone.mergedInto).toEqual({ id: keep.id, fileNumber: keep.fileNumber });
    expect(Object.values(gone.allowed as Record<string, boolean>)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
    const patched = await edit(world, owner, other.id, {
      expectedUpdatedAt: gone.updatedAt,
      familyName: 'الشامي',
    });
    expect([patched.statusCode, codeOf(patched)]).toEqual([409, 'patient_merged']);
    const archived = await archive(world, owner, other.id, gone.updatedAt);
    expect([archived.statusCode, codeOf(archived)]).toEqual([409, 'patient_merged']);
  });

  it('takes a chosen value from the other chart; the name search follows the kept chart', async () => {
    const { keep, other } = await pair({ familyName: 'القصير' }, { familyName: 'الزعيم' });
    const result = await merged(world, owner, keep.id, other.id, {
      familyName: 'other',
      birthDate: 'other',
    });
    expect(result).toMatchObject({ familyName: 'الزعيم', birthDate: '1990-04-03' });
    const byNew = await found(world, owner, 'سلمى خالد الزعيم');
    expect(byNew.results.map((r) => r.id)).toEqual([keep.id]);
    const byOld = await found(world, owner, 'سلمى خالد القصير');
    expect(byOld.results.map((r) => r.id)).not.toContain(other.id);
  });

  it('the merged file number finds the kept chart, marked with that number', async () => {
    const { keep, other } = await pair();
    await merged(world, owner, keep.id, other.id);
    const { results } = await found(world, reception, String(other.fileNumber));
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      id: keep.id,
      matchedBy: 'file_number',
      mergedFileNumber: other.fileNumber,
    });
  });

  it('fills only empty custom fields from the other chart; the other keeps no value rows', async () => {
    const insurer = await fieldOf(world.app, owner, 'text');
    const employer = await fieldOf(world.app, owner, 'text');
    const { keep, other } = await pair(
      { fields: { [insurer.key]: 'الأولى' } },
      { fields: { [insurer.key]: 'الثانية', [employer.key]: 'معمل' } },
    );
    const preview = await previewed(world, owner, keep.id, other.id);
    expect(preview.fieldsFilled).toEqual([{ key: employer.key, label: employer.label }]);
    const result = await merged(world, owner, keep.id, other.id);
    expect(valueOf(result, insurer.key)).toBe('الأولى');
    expect(valueOf(result, employer.key)).toBe('معمل');
    expect(await storedValues(other.id)).toEqual([]);
    expect(await storedValues(keep.id)).toHaveLength(2);
  });

  it('the preview names every clinic field whose value the merge deletes, with both values', async () => {
    const insurer = await fieldOf(world.app, owner, 'text', { sensitive: true });
    const alike = await fieldOf(world.app, owner, 'text');
    const { keep, other } = await pair(
      { fields: { [insurer.key]: 'الأولى', [alike.key]: 'نفسها' } },
      { fields: { [insurer.key]: 'الثانية', [alike.key]: 'نفسها' } },
    );
    const preview = await previewed(world, owner, keep.id, other.id);
    expect(preview.fieldsDropped).toMatchObject([
      {
        keep: { key: insurer.key, label: insurer.label, value: 'الأولى' },
        other: { key: insurer.key, value: 'الثانية' },
      },
    ]);
    expect(preview.fieldsDroppedHidden).toBe(0);
    // The values were read, a sensitive one among them (criterion 18).
    const reads = (await patientAudit(clinic)).filter(
      (r) => r.event === 'patient.chart_viewed' && r.targetId === other.id,
    );
    expect(reads.at(-1)?.data).toMatchObject({ sensitiveIncluded: true });
    // The other way round, the other value is the one that goes.
    const swapped = await previewed(world, owner, keep.id, other.id, other.id);
    expect(swapped.fieldsDropped).toMatchObject([
      { keep: { value: 'الثانية' }, other: { value: 'الأولى' } },
    ]);
  });

  it('counts, without naming them, the values of fields the member may not see', async () => {
    const hidden = await fieldOf(world.app, owner, 'text');
    const retired = await fieldOf(world.app, owner, 'text');
    const { keep, other } = await pair(
      { fields: { [hidden.key]: 'أ', [retired.key]: 'ب' } },
      { fields: { [hidden.key]: 'ج', [retired.key]: 'د' } },
    );
    expect((await archiveField(world.app, owner, retired.key)).statusCode).toBe(200);
    const narrowed = await editField(world.app, owner, hidden.key, {
      expectedUpdatedAt: hidden.updatedAt,
      viewRoles: ['receptionist'],
      editRoles: ['receptionist'],
    });
    expect(narrowed.statusCode, narrowed.body).toBe(200);
    const preview = await previewed(world, owner, keep.id, other.id);
    expect(preview.fieldsDropped).toEqual([]);
    expect(preview.fieldsDroppedHidden).toBe(2);
    expect(JSON.stringify(preview)).not.toContain(hidden.key);
  });

  it('joins the treating doctors without duplicates', async () => {
    const doctors = (await doctorsOf(world, reception)).json<{
      doctors: { memberId: string; name: string }[];
    }>().doctors;
    const nameOf = (id: string) => doctors.find((d) => d.memberId === id)?.name;
    const { keep, other } = await pair(
      { treatingDoctorIds: [firstDoctor.membershipId] },
      { treatingDoctorIds: [firstDoctor.membershipId, secondDoctor.membershipId] },
    );
    const preview = await previewed(world, owner, keep.id, other.id);
    expect(preview.doctorsJoined).toEqual([{ name: nameOf(secondDoctor.membershipId) }]);
    const result = await merged(world, owner, keep.id, other.id);
    expect(result.treatingDoctors.map((d) => d.memberId).sort()).toEqual(
      [firstDoctor.membershipId, secondDoctor.membershipId].sort(),
    );
    const gone = chartIn(await chartOf(world, owner, other.id));
    expect(gone.treatingDoctors).toEqual([]);
  });
});

describe('phones and the family (criterion 34)', () => {
  it('a kept chart without a second phone takes the other contact phone; the kept phone decides the family', async () => {
    const { keep, other } = await pair();
    expect(keep.secondPhone).toBeNull();
    const result = await merged(world, owner, keep.id, other.id);
    expect(result.contactPhone).toBe(keep.contactPhone);
    expect(result.secondPhone).toBe(other.contactPhone);
    const byOtherPhone = await found(world, owner, other.contactPhone);
    expect(byOtherPhone.results.map((r) => r.id)).toEqual([keep.id]);
  });

  it('a kept chart with a second phone keeps it', async () => {
    const second = world.phone();
    const { keep, other } = await pair({ secondPhone: second });
    const result = await merged(world, owner, keep.id, other.id);
    expect(result.secondPhone).toBe(second);
  });

  it('choosing the other contact phone moves the kept chart to that family', async () => {
    const { keep, other } = await pair();
    const sibling = await registered(world, reception, {
      contactPhone: other.contactPhone,
      relation: 'brother',
    });
    const result = await merged(world, owner, keep.id, other.id, { contactPhone: 'other' });
    expect(result.contactPhone).toBe(other.contactPhone);
    expect(result.secondPhone).toBe(keep.contactPhone);
    expect(result.family.map((f) => f.id)).toEqual([sibling.id]);
  });
});

describe('audit (criterion 20)', () => {
  it('one `patient.merged` row: both ids and the chosen keys, no values', async () => {
    const { keep, other } = await pair();
    await merged(world, owner, keep.id, other.id, { familyName: 'other' });
    const rows = (await patientAudit(clinic)).filter((r) => r.event === 'patient.merged');
    const row = rows.find((r) => r.targetId === keep.id);
    const session = await get(world.app, '/auth/session', owner);
    expect(row?.actorId).toBe(session.json<{ userId: string }>().userId);
    expect(row?.data).toEqual({ mergedId: other.id, fields: ['familyName'] });
    expect(JSON.stringify(row?.data)).not.toContain('الحلبي');
  });
});
