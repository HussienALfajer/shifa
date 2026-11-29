// A-03-08 review findings (B1, N1, N2, N4, N8): what the locked merge tests left open.
// - B1: a merged chart's summary shows no custom field values (they belong to the kept chart).
// - N1: taking the other chart's previous number keeps both numbers leading to the kept chart.
// - N2: the second phone never equals the contact phone after a merge.
// - N4: a chain (A into B, then B into C) leads A to C.
// - N8: a holder merged on the kept chart's phone hands the mark over.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { merged, previewed } from './merge-support.ts';
import { chartOf, found, patientAudit, registered } from './support.ts';
import { chartIn, fieldOf } from './values-support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let reception: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_10);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  reception = (await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]))
    .cookie;
});

afterAll(async () => {
  await world.app.app.close();
});

describe('the merged chart’s summary (B1, N4)', () => {
  it('shows no custom field values', async () => {
    const field = await fieldOf(world.app, owner, 'text');
    const keep = await registered(world, reception, { fields: { [field.key]: 'قيمة' } });
    const other = await registered(world, reception);
    await merged(world, owner, keep.id, other.id);
    expect(chartIn(await chartOf(world, owner, other.id)).fields).toEqual([]);
  });

  it('leads to the end of a chain', async () => {
    const a = await registered(world, reception);
    const b = await registered(world, reception);
    const c = await registered(world, reception);
    await merged(world, owner, b.id, a.id);
    await merged(world, owner, c.id, b.id);
    const gone = chartIn(await chartOf(world, owner, a.id));
    expect(gone.mergedInto).toEqual({ id: c.id, fileNumber: c.fileNumber });
  });
});

describe('previous numbers (N1)', () => {
  it('the kept chart takes the other’s number; its own still finds it', async () => {
    const keep = await registered(world, reception, { previousFileNumber: 'R-101' });
    const other = await registered(world, reception, { previousFileNumber: 'R-202' });
    const result = await merged(world, owner, keep.id, other.id, { previousFileNumber: 'other' });
    expect(result.previousFileNumber).toBe('R-202');
    for (const term of ['R-101', 'R-202']) {
      const { results } = await found(world, owner, term);
      expect(results.map((r) => r.id)).toEqual([keep.id]);
    }
  });
});

describe('audit (security review M2, L3)', () => {
  it('the preview writes one read row per chart, without sensitive values', async () => {
    const keep = await registered(world, reception);
    const other = await registered(world, reception);
    const readsOf = async () =>
      (await patientAudit(clinic)).filter(
        (r) => r.event === 'patient.chart_viewed' && [keep.id, other.id].includes(r.targetId ?? ''),
      );
    // The registrations' own answers are reads too; only the preview's rows are counted.
    const before = new Set((await readsOf()).map((r) => r.id));
    await previewed(world, owner, keep.id, other.id);
    const reads = (await readsOf()).filter((r) => !before.has(r.id));
    expect(reads.map((r) => r.targetId).sort()).toEqual([keep.id, other.id].sort());
    expect(reads.map((r) => (r.data as { sensitiveIncluded?: boolean }).sensitiveIncluded)).toEqual(
      [false, false],
    );
  });

  it('the kept chart’s implicit changes are audited as an edit: second phone, fields, doctors', async () => {
    const doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    const field = await fieldOf(world.app, owner, 'text');
    const keep = await registered(world, reception);
    const other = await registered(world, reception, {
      fields: { [field.key]: 'قيمة' },
      treatingDoctorIds: [doctor.membershipId],
    });
    await merged(world, owner, keep.id, other.id);
    const rows = (await patientAudit(clinic)).filter((r) => r.targetId === keep.id);
    expect(rows.find((r) => r.event === 'patient.edited')?.data).toEqual({
      secondPhone: true,
      fields: [field.key],
    });
    expect(rows.find((r) => r.event === 'patient.doctors_changed')?.data).toEqual({
      added: [doctor.membershipId],
      removed: [],
    });
  });
});

describe('phones (N2) and the holder (N8)', () => {
  it('the contact phone taken from the other chart is not kept as the second phone too', async () => {
    const other = await registered(world, reception);
    const second = await registered(world, reception, { secondPhone: other.contactPhone });
    const result = await merged(world, owner, second.id, other.id, { contactPhone: 'other' });
    expect(result.contactPhone).toBe(other.contactPhone);
    expect(result.secondPhone).toBe(second.contactPhone);
  });

  it('a holder merged on the kept chart’s phone makes the kept chart the holder', async () => {
    const holder = await registered(world, reception);
    expect(holder.relation).toBe('holder');
    const son = await registered(world, reception, {
      contactPhone: holder.contactPhone,
      relation: 'son',
    });
    const result = await merged(world, owner, son.id, holder.id);
    expect(result.relation).toBe('holder');
  });
});
