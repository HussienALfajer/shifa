// Spec A-08 criteria 33, 50 (slice A-08-05, part 1): the clinic's own fields on a report are those
// marked for print that its doctor may see; a merged chart takes the other's; no clinic reaches
// another's.
import { patientField, permissionOverride, reportDraft } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { memberWith } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { registered } from '../patients/support.ts';
import { fieldOf } from '../patients/values-support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { addBranch } from '../team/support.ts';
import { documentOf, visitFor } from './prescriptions-support.ts';
import {
  addReport,
  discardReport,
  ENOUGH,
  issuedReport,
  issueReport,
  report,
  reportIssued,
  reportOf,
  reportRaw,
  reportRows,
  saveReport,
} from './reports-support.ts';
import { clinicalAudit } from './support.ts';

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2027_04_09);
  doctor = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const begin = (patientId: string, body: Record<string, unknown>) =>
  addReport(w, doctor.cookie, patientId, body);

it('prints the clinic’s fields marked for it that its doctor may view, never a sensitive one', async () => {
  const add = (extra: Record<string, unknown>) => fieldOf(w.world.app, w.owner, 'text', extra);
  const work = await add({ label: 'جهة العمل', print: true });
  const plain = await add({ label: 'ملاحظة إدارية' });
  const ownerOnly = { viewRoles: ['owner'], editRoles: ['owner'] };
  const hidden = await add({ label: 'دين قديم', print: true, ...ownerOnly });
  const secret = await add({ label: 'رقم حساس', print: true });
  // The settings refuse to mark a sensitive field; the paper does not trust that alone.
  await superuserDb(workerDatabaseName())
    .update(patientField)
    .set({ sensitive: true })
    .where(and(eq(patientField.key, secret.key), eq(patientField.tenantId, w.clinic.clinicId)));
  const values = {
    [work.key]: 'معمل تجريبي',
    [plain.key]: 'لا تُطبع',
    [hidden.key]: '500',
    [secret.key]: '123',
  };
  const chart = await registered(w.world, w.owner, { fields: values });
  const draft = report(await begin(chart.id, { kind: 'medical_report' }));
  const printed = [{ label: 'جهة العمل', value: 'معمل تجريبي' }];
  expect(draft.customFields).toEqual(printed);
  const next = report(await saveReport(w, doctor.cookie, draft.id, 1, ENOUGH.medical_report));
  const { id } = issuedReport(await issueReport(w, doctor.cookie, draft.id, next.version));
  expect((await documentOf(w, doctor.cookie, id)).page.customFields).toEqual(printed);
});

it('a merged chart takes the drafts and the papers of the other (criterion 50)', async () => {
  const keep = await visitFor(w, doctor);
  const leave = await visitFor(w, doctor);
  const { id } = report(await begin(leave.patientId, { kind: 'referral' }));
  const paper = await reportIssued(w, doctor.cookie, leave.patientId, 'sick_leave');
  await merged(w.world, w.owner, keep.patientId, leave.patientId);
  expect((await reportOf(w, doctor.cookie, id)).patient.id).toBe(keep.patientId);
  expect((await documentOf(w, doctor.cookie, paper.id)).patientId).toBe(keep.patientId);
  expect(await reportRows(leave.patientId)).toEqual([]);
  const moved = await clinicalAudit(w.clinic.clinicId, 'clinical.report_moved');
  expect(moved.some((r) => r.targetId === id)).toBe(true);
});

it('another clinic reaches none of it', async () => {
  const { patientId } = await visitFor(w, doctor);
  const { id } = report(await begin(patientId, { kind: 'referral' }));
  const { cookie } = await memberWith(w.world, await w.world.clinic(), 'doctor', []);
  for (const res of [
    await reportRaw(w, cookie, id),
    await addReport(w, cookie, patientId, { kind: 'referral' }),
    await saveReport(w, cookie, id, 1, {}),
    await issueReport(w, cookie, id, 1),
    await discardReport(w, cookie, id, 1),
  ]) {
    expect(res.statusCode, res.body).toBe(404);
    expect(res.body).not.toContain(id);
  }
});

it('a doctor who may no longer read notes reaches no draft of theirs', async () => {
  const m = await w.doctor();
  const { patientId } = await visitFor(w, m);
  const { id } = report(await addReport(w, m.cookie, patientId, { kind: 'referral' }));
  await superuserDb(workerDatabaseName()).insert(permissionOverride).values({
    tenantId: w.clinic.clinicId,
    membershipId: m.membershipId,
    key: 'clinical.notes.view',
    granted: false,
  });
  for (const res of [
    await reportRaw(w, m.cookie, id),
    await saveReport(w, m.cookie, id, 1, {}),
    await issueReport(w, m.cookie, id, 1),
    await discardReport(w, m.cookie, id, 1),
  ]) {
    expect(res.statusCode, res.body).toBe(403);
  }
});

it('a draft without a visit is of the branch it was begun in', async () => {
  const { patientId } = await visitFor(w, doctor);
  const { id } = report(await begin(patientId, { kind: 'medical_report' }));
  expect(report(await begin(patientId, { kind: 'medical_report' })).id).toBe(id);
  const branchId = await addBranch(w.clinic.clinicId, 'فرع التقارير');
  await superuserDb(workerDatabaseName())
    .update(reportDraft)
    .set({ branchId })
    .where(eq(reportDraft.id, id));
  expect(report(await begin(patientId, { kind: 'medical_report' })).id).not.toBe(id);
});
