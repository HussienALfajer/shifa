// Spec A-08 criteria 19–21, 33, 47, 48, 50 (slice A-08-05, part 1; contract rows «التقارير»): each kind
// starts with what the record gives it, is saved over the version it was typed on by its doctor
// alone, warns without stopping, is issued under its own number and corrected only by a
// replacement. What of the chart is on it, and whose it is: reports-chart.test.ts.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { archive, chartOf, registered } from '../patients/support.ts';
import { DAY, type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { addOf as diagnose, enableList, listed } from './diagnoses-support.ts';
import { addItemOf, changeItemOf, item, stateNoneOf } from './history-support.ts';
import {
  cancelled,
  cancelRaw,
  documentOf,
  issuedOf,
  line,
  PARACETAMOL,
  refused,
  visitFor,
} from './prescriptions-support.ts';
import { printOf } from './prints-support.ts';
import {
  addReport,
  addressees,
  discardReport,
  ENOUGH,
  issuedReport,
  issueReport,
  report,
  reportIssued,
  reportOf,
  reportRaw,
  said,
  saveReport,
  seenIn,
} from './reports-support.ts';
import { signedNow } from './signing-support.ts';
import { clinicalAudit, noted, saveOf, section, visited, visitOf } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2027_04_05, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  await enableList('diagnoses', '2026.1');
  await enableList('drugs', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const tenantId = () => w.clinic.clinicId;
const begin = (patientId: string, body: Record<string, unknown>, m = doctor) =>
  addReport(w, m.cookie, patientId, body);
const save = (id: string, version: number, answers: Record<string, string>, m = doctor) =>
  saveReport(w, m.cookie, id, version, answers);
const issue = (id: string, version: number, body = {}, m = doctor) =>
  issueReport(w, m.cookie, id, version, body);
const allergy = async (patientId: string, extra: Record<string, unknown>) =>
  item(await addItemOf(w, doctor.cookie, patientId, { type: 'allergy', flagged: false, ...extra }));

describe('what a report starts with (criteria 19, 20, 47)', () => {
  it('a leave: today, and the diagnosis offered but not in it', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    noted(await saveOf(w, doctor.cookie, visitId, [section('chief_complaint', 'سعال')]));
    await diagnose(w, doctor.cookie, visitId, listed('J20.9'));
    const draft = report(await begin(patientId, { kind: 'sick_leave', visitId }));
    expect(draft).toMatchObject({
      patientId,
      visit: { id: visitId, day: DAY, own: true },
      template: { url: 'shifa:core/sick-leave', version: 1 },
      leave: null,
      missing: ['leave_days'],
      warnings: [],
      version: 1,
      allowed: ['edit_report', 'issue_report', 'discard_report'],
    });
    expect(said(draft)).toEqual({ leave_start: DAY });
    expect(draft.prefill.sections).toEqual([{ linkId: 'chief_complaint', text: 'سعال' }]);
    expect(draft.prefill.diagnoses).toHaveLength(1);
    expect(draft.prefill.diagnosesText).toBe('التهاب القصبات الحاد');
  });

  it('a medical report: to whom it may concern, from another doctor’s visit too', async () => {
    const { visitId, patientId } = await visitFor(w, other);
    const draft = report(await begin(patientId, { kind: 'medical_report', visitId }));
    expect(said(draft)).toEqual({ addressee: 'من يهمّه الأمر' });
    expect(draft.visit?.own).toBe(false);
    expect(draft.missing).toEqual(['history', 'findings', 'diagnosis', 'recommendation']);
    const { page } = await reportOf(w, doctor.cookie, draft.id);
    expect(page.report).toMatchObject({ ownVisit: false, visitDay: DAY });
  });

  it('a referral: the medications and the allergies, or that there are none', async () => {
    const { patientId } = await visitFor(w, doctor);
    const bare = report(await begin(patientId, { kind: 'referral' }));
    expect(said(bare)).toEqual({ medications: 'لا أدوية مسجّلة.', allergies: 'لم تُسجَّل.' });
    expect(bare.visit).toBeNull();
    expect((await stateNoneOf(w, doctor.cookie, patientId)).statusCode).toBe(200);
    expect((await reportOf(w, doctor.cookie, bare.id)).report.prefill.allergiesText).toBe(
      'لا حساسية معروفة.',
    );

    const full = await visitFor(w, doctor);
    await allergy(full.patientId, { agent: 'بنسلين', severity: 'severe', reaction: 'طفح' });
    const medication = { type: 'medication', flagged: false, name: 'Warfarin', dose: 'حبة' };
    item(await addItemOf(w, doctor.cookie, full.patientId, medication));
    const letter = report(await begin(full.patientId, { kind: 'referral' }));
    expect(said(letter)).toEqual({
      medications: 'Warfarin، حبة',
      allergies: 'بنسلين: شديدة، طفح',
    });
  });

  it('begun again it goes on with the open draft; a command answers the same', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const body = { commandId: randomUUID(), kind: 'sick_leave', visitId };
    const first = report(await begin(patientId, body));
    const next = report(await save(first.id, 1, { leave_days: '2' }));
    expect(report(await begin(patientId, body))).toEqual(next);
    expect(report(await begin(patientId, { kind: 'sick_leave', visitId })).id).toBe(first.id);
    expect(refused(await begin(patientId, { ...body, kind: 'referral' })).code).toBe(
      'command_id_taken',
    );
    // From the chart, of another kind or by another doctor it is another report.
    const others = [
      report(await begin(patientId, { kind: 'sick_leave' })).id,
      report(await begin(patientId, { kind: 'referral', visitId })).id,
      report(await begin(patientId, { kind: 'sick_leave', visitId }, other)).id,
    ];
    expect(new Set([first.id, ...others]).size).toBe(4);
    // Begun from it, the visit is not an empty one any more.
    expect(visited(await visitOf(w, doctor.cookie, visitId)).empty).toBe(false);
  });

  it('only of a chart and a visit of its own, by who writes notes', async () => {
    const mine = await visitFor(w, doctor);
    const theirs = await visitFor(w, doctor);
    const kind = 'referral';
    const mixed = await begin(mine.patientId, { kind, visitId: theirs.visitId });
    expect(mixed.statusCode).toBe(404);
    expect((await begin(randomUUID(), { kind })).statusCode).toBe(404);
    const { tab } = await supportTabOn(w.world, w.clinic);
    for (const cookie of [w.desk.cookie, w.owner, tab]) {
      const res = await addReport(w, cookie, mine.patientId, { kind });
      expect(res.statusCode).toBe(403);
    }
    const chart = await registered(w.world, w.owner);
    const draft = report(await begin(chart.id, { kind }));
    await archive(w.world, w.owner, chart.id, chart.updatedAt);
    expect(refused(await begin(chart.id, { kind })).code).toBe('patient_archived');
    expect(refused(await save(draft.id, 1, { reason: 'سبب' })).code).toBe('patient_archived');
    expect(refused(await issue(draft.id, 1)).code).toBe('patient_archived');
    expect((await reportOf(w, doctor.cookie, draft.id)).report.allowed).toEqual(['discard_report']);
    expect((await discardReport(w, doctor.cookie, draft.id, 1)).statusCode).toBe(204);
  });
});

describe('writing it', () => {
  it('is its doctor’s alone; every opening of it is in the chart’s log', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const { id } = report(await begin(patientId, { kind: 'medical_report', visitId }));
    for (const m of [other, { ...other, cookie: w.desk.cookie }]) {
      const status = m === other ? 404 : 403;
      expect((await reportRaw(w, m.cookie, id)).statusCode).toBe(status);
      expect((await save(id, 1, {}, m)).statusCode).toBe(status);
      expect((await issue(id, 1, {}, m)).statusCode).toBe(status);
      expect((await discardReport(w, m.cookie, id, 1)).statusCode).toBe(status);
    }
    await reportOf(w, doctor.cookie, id);
    const views = (await clinicalAudit(tenantId(), 'clinical.chart_viewed')).filter(
      (r) => r.targetId === patientId,
    );
    const opened = { part: 'report', visitId };
    expect(views.map((r) => r.data)).toMatchObject([opened, opened]);
  });

  it('is saved over its version; a stale one gives back what the server holds', async () => {
    const { patientId } = await visitFor(w, doctor);
    const { id } = report(await begin(patientId, { kind: 'medical_report' }));
    const answers = { closing: 'بناءً على الطلب', history: ' سعال ', findings: '' };
    const next = report(await save(id, 1, answers));
    expect(next.answers).toEqual([
      { linkId: 'history', text: 'سعال' },
      { linkId: 'closing', text: 'بناءً على الطلب' },
    ]);
    expect([next.version, next.missing]).toEqual([2, ['addressee']]);
    // The same words from another tab are no conflict.
    expect(report(await save(id, 1, answers)).version).toBe(2);
    const stale = refused(await save(id, 1, { history: 'غيره' }));
    expect([stale.code, stale.reportDraft?.answers]).toEqual(['stale', next.answers]);
    expect(refused(await discardReport(w, doctor.cookie, id, 1)).code).toBe('stale');
    expect((await discardReport(w, doctor.cookie, id, 2)).statusCode).toBe(204);
    expect((await reportRaw(w, doctor.cookie, id)).statusCode).toBe(404);
    const [saved] = (await clinicalAudit(tenantId(), 'clinical.report_saved')).filter(
      (r) => r.targetId === id,
    );
    expect(saved?.data).toEqual({
      patientId,
      visitId: null,
      kind: 'medical_report',
      version: 2,
      count: 2,
    });
  });

  it('refuses a field its template does not have, a day that is none and a leave too long', async () => {
    const { patientId } = await visitFor(w, doctor);
    const { id } = report(await begin(patientId, { kind: 'sick_leave' }));
    const why = async (answers: Record<string, string>) => {
      const { details } = refused(await save(id, 1, answers));
      return details?.map((d) => [d.path, d.reason]);
    };
    expect(await why({ leave_start: '2026-02-30', leave_days: '0' })).toEqual([
      ['body.answers.leave_start', 'day_range'],
      ['body.answers.leave_days', 'days_range'],
    ]);
    expect(await why({ leave_days: '366' })).toEqual([['body.answers.leave_days', 'days_range']]);
    expect(await why({ history: 'سعال' })).toEqual([['body.answers.0', 'unknown_link_id']]);
    expect(await why({ reason: 'س'.repeat(501) })).toEqual([
      ['body.answers.reason', 'section_too_long'],
    ]);
  });
});

describe('what it warns of, and is issued all the same', () => {
  it('a leave that began before today, and days of another leave', async () => {
    const { patientId } = await visitFor(w, doctor);
    const from = addDays(DAY, -2);
    const answers = { leave_start: from, leave_days: '5' };
    const first = await reportIssued(w, other.cookie, patientId, 'sick_leave', { answers });
    const { id } = report(await begin(patientId, { kind: 'sick_leave' }));
    const next = report(await save(id, 1, answers));
    expect(next.warnings).toEqual([{ key: 'starts_before_issue', agents: [] }]);
    expect(next.leave).toEqual({
      from,
      to: addDays(DAY, 2),
      days: 5,
      firstDayAfter: addDays(DAY, 3),
    });
    expect(next.overlaps).toMatchObject([
      { documentId: first.id, number: first.number, from, to: addDays(DAY, 2) },
    ]);
    // The day after it is free; a cancelled leave holds no day.
    const free = report(await save(id, 2, { leave_start: addDays(DAY, 3), leave_days: '1' }));
    expect([free.overlaps, free.warnings]).toEqual([[], []]);
    const again = report(await save(id, 3, answers));
    expect((await cancelRaw(w, other.cookie, first.id)).statusCode).toBe(200);
    expect((await reportOf(w, doctor.cookie, id)).report.overlaps).toEqual([]);
    expect((await issue(id, again.version)).statusCode).toBe(200);
  });

  it('a letter that does not name a recorded allergy', async () => {
    const { patientId } = await visitFor(w, doctor);
    await allergy(patientId, { agent: 'البنسلين' });
    await allergy(patientId, { agent: 'مكسرات' });
    const { id } = report(await begin(patientId, { kind: 'referral' }));
    const letter = { addressee: 'د. مثال', reason: 'سبب' };
    const next = report(await save(id, 1, { ...letter, allergies: 'المكسرات فقط' }));
    expect(next.warnings).toEqual([{ key: 'allergy_omitted', agents: ['البنسلين'] }]);
    const whole = report(await save(id, 2, { ...letter, allergies: 'البنسلين، مكسرات' }));
    expect(whole.warnings).toEqual([]);
    const without = report(await save(id, 3, letter));
    expect(without.missing).toEqual(['allergies']);
  });
});

describe('issuing', () => {
  it('needs its fields, then numbers it once and freezes what it says', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const { id } = report(await begin(patientId, { kind: 'sick_leave', visitId }));
    const short = refused(await issue(id, 1));
    expect(short.details).toEqual([
      { path: 'answers.leave_days', code: 'custom', reason: 'missing_required' },
    ]);
    const next = report(
      await save(id, 1, { leave_start: '2026-12-30', leave_days: '5', reason: 'راحة' }),
    );
    expect(refused(await issue(id, 1)).reportDraft?.version).toBe(next.version);
    const body = { commandId: randomUUID() };
    const head = issuedReport(await issue(id, next.version, body));
    expect(head).toMatchObject({ kind: 'sick_leave', state: 'issued', replaces: null });
    expect(issuedReport(await issue(id, next.version, body)).id).toBe(head.id);
    expect(issuedReport(await issue(id, next.version)).id).toBe(head.id);
    // Another tab with an older version: this is not the paper seen there.
    const older = refused(await issue(id, next.version - 1));
    expect([older.code, older.documentId]).toEqual(['document_issued', head.id]);
    const gone = refused(await reportRaw(w, doctor.cookie, id));
    expect([gone.code, gone.documentId]).toEqual(['document_issued', head.id]);
    expect(refused(await save(id, next.version, {})).code).toBe('document_issued');

    const view = await documentOf(w, other.cookie, head.id);
    expect(view).toMatchObject({ patientId, visitId, medicationsAdded: [] });
    expect(view.page).toMatchObject({
      kind: 'sick_leave',
      number: head.number,
      content: { lines: [], advice: null },
      layout: { paper: 'a4' },
      report: {
        visitDay: DAY,
        ownVisit: true,
        leave: { from: '2026-12-30', to: '2027-01-03', days: 5, firstDayAfter: '2027-01-04' },
      },
    });
    // Signing the visit changes nothing of it, and its record grows no prescription.
    expect((await signedNow(w, doctor.cookie, visitId)).prescriptions).toEqual([]);
    expect((await documentOf(w, other.cookie, head.id)).page).toEqual(view.page);
    const printed = await printOf(w, doctor.cookie, head.id);
    expect(printed.page.mark).toBeNull();
    const [row] = (await clinicalAudit(tenantId(), 'clinical.document_issued')).filter(
      (r) => r.targetId === head.id,
    );
    expect(row?.data).toEqual({
      patientId,
      visitId,
      reportId: id,
      kind: 'sick_leave',
      signing: 'hand',
      diagnosis: false,
      layoutVersion: 0,
      replacesDocumentId: null,
    });
  });

  it('a letter only over the allergies its doctor read, each as it is worded now', async () => {
    const { patientId } = await visitFor(w, doctor);
    const { id } = report(await begin(patientId, { kind: 'referral' }));
    const opened = report(await save(id, 1, ENOUGH.referral));
    // Said by nobody, or recorded since the draft was read: nothing is issued, and it is shown.
    expect(refused(await issue(id, opened.version)).code).toBe('stale');
    const { id: itemId } = await allergy(patientId, { agent: 'البنسلين' });
    const late = refused(await issue(id, opened.version, seenIn(opened)));
    expect([late.code, late.reportDraft?.version]).toEqual(['stale', opened.version]);
    expect(late.reportDraft?.warnings).toEqual([{ key: 'allergy_omitted', agents: ['البنسلين'] }]);
    const read = report(await save(id, opened.version, ENOUGH.referral));
    // The same allergy, worded otherwise since.
    const next = { expectVersion: 1, agent: 'البنسلين', severity: 'severe' };
    item(await changeItemOf(w, doctor.cookie, itemId, next));
    expect(refused(await issue(id, read.version, seenIn(read))).code).toBe('stale');
    const { report: now } = await reportOf(w, doctor.cookie, id);
    // Read and left out all the same: a warning stops nothing (criterion 47).
    const body = { commandId: randomUUID(), ...seenIn(now) };
    const head = issuedReport(await issue(id, now.version, body));
    expect(issuedReport(await issue(id, now.version, body)).id).toBe(head.id);
  });

  it('counts each kind on its own', async () => {
    const clinic = await visitFor(w, doctor);
    const next = async (kind: 'sick_leave' | 'medical_report' | 'referral') =>
      Number((await reportIssued(w, doctor.cookie, clinic.patientId, kind)).number.split('-')[1]);
    const leaves = [await next('sick_leave'), await next('sick_leave')];
    const [first = 0] = leaves;
    expect(leaves).toEqual([first, first + 1]);
    const letter = await next('referral');
    await next('medical_report');
    const rx = await issuedOf(w, doctor.cookie, clinic.visitId, [line(PARACETAMOL)]);
    expect(rx.number).toMatch(/-000001$/);
    expect(await next('referral')).toBe(letter + 1);
  });

  it('remembers to whom its doctor wrote, the last first, each once', async () => {
    const fresh = await w.doctor();
    const { patientId } = await visitFor(w, fresh);
    for (const addressee of ['د. أول', 'د. ثانٍ', 'د. أول']) {
      w.clock.advanceBy(60_000);
      const answers = { ...ENOUGH.referral, addressee };
      await reportIssued(w, fresh.cookie, patientId, 'referral', { answers });
    }
    expect(await addressees(w, fresh.cookie, 'referral')).toEqual(['د. أول', 'د. ثانٍ']);
    expect(await addressees(w, fresh.cookie, 'medical_report')).toEqual([]);
    expect(await addressees(w, other.cookie, 'referral')).toEqual([]);
  });
});

describe('correcting one (criterion 50)', () => {
  it('a cancelled leave is replaced by a draft of its fields that names it', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const first = await reportIssued(w, doctor.cookie, patientId, 'sick_leave', { visitId });
    await signedNow(w, doctor.cookie, visitId);
    expect((await cancelRaw(w, other.cookie, first.id)).statusCode).toBe(403);
    const { document, draftId } = cancelled(
      await cancelRaw(w, doctor.cookie, first.id, { reasonKey: 'wrong_dates', replace: true }),
    );
    expect(document.state).toBe('cancelled');
    const { report: draft, page } = await reportOf(w, doctor.cookie, draftId ?? '');
    expect(said(draft)).toEqual(ENOUGH.sick_leave);
    expect(draft.replaces).toEqual({ documentId: first.id, number: first.number });
    expect(page.replacesNumber).toBe(first.number);
    const again = report(
      await begin(patientId, { kind: 'sick_leave', replacesDocumentId: first.id }),
    );
    expect(again.id).toBe(draftId);
    const next = issuedReport(await issue(draft.id, draft.version));
    expect(next.replaces).toEqual({ id: first.id, number: first.number });
    expect((await documentOf(w, doctor.cookie, first.id)).document.replacedBy?.id).toBe(next.id);
    expect((await documentOf(w, doctor.cookie, next.id)).page.replacesNumber).toBe(first.number);
  });

  it('later too, by its doctor alone, never for another patient’s nor another kind', async () => {
    const { patientId } = await visitFor(w, doctor);
    const first = await reportIssued(w, doctor.cookie, patientId, 'medical_report');
    const replace = (body = {}, m = doctor) =>
      begin(patientId, { kind: 'medical_report', replacesDocumentId: first.id, ...body }, m);
    expect((await replace()).statusCode).toBe(404);
    expect(cancelled(await cancelRaw(w, doctor.cookie, first.id)).draftId).toBeNull();
    expect((await replace({}, other)).statusCode).toBe(404);
    expect((await replace({ kind: 'referral' })).statusCode).toBe(404);
    expect(report(await replace()).replaces?.documentId).toBe(first.id);
    const wrong = await reportIssued(w, doctor.cookie, patientId, 'medical_report');
    await cancelRaw(w, doctor.cookie, wrong.id, { reasonKey: 'wrong_patient' });
    expect(refused(await replace({ replacesDocumentId: wrong.id })).reason).toBe(
      'replace_not_allowed',
    );
  });

  it('on an archived chart it is cancelled, without a replacement', async () => {
    const chart = await registered(w.world, w.owner);
    const { id } = await reportIssued(w, doctor.cookie, chart.id, 'referral');
    const { updatedAt } = (await chartOf(w.world, w.owner, chart.id)).json<{ updatedAt: string }>();
    await archive(w.world, w.owner, chart.id, updatedAt);
    expect(refused(await cancelRaw(w, doctor.cookie, id, { replace: true })).code).toBe(
      'patient_archived',
    );
    expect(cancelled(await cancelRaw(w, doctor.cookie, id)).document.state).toBe('cancelled');
  });
});
