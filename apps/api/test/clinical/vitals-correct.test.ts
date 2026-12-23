// Spec A-07 criteria 9, 10, 43 (slice A-07-03): a set is corrected in place while its visit is a
// draft: the values it held stay in `vital_set_revision`, the marks follow the ranges in force now,
// a set changed since it was read answers 409 `stale`, a signed visit 409 `visit_signed`.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { type DayWorld, dayWorld, errorOf, type Member } from '../queue/support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import { clinicalAudit, openOf, signDirectly, visited, visitOf } from './support.ts';
import {
  correctOf,
  recorded,
  recordOf,
  settingsOf,
  settled,
  updateOf,
  valuesWith,
  vitalRevisions,
  vitalRows,
} from './vitals-support.ts';

let w: DayWorld;
let doctor: Member;
let assistant: Member;
let elsewhere: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_76);
  doctor = await w.doctor();
  assistant = await w.member('assistant');
  const branchId = await addBranch(w.clinic.clinicId, 'فرع بعيد');
  elsewhere = await activeMember(w.world, w.clinic, [{ role: 'assistant', branchId }]);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

/** A set of a new visit, taken by the assistant. */
async function taken(values: Record<string, string>) {
  const patientId = await chartId(w.world, w.clinic);
  const visit = visited(
    await openOf(w, doctor.cookie, {
      patientId,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  );
  return recorded(await recordOf(w, assistant.cookie, { visitId: visit.id, patientId, values }));
}

describe('correcting vitals', () => {
  it('replaces the set, keeps what it held, and answers a repeat the same', async () => {
    const { visitId, set } = await taken({ systolic: '182', diastolic: '80', weight: '70' });
    const body = {
      commandId: randomUUID(),
      expectVersion: 1,
      takenAt: set.takenAt,
      values: { systolic: '128', diastolic: '80' },
    };
    const saved = recorded(await correctOf(w, doctor.cookie, set.id, body));
    expect(saved.set).toMatchObject({
      id: set.id,
      version: 2,
      values: valuesWith({ systolic: '128', diastolic: '80' }),
      // Still who took it.
      recordedBy: { memberId: assistant.membershipId },
    });
    expect([set.marks.systolic, saved.set.marks.systolic]).toEqual(['high', 'normal']);
    const revisions = await vitalRevisions(set.id);
    expect(revisions).toHaveLength(1);
    expect(revisions[0]).toMatchObject({
      version: 1,
      systolic: '182',
      weight: '70.0',
      // What the screen showed before the correction.
      marks: { systolic: 'high', diastolic: 'normal' },
      rangeVersion: '2026.1',
      savedBy: assistant.userId,
      replacedBy: doctor.userId,
    });
    const reads = () => clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed');
    const before = (await reads()).length;
    expect(recorded(await correctOf(w, doctor.cookie, set.id, body))).toEqual(saved);
    expect(await vitalRevisions(set.id)).toHaveLength(1);
    // A repeat answers the set as it is now: one read row.
    expect(await reads()).toHaveLength(before + 1);
    expect((await reads()).at(-1)?.data).toMatchObject({ visitId, roles: ['doctor'] });
    const rows = await clinicalAudit(w.clinic.clinicId, 'clinical.vitals_corrected');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorId: doctor.userId, targetId: visitId });
    expect(rows[0]?.data).toMatchObject({
      vitalSetId: set.id,
      version: 2,
      vitals: ['systolic', 'diastolic'],
    });
    expect(visited(await visitOf(w, doctor.cookie, visitId)).vitals).toEqual([saved.set]);
  });

  it('refuses a set changed since it was read', async () => {
    const { set } = await taken({ pulse: '70' });
    const change = { expectVersion: 1, takenAt: set.takenAt, values: { pulse: '72' } };
    recorded(await correctOf(w, assistant.cookie, set.id, change));
    const late = await correctOf(w, doctor.cookie, set.id, { ...change, values: { pulse: '74' } });
    expect([late.statusCode, errorOf(late).code]).toEqual([409, 'stale']);
    expect(errorOf(late).stale).toEqual({
      updatedAt: expect.any(String) as unknown,
      updatedByName: expect.any(String) as unknown,
    });
    // Two corrections of the same version at once: one wins.
    const both = await Promise.all(
      ['75', '76'].map((pulse) =>
        correctOf(w, doctor.cookie, set.id, { ...change, expectVersion: 2, values: { pulse } }),
      ),
    );
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect((await vitalRevisions(set.id)).map((r) => r.version)).toEqual([1, 2]);
  });

  it('checks as recording does, and is refused elsewhere or once signed', async () => {
    const { visitId, set } = await taken({ pulse: '70' });
    const change = { expectVersion: 1, takenAt: set.takenAt, values: { pulse: '72' } };
    const wrong = await correctOf(w, doctor.cookie, set.id, { ...change, values: { pulse: '7' } });
    expect(errorOf(wrong).code).toBe('vital_implausible');
    expect((await correctOf(w, elsewhere.cookie, set.id, change)).statusCode).toBe(404);
    expect((await correctOf(w, doctor.cookie, randomUUID(), change)).statusCode).toBe(404);
    expect((await correctOf(w, w.owner, set.id, change)).statusCode).toBe(403);
    await signDirectly(visitId);
    const signed = await correctOf(w, doctor.cookie, set.id, change);
    expect([signed.statusCode, errorOf(signed).code]).toEqual([409, 'visit_signed']);
    expect(await vitalRows(visitId)).toMatchObject([{ pulse: '70', version: 1 }]);
  });
});

describe('the clinic’s own ranges and readings (criterion 9, gap 25)', () => {
  it('mark new readings only; a correction marks by the ranges in force now', async () => {
    const before = await taken({ systolic: '135', pulse: '70' });
    expect(before.set.marks.systolic).toBe('normal');
    const { version } = settled(await settingsOf(w, w.owner));
    const saved = settled(
      await updateOf(w, w.owner, {
        expectVersion: version,
        ranges: [{ vital: 'systolic', band: 'adult', low: '90', high: '129' }],
      }),
    );
    const read = visited(await visitOf(w, doctor.cookie, before.visitId));
    expect(read.vitals).toEqual([before.set]);
    const after = await taken({ systolic: '135' });
    expect(after.set.marks.systolic).toBe('high');
    expect(after.set.rangeSet).toEqual({ source: 'clinic', version: String(saved.version) });
    // A set the clinic's range did not mark names the platform's.
    expect((await taken({ pulse: '70' })).set.rangeSet.source).toBe('platform');
    const corrected = await correctOf(w, doctor.cookie, before.set.id, {
      expectVersion: 1,
      takenAt: before.set.takenAt,
      values: { systolic: '134', pulse: '70' },
    });
    expect(recorded(corrected).set.marks).toMatchObject({ systolic: 'high', pulse: 'normal' });
  });
});
