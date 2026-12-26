// Spec A-08 criteria 9, 10, 14, 21, 30, 36, 37, 39 (slice A-08-03, part 2; contract rows «إصدار
// الوصفة»): issuing is apart from signing the visit; it checks the allergies as they are now, takes
// the clinic's next number of the year without a gap, freezes what the paper prints and never
// changes it, whichever tab asks again.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1, PUBLISHED_ALLERGENS } from '@shifa/clinical-templates';
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import { clinicalDocument } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { printProfileBody, printSettingsBody } from '../print/bodies.ts';
import {
  savedProfile,
  savedSettings,
  saveProfile,
  saveSettings,
  sentImage,
} from '../print/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import {
  addOf as addDiagnosis,
  diagnosed,
  enableList,
  endedIn,
  typed,
} from './diagnoses-support.ts';
import { addOf, changeOf, drugBody, drugged } from './drugs-support.ts';
import { addItemOf, changeItemOf, item, stateNoneOf } from './history-support.ts';
import {
  AMOXICILLIN,
  acknowledged,
  acknowledgeRaw,
  begun,
  CEFIXIME,
  DOSE,
  discardRaw,
  documentOf,
  documentRows,
  draftOf,
  freeLine,
  issued,
  issuedOf,
  issueRaw,
  line,
  PARACETAMOL,
  pageRaw,
  prescriptionRow,
  previewed,
  previewRaw,
  refused,
  saved,
  saveRaw,
  visitFor,
} from './prescriptions-support.ts';
import { signedNow } from './signing-support.ts';
import { clinicalAudit, visited, visitOf } from './support.ts';

let garage: TestGarage;
let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2027_03_13, {
    storage: garage.config,
    clinicalContent: {
      ...PUBLISHED_CONTENT,
      drugs: [DRUGS_2026_1],
      allergens: PUBLISHED_ALLERGENS,
    },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  await enableList('drugs', '2026.1');
  await enableList('allergens', '2026.1');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

const tenantId = () => w.clinic.clinicId;
const issue = (id: string, version: number, body = {}, m = doctor) =>
  issueRaw(w, m.cookie, id, version, body);
const preview = (id: string, body = {}) => previewRaw(w, doctor.cookie, id, body);

describe('issuing', () => {
  it('numbers and closes the draft before the visit is signed, and every write after is refused', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const lines = [line(PARACETAMOL), freeLine('شراب الأعشاب')];
    const draft = await draftOf(w, doctor.cookie, visitId, lines, { advice: 'أكثر من السوائل' });
    const seen = previewed(await preview(draft.id));
    expect(seen.page).toMatchObject({ number: null, replacesNumber: null, mark: null });
    expect(seen.signing).toEqual({ default: 'hand', imageAvailable: false });
    expect(seen.incomplete).toEqual([]);
    expect(await documentRows(tenantId())).toEqual([]);

    const commandId = randomUUID();
    const head = issued(await issue(draft.id, 2, { commandId }));
    expect(head).toMatchObject({
      kind: 'prescription',
      state: 'issued',
      doctor: { memberId: doctor.membershipId, active: true },
      cancelled: null,
      replaces: null,
      replacedBy: null,
      printed: null,
    });
    expect(head.number).toMatch(/^\d{4}-000001$/);
    const own = ['cancel_document', 'replace_document', 'copy_lines', 'print_document'];
    expect(head.allowed).toEqual(own);
    // The same command, and another tab's: the same document.
    expect(issued(await issue(draft.id, 2, { commandId }))).toEqual(head);
    expect(issued(await issue(draft.id, 2))).toEqual(head);
    expect(refused(await issue(draft.id, 1, { commandId })).code).toBe('command_id_taken');
    expect(await documentRows(tenantId())).toHaveLength(1);

    const visit = visited(await visitOf(w, doctor.cookie, visitId));
    expect([visit.state, visit.empty]).toEqual(['draft', false]);
    const drugs = ['Paracetamol 1 g', 'شراب الأعشاب'];
    expect(visit.prescriptions).toEqual([{ draft: null, document: head, drugs, allowed: [] }]);

    const [first] = lines;
    const ack = { expectVersion: 3, reason: 'سبب' };
    for (const res of [
      await pageRaw(w, doctor.cookie, draft.id),
      await saveRaw(w, doctor.cookie, draft.id, 3, []),
      await discardRaw(w, doctor.cookie, draft.id, 3),
      await acknowledgeRaw(w, doctor.cookie, draft.id, first?.id ?? '', ack),
      await preview(draft.id),
    ]) {
      const { status, code, documentId } = refused(res);
      expect([status, code, documentId]).toEqual([409, 'document_issued', head.id]);
    }

    const view = await documentOf(w, doctor.cookie, head.id);
    expect(view).toMatchObject({ document: head, patientId, visitId, prints: [] });
    expect(view.page).toEqual({ ...seen.page, number: head.number });
    expect(view.page.content.advice).toBe('أكثر من السوائل');
    expect(view.page.template).toEqual({ url: 'shifa:print/prescription', version: 1 });
    const rows = (await clinicalAudit(tenantId())).filter((r) => r.targetId === head.id);
    expect(rows.map((r) => [r.event, r.data])).toEqual([
      [
        'clinical.document_issued',
        {
          patientId,
          visitId,
          prescriptionId: draft.id,
          kind: 'prescription',
          signing: 'hand',
          diagnosis: false,
          medications: 0,
          layoutVersion: 0,
          replacesDocumentId: null,
        },
      ],
    ]);
    const [opened] = await clinicalAudit(tenantId(), 'clinical.document_opened');
    expect(opened).toMatchObject({ targetId: patientId, data: { documentId: head.id } });
    // Issued: nothing stops the signing.
    expect((await signedNow(w, doctor.cookie, visitId)).state).toBe('signed');
  });

  it('refuses an empty draft, a line without its dose, an unknown tick and a stale version', async () => {
    const { visitId } = await visitFor(w, doctor);
    const { id } = await begun(w, doctor.cookie, visitId);
    expect(refused(await issue(id, 1)).reason).toBe('empty_prescription');
    const lines = [line(PARACETAMOL), line(CEFIXIME, { dose: { ...DOSE, duration: null } })];
    await saveRaw(w, doctor.cookie, id, 1, lines);
    const incomplete = refused(await issue(id, 2));
    expect([incomplete.status, incomplete.reason]).toEqual([400, 'incomplete_line']);
    expect(incomplete.lineIds).toEqual([lines[1]?.id]);
    expect(previewed(await preview(id)).incomplete).toEqual([lines[1]?.id]);
    await saveRaw(w, doctor.cookie, id, 2, lines.slice(0, 1));
    const tick = refused(await issue(id, 3, { medicationLineIds: [randomUUID()] }));
    expect(tick.reason).toBe('unknown_line');
    const stale = refused(await issue(id, 2));
    expect([stale.code, stale.prescription?.version]).toEqual(['stale', 3]);
    expect(refused(await issue(id, 3, { signing: 'image' })).reason).toBe('no_signature_image');
    expect(refused(await preview(id, { signing: 'image' })).reason).toBe('no_signature_image');
    for (const res of [
      await issue(id, 3, {}, other),
      await issueRaw(w, w.desk.cookie, id, 3),
      await previewRaw(w, other.cookie, id),
    ]) {
      expect(res.statusCode).toBe(403);
    }
    expect((await prescriptionRow(id))?.state).toBe('draft');
  });

  it('stops for an allergy recorded after the draft, until each line has its reason', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    await stateNoneOf(w, doctor.cookie, patientId);
    const lines = [line(AMOXICILLIN), line(CEFIXIME), line(PARACETAMOL)];
    const { id } = await draftOf(w, doctor.cookie, visitId, lines);
    const allergy = { type: 'allergy', flagged: false, agent: 'البنسلين' };
    const { id: historyItemId } = item(await addItemOf(w, doctor.cookie, patientId, allergy));
    const stopped = refused(await issue(id, 2));
    expect([stopped.status, stopped.code]).toEqual([409, 'allergy_unacknowledged']);
    expect(stopped.lineIds).toEqual([lines[0]?.id, lines[1]?.id]);
    const unsaid = { reaction: null, severity: null };
    const allergies = [{ historyItemId, agent: 'البنسلين', ...unsaid, revision: 0 }];
    expect(stopped.lineAllergies).toEqual([
      { lineId: lines[0]?.id, state: 'match', allergies },
      { lineId: lines[1]?.id, state: 'related', allergies },
    ]);
    let version = 2;
    for (const { id: lineId } of lines.slice(0, 2)) {
      const body = { expectVersion: version, reason: 'سبب تجريبي' };
      const res = await acknowledgeRaw(w, doctor.cookie, id, lineId, body);
      ({ version } = acknowledged(res));
    }
    const head = issued(await issue(id, version));
    // The check and its reasons are the clinic's, not the paper's.
    const { page } = await documentOf(w, doctor.cookie, head.id);
    expect(JSON.stringify(page)).not.toContain('سبب تجريبي');
    expect(JSON.stringify(page)).not.toContain('البنسلين');
  });

  it('asks again when an allergy already answered is corrected', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const allergy = { type: 'allergy', flagged: false, agent: 'السيفالوسبورينات' };
    const held = item(await addItemOf(w, doctor.cookie, patientId, allergy));
    const lines = [line(AMOXICILLIN)];
    const { id } = await draftOf(w, doctor.cookie, visitId, lines);
    const answer = { expectVersion: 2, reason: 'سبب تجريبي' };
    const res = await acknowledgeRaw(w, doctor.cookie, id, lines[0]?.id ?? '', answer);
    const { line: answered, version } = acknowledged(res);
    expect([answered.safety.state, answered.safety.acknowledgement?.reason]).toEqual([
      'related',
      'سبب تجريبي',
    ]);
    const next = { flagged: false, agent: 'البنسلين', expectVersion: 1 };
    item(await changeItemOf(w, doctor.cookie, held.id, next));
    const stopped = refused(await issue(id, version));
    expect([stopped.code, stopped.lineAllergies?.[0]?.state]).toEqual([
      'allergy_unacknowledged',
      'match',
    ]);
  });

  it('shows the draft again when a clinic drug in it was changed since', async () => {
    const { visitId } = await visitFor(w, doctor);
    const own = drugged(await addOf(w, doctor.cookie, drugBody('Shifazol')));
    const lines = [line('', { drug: { source: 'clinic', id: own.drug.id } })];
    const { id } = await draftOf(w, doctor.cookie, visitId, lines);
    w.clock.advanceBy(1000);
    const next = { expectVersion: 1, name: 'Othercillin', strength: '1000 mg' };
    drugged(await changeOf(w, doctor.cookie, own.drug.id, next));
    const stale = refused(await issue(id, 2));
    expect([stale.status, stale.code, stale.prescription?.version]).toEqual([409, 'stale', 3]);
    expect(stale.prescription?.lines[0]?.drug?.nameLatin).toBe('Othercillin');
    expect(issued(await issue(id, 3)).state).toBe('issued');
  });

  it('a save or a reason given over a clinic drug changed since shows it first, too', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const allergy = { type: 'allergy', flagged: false, agent: 'البنسلين' };
    item(await addItemOf(w, doctor.cookie, patientId, allergy));
    const own = drugged(await addOf(w, doctor.cookie, drugBody('Shifamox')));
    const [ownLine, penicillin] = [
      line('', { drug: { source: 'clinic', id: own.drug.id } }),
      line(AMOXICILLIN),
    ];
    const lines = [ownLine, penicillin];
    const { id } = await draftOf(w, doctor.cookie, visitId, lines);
    const strengthen = async (expectVersion: number, strength: string) => {
      w.clock.advanceBy(1000);
      const next = { expectVersion, name: 'Shifamox', strength };
      drugged(await changeOf(w, doctor.cookie, own.drug.id, next));
    };
    await strengthen(1, '750 mg');
    const save = refused(await saveRaw(w, doctor.cookie, id, 2, lines));
    expect([save.code, save.prescription?.version]).toEqual(['stale', 3]);
    expect(save.prescription?.lines[0]?.drug?.strength).toBe('750 mg');
    await strengthen(2, '1000 mg');
    const body = { expectVersion: 3, reason: 'سبب تجريبي' };
    const told = refused(await acknowledgeRaw(w, doctor.cookie, id, penicillin.id, body));
    expect([told.code, told.prescription?.version]).toEqual(['stale', 4]);
    expect(told.prescription?.lines[0]?.drug?.strength).toBe('1000 mg');
    expect(told.prescription?.lines[1]?.safety.acknowledgement).toBeNull();
    // Read, both go on.
    saved(await saveRaw(w, doctor.cookie, id, 4, lines));
  });

  it('asked for over another version than was issued elsewhere: not that one’s number', async () => {
    const { visitId } = await visitFor(w, doctor);
    const lines = [line(PARACETAMOL)];
    const { id } = await draftOf(w, doctor.cookie, visitId, lines);
    saved(await saveRaw(w, doctor.cookie, id, 2, [...lines, line(CEFIXIME)]));
    const { id: documentId } = issued(await issue(id, 3));
    const late = refused(await issue(id, 2));
    expect([late.status, late.code, late.documentId]).toEqual([409, 'document_issued', documentId]);
    expect(issued(await issue(id, 3)).id).toBe(documentId);
  });

  it('numbers are the clinic’s own, one after another, when doctors issue at once', async () => {
    const before = (await documentRows(tenantId())).length;
    const drafts = await Promise.all(
      Array.from({ length: 6 }, async (_, i) => {
        const m = i % 2 === 0 ? doctor : other;
        const { visitId } = await visitFor(w, m);
        return { m, ...(await draftOf(w, m.cookie, visitId, [line(PARACETAMOL)])) };
      }),
    );
    const heads = await Promise.all(drafts.map(async (d) => issued(await issue(d.id, 2, {}, d.m))));
    const taken = heads.map((h) => Number(h.number.split('-')[1])).sort((a, b) => a - b);
    expect(taken).toEqual(Array.from({ length: 6 }, (_, i) => before + 1 + i));
    // Two tabs of one draft at once: one document.
    const { visitId } = await visitFor(w, doctor);
    const { id } = await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    const both = await Promise.all([issue(id, 2), issue(id, 2)]);
    const [one, two] = both.map((res) => issued(res).id);
    expect(one).toBe(two);
    expect(await documentRows(tenantId())).toHaveLength(before + 7);
  });
});

it('is limited for each member', async () => {
  const quick = await w.doctor();
  const press = () => issueRaw(w, quick.cookie, randomUUID(), 1);
  for (let i = 0; i < PRESCRIPTION_RULES.issuesPerMinute; i += 1) {
    expect((await press()).statusCode).toBe(404);
  }
  expect(refused(await press()).code).toBe('rate_limited');
});

describe('the diagnosis on a prescription (audit C-3; OD-320)', () => {
  it('is none that ended in the visit', async () => {
    const { cookie } = doctor;
    const { visitId } = await visitFor(w, doctor);
    await endedIn(w, cookie, visitId, 'فقر دم');
    const { id } = await draftOf(w, cookie, visitId, [line(PARACETAMOL)]);
    const choice = { signing: 'hand', diagnosis: true };
    expect(previewed(await preview(id, choice)).diagnoses).toEqual([]);
    diagnosed(await addDiagnosis(w, cookie, visitId, typed('التهاب بلعوم')));
    expect(previewed(await preview(id, choice)).diagnoses).toEqual(['التهاب بلعوم']);
    const head = issued(await issue(id, 2, choice));
    const { page } = await documentOf(w, cookie, head.id);
    expect(page.diagnosis).toBe('التهاب بلعوم');
  });
});

describe('what a document freezes', () => {
  it('the letterhead, the doctor, the signature and the diagnosis stay as they were', async () => {
    const settings = printSettingsBody(0);
    const branding = { ...settings.branding, printedName: 'عيادة الورق', footer: 'تذييل قديم' };
    savedSettings(await saveSettings(w, w.owner, { ...settings, branding }));
    const { cookie } = doctor;
    const signature = { fileId: await sentImage(w, cookie, 'signature'), clean: true };
    const stamp = { fileId: await sentImage(w, cookie, 'stamp'), clean: true };
    const profile = { ...printProfileBody(0), specialty: 'أطفال', licence: '77', signature, stamp };
    const mine = savedProfile(await saveProfile(w, cookie, profile));

    const { visitId } = await visitFor(w, doctor);
    const provisional = typed('التهاب بلعوم', { certainty: 'provisional' });
    diagnosed(await addDiagnosis(w, cookie, visitId, provisional));
    const { id } = await draftOf(w, cookie, visitId, [line(PARACETAMOL)]);
    const choice = { signing: 'image', diagnosis: true };
    const seen = previewed(await preview(id, choice));
    expect(seen.signing.imageAvailable).toBe(true);
    expect(seen.diagnoses).toEqual(['التهاب بلعوم (مبدئي)']);
    const head = issued(await issue(id, 2, choice));
    const { page } = await documentOf(w, cookie, head.id);
    expect(page).toMatchObject({
      clinic: { name: 'عيادة الورق', footer: 'تذييل قديم' },
      doctor: { specialty: 'أطفال', licence: { kind: 'licence', number: '77' } },
      diagnosis: 'التهاب بلعوم (مبدئي)',
      signing: 'image',
      stamped: true,
      layoutVersion: 1,
    });

    const next = { ...branding, printedName: 'اسم جديد', footer: null };
    savedSettings(await saveSettings(w, w.owner, { ...printSettingsBody(1), branding: next }));
    savedProfile(
      await saveProfile(w, cookie, { ...profile, expectVersion: mine.version, licence: '88' }),
    );
    expect((await documentOf(w, cookie, head.id)).page).toEqual(page);
    const [row] = await superuserDb(workerDatabaseName())
      .select()
      .from(clinicalDocument)
      .where(eq(clinicalDocument.id, head.id));
    expect(row?.signatureFileId).not.toBeNull();
    // The picture itself is never sent with the page.
    expect(JSON.stringify(page)).not.toContain(row?.signatureFileId ?? '');
  });

  it('leaves no name, drug or text in the log', async () => {
    const { visitId } = await visitFor(w, doctor);
    await issuedOf(w, doctor.cookie, visitId, [freeLine('دواء سري', 'تعليمات سرية')]);
    const logs = w.world.app.logs.text();
    for (const said of ['دواء سري', 'تعليمات سرية', 'paracetamol', 'عيادة الورق']) {
      expect(logs).not.toContain(said);
    }
  });
});
