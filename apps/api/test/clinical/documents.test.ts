// Spec A-08 criteria 8, 10–12, 35–38, 42, 49, 50 (slice A-08-03, part 2; contract rows «المستندات»):
// an issued document is cancelled by its doctor alone, also after signing, with a replacement or
// without; the ticked medicines join the chart once and end with it; last prescription, recent
// drugs, a merged chart; one audit row for each opening.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { LastPrescription } from '@shifa/contracts';
import { historyItem } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { merged, previewed as mergePreviewed } from '../patients/merge-support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { archive, registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member, post } from '../queue/support.ts';
import { enableList } from './diagnoses-support.ts';
import { addOf, drugBody, drugged, listOf, okBody, startOf } from './drugs-support.ts';
import { addItemOf, history, historyOf, item, itemRows, todayOf } from './history-support.ts';
import {
  AMOXICILLIN,
  beginRaw,
  begun,
  CEFIXIME,
  cancelled,
  cancelRaw,
  discardRaw,
  documentOf,
  documentRaw,
  draftOf,
  freeLine,
  issued,
  issuedOf,
  issueRaw,
  lastRaw,
  line,
  PARACETAMOL,
  pageOf,
  refused,
  saved,
  saveRaw,
  visitFor,
  WARFARIN,
} from './prescriptions-support.ts';
import { signedNow } from './signing-support.ts';
import { clinicalAudit, visited, visitOf } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2027_03_14, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  await enableList('drugs', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const tenantId = () => w.clinic.clinicId;
const cancel = (id: string, body = {}, m = doctor) => cancelRaw(w, m.cookie, id, body);
const give = (visitId: string, lines: Parameters<typeof issuedOf>[3], body = {}) =>
  issuedOf(w, doctor.cookie, visitId, lines, body);
const medicines = async (patientId: string) =>
  (await itemRows(patientId)).filter((r) => r.type === 'medication');

describe('cancelling', () => {
  it('after the visit is signed: the document says why, the visit stays signed', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const { id } = await give(visitId, [line(PARACETAMOL)]);
    const signed = await signedNow(w, doctor.cookie, visitId);
    expect(refused(await cancel(id, { reasonKey: 'other' })).reason).toBe('missing_note');
    const swap = { reasonKey: 'wrong_patient', replace: true };
    expect(refused(await cancel(id, swap)).reason).toBe('replace_not_allowed');
    const body = { commandId: randomUUID(), reasonKey: 'other', note: 'كُتبت بالخطأ' };
    const { document, draftId } = cancelled(await cancel(id, body));
    expect(document).toMatchObject({
      state: 'cancelled',
      cancelled: { reasonKey: 'other', note: 'كُتبت بالخطأ', at: w.clock.now().toISOString() },
    });
    expect([draftId, document.allowed]).toEqual([null, ['copy_lines', 'print_document']]);
    expect(cancelled(await cancel(id, body)).document).toEqual(document);
    expect(refused(await cancel(id, { ...body, note: 'غير ذلك' })).code).toBe('command_id_taken');
    expect(refused(await cancel(id)).code).toBe('already_cancelled');
    const { page } = await documentOf(w, doctor.cookie, id);
    const cancelledAt = document.cancelled?.at;
    const mark = { kind: 'cancelled', printedAt: null, cancelledAt, withdrawnOn: null };
    expect(page.mark).toEqual(mark);
    const after = visited(await visitOf(w, doctor.cookie, visitId));
    expect([after.state, after.version]).toEqual(['signed', signed.version]);
    const [row] = await clinicalAudit(tenantId(), 'clinical.document_cancelled');
    // The note is on the document, not in the log of who did what.
    expect(row?.data).toEqual({
      patientId,
      visitId,
      version: 2,
      reasonKey: 'other',
      replace: false,
      endedMedications: 0,
    });
  });

  it('with a replacement: a draft of its lines on the signed visit, that names it', async () => {
    const { visitId } = await visitFor(w, doctor);
    const first = await give(visitId, [line(PARACETAMOL), freeLine('شراب الأعشاب')]);
    await signedNow(w, doctor.cookie, visitId);
    const body = { commandId: randomUUID(), replace: true };
    const { draftId } = cancelled(await cancel(first.id, body));
    if (draftId === null) throw new Error('no draft');
    expect(cancelled(await cancel(first.id, body)).draftId).toBe(draftId);
    const { prescription } = await pageOf(w, doctor.cookie, draftId);
    // The visit's card says it can be gone on with, to its doctor alone.
    const cardOf = async (cookie: string) =>
      visited(await visitOf(w, cookie, visitId)).prescriptions.find((p) => p.draft !== null);
    expect((await cardOf(doctor.cookie))?.allowed).toContain('edit_prescription');
    expect((await cardOf((await w.doctor()).cookie))?.allowed).toEqual([]);
    expect(prescription.replaces).toEqual({ documentId: first.id, number: first.number });
    expect(prescription.lines.map((l) => l.drug?.id ?? l.freeText?.name)).toEqual([
      PARACETAMOL,
      'شراب الأعشاب',
    ]);
    const { id, version } = saved(await saveRaw(w, doctor.cookie, draftId, 1, [line(PARACETAMOL)]));
    const next = issued(await issueRaw(w, doctor.cookie, id, version));
    expect(next.replaces).toEqual({ id: first.id, number: first.number });
    const old = await documentOf(w, doctor.cookie, first.id);
    expect(old.document.replacedBy).toEqual({ id: next.id, number: next.number });
    expect((await documentOf(w, doctor.cookie, next.id)).page.replacesNumber).toBe(first.number);
    const { prescriptions } = visited(await visitOf(w, doctor.cookie, visitId));
    expect(prescriptions.map((p) => p.document?.id)).toEqual([first.id, next.id]);
    // The one thing a signed visit takes; no fresh prescription.
    expect(refused(await beginRaw(w, doctor.cookie, visitId)).code).toBe('visit_signed');
  });

  it('a replacement may be dropped, and the document stays cancelled', async () => {
    const { visitId } = await visitFor(w, doctor);
    const { id } = await give(visitId, [line(PARACETAMOL)]);
    const { draftId } = cancelled(await cancel(id, { replace: true }));
    expect((await discardRaw(w, doctor.cookie, draftId ?? '', 1)).statusCode).toBe(204);
    const { document } = await documentOf(w, doctor.cookie, id);
    expect([document.state, document.replacedBy]).toEqual(['cancelled', null]);
  });

  it('is its doctor’s alone, and nobody’s once they left', async () => {
    const leaving = await w.doctor();
    const { visitId } = await visitFor(w, leaving);
    const { id } = await issuedOf(w, leaving.cookie, visitId, [line(PARACETAMOL)]);
    const { tab } = await supportTabOn(w.world, w.clinic);
    for (const cookie of [doctor.cookie, w.desk.cookie, tab]) {
      expect((await cancelRaw(w, cookie, id)).statusCode).toBe(403);
    }
    // Another doctor prints it, for `clinical.documents.print` is theirs by role.
    const theirs = ['copy_lines', 'print_document'];
    expect((await documentOf(w, doctor.cookie, id)).document.allowed).toEqual(theirs);
    expect((await documentOf(w, tab, id)).document.allowed).toEqual([]);
    expect((await documentRaw(w, w.desk.cookie, id)).statusCode).toBe(403);
    const url = `/team/members/${leaving.membershipId}/deactivate`;
    expect((await post(w.world.app, url, {}, w.owner)).statusCode).toBeLessThan(300);
    const { document } = await documentOf(w, doctor.cookie, id);
    expect([document.doctor.active, document.state]).toEqual([false, 'issued']);
    expect((await cancel(id)).statusCode).toBe(403);
    // Each opening is written once, with no name in it.
    const opened = await clinicalAudit(tenantId(), 'clinical.document_opened');
    expect(
      opened.filter((r) => (r.data as { documentId?: string }).documentId === id),
    ).toHaveLength(3);
  });
});

describe('the current medications', () => {
  it('take the ticked lines once, and end with the document that added them', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const own = drugged(await addOf(w, doctor.cookie, drugBody('Shifazol')));
    const lines = [
      line(WARFARIN),
      line('', { drug: { source: 'clinic', id: own.drug.id } }),
      freeLine('شراب الأعشاب'),
      line(PARACETAMOL),
    ];
    // Typed by hand before: the drug's own name joins it.
    const typed = { type: 'medication', flagged: false, name: 'paracetamol' };
    item(await addItemOf(w, doctor.cookie, patientId, typed));
    const ticked = lines.map((l) => l.id);
    const first = await give(visitId, lines, { medicationLineIds: ticked });
    const added = await medicines(patientId);
    expect(added).toHaveLength(4);
    const fields = added.map((r) => r.fields);
    expect(fields).toContainEqual({
      name: 'Warfarin 5 mg',
      dose: 'حبة واحدة · 3 مرات يوميًا · بعد الطعام · لمدة 5 أيام',
      anticoagulant: true,
      drugId: WARFARIN,
      documentId: first.id,
    });
    expect(fields.find((f) => f.clinicDrugId === own.drug.id)?.documentId).toBe(first.id);
    const joined = fields.find((f) => f.drugId === PARACETAMOL);
    expect(joined?.documentId).toBeUndefined();
    expect(new Set((await documentOf(w, doctor.cookie, first.id)).medicationsAdded)).toEqual(
      new Set(fields.filter((f) => f.documentId === first.id).map((f) => f.name)),
    );
    expect(history(await historyOf(w, doctor.cookie, patientId))).toBeDefined();

    // Again from a second prescription: no second item, and still the first's, until that goes.
    const again = [line(WARFARIN)];
    const second = await give(visitId, again, { medicationLineIds: again.map((l) => l.id) });
    expect(await medicines(patientId)).toHaveLength(4);
    expect((await documentOf(w, doctor.cookie, second.id)).medicationsAdded).toEqual([]);
    expect((await documentOf(w, doctor.cookie, first.id)).medicationsAdded).toHaveLength(2);

    // The blood thinner goes on: the second prescription still gives it.
    await cancel(first.id, { endMedications: true });
    const left = await medicines(patientId);
    const ended = left.filter((r) => r.endedOn !== null);
    expect(ended.map((r) => r.endedOn)).toEqual([todayOf(w), todayOf(w)]);
    expect(ended[0]?.endedReason).toBe('أُلغيت الوصفة التي أضافته');
    const active = async () =>
      (await medicines(patientId)).filter((r) => r.endedOn === null).map((r) => r.fields.drugId);
    expect(new Set(await active())).toEqual(new Set([PARACETAMOL, WARFARIN]));
    const { medicationsAdded } = await documentOf(w, doctor.cookie, second.id);
    expect(medicationsAdded).toEqual(['Warfarin 5 mg']);
    await cancel(second.id, { endMedications: true });
    expect(await active()).toEqual([PARACETAMOL]);
  });

  it('stay when the doctor keeps them, and follow the replacement', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const lines = [line(CEFIXIME)];
    const first = await give(visitId, lines, { medicationLineIds: lines.map((l) => l.id) });
    const { draftId } = cancelled(await cancel(first.id, { replace: true }));
    expect((await medicines(patientId)).map((r) => r.endedOn)).toEqual([null]);
    const { prescription } = await pageOf(w, doctor.cookie, draftId ?? '');
    const medicationLineIds = prescription.lines.map((l) => l.id);
    const next = issued(
      await issueRaw(w, doctor.cookie, prescription.id, 1, { medicationLineIds }),
    );
    expect((await medicines(patientId)).map((r) => r.fields.documentId)).toEqual([next.id]);
  });
});

describe('the current medications of', () => {
  it('an archived chart are left as they are', async () => {
    const chart = await registered(w.world, w.owner);
    const { visitId, patientId } = await visitFor(w, doctor, chart.id);
    const lines = [line(CEFIXIME)];
    const medicationLineIds = lines.map((l) => l.id);
    const { id } = await give(visitId, lines, { medicationLineIds });
    const { id: draftId } = await draftOf(w, doctor.cookie, visitId, lines);
    const archived = await archive(w.world, w.owner, patientId, chart.updatedAt);
    expect(archived.statusCode).toBeLessThan(300);
    const ticked = await issueRaw(w, doctor.cookie, draftId, 2, { medicationLineIds });
    expect(refused(ticked).code).toBe('patient_archived');
    expect(refused(await cancel(id, { endMedications: true })).code).toBe('patient_archived');
    expect((await medicines(patientId)).map((r) => r.endedOn)).toEqual([null]);
    expect(cancelled(await cancel(id)).document.state).toBe('cancelled');
  });

  it('a chart, once confirmed, are confirmed again after a new dose', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const typed = { type: 'medication', flagged: false, name: 'Cefixime', dose: 'حبة يوميًا' };
    const { id } = item(await addItemOf(w, doctor.cookie, patientId, typed));
    await superuserDb(workerDatabaseName())
      .update(historyItem)
      .set({ confirmedBy: other.userId, confirmedAt: w.clock.now() })
      .where(eq(historyItem.id, id));
    const lines = [line(CEFIXIME)];
    await give(visitId, lines, { medicationLineIds: lines.map((l) => l.id) });
    const [row, more] = await medicines(patientId);
    expect(row).toMatchObject({ id, confirmedBy: null, confirmedAt: null });
    expect(more).toBeUndefined();
  });
});

describe('what the next prescription starts from', () => {
  it('the chart’s last issued prescription, whoever wrote it, not a cancelled one', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    expect((await lastRaw(w, other.cookie, patientId)).statusCode).toBe(404);
    const first = await give(visitId, [line(AMOXICILLIN)]);
    w.clock.advanceBy(60_000);
    const second = await give(visitId, [line(CEFIXIME)]);
    const last = async () =>
      LastPrescription.parse(okBody(await lastRaw(w, other.cookie, patientId)));
    expect(await last()).toMatchObject({
      documentId: second.id,
      lines: [{ drug: { id: CEFIXIME } }],
    });
    await cancel(second.id);
    expect((await last()).documentId).toBe(first.id);
    expect((await lastRaw(w, w.desk.cookie, patientId)).statusCode).toBe(403);
    // A draft is nobody's last prescription.
    await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    expect((await last()).documentId).toBe(first.id);
  });

  it('the doctor’s recent drugs, the last issued first, and a clinic drug’s use', async () => {
    const fresh = await w.doctor();
    const own = drugged(await addOf(w, fresh.cookie, drugBody('Shifacort')));
    const mine = () => line('', { drug: { source: 'clinic', id: own.drug.id } });
    const { visitId } = await visitFor(w, fresh);
    await issuedOf(w, fresh.cookie, visitId, [line(AMOXICILLIN), mine()]);
    w.clock.advanceBy(60_000);
    await issuedOf(w, fresh.cookie, visitId, [line(CEFIXIME), line(AMOXICILLIN)]);
    const { recent } = await startOf(w, fresh.cookie);
    expect(recent.map((d) => d.id)).toEqual([CEFIXIME, AMOXICILLIN, own.drug.id]);
    expect((await startOf(w, other.cookie)).recent).toEqual([]);
    const { items } = await listOf(w, fresh.cookie, { query: 'Shifacort' });
    expect(items.map((i) => i.useCount)).toEqual([1]);
  });
});

it('a merged chart keeps its documents as they were printed (criterion 50)', async () => {
  const keep = await visitFor(w, doctor);
  const leave = await visitFor(w, doctor);
  const lines = [line(WARFARIN)];
  const { id } = await give(leave.visitId, lines, { medicationLineIds: lines.map((l) => l.id) });
  const before = await documentOf(w, doctor.cookie, id);
  const { id: draftId } = await begun(w, doctor.cookie, leave.visitId);
  const preview = await mergePreviewed(w.world, w.owner, keep.patientId, leave.patientId);
  expect(preview.clinicalCounts).toMatchObject({ documents: 1 });
  await merged(w.world, w.owner, keep.patientId, leave.patientId);
  const after = await documentOf(w, doctor.cookie, id);
  expect(after).toEqual({ ...before, patientId: keep.patientId });
  const last = await lastRaw(w, doctor.cookie, keep.patientId);
  expect(LastPrescription.parse(okBody(last)).documentId).toBe(id);
  // The open draft is checked against the chart it is in now.
  expect((await pageOf(w, doctor.cookie, draftId)).patient.id).toBe(keep.patientId);
  await cancel(id, { endMedications: true });
  expect((await medicines(keep.patientId)).every((r) => r.endedOn !== null)).toBe(true);
});
