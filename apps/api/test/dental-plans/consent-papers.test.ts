// Spec B-02c criteria 8, 9, 14, 15 and the edge cases (slice B-02-09): the paper of a consent on each route
// of A-08 and in the patient's app, which row of the timeline it has, who never hears of it, and the
// photo of a signed paper.
import { createHash, randomUUID } from 'node:crypto';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DocumentPdfs } from '../../src/modules/clinical/document-pdfs.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { memberWith } from '../appointments/support.ts';
import { attachNow, hideOf } from '../clinical/attachments-support.ts';
import { timeline, timelineOf } from '../clinical/history-support.ts';
import { type FakePdfService, startFakePdfService } from '../clinical/pdf-service.ts';
import {
  cancelRaw as cancelPaperRaw,
  documentOf,
  documentRaw,
} from '../clinical/prescriptions-support.ts';
import {
  paperSignals,
  printOf,
  printRaw as printPaperRaw,
  todaysPapers,
} from '../clinical/prints-support.ts';
import { released, setRaw } from '../clinical/releases-support.ts';
import { mouth, mouthOf } from '../clinical/teeth-support.ts';
import { auditOf, withOwnChart } from '../patient-app/support.ts';
import { DAY, type Member } from '../queue/support.ts';
import { activeMember, addBranch } from '../team/support.ts';
import {
  paperRaw as appPaperRaw,
  KNOWS,
  OLD,
  type PlanApps,
  papersOf,
  planApps,
} from './app-support.ts';
import {
  archived,
  cancelRaw,
  consentIn,
  consentNow,
  consentsOf,
  oneRaw,
  onPaper,
  paperRaw,
  printRaw,
  pulling,
  refuseRaw,
  STROKES,
  saveTextRaw,
  started,
  textsRaw,
  withdrawRaw,
} from './consent-support.ts';
import { mouthWith, newChart, planned, refusal } from './support.ts';

let w: PlanApps;
let me: string;
let garage: TestGarage;
let service: FakePdfService;
let elsewhere: Member;
beforeAll(async () => {
  [garage, service] = await Promise.all([startGarage(), startFakePdfService()]);
  w = await planApps(2030_09_04, { storage: garage.config, pdf: service.config });
  me = w.dentist.cookie;
  const branchId = await addBranch(w.clinic.clinicId, 'فرع آخر');
  elsewhere = await activeMember(w.world, w.clinic, [{ role: 'doctor', branchId }]);
  await saveTextRaw(w, me, 'extraction', 0);
}, 240_000);
afterAll(async () => {
  await w.world.app.app.close();
  await Promise.all([garage.stop(), service.stop()]);
});

const rowsOf = async (patientId: string) =>
  timeline(await timelineOf(w, me, patientId)).items.map((i) => [
    i.kind,
    i.document?.kind ?? null,
    i.consent && [i.consent.state, i.consent.on],
  ]);

describe('the paper of a consent', () => {
  it('is read and printed by who reads the notes, and nobody at the desk hears of it', async () => {
    const { patientId, consent } = await pulling(w);
    const { consent: signed } = await onPaper(w, me, consent);
    const id = signed.documentId ?? '';
    const { cookie: colleague } = await w.doctor();
    for (const cookie of [me, colleague]) {
      expect((await documentOf(w, cookie, id)).document.number).toBe(signed.number);
    }
    expect((await printOf(w, me, id)).page.consent).toMatchObject({ how: 'paper' });
    // Not that it is there, nor by the lists of today; who prints is told as of a paper of nobody.
    expect((await todaysPapers(w, w.desk.cookie)).items.map((i) => i.id)).not.toContain(id);
    expect((await todaysPapers(w, me)).items.map((i) => i.id)).not.toContain(id);
    for (const { cookie } of [w.desk, w.accountant]) {
      for (const call of [documentRaw, printPaperRaw]) {
        const res = await call(w, cookie, id);
        expect([403, 404]).toContain(res.statusCode);
        expect(refusal(res)).toEqual(refusal(await call(w, cookie, randomUUID())));
      }
    }
    // It is cancelled as a consent, never as another paper.
    expect((await cancelPaperRaw(w, me, id)).statusCode).toBe(403);
    expect(await rowsOf(patientId)).toContainEqual([
      ...['document', 'dental_consent', ['on_paper', DAY]],
    ]);
  });

  it('printed to be signed by hand is numbered by nothing and written down', async () => {
    const { patientId, consent } = await pulling(w);
    const res = await printRaw(w, me, consent.id);
    const { page } = res.json<{ page: { number: null; consent: object } }>();
    expect(page).toMatchObject({ number: null, consent: { how: 'blank', signedBy: null } });
    expect(await auditOf(consent.id, 'dental.consent_printed')).toHaveLength(1);
    expect((await consentNow(w, me, consent.id)).state).toBe('draft');
    expect(await rowsOf(patientId)).toEqual(
      expect.not.arrayContaining([expect.arrayContaining(['document'])]),
    );
  });
});

describe('who hears of it', () => {
  const papersHeard = () => paperSignals(w.clinic.clinicId);

  it('the desk’s live channel says nothing when one is signed, printed, withdrawn or cancelled', async () => {
    const { consent } = await pulling(w);
    const heard = await papersHeard();
    const { consent: signed } = await onPaper(w, me, consent);
    await printOf(w, me, signed.documentId ?? '');
    const back = consentIn(await withdrawRaw(w, me, signed));
    expect((await cancelRaw(w, me, back)).statusCode).toBe(200);
    expect(await papersHeard()).toBe(heard);
  });

  it('a member of another branch reads neither the consent nor that it is there', async () => {
    const { patientId, consent } = await pulling(w);
    const { consent: signed } = await onPaper(w, me, consent);
    const { cookie } = elsewhere;
    expect((await consentsOf(w, cookie, patientId)).consents).toEqual([]);
    for (const id of [signed.id, randomUUID()]) {
      expect(refusal(await oneRaw(w, cookie, id))).toEqual([404, 'not_found']);
      expect(refusal(await printRaw(w, cookie, id))).toEqual([404, 'not_found']);
    }
    expect(mouth(await mouthOf(w, cookie, patientId)).consents).toEqual([]);
    expect((await consentsOf(w, me, patientId)).consents).toHaveLength(1);
  });

  it('without the key of printing, its own dentist alone prints it', async () => {
    const off = [
      { key: 'dental.chart.assist', granted: true },
      { key: 'clinical.documents.print', granted: false },
    ];
    const assistant = await memberWith(w.world, w.clinic, 'assistant', off);
    const { consent } = await pulling(w);
    expect((await consentNow(w, assistant.cookie, consent.id)).allowed).toEqual([
      ...['hand_over', 'attach_paper'],
    ]);
    expect(refusal(await printRaw(w, assistant.cookie, consent.id))).toEqual([403, 'forbidden']);
  });
});

describe('the photo of the signed paper', () => {
  it('is of this chart and in it; hidden later, the consent covers nothing until another', async () => {
    const { patientId, recordId, consent } = await pulling(w);
    const elsewhere = await attachNow(w, me, await newChart(w));
    const of = (attachmentId: string) => paperRaw(w, me, consent, { attachmentId });
    const missing = [400, 'validation_failed', 'photo_missing'];
    expect(refusal(await of(elsewhere.id))).toEqual(missing);
    const gone = await attachNow(w, me, patientId);
    expect((await hideOf(w, me, gone.id)).statusCode).toBe(200);
    expect(refusal(await of(gone.id))).toEqual(missing);
    const { photo, consent: signed } = await onPaper(w, me, consent, {
      signedOn: addDays(DAY, -2),
      signer: { name: 'سامر التجريبي', relation: null, whyNotPatient: null },
    });
    expect(signed).toMatchObject({ photoId: photo.id, signedOn: addDays(DAY, -2), signedAt: null });
    // One sheet is the signature of one consent, until that one is cancelled.
    const second = await started(w, me, patientId, { recordIds: [recordId] });
    const again = () => paperRaw(w, me, second, { attachmentId: photo.id });
    expect(refusal(await again())).toEqual([400, 'validation_failed', 'photo_used']);
    expect(refusal(await paperRaw(w, me, signed, { attachmentId: photo.id }))).toEqual([
      ...[409, 'stale'],
    ]);
    const words = async () => (await consentsOf(w, me, patientId)).needs.map((n) => n.word);
    expect(await words()).toEqual(['signed']);
    expect((await hideOf(w, me, photo.id)).statusCode).toBe(200);
    expect(await words()).toEqual(['none']);
    expect((await consentNow(w, me, consent.id)).photoId).toBeNull();
  });

  it('of one cancelled as a mistake is there for another', async () => {
    const { patientId, recordId, consent } = await pulling(w);
    const { photo, consent: wrong } = await onPaper(w, me, consent);
    expect((await cancelRaw(w, me, wrong)).statusCode).toBe(200);
    const right = await started(w, me, patientId, { recordIds: [recordId] });
    const attached = await paperRaw(w, me, right, { attachmentId: photo.id });
    expect(consentIn(attached).state).toBe('on_paper');
  });

  it('is asked for a day that was, and never one after today', async () => {
    const { patientId, consent } = await pulling(w);
    const photo = await attachNow(w, me, patientId);
    const late = { attachmentId: photo.id, signedOn: addDays(DAY, 1) };
    expect(refusal(await paperRaw(w, me, consent, late))).toEqual([
      ...[400, 'validation_failed', 'future_date'],
    ]);
  });
});

describe('the timeline', () => {
  it('has a refusal nobody signed as a row of its own, and one that was signed as its paper', async () => {
    const { patientId, consent } = await pulling(w);
    await refuseRaw(w, me, consent, { reason: 'يفكّر' });
    expect(await rowsOf(patientId)).toContainEqual(['consent', null, ['refused', DAY]]);
    // Its dentist is one of those the timeline can be narrowed to.
    const { doctors } = timeline(await timelineOf(w, me, patientId));
    expect(doctors.map((d) => d.memberId)).toContain(w.dentist.membershipId);
    const kinds = async (type: string) =>
      timeline(await timelineOf(w, me, patientId, `?type=${type}`)).items.map((i) => i.kind);
    for (const type of ['visits', 'files', 'prescriptions', 'reports']) {
      expect(await kinds(type), type).not.toContain('consent');
    }

    const next = await pulling(w);
    const signer = { name: 'سامر التجريبي', relation: null, whyNotPatient: null };
    const signed = await refuseRaw(w, me, next.consent, { signature: STROKES, signer });
    expect(consentIn(signed).documentId).not.toBeNull();
    const rows = await rowsOf(next.patientId);
    expect(rows.filter(([, , said]) => said !== null)).toEqual([
      ['document', 'dental_consent', ['refused', DAY]],
    ]);
  });
});

describe('the patient’s app', () => {
  async function shown() {
    const own = await withOwnChart(w);
    own.app.browser.version = KNOWS;
    const pull = planned('extracted', 48);
    await mouthWith(w, [pull], own.chart.id);
    const draft = await started(w, me, own.chart.id, { recordIds: [pull.recordId] });
    const { consent } = await onPaper(w, me, draft);
    const documentId = consent.documentId ?? '';
    await w.app.app.get(DocumentPdfs).settled();
    return { ...own, consent, documentId };
  }
  const file = async (app: Awaited<ReturnType<typeof shown>>['app'], id: string) => {
    const res = await app.raw('GET', `/patient/papers/${id}/file`);
    expect(res.statusCode).toBe(200);
    return createHash('sha256').update(res.rawPayload).digest('hex');
  };

  it('has it by a press alone; an older app leaves it out and says so', async () => {
    const { app, consent, documentId } = await shown();
    expect(await papersOf(app)).toEqual([]);
    released(await setRaw(w, me, 'documents', documentId, true, 0));
    const [paper] = await papersOf(app);
    expect(paper).toMatchObject({ kind: 'consent', state: 'valid', isNew: true });
    if (!paper) throw new Error('not shown');
    const detail = (await appPaperRaw(app, paper.id)).json<{ number: string; file: object }>();
    expect(detail).toMatchObject({ number: consent.number, file: { canShare: true } });
    expect(await file(app, paper.id)).toMatch(/^[0-9a-f]{64}$/);
    app.browser.version = OLD;
    const old = await app.call('GET', '/patient/papers');
    expect(old).toMatchObject({ items: [] });
    expect(JSON.stringify(old)).not.toContain('"consent"');
  });

  it('marks it once it was taken back, in its bytes too, and keeps it', async () => {
    const { app, consent, documentId } = await shown();
    released(await setRaw(w, me, 'documents', documentId, true, 0));
    const [paper] = await papersOf(app);
    if (!paper) throw new Error('not shown');
    const before = await file(app, paper.id);
    const back = consentIn(await withdrawRaw(w, me, consent));
    const [now] = await papersOf(app);
    expect(now).toMatchObject({ id: paper.id, kind: 'consent' });
    expect(now?.editedAt).not.toBeNull();
    const pages = service.pages.length;
    expect(await file(app, paper.id)).not.toBe(before);
    expect(service.pages.slice(pages).at(-1)).toContain('سُحبت الموافقة');
    // Cancelled as a mistake, it leaves the app.
    expect((await cancelRaw(w, me, back)).statusCode).toBe(200);
    expect(await papersOf(app)).toEqual([]);
    expect(refusal(await appPaperRaw(app, paper.id))).toEqual([410, 'withdrawn']);
    // It is not sent again: it was a mistake.
    const again = await setRaw(w, me, 'documents', documentId, true, 2);
    expect(refusal(again)).toEqual([409, 'already_cancelled']);
  });

  it('is told nothing of the texts, and an archived chart sends nothing', async () => {
    const { app, chart, documentId } = await shown();
    expect((await app.raw('GET', '/clinical/consent-texts')).statusCode).toBe(401);
    expect((await textsRaw(w, me)).statusCode).toBe(200);
    await archived(w, chart.id);
    expect((await setRaw(w, me, 'documents', documentId, true, 0)).statusCode).toBe(409);
  });
});
