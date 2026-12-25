// Spec A-11b criteria 21, 24, 53, 54, 70 and its Permissions (OD-276; slice A-11b-03; contract rows
// `A11bIssue` and `A11bRelease`): an issued paper appears by itself under the owner's kinds unless its
// doctor says otherwise; it is hidden and shown again; one cancelled as another patient's leaves at
// once; papers from before the app start hidden; who reads and who changes; two at once.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { PrescriptionPreview } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { memberWith } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { archive, registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { enableList } from './diagnoses-support.ts';
import { okBody } from './drugs-support.ts';
import {
  type Body,
  cancelled,
  cancelRaw,
  documentOf,
  documentRows,
  draftOf,
  issueRaw,
  line,
  PARACETAMOL,
  previewRaw,
  refused,
  visitFor,
} from './prescriptions-support.ts';
import {
  APP_SINCE,
  issuedOn,
  issuedWith,
  paperOf,
  released,
  releaseOf,
  releaseRaw,
  setRaw,
  versionsOf,
} from './releases-support.ts';
import {
  addReport,
  ENOUGH,
  issueReport,
  type Kind,
  report,
  reportIssued,
  reportOf,
  saveReport,
  seenIn,
} from './reports-support.ts';
import { signedNow } from './signing-support.ts';
import { clinicalAudit } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;

beforeAll(async () => {
  w = await dayWorld(2027_04_11, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
    patientAppSince: APP_SINCE,
  });
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
  await enableList('drugs', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const tenantId = () => w.clinic.clinicId;
const code = (res: Parameters<typeof refused>[0]) => {
  const { status, code: name } = refused(res);
  return [status, name];
};
const set = (id: string, shown: boolean, version: number, m = doctor, body: Body = {}) =>
  setRaw(w, m.cookie, 'documents', id, shown, version, body);
const paper = async (body: Body = {}) => {
  const { visitId, patientId } = await visitFor(w, doctor);
  return { visitId, patientId, ...(await paperOf(w, doctor.cookie, visitId, body)) };
};
const ALL_ON = { prescription: true, sickLeave: true, medicalReport: true, referral: true };
let settingsVersion = 0;
/** The owner's kinds from now on. */
async function kinds(off: Partial<typeof ALL_ON> = {}) {
  const res = await put(
    w.world.app,
    '/settings/patient-app',
    {
      commandId: randomUUID(),
      kinds: { ...ALL_ON, ...off },
      nearDefault: 3,
      selfCheckIn: false,
      expectVersion: settingsVersion,
    },
    w.owner,
  );
  expect(res.statusCode, res.body).toBe(200);
  settingsVersion += 1;
}
const draftReport = async (kind: Kind, visitId: string, patientId: string) => {
  const { id, version } = report(await addReport(w, doctor.cookie, patientId, { kind, visitId }));
  return report(await saveReport(w, doctor.cookie, id, version, ENOUGH[kind]));
};

describe('at the issue (criterion 21)', () => {
  it('shows a prescription by itself, or as its doctor ticks it', async () => {
    const { visitId } = await visitFor(w, doctor);
    const { id, version } = await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    const preview = PrescriptionPreview.parse(okBody(await previewRaw(w, doctor.cookie, id, {})));
    expect([preview.appDefault, preview.account]).toEqual([true, 'none']);
    const commandId = randomUUID();
    const send = (body: Body) => issueRaw(w, doctor.cookie, id, version, { commandId, ...body });
    const document = issuedWith(await send({}));
    // Nobody has an account yet, so nobody opened it (A-11b-04).
    expect(document.release).toEqual({
      state: 'waiting_account',
      how: 'by_itself',
      at: w.clock.now().toISOString(),
      byName: expect.any(String) as string,
      openedAt: null,
      earlierOpenedAt: null,
      version: 1,
      allowed: ['hide'],
    });
    // The same command answers again; with another tick it is another command.
    expect(issuedWith(await send({}))).toEqual(document);
    expect(code(await send({ showInApp: false }))).toEqual([409, 'command_id_taken']);
    expect(await versionsOf(document.id)).toHaveLength(1);

    const off = await paper({ showInApp: false });
    expect(off.release).toMatchObject({ state: 'hidden', how: 'by_doctor', allowed: ['show'] });
    const on = await paper({ showInApp: true });
    expect(on.release).toMatchObject({ state: 'waiting_account', how: 'by_itself' });
  });

  it.each([
    ['sick_leave', 'sickLeave'],
    ['medical_report', 'medicalReport'],
    ['referral', 'referral'],
  ] as const)('follows the owner’s switch of %s, and the tick over it', async (kind, key) => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const issue = async (body: Body = {}) => {
      const draft = await draftReport(kind, visitId, patientId);
      const page = await reportOf(w, doctor.cookie, draft.id);
      const sent = { ...seenIn(draft), ...body };
      const { release } = issuedWith(
        await issueReport(w, doctor.cookie, draft.id, draft.version, sent),
      );
      return [page.appDefault, release.state, release.how];
    };
    expect(await issue()).toEqual([true, 'waiting_account', 'by_itself']);
    expect(await issue({ showInApp: false })).toEqual([true, 'hidden', 'by_doctor']);
    await kinds({ [key]: false });
    expect(await issue()).toEqual([false, 'hidden', 'by_itself']);
    expect(await issue({ showInApp: true })).toEqual([false, 'waiting_account', 'by_doctor']);
    await kinds();
  });

  it('follows the switch of prescriptions, for papers from now on', async () => {
    const before = await paper();
    await kinds({ prescription: false });
    expect((await paper()).release).toMatchObject({ state: 'hidden', how: 'by_itself' });
    expect((await paper({ showInApp: true })).release).toMatchObject({
      state: 'waiting_account',
      how: 'by_doctor',
    });
    const [still] = (await releaseOf(w, doctor.cookie, before.visitId)).documents;
    expect(still?.release).toEqual(before.release);
    await kinds();
  });

  it('refuses a tick from a doctor without the right, and issues nothing', async () => {
    const off = [{ key: 'clinical.release', granted: false }];
    const plain = (await memberWith(w.world, w.clinic, 'doctor', off)) as Member;
    const { visitId, patientId } = await visitFor(w, plain);
    const { id, version } = await draftOf(w, plain.cookie, visitId, [line(PARACETAMOL)]);
    const issue = (body: Body) => issueRaw(w, plain.cookie, id, version, body);
    for (const showInApp of [true, false]) {
      expect(code(await issue({ showInApp }))).toEqual([403, 'forbidden']);
    }
    const rows = async () =>
      (await documentRows(tenantId())).filter((r) => r.patientId === patientId);
    expect(await rows()).toEqual([]);
    // Without a tick the owner's kinds decide, and the doctor changes nothing after.
    const document = issuedWith(await issue({}));
    expect(document.release).toMatchObject({ state: 'waiting_account', allowed: [] });
    expect(code(await set(document.id, false, 1, plain))).toEqual([403, 'forbidden']);
  });
});

describe('hiding and showing a paper', () => {
  it('goes one version at a time, each kept, by its doctor', async () => {
    const { id, visitId, patientId } = await paper();
    await signedNow(w, doctor.cookie, visitId);
    const hidden = released(await set(id, false, 1));
    expect(hidden).toMatchObject({
      state: 'withdrawn',
      how: 'by_doctor',
      version: 2,
      allowed: ['show'],
    });
    // Already so: nothing is written.
    expect(released(await set(id, false, 2)).version).toBe(2);
    expect(released(await set(id, true, 2))).toMatchObject({
      state: 'waiting_account',
      version: 3,
      allowed: ['hide'],
    });
    expect((await versionsOf(id)).map((v) => [v.version, v.state, v.how])).toEqual([
      [1, 'shown', 'by_itself'],
      [2, 'withdrawn', 'by_doctor'],
      [3, 'shown', 'by_doctor'],
    ]);
    const audit = (await clinicalAudit(tenantId(), 'clinical.release_changed')).filter(
      (r) => (r.data as { subjectId?: string }).subjectId === id,
    );
    const of = { patientId, subject: 'document', subjectId: id };
    expect(audit.map((r) => r.data)).toEqual([
      { ...of, version: 1, state: 'shown', how: 'by_itself', because: 'issue' },
      { ...of, version: 2, state: 'withdrawn', how: 'by_doctor' },
      { ...of, version: 3, state: 'shown', how: 'by_doctor' },
    ]);
  });

  it('answers a command again as it stands, and refuses it for anything else', async () => {
    const [{ id }, second] = [await paper(), await paper()];
    const commandId = randomUUID();
    const first = released(await set(id, false, 1, doctor, { commandId }));
    expect(released(await set(id, false, 1, doctor, { commandId }))).toEqual(first);
    for (const res of [
      await set(id, true, 1, doctor, { commandId }),
      await set(second.id, false, 1, doctor, { commandId }),
    ]) {
      expect(code(res)).toEqual([409, 'command_id_taken']);
    }
  });

  it('lets one of two at once through: the other learns who changed it', async () => {
    const { id } = await paper();
    const answers = await Promise.all([set(id, false, 1), set(id, false, 1)]);
    expect(answers.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const late = answers.find((r) => r.statusCode === 409);
    if (!late) throw new Error('both went through');
    expect(refused(late)).toMatchObject({
      code: 'stale',
      stale: {
        updatedAt: w.clock.now().toISOString(),
        updatedByName: expect.any(String) as string,
      },
    });
    expect(await versionsOf(id)).toHaveLength(2);
  });
});

describe('a paper reached by itself', () => {
  it('written outside a visit, says what the patient sees of it and is hidden from there', async () => {
    const chart = await registered(w.world, w.owner);
    const { id } = await reportIssued(w, doctor.cookie, chart.id, 'sick_leave');
    const view = await documentOf(w, doctor.cookie, id);
    expect(view.visitId).toBeNull();
    expect(view.release).toMatchObject({ state: 'waiting_account', version: 1, allowed: ['hide'] });
    const hidden = released(await set(id, false, view.release.version));
    expect((await documentOf(w, doctor.cookie, id)).release).toEqual(hidden);
    expect((await documentOf(w, assistant.cookie, id)).release).toEqual({ ...hidden, allowed: [] });
  });

  it('is not issued a second time with another tick', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const rx = await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    const leave = await draftReport('sick_leave', visitId, patientId);
    const again = [
      (body: Body) => issueRaw(w, doctor.cookie, rx.id, rx.version, body),
      (body: Body) => issueReport(w, doctor.cookie, leave.id, leave.version, body),
    ];
    for (const issue of again) {
      const first = issuedWith(await issue({ showInApp: true }));
      expect(issuedWith(await issue({ showInApp: true }))).toEqual(first);
      expect(issuedWith(await issue({}))).toEqual(first);
      expect(code(await issue({ showInApp: false }))).toEqual([409, 'document_issued']);
      expect(await versionsOf(first.id)).toHaveLength(1);
    }
  });
});

describe('a cancelled paper (criteria 23, 70)', () => {
  it('leaves the app at once as another patient’s, and never comes back', async () => {
    const { id, visitId } = await paper();
    cancelled(await cancelRaw(w, doctor.cookie, id, { reasonKey: 'wrong_patient' }));
    const [document] = (await releaseOf(w, doctor.cookie, visitId)).documents;
    expect(document).toMatchObject({
      state: 'cancelled',
      release: { state: 'withdrawn', how: 'by_itself', version: 2, allowed: [] },
    });
    expect(code(await set(id, true, 2))).toEqual([409, 'already_cancelled']);
    expect(await versionsOf(id)).toHaveLength(2);
    // One that was never shown stays as it was.
    const hidden = await paper({ showInApp: false });
    cancelled(await cancelRaw(w, doctor.cookie, hidden.id, { reasonKey: 'wrong_patient' }));
    expect(await versionsOf(hidden.id)).toHaveLength(1);
    expect(code(await set(hidden.id, true, 1))).toEqual([409, 'already_cancelled']);
  });

  it('stays in the app for any other reason, beside its replacement', async () => {
    const { id, visitId } = await paper();
    const { draftId } = cancelled(await cancelRaw(w, doctor.cookie, id, { replace: true }));
    if (draftId === null) throw new Error('no draft');
    w.clock.advanceBy(1000);
    const next = issuedWith(await issueRaw(w, doctor.cookie, draftId, 1));
    const { documents } = await releaseOf(w, doctor.cookie, visitId);
    expect(documents.map((d) => [d.id, d.state, d.release.state, d.release.allowed])).toEqual([
      [next.id, 'issued', 'waiting_account', ['hide']],
      [id, 'cancelled', 'waiting_account', ['hide']],
    ]);
  });
});

describe('who reads and who changes', () => {
  it('its doctor changes; who reads the visit sees the states alone', async () => {
    const { id, visitId } = await paper();
    for (const m of [other, assistant]) {
      const { documents, summary, account, attachments } = await releaseOf(w, m.cookie, visitId);
      expect(documents.map((d) => [d.id, d.release.state, d.release.allowed])).toEqual([
        [id, 'waiting_account', []],
      ]);
      expect([summary, account, attachments]).toEqual([null, 'none', []]);
      expect(code(await set(id, false, 1, m))).toEqual([403, 'forbidden']);
    }
    for (const cookie of [w.desk.cookie, w.owner]) {
      expect(code(await releaseRaw(w, cookie, visitId))).toEqual([403, 'forbidden']);
    }
    const byDesk = await setRaw(w, w.desk.cookie, 'documents', id, false, 1);
    expect(code(byDesk)).toEqual([403, 'forbidden']);
    // The owner takes back only what its doctor cannot any more (OD-293): of this one they learn nothing.
    const byOwner = await setRaw(w, w.owner, 'documents', id, false, 1);
    expect(code(byOwner)).toEqual([404, 'not_found']);
    expect(code(await set(randomUUID(), false, 1))).toEqual([404, 'not_found']);
    expect(await versionsOf(id)).toHaveLength(1);
  });

  it('a support session reads and changes nothing; each reading is one audit row', async () => {
    const { id, visitId } = await paper();
    const { tab } = await supportTabOn(w.world, w.clinic);
    const views = async () =>
      (await clinicalAudit(tenantId(), 'clinical.visit_viewed')).filter(
        (r) => (r.data as { visitId?: string }).visitId === visitId,
      );
    const before = await views();
    const { documents } = await releaseOf(w, tab, visitId);
    expect(documents[0]?.release.allowed).toEqual([]);
    const [row, ...more] = (await views()).slice(before.length);
    expect([row?.data, more]).toEqual([expect.objectContaining({ part: 'release' }), []]);
    expect((await setRaw(w, tab, 'documents', id, false, 1)).statusCode).toBe(403);
  });

  it('another clinic finds nothing', async () => {
    const { id, visitId } = await paper();
    const { owner } = await w.world.clinic();
    expect((await releaseRaw(w, owner.cookie, visitId)).statusCode).not.toBe(200);
    expect((await setRaw(w, owner.cookie, 'documents', id, false, 1)).statusCode).not.toBe(200);
    expect(await versionsOf(id)).toHaveLength(1);
  });

  it('an archived chart’s paper can still be taken back', async () => {
    const chart = await registered(w.world, w.owner);
    const { visitId } = await visitFor(w, doctor, chart.id);
    const { id } = await paperOf(w, doctor.cookie, visitId);
    await signedNow(w, doctor.cookie, visitId);
    const { statusCode } = await archive(w.world, w.owner, chart.id, chart.updatedAt);
    expect(statusCode).toBe(200);
    expect(released(await set(id, false, 1))).toMatchObject({ state: 'withdrawn', allowed: [] });
    expect(code(await set(id, true, 2))).toEqual([409, 'patient_archived']);
    const { documents } = await releaseOf(w, doctor.cookie, visitId);
    expect(documents.map((d) => d.release.allowed)).toEqual([[]]);
  });
});

describe('papers from before the app (gap 3)', () => {
  it('are offered with the visit, hidden until their doctor shows them', async () => {
    const { patientId, ...old } = await paper({ showInApp: false });
    await issuedOn(old.id, '2025-11-05');
    const { visitId } = await visitFor(w, doctor, patientId);
    const mine = await releaseOf(w, doctor.cookie, visitId);
    expect(mine.documents).toEqual([]);
    expect(mine.older.map((d) => [d.id, d.release.state, d.release.allowed])).toEqual([
      [old.id, 'hidden', ['show']],
    ]);
    // On its own visit it is one of the visit's.
    const own = await releaseOf(w, doctor.cookie, old.visitId);
    expect([own.documents.length, own.older.length]).toEqual([1, 0]);
    expect(released(await set(old.id, true, 1)).state).toBe('waiting_account');
    // A paper since the app began belongs to its visit alone.
    await paperOf(w, doctor.cookie, visitId);
    const next = await visitFor(w, doctor, patientId);
    expect((await releaseOf(w, doctor.cookie, next.visitId)).older.map((d) => d.id)).toEqual([
      old.id,
    ]);
  });

  it('follow their chart into a merge, as they were released', async () => {
    const [keep, left] = [await registered(w.world, w.owner), await paper()];
    await issuedOn(left.id, '2025-11-05');
    const { visitId } = await visitFor(w, doctor, keep.id);
    await merged(w.world, w.owner, keep.id, left.patientId);
    const { older } = await releaseOf(w, doctor.cookie, visitId);
    expect(older.map((d) => [d.id, d.release.state])).toEqual([[left.id, 'waiting_account']]);
  });
});
